import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash,randomBytes } from 'node:crypto';
import { createFamilyAccountApi,createFamilyPgAdapter } from '../scholark-family-account-api.mjs';
const id=n=>`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
const base={id:id(1),email:'owner@example.test',emailVerified:true};
const group={groupId:id(10),role:'owner',active:true,plan:'family',occupiedSeats:2,maxSeats:5,memberIds:[id(2)],initialSeatsRemaining:3,replacementsRemaining:2,space:[]};
const post=(action,payload={})=>({method:'POST',body:{action,payload}});
function setup(overrides={}){const calls=[],sent=[];const deps={enabled:true,authenticate:async()=>base,allowOrigin:async()=>true,rateLimit:async()=>true,purchaseEligible:async()=>true,deliverInvite:async x=>{sent.push(x);return true;},db:{async call(name,args){calls.push({name,args});return name==='read_dashboard'?group:name==='issue_invite'?id(5):true;}},...overrides};return {calls,sent,handle:createFamilyAccountApi(deps)};}
test('disabled route touches no security or database dependency',async()=>{let called=false;const h=createFamilyAccountApi({enabled:false,authenticate:()=>{called=true;}});assert.equal((await h({method:'GET'})).http,404);assert.equal(called,false);assert.throws(()=>createFamilyAccountApi({enabled:true}));});
test('mutations require trusted origin, authenticated session and rate limit',async()=>{for(const [patch,http] of [[{allowOrigin:async()=>false},403],[{authenticate:async()=>null},401],[{rateLimit:async()=>false},429]]){const {handle,calls}=setup(patch);assert.equal((await handle(post('create_family',{householdAccepted:true}))).http,http);assert.equal(calls.length,0);}const {handle}=setup({allowOrigin:async()=>{throw Error('sensitive');}});assert.equal((await handle(post('create_family'))).body.code,'FAMILY_TEMPORARILY_UNAVAILABLE');});
test('owner/client identity and group injection ignored; status allowlists private fields',async()=>{const {handle,calls}=setup();assert.equal((await handle(post('remove_member',{actorId:id(20),groupId:id(21),memberId:id(2)}))).http,200);assert.deepEqual(calls.at(-1).args,[id(1),id(10),id(2)]);const h=setup({db:{async call(){return {...group,provider_subscription_id:'secret',email:'private@example.test',space:[{id:id(3),title:'Test',body:'Shared copy',rawChat:'private'}]};}}}).handle;const data=(await h({method:'GET'})).body.dashboard;assert.equal('groupId' in data,false);assert.equal('email' in data,false);assert.equal('provider_subscription_id' in data,false);assert.equal('rawChat' in data.space[0],false);});
test('private delivery receives raw token, DB receives digest, browser receives neither',async()=>{const {handle,calls,sent}=setup();const result=await handle(post('invite_member',{email:'member@example.test'}));assert.equal(result.http,200);assert.deepEqual(result.body,{ok:true});assert.equal(sent.length,1);const {token}=sent[0];assert.equal(token.length,43);assert.equal(calls.at(-1).args[2],createHash('sha256').update(token).digest('hex'));assert.equal(JSON.stringify(calls).includes(token),false);const rejected=setup({deliverInvite:async()=>false});assert.equal((await rejected.handle(post('invite_member',{email:'member@example.test'}))).http,503);assert.equal(rejected.calls.at(-1).name,'revoke_invite');});
test('accept binds verified session email, never request email or raw token',async()=>{const token=randomBytes(32).toString('base64url'),{handle,calls}=setup({authenticate:async()=>({id:id(2),email:'verified@example.test',emailVerified:true})});assert.equal((await handle(post('accept_invite',{token,email:'spoof@example.test',householdAccepted:true}))).http,200);assert.deepEqual(calls,[{name:'accept_invite',args:[id(2),'verified@example.test',createHash('sha256').update(token).digest('hex'),true]}]);const invalid=setup({authenticate:async()=>({id:id(2),email:'verified@example.test',emailVerified:false})});assert.equal((await invalid.handle(post('accept_invite',{token,householdAccepted:true}))).http,400);assert.equal(invalid.calls.length,0);});
test('create checks eligibility and SQL adapter uses fixed statements with bound values',async()=>{const blocked=setup({purchaseEligible:async()=>false});assert.equal((await blocked.handle(post('create_family',{householdAccepted:true}))).http,403);assert.equal(blocked.calls.length,0);let q;const adapter=createFamilyPgAdapter(async(sql,params)=>{q={sql,params};return {rows:[{result:true}]};});const malicious="'; DROP TABLE profiles; --";await adapter.call('add_space_item',[id(1),id(10),'note','test',malicious,null,true]);assert.ok(q.sql.includes('$5::text'));assert.equal(q.sql.includes(malicious),false);assert.equal(q.params[4],malicious);await assert.rejects(adapter.call('unknown',[]));});
test('database authorization or conflict errors fail safely without sensitive text',async()=>{for(const [error,http,code] of [[Error('FAMILY_FULL'),409,'FAMILY_FULL'],[Object.assign(Error('sensitive private text'),{code:'23505'}),409,'FAMILY_CONFLICT'],[Error('private email + token'),503,'FAMILY_TEMPORARILY_UNAVAILABLE']]){const h=setup({db:{async call(){throw error;}}}).handle;const r=await h({method:'GET'});assert.equal(r.http,http);assert.deepEqual(r.body,{ok:false,code});}});
test('credit management is separately disabled by default; browser cannot charge credits',async()=>{
  const {handle,calls}=setup();assert.equal((await handle(post('set_shared_cap',{memberId:id(2),cap:10}))).http,404);assert.equal(calls.some(x=>x.name==='set_shared_cap'),false);
  assert.equal((await handle(post('charge_credit',{source:'individual',cost:1}))).http,400);
  await handle({method:'GET'});assert.equal(calls.some(x=>x.name==='read_credit_summary'),false);
});
test('approved credit view maps only permitted fields; server binds manager and family',async()=>{
  const calls=[];const summary={individualLimit:10,individualRemaining:7,ownSharedCap:5,ownSharedRemaining:2,periodEnd:'2027-01-01T00:00:00Z',sharedPoolLimit:5,sharedPoolRemaining:2,allocations:[{userId:id(2),seat:2,cap:5,privateSpend:3}],otherUserSpend:3};
  const api=setup({creditManagementEnabled:true,db:{async call(name,args){calls.push({name,args});return name==='read_dashboard'?{...group,plan:'family_plus'}:name==='read_credit_summary'?summary:true;}}}).handle;
  const r=await api({method:'GET'});assert.equal(r.body.dashboard.credits.sharedPoolRemaining,2);assert.equal('otherUserSpend' in r.body.dashboard.credits,false);assert.equal('privateSpend' in r.body.dashboard.credits.allocations[0],false);
  assert.equal((await api(post('set_shared_cap',{memberId:id(2),cap:5,groupId:id(99),actorId:id(99)}))).http,200);assert.deepEqual(calls.at(-1).args,[id(1),id(10),id(2),5]);
  const memberApi=setup({creditManagementEnabled:true,db:{async call(name){return name==='read_dashboard'?{...group,role:'member',plan:'family_plus'}:summary;}}}).handle;
  const member=(await memberApi({method:'GET'})).body.dashboard.credits;assert.equal('sharedPoolRemaining' in member,false);assert.equal('allocations' in member,false);assert.equal((await memberApi(post('set_shared_cap',{memberId:id(2),cap:5}))).http,403);
});
test('seat numbers are stable while the roster is owner-only and free of personal information',async()=>{
  const roster={...group,ownSeat:1,memberSeats:[{seat:4,userId:id(2),email:'private@example.test'},{seat:1,userId:id(1)},{seat:3,userId:id(99)}]};
  const read=async row=>(await setup({db:{async call(){return row;}}}).handle({method:'GET'})).body.dashboard;
  const owner=await read(roster);
  assert.deepEqual(owner.memberSeats,[{seat:4,userId:id(2)}]);assert.equal(owner.ownSeat,1);
  const member=await read({...roster,role:'member',ownSeat:4});
  assert.equal(member.ownSeat,4);
  for(const key of ['memberIds','memberSeats','pendingInvites'])assert.equal(key in member,false);
});
test('sending an invitation to the manager account does not create or deliver a code',async()=>{
  const {handle,calls,sent}=setup();
  const result=await handle(post('invite_member',{email:'Owner@Example.test'}));
  assert.equal(result.http,400);assert.equal(sent.length,0);assert.equal(calls.some(c=>c.name==='issue_invite'),false);
});
