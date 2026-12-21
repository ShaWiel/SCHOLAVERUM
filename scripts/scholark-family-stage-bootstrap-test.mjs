import test from 'node:test';
import assert from 'node:assert/strict';
import {readBootstrapConfig} from '../family-stage/bootstrap-config.mjs';
const id='dpg-'+'a'.repeat(20)+'-a',service='srv-'+'b'.repeat(20),sha='c'.repeat(40),host='scholaverum-family-sandbox-bootstrap.onrender.com';
const env={RENDER:'true',FAMILY_STAGE_BOOTSTRAP_ENABLED:'true',FAMILY_STAGE_WORKSPACE_ID:'tea-dcj8vtrncjis73fqeu50',RENDER_SERVICE_ID:service,FAMILY_STAGE_BOOTSTRAP_SERVICE_ID:service,RENDER_GIT_REPO_SLUG:'ShaWiel/SCHOLAVERUM',RENDER_GIT_BRANCH:'feature/family-plan-foundation',RENDER_GIT_COMMIT:sha,FAMILY_STAGE_APPROVED_SHA:sha,RENDER_EXTERNAL_HOSTNAME:host,RENDER_EXTERNAL_URL:'https://'+host,FAMILY_STAGE_DB_ID:id,FAMILY_STAGE_DB_HOST:id,FAMILY_STAGE_DB_MARKER:'d'.repeat(48),FAMILY_STAGE_BOOTSTRAP_ADMIN_PASSWORD:'e'.repeat(48),FAMILY_STAGE_DB_PASSWORD:'f'.repeat(48),FAMILY_STAGE_BOOTSTRAP_CONFIRM:id+':family_stage:fresh-only'};
test('one-time bootstrap config pins workspace, bootstrap-only service and fresh private DB',()=>{
  const parsed=readBootstrapConfig(env);assert.equal(parsed.admin.database,'family_stage');assert.equal(parsed.admin.user,'family_stage_admin');assert.equal(parsed.admin.host,id);assert.equal(parsed.runtimePassword,env.FAMILY_STAGE_DB_PASSWORD);
  for(const overrides of [{FAMILY_STAGE_WORKSPACE_ID:'tea-d9tmjm7qj5pc73fvpii0'},{RENDER_SERVICE_ID:'srv-d9u3r3ht0dsc73cgkch0',FAMILY_STAGE_BOOTSTRAP_SERVICE_ID:'srv-d9u3r3ht0dsc73cgkch0'},{FAMILY_STAGE_DB_HOST:'example.com'},{FAMILY_STAGE_DB_ID:'dpg-'+'x'.repeat(20)+'-a'},{FAMILY_STAGE_DB_ID:id.slice(0,-2)},{FAMILY_STAGE_DB_HOST:id+'-a'},{FAMILY_STAGE_DB_ID:id.slice(0,-2)+'-b',FAMILY_STAGE_DB_HOST:id.slice(0,-2)+'-b',FAMILY_STAGE_BOOTSTRAP_CONFIRM:id.slice(0,-2)+'-b:family_stage:fresh-only'},{FAMILY_STAGE_BOOTSTRAP_CONFIRM:'yes'},{FAMILY_STAGE_APPROVED_SHA:'1'.repeat(40)},{FAMILY_STAGE_DB_PASSWORD:env.FAMILY_STAGE_BOOTSTRAP_ADMIN_PASSWORD},{DATABASE_URL:'other'},{FAMILY_PADDLE_SANDBOX_API_KEY:'anything'},{PGHOST:'localhost'},{RENDER_EXTERNAL_HOSTNAME:'scholaverum-family-sandbox.onrender.com',RENDER_EXTERNAL_URL:'https://scholaverum-family-sandbox.onrender.com'},{IS_PULL_REQUEST:'true'}])assert.throws(()=>readBootstrapConfig({...env,...overrides}));
  assert.throws(()=>readBootstrapConfig({}));
});

test('Render-generated seed derives an isolated marker and SCRAM runtime credential without copying admin secrets',()=>{
  const seed=Buffer.alloc(32,18).toString('base64'),other=Buffer.alloc(32,19).toString('base64');
  const seeded={...env,FAMILY_STAGE_DB_SEED:seed};delete seeded.FAMILY_STAGE_DB_MARKER;delete seeded.FAMILY_STAGE_DB_PASSWORD;
  const actual=readBootstrapConfig(seeded),again=readBootstrapConfig(seeded);
  assert.equal(actual.marker,again.marker);assert.equal(actual.runtimePassword,again.runtimePassword);
  assert.match(actual.marker,/^[a-f0-9]{48}$/);assert.match(actual.runtimePassword,/^[a-f0-9]{64}$/);
  assert.notEqual(actual.marker,actual.runtimePassword.slice(0,48));
  assert.notEqual(actual.runtimePassword,seed);
  assert.notEqual(actual.runtimePassword,actual.admin.password);
  assert.notEqual(readBootstrapConfig({...seeded,FAMILY_STAGE_DB_SEED:other}).marker,actual.marker);
  const newId='dpg-'+'z'.repeat(20)+'-a';
  assert.notEqual(readBootstrapConfig({...seeded,FAMILY_STAGE_DB_ID:newId,FAMILY_STAGE_DB_HOST:newId,FAMILY_STAGE_BOOTSTRAP_CONFIRM:newId+':family_stage:fresh-only'}).runtimePassword,actual.runtimePassword);
  for(const override of [{FAMILY_STAGE_DB_MARKER:''},{FAMILY_STAGE_DB_PASSWORD:'x'.repeat(48)},{FAMILY_STAGE_DB_SEED:'not-base64'},{FAMILY_STAGE_DB_SEED:Buffer.alloc(31).toString('base64')},{FAMILY_STAGE_DB_SEED:seed.slice(0,42)+'B='},{FAMILY_STAGE_BOOTSTRAP_ENABLED:'false'}])assert.throws(()=>readBootstrapConfig({...seeded,...override}));
});
