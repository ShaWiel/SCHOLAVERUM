import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash,randomBytes} from 'node:crypto';
import http from 'node:http';
import {createFamilyStageSecurity} from '../scholark-family-stage-security.mjs';
import {createAttestedFamilyStageQuery,createFamilyStageHost,createFamilyStageServer} from '../scholark-family-stage-host.mjs';
import {FAMILY_SANDBOX_PRICE_IDS as prices,FAMILY_SANDBOX_PRODUCT_IDS as products,INDIVIDUAL_SANDBOX_PRICE_IDS as legacy,INDIVIDUAL_SANDBOX_PRODUCT_IDS as legacyProducts} from '../scholark-family-sandbox-catalog.mjs';
const origin='https://scholaverum-family-sandbox-test.onrender.com',production='https://scholark-app-shawiel.onrender.com';
const codes=[randomBytes(32).toString('base64url'),randomBytes(32).toString('base64url')];
const actors=codes.map((code,i)=>({number:i+1,codeHash:createHash('sha256').update(code).digest('hex'),purchaseEligible:i===0}));
const marker=randomBytes(24).toString('hex');
const dbIdentity={db:'family_stage',role:'family_stage_runtime',session_role:'family_stage_runtime',marker,restricted:true,scoped:true,separate:true};
const request=(path,{method='GET',cookie,body,source=origin,headers={}}={})=>new Request(origin+path,{method,headers:{Origin:source,...(cookie?{Cookie:cookie}:{}),...(body!==undefined?{'Content-Type':'application/json'}:{}),...headers},body:body!==undefined?JSON.stringify(body):undefined});
const login=(handler,n,code=codes[n-1],cookie)=>handler(request('/stage/session',{method:'POST',cookie,body:{account:n,code,id:'forged',email:'real@example.org',emailVerified:true}}));
const cookie=response=>response.headers.get('set-cookie')?.split(';')[0];
function fixture(){let tick=Date.now();const security=createFamilyStageSecurity({origin,actors,now:()=>tick});return {security,handle:security.handle,advance:n=>tick+=n};}
test('synthetic sessions are private, server-owned, secure, revoked on replacement/logout, and expire',async()=>{
  const {security,handle,advance}=fixture();assert.equal((await handle(request('/stage/session'))).status,401);
  const response=await login(handle,1);assert.equal(response.status,200);assert.match(response.headers.get('set-cookie'),/^__Host-family-stage=[A-Za-z0-9_-]{43}; Path=\/; HttpOnly; Secure; SameSite=Strict; Max-Age=3600$/);assert.deepEqual(await response.json(),{ok:true});
  const one=cookie(response);const who=await security.authenticate(request('/stage/session',{cookie:one}));assert.equal(who.email,'stage-1@example.test');assert.equal(await security.purchaseEligible(who),true);
  assert.equal(await security.authenticate(request('/stage/session',{cookie:one+'; '+one})),null);
  assert.equal(await security.authenticate(request('/stage/session',{cookie:one,headers:{'Sec-Fetch-Site':'cross-site'}})),null);
  const replacement=cookie(await login(handle,1));assert.notEqual(replacement,one);assert.equal(await security.authenticate(request('/stage/session',{cookie:one})),null);
  const two=cookie(await login(handle,2,undefined,replacement));assert.equal(await security.authenticate(request('/stage/session',{cookie:replacement})),null);
  const user2=await security.authenticate(request('/stage/session',{cookie:two}));assert.equal(await security.purchaseEligible(user2),false);assert.equal(await security.purchaseEligible(null),false);
  assert.equal((await handle(request('/stage/logout',{method:'POST',cookie:two,source:production}))).status,403);
  assert.equal((await handle(request('/stage/logout',{method:'POST',cookie:two}))).status,200);assert.equal(await security.authenticate(request('/stage/session',{cookie:two})),null);
  const expiring=cookie(await login(handle,2));advance(3600000);assert.equal(await security.authenticate(request('/stage/session',{cookie:expiring})),null);
});
test('test-only login refuses foreign origins, guessed credentials, oversized payload and repeated login attempts',async()=>{
  const {handle}=fixture();assert.equal((await handle(request('/stage/session',{method:'POST',source:production,body:{account:1,code:codes[0]}}))).status,403);
  assert.equal((await handle(request('/stage/session',{method:'POST',body:{account:1,code:'z'.repeat(600)}}))).status,413);
  for(let i=0;i<6;i++)assert.equal((await login(handle,1,'bad')).status,401);
  assert.equal((await login(handle,1)).status,429);assert.equal((await login(handle,3,'bad')).status,401);
  assert.throws(()=>createFamilyStageSecurity({origin,actors:[actors[0],{...actors[1],codeHash:actors[0].codeHash}]}));
});
test('invites are available only to the synthetic intended recipient and expire',async()=>{
  const {security,handle,advance}=fixture(),one=cookie(await login(handle,1)),two=cookie(await login(handle,2));const token=randomBytes(32).toString('base64url'),expiresAt=new Date(Date.now()+60000).toISOString();
  assert.equal(await security.deliverInvite({recipientEmail:'nobody@example.com',token,expiresAt}),false);
  assert.equal(await security.deliverInvite({recipientEmail:'stage-2@example.test',token,expiresAt}),true);
  assert.equal((await handle(request('/stage/invitations'))).status,401);
  assert.deepEqual((await (await handle(request('/stage/invitations',{cookie:one}))).json()).invitations,[]);
  assert.deepEqual((await (await handle(request('/stage/invitations',{cookie:two}))).json()).invitations,[{token,expiresAt}]);
  advance(61000);assert.deepEqual((await (await handle(request('/stage/invitations',{cookie:two}))).json()).invitations,[]);
});
function connection(state,trace){return async()=>({async query(sql,args){trace.push({sql,args});if(sql.includes('current_database()'))return {rows:[{...state}]};return {rows:[{result:null}]};},release(discard){trace.push({discard});}});}
test('database identity is checked before every bound operation; wrong database, roles, nonce or grants fail closed',async()=>{
  const trace=[],state={...dbIdentity},db=createAttestedFamilyStageQuery({marker,connect:connection(state,trace)});assert.equal(await db.verify(),true);
  const sql='SELECT scholaverum_family.read_dashboard($1::uuid) AS result',args=['00000000-0000-4000-8000-000000000001'];await db.query(sql,args);assert.deepEqual(trace.at(-2),{sql,args});
  for(const override of [{db:'postgres'},{marker:'0'.repeat(48)},{role:'postgres'},{session_role:'postgres'},{restricted:false},{scoped:false},{separate:false}]){
    Object.assign(state,dbIdentity,override);const before=trace.length;await assert.rejects(()=>db.query(sql,args),/ISOLATION_REQUIRED/);assert.equal(trace.length,before+2);assert.equal(trace.at(-1).discard,true);
  }
});
function providerFixture(calls){const p=new Map(),productsMap=new Map();for(const plan of Object.keys(prices)){p.set(prices[plan],{id:prices[plan],product_id:products[plan],status:'active',type:'standard',quantity:{minimum:1,maximum:1},unit_price_overrides:[],trial_period:null,billing_cycle:{interval:'month',frequency:1},unit_price:{currency_code:'USD',amount:plan==='family'?'3999':'5499'}});productsMap.set(products[plan],{id:products[plan],name:plan==='family'?'SCHOLAVERUM Family':'SCHOLAVERUM Family+',status:'active',tax_category:'saas',type:'standard'});}
  for(const plan of Object.keys(legacy)){p.set(legacy[plan],{id:legacy[plan],product_id:legacyProducts[plan]});productsMap.set(legacyProducts[plan],{id:legacyProducts[plan],name:plan==='plus'?'SCHOLAVERUM Plus':'SCHOLAVERUM PRO'});}
  const never=()=>{throw Error('unexpected provider call');};return {environment:'sandbox',getPrice:async id=>{calls.push(id);return p.get(id);},getProduct:async id=>{calls.push(id);return productsMap.get(id);},getTransaction:never,getSubscription:never,getAdjustment:never,createTransaction:never};}
test('host preflight requires physical staging identity, valid catalog, and synthetic authentication; no production fallthrough',async()=>{
  const state={...dbIdentity},trace=[],calls=[];const config={enabled:true,origin,productionOrigins:[production],marker,connect:connection(state,trace),provider:providerFixture(calls),legacyPriceIds:Object.values(legacy),webhookSecret:randomBytes(32).toString('hex'),browserClientToken:'test_'+randomBytes(20).toString('hex'),actors};
  await assert.rejects(()=>createFamilyStageHost({...config,origin:production}));state.db='wrong';await assert.rejects(()=>createFamilyStageHost(config));assert.deepEqual(calls,[]);Object.assign(state,dbIdentity);
  const handle=await createFamilyStageHost(config);assert.equal(calls.length,8);assert.equal((await handle(request('/healthz'))).status,200);assert.equal((await handle(request('/api/family/sandbox/account'))).status,401);assert.equal((await handle(request('/api/billing/webhook'))).status,404);
  assert.equal((await handle(request('/stage/config'))).status,401);
  const one=cookie(await login(handle,1));const cfg=await handle(request('/stage/config',{cookie:one}));assert.equal(cfg.status,200);assert.deepEqual(await cfg.json(),{ok:true,clientToken:config.browserClientToken});
  const two=cookie(await login(handle,2));assert.equal((await handle(request('/stage/config',{cookie:two}))).status,403);
  assert.equal((await handle(request('/api/family/sandbox/account',{cookie:one}))).status,200);assert.equal((await handle(request('/api/family/sandbox/account',{method:'POST',cookie:one,source:production,body:{action:'create_family',payload:{householdAccepted:true}}}))).status,403);
  state.marker='f'.repeat(48);assert.equal((await handle(request('/healthz'))).status,503);
});
test('dedicated node listener rejects foreign hosts, unknown routes and oversized requests; raw webhook bytes preserved',async t=>{
  const received=[];const server=createFamilyStageServer({origin,handle:async req=>{received.push({url:req.url,bytes:Buffer.from(await req.arrayBuffer())});return new Response('{"ok":true}',{status:200});}});
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});t.after(()=>new Promise(resolve=>server.close(resolve)));
  const send=(path,method='GET',body='',host=new URL(origin).host,headers={})=>new Promise((resolve,reject)=>{const req=http.request({hostname:'127.0.0.1',port:server.address().port,path,method,headers:{Host:host,...(method==='POST'?{'Content-Type':'application/json','Content-Length':Buffer.byteLength(body)}:{}),...headers}},res=>{res.resume();res.on('end',()=>resolve(res.statusCode));});req.on('error',reject);req.end(body);});
  assert.equal(await send('/healthz'),200);assert.equal(await send('/healthz','GET','','production.example.com'),404);assert.equal(await send('/api/billing/webhook'),404);assert.equal(await send('/stage/session','POST','x'.repeat(513)),413);assert.equal(await send('/healthz?debug=1'),404);
  const raw='{ "event_id": "synthetic", "text": "🌱" }\n';assert.equal(await send('/api/family/sandbox/webhook','POST',raw),200);assert.equal(received.at(-1).bytes.toString(),raw);
});
