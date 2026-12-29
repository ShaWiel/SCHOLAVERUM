// Admin-only, one-time, atomic synthetic database bootstrap. No HTTP listener.
import {readFile} from 'node:fs/promises';
import {randomBytes,pbkdf2Sync,createHmac,createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {Client} from 'pg';
import {readBootstrapConfig} from './bootstrap-config.mjs';
const sqlRoot=new URL('../supabase/family-draft/',import.meta.url);
const stageSql=Object.freeze(['schema.sql','credits.sql','learning.sql','family-ai.sql','billing.sql']);
// PostgreSQL SCRAM verifier avoids sending a plaintext password as DDL text.
export function scramVerifier(password,salt=randomBytes(16)){
  if(typeof password!=='string'||! /^[A-Za-z0-9_-]{40,128}$/.test(password)||!Buffer.isBuffer(salt)||salt.length!==16)throw new Error('invalid stage credential');
  const iterations=4096,salted=pbkdf2Sync(password,salt,iterations,32,'sha256');
  const hmac=label=>createHmac('sha256',salted).update(label).digest();
  return `SCRAM-SHA-256$${iterations}:${salt.toString('base64')}$${createHash('sha256').update(hmac('Client Key')).digest('base64')}:${hmac('Server Key').toString('base64')}`;
}
const fixtureGuard=`SELECT current_database()='family_stage' AND current_user='family_stage_admin' AND session_user=current_user
 AND (SELECT datdba=(SELECT oid FROM pg_roles WHERE rolname=current_user) FROM pg_database WHERE datname=current_database())
 AND (SELECT rolcreaterole AND rolcanlogin AND NOT rolreplication FROM pg_roles WHERE rolname=current_user)
 AND NOT EXISTS (SELECT 1 FROM pg_namespace WHERE nspname NOT IN ('public','information_schema') AND nspname NOT LIKE 'pg_%')
 AND NOT EXISTS (SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public')
 AND NOT EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public')
 AND NOT EXISTS (SELECT 1 FROM pg_extension WHERE extname<>'plpgsql')
 AND NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname IN ('anon','authenticated','service_role','family_stage_runtime')) AS fresh`;
// Keep the same SQL files as the offline fixture. Only remove their known outer
// transaction boundary so all schema and role changes roll back together.
function insideTransaction(sql){
  const lines=sql.trimEnd().split('\n');
  const first=lines.findIndex(line=>line.trim()!==''&&!line.startsWith('--'));
  if(first<0||lines[first].trimEnd()!=='BEGIN;'||lines.at(-1)!=='COMMIT;'||first+2>=lines.length)
    throw new Error('invalid fixture transaction');
  return lines.slice(first+1,-1).join('\n');
}
async function loadFixture(){
  const schema=await Promise.all(stageSql.map(async file=>insideTransaction(await readFile(new URL(file,sqlRoot),'utf8'))));
  let role=await readFile(new URL('stage-runtime-role.sql',sqlRoot),'utf8');
  // This is a fixed, checked psql preamble, not user-controlled SQL.
  const preamble="\\set ON_ERROR_STOP on\nBEGIN;\nSELECT pg_catalog.set_config('family.stage_nonce', :'nonce', true) IS NOT NULL AS stage_nonce_set \\gset\n";
  if(!role.includes(preamble)||! /\nCOMMIT;\s*$/.test(role))throw new Error('invalid stage role fixture');
  role=role.replace(preamble,'').replace(/\nCOMMIT;\s*$/,'');
  if(schema.some(s=>/^\\/m.test(s))||/^\\/m.test(role))throw new Error('unexpected psql command');
  return {schema,role};
}
export async function bootstrapFamilyStage({client,marker,runtimePassword}){
  if(!client||typeof client.query!=='function'||! /^[a-f0-9]{48}$/.test(marker??''))throw new Error('invalid stage bootstrap');
  const verifier=scramVerifier(runtimePassword),fixture=await loadFixture();
  await client.query('BEGIN');
  try{
    await client.query("SET LOCAL search_path TO pg_catalog, public; SET LOCAL lock_timeout TO '5s'; SET LOCAL statement_timeout TO '30s'");
    // Prevent concurrent bootstrap attempts from passing the fresh check together.
    await client.query('SELECT pg_advisory_xact_lock(84907621, 31180)');
    const guard=await client.query(fixtureGuard);
    if(guard.rows.length!==1||guard.rows[0].fresh!==true)throw new Error('not a fresh dedicated stage');
    // Dummy roles exist only to satisfy the unchanged fixture grants. Managed
    // database admin need not be superuser; nobody logs in or bypasses RLS via them.
    await client.query('CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN; CREATE ROLE service_role NOLOGIN NOBYPASSRLS; CREATE SCHEMA auth; REVOKE ALL ON SCHEMA auth FROM PUBLIC; CREATE TABLE auth.users(id uuid PRIMARY KEY); INSERT INTO auth.users(id) SELECT (\'00000000-0000-4000-8000-\'||lpad(n::text,12,\'0\'))::uuid FROM generate_series(1,30)n; CREATE SCHEMA scholaverum_stage_meta; REVOKE ALL ON SCHEMA scholaverum_stage_meta FROM PUBLIC; CREATE TABLE scholaverum_stage_meta.marker(nonce text PRIMARY KEY)');
    await client.query('INSERT INTO scholaverum_stage_meta.marker VALUES ($1)',[marker]);
    for(const sql of fixture.schema)await client.query(sql);
    await client.query("SELECT pg_catalog.set_config('family.stage_nonce',$1,true)",[marker]);
    await client.query(fixture.role);
    // The verifier consists only of generated base64 segments and fixed punctuation.
    // No raw password is interpolated; never echo SQL or errors in the admin runner.
    await client.query(`ALTER ROLE family_stage_runtime LOGIN PASSWORD '${verifier}'`);
    await client.query('COMMIT');
  }catch{await client.query('ROLLBACK').catch(()=>{});throw new Error('FAMILY_STAGE_BOOTSTRAP_BLOCKED');}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  let client;
  try{const config=readBootstrapConfig(process.env);client=new Client(config.admin);await client.connect();await bootstrapFamilyStage({client,marker:config.marker,runtimePassword:config.runtimePassword});await client.end();client=null;console.log('Family stage bootstrap completed once. Remove the admin service and its credentials before runtime deployment.');}
  catch{if(client)await client.end().catch(()=>{});console.error('Family stage bootstrap blocked: verify exact isolated resource, fresh database and permissions.');process.exitCode=1;}
}
