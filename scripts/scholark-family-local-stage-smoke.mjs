// End-to-end SYNTHETIC local exercise of the real Family HTTP dispatcher, account
// and billing SQL adapters, signed events, and a fresh isolated PostgreSQL DB.
// Do not deploy this script or use any real email, payment or API credentials.
import assert from 'node:assert/strict';
import {execFile} from 'node:child_process';
import {createHmac,randomBytes} from 'node:crypto';
import {createFamilyPgAdapter} from '../scholark-family-account-api.mjs';
import {createFamilyBillingPgAdapter,FAMILY_PRICE_CENTS} from '../scholark-family-billing.mjs';
import {FAMILY_SANDBOX_PRICE_IDS as prices,FAMILY_SANDBOX_PRODUCT_IDS as products,INDIVIDUAL_SANDBOX_PRICE_IDS as individual,INDIVIDUAL_SANDBOX_PRODUCT_IDS as individualProducts,createConfiguredFamilySandboxHttp} from '../scholark-family-sandbox-catalog.mjs';
import {buildStageQuery} from './scholark-family-local-stage-transport.mjs';

const container=process.env.FAMILY_STAGE_CONTAINER,nonce=process.env.FAMILY_STAGE_NONCE;
if(!/^[a-f0-9]{64}$/.test(container??'')||!/^[a-f0-9]{48}$/.test(nonce??''))throw Error('fresh disposable container required');
const stage='https://family-stage.example.test',production='https://production.example.test';
function run(args,input=''){
  return new Promise((resolve,reject)=>{
    const child=execFile('docker',args,{timeout:20000,maxBuffer:1024*1024},(err,stdout,stderr)=>{
      if(err){
        // Only the fixture's domain error code may leave the subprocess.
        const code=/ERROR:\s+(FAMILY_[A-Z_]+|INVALID_FAMILY_INVITE)\s*(?:\n|$)/.exec(stderr)?.[1];
        reject(new Error(code??'LOCAL_STAGE_DATABASE_FAILURE'));
      }else resolve(stdout.trim());
    });
    child.stdin.on('error',()=>{});
    child.stdin.end(input);
  });
}
const inspect=await run(['inspect','--format','{{index .Config.Labels "scholaverum.family.local-stage"}} {{.HostConfig.NetworkMode}} {{.HostConfig.AutoRemove}} {{len .HostConfig.PortBindings}}',container]);
assert.equal(inspect,nonce+' none true 0','container must be offline, disposable and unexposed');
const pg=['exec','-i',container,'psql','-X','-qAt','-v','ON_ERROR_STOP=1','-h','/var/run/postgresql','-U','postgres','-d','family_stage'];
assert.equal(await run(pg,"SELECT current_database()||':'||nonce FROM scholaverum_stage_meta.marker;\n"),'family_stage:'+nonce);
async function query(sql,args){
  const result=await run(pg,buildStageQuery(sql,args));
  return {rows:[{result:JSON.parse(result)}]};
}
const accountDb=createFamilyPgAdapter(query),billingDb=createFamilyBillingPgAdapter(query);

const user=n=>({id:'00000000-0000-4000-8000-'+String(n).padStart(12,'0'),email:'stage-'+n+'@example.test',emailVerified:true});
const tokens=new Map(Array.from({length:10},(_,i)=>[randomBytes(24).toString('hex'),user(i+1)]));
const actors=new Map([...tokens].map(([token,actor])=>[actor.id,token]));
const secret=randomBytes(32).toString('hex'),delivered=new Map();
const authenticate=async req=>tokens.get(req.headers.get('authorization')?.replace(/^Bearer /,''))??null;
const allowOrigin=async req=>req.headers.get('origin')===stage;
const rateLimit=async()=>true; // synthetic-only fixture; never production auth or rate limits
const purchaseEligible=async actor=>actor.id===user(1).id||actor.id===user(9).id;
const deliverInvite=async data=>{
  if(![...tokens.values()].some(u=>u.email===data.recipientEmail))return false;
  delivered.set(data.recipientEmail,data.token);return true; // no actual email or notification
};
const catalogPrices=new Map(),catalogProducts=new Map(),txns=new Map(),subs=new Map(),adjustments=new Map();
for(const plan of Object.keys(prices)){
  const priceId=prices[plan],productId=products[plan];
  catalogPrices.set(priceId,{id:priceId,product_id:productId,status:'active',type:'standard',quantity:{minimum:1,maximum:1},unit_price_overrides:[],trial_period:null,billing_cycle:{interval:'month',frequency:1},unit_price:{currency_code:'USD',amount:String(FAMILY_PRICE_CENTS[plan])}});
  catalogProducts.set(productId,{id:productId,name:plan==='family'?'SCHOLAVERUM Family':'SCHOLAVERUM Family+',type:'standard',status:'active',tax_category:'saas'});
}
for(const plan of Object.keys(individual)){
  catalogPrices.set(individual[plan],{id:individual[plan],product_id:individualProducts[plan]});
  catalogProducts.set(individualProducts[plan],{id:individualProducts[plan],name:plan==='plus'?'SCHOLAVERUM Plus':'SCHOLAVERUM PRO'});
}
let counter=0,providerCreates=0;
const id=prefix=>prefix+'_'+String(++counter).padStart(26,'0');
const provider={environment:'sandbox',getPrice:async k=>catalogPrices.get(k),getProduct:async k=>catalogProducts.get(k),getTransaction:async k=>txns.get(k),getSubscription:async k=>subs.get(k),getAdjustment:async k=>adjustments.get(k),
  async createTransaction(input){
    providerCreates++;
    const txn={id:id('txn'),status:'ready',...structuredClone(input)};
    txns.set(txn.id,txn);return txn;
  }
};
const handle=await createConfiguredFamilySandboxHttp({enabled:true,stagingOrigin:stage,productionOrigins:[production],accountConfig:{db:accountDb,authenticate,allowOrigin,rateLimit,purchaseEligible,deliverInvite,learningEnabled:true},billingConfig:{db:billingDb,authenticate,allowOrigin,rateLimit,purchaseEligible,environment:'sandbox',provider,legacyPriceIds:Object.values(individual),webhookSecret:secret}});
async function call(path,n,body,origin=stage){
  const headers={Origin:origin,...(body?{'Content-Type':'application/json'}:{}),...(n?{Authorization:'Bearer '+actors.get(user(n).id)}:{})};
  const response=await handle(new Request(stage+'/api/family/sandbox/'+path,{method:body?'POST':'GET',headers,body:body?JSON.stringify(body):undefined}));
  return {status:response.status,body:await response.json()};
}
async function command(n,action,payload,expected=200){
  const r=await call('account',n,{action,payload});
  assert.equal(r.status,expected,action+': '+r.body.code);return r.body;
}
async function status(n,phase){
  const r=await call('checkout',n);
  assert.equal(r.status,200,'purchase status');assert.equal(r.body.purchase.phase,phase);return r.body.purchase;
}
async function event(type,entityId,eventId=id('evt'),valid=true){
  const ts=Math.floor(Date.now()/1000),raw=JSON.stringify({event_id:eventId,occurred_at:new Date().toISOString(),event_type:type,data:{id:entityId}});
  const sig='ts='+ts+';h1='+(valid?createHmac('sha256',secret).update(ts+':').update(raw).digest('hex'):'0'.repeat(64));
  const r=await handle(new Request(stage+'/api/family/sandbox/webhook',{method:'POST',headers:{'Content-Type':'application/json','Paddle-Signature':sig},body:raw}));
  return {status:r.status,body:await r.json()};
}
function complete(txnId,plan){
  const txn=txns.get(txnId),now=Date.now(),period={starts_at:new Date(now-60000).toISOString(),ends_at:new Date(now+29*86400000).toISOString()},amount=String(FAMILY_PRICE_CENTS[plan]),subscriptionId=id('sub'),customerId=id('ctm');
  Object.assign(txn,{status:'completed',subscription_id:subscriptionId,customer_id:customerId,billing_period:period,details:{totals:{subtotal:amount,discount:'0',credit:'0',credit_to_balance:'0',currency_code:'USD',grand_total:amount,total:amount,balance:'0'}}});
  subs.set(subscriptionId,{id:subscriptionId,customer_id:customerId,status:'active',currency_code:'USD',collection_mode:'automatic',items:txn.items,current_billing_period:period,updated_at:new Date(now).toISOString()});
  return subscriptionId;
}
async function buy(n,plan){
  await status(n,'available');
  await command(n,'create_family',{householdAccepted:true},403);
  assert.equal((await call('checkout',n,{plan,householdAccepted:false})).status,400);
  assert.equal((await call('checkout',n,{plan,householdAccepted:true},production)).status,403);
  const initial=providerCreates,checkout=await call('checkout',n,{plan,householdAccepted:true,priceId:individual.pro,amount:1});
  assert.equal(checkout.status,200,checkout.body.code);
  const txn=checkout.body.transactionId;
  assert.equal(txns.get(txn).items[0].price_id,prices[plan]);
  assert.equal((await call('checkout',n,{plan,householdAccepted:true})).body.transactionId,txn);
  assert.equal(providerCreates,initial+1,'retry must not create a duplicate');
  await status(n,'resume');
  await command(n,'create_family',{householdAccepted:true},403);
  const sub=complete(txn,plan),evt=id('evt');
  assert.equal((await event('transaction.completed',txn,evt,false)).status,401);
  await status(n,'resume');
  const paid=await event('transaction.completed',txn,evt);
  assert.equal(paid.status,200,paid.body.code);assert.equal(paid.body.outcome,'applied');
  assert.equal((await event('transaction.completed',txn,evt)).body.outcome,'duplicate');
  await status(n,'setup_ready');
  await command(n,'create_family',{householdAccepted:true});
  await status(n,'active');
  return {txn,sub};
}
assert.equal((await call('account',null)).status,401);
const family=await buy(1,'family');
const plus=await buy(9,'family_plus');
const shareTitle="Family's plan 🌱",shareBody="Quoted text\n\\! harmless fixture text";
await command(1,'add_space_item',{kind:'note',title:shareTitle,body:shareBody,confirmedShare:true});
assert.equal((await call('account',9)).body.dashboard.space.length,0,'other household cannot see shared note');
for(const n of [2,3,4,5]){
  await command(1,'invite_member',{email:user(n).email});
  const token=delivered.get(user(n).email);assert.ok(token);
  if(n===2)await command(6,'accept_invite',{token,householdAccepted:true},400);
  await command(n,'accept_invite',{token,householdAccepted:true});
  await status(n,'member');
}
const ownerDashboard=(await call('account',1)).body.dashboard,memberDashboard=(await call('account',2)).body.dashboard;
assert.equal(ownerDashboard.occupiedSeats,5);assert.equal(memberDashboard.occupiedSeats,5);
assert.equal(memberDashboard.role,'member');assert.equal(memberDashboard.space[0].body,shareBody);
assert.ok(!Object.hasOwn(memberDashboard,'memberIds')&&!Object.hasOwn(memberDashboard,'pendingInvites')&&!Object.hasOwn(memberDashboard,'groupId'));
await command(1,'invite_member',{email:user(6).email},409);
await command(2,'remove_member',{memberId:user(3).id},403);
await command(1,'remove_member',{memberId:user(5).id});
assert.equal((await call('account',5)).body.dashboard,null);
await command(1,'invite_member',{email:user(6).email});
await command(6,'accept_invite',{token:delivered.get(user(6).email),householdAccepted:true});
assert.equal((await call('account',1)).body.dashboard.replacementsRemaining,1);
assert.equal((await call('account',1)).body.dashboard.occupiedSeats,5);
const cancel=subs.get(plus.sub);cancel.status='canceled';cancel.updated_at=new Date(Date.now()+1000).toISOString();
assert.equal((await event('subscription.canceled',plus.sub)).body.outcome,'applied');
await status(9,'review');assert.equal((await call('account',9)).body.dashboard.active,false);
const adjustment={id:id('adj'),action:'refund',status:'approved',transaction_id:family.txn,subscription_id:family.sub};adjustments.set(adjustment.id,adjustment);
assert.equal((await event('adjustment.created',adjustment.id)).body.outcome,'held');
await status(1,'review');
const revoked=(await call('account',2)).body.dashboard;
assert.equal(revoked.active,false);assert.deepEqual(revoked.space,[]);
assert.equal((await event('transaction.completed',family.txn)).body.outcome,'held','refund cannot be bypassed by payment replay');
assert.equal((await call('account',1)).body.dashboard.active,false);
console.log('PASS isolated Family local staging: HTTP + bound SQL + synthetic payment, proof, replay, five seats, cross-household privacy, replacement, cancellation and refund hold.');
