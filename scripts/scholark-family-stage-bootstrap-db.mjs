// Executed inside bootstrap image, only against the network-none CI fixture.
import assert from 'node:assert/strict';
import pg from '/app/family-stage/node_modules/pg/lib/index.js';
const {Client}=pg;
import {bootstrapFamilyStage} from '/app/family-stage/bootstrap.mjs';
const {FAMILY_CI_ADMIN_PASSWORD:adminPassword,FAMILY_CI_RUNTIME_PASSWORD:runtimePassword,FAMILY_CI_MARKER:marker,FAMILY_CI_DB_GUARD:guard}=process.env;
assert.match(marker??'',/^[a-f0-9]{48}$/);assert.match(adminPassword??'',/^[a-f0-9]{64}$/);assert.match(runtimePassword??'',/^[a-f0-9]{64}$/);
const connection={host:'127.0.0.1',port:5432,database:'family_stage',ssl:false,connectionTimeoutMillis:5000};
const admin=new Client({...connection,user:'family_stage_admin',password:adminPassword});
let runtime;
try{
  await admin.connect();
  const roles=await admin.query('SELECT rolsuper,rolcreaterole,rolbypassrls FROM pg_roles WHERE rolname=current_user');
  assert.deepEqual(roles.rows[0],{rolsuper:false,rolcreaterole:true,rolbypassrls:false});
  // Fail after schema/policies have executed, then assert nothing was persisted.
  let reachedLogin=false;const interrupted={query:(sql,args)=>{if(sql.startsWith('ALTER ROLE family_stage_runtime LOGIN')){reachedLogin=true;return Promise.reject(new Error('synthetic interruption'));}return admin.query(sql,args);}};
  await assert.rejects(()=>bootstrapFamilyStage({client:interrupted,marker,runtimePassword}),{message:'FAMILY_STAGE_BOOTSTRAP_BLOCKED'});
  assert.equal(reachedLogin,true,'fixture SQL must succeed before simulated interruption');
  const fresh=await admin.query("SELECT to_regnamespace('auth') IS NULL AND to_regnamespace('scholaverum_family') IS NULL AND to_regnamespace('scholaverum_stage_meta') IS NULL AND NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname IN ('anon','authenticated','service_role','family_stage_runtime')) AS clean");
  assert.equal(fresh.rows[0].clean,true);
  await bootstrapFamilyStage({client:admin,marker,runtimePassword});
  await assert.rejects(()=>bootstrapFamilyStage({client:admin,marker,runtimePassword}),{message:'FAMILY_STAGE_BOOTSTRAP_BLOCKED'});
  const dummy=await admin.query("SELECT count(*)::int AS n FROM pg_roles WHERE rolname IN ('anon','authenticated','service_role') AND NOT rolcanlogin AND NOT rolbypassrls");assert.equal(dummy.rows[0].n,3);
  runtime=new Client({...connection,user:'family_stage_runtime',password:runtimePassword});await runtime.connect();
  const a=await runtime.query(guard);assert.deepEqual(a.rows[0],{db:'family_stage',role:'family_stage_runtime',session_role:'family_stage_runtime',marker,restricted:true,scoped:true,separate:true});
  await runtime.query("SELECT scholaverum_family.read_dashboard('00000000-0000-4000-8000-000000000001')");
  for(const sql of ['SELECT * FROM auth.users','UPDATE scholaverum_stage_meta.marker SET nonce=nonce','CREATE TABLE scholaverum_family.unapproved(id int)','CREATE TEMP TABLE unapproved(id int)','SET ROLE service_role'])await assert.rejects(()=>runtime.query(sql));
  console.log('PASS atomic bootstrap, rollback, rerun denial, SCRAM direct login and exact runtime isolation.');
}finally{if(runtime)await runtime.end();await admin.end();}
