import test from 'node:test';
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {createFamilyBilling,createFamilyBillingPgAdapter,verifyFamilyPaddleSignature} from '../scholark-family-billing.mjs';
const ID=(prefix,letter='a')=>prefix+'_'+letter.repeat(26);
const OWNER='00000000-0000-4000-8000-000000000024';
const INTENT='00000000-0000-4000-8000-000000000025';
const NOW=Date.parse('2026-12-18T12:00:00Z'),SECRET='synthetic-test-secret';
const PRICE=ID('pri'),PLUS=ID('pri','b'),LEGACY=ID('pri','c'),TX=ID('txn'),SUB=ID('sub'),CUSTOMER=ID('ctm'),ADJ=ID('adj');
const P={starts_at:'2026-12-18T12:00:00Z',ends_at:'2027-01-18T12:00:00Z'};
const custom_data={scholaverum_family_intent_id:INTENT,scholaverum_purchase_type:'family'};
const items=[{price:{id:PRICE},quantity:1}];
const makeTxn=()=>({id:TX,status:'completed',items,collection_mode:'automatic',currency_code:'USD',custom_data,subscription_id:SUB,customer_id:CUSTOMER,billing_period:P,details:{totals:{subtotal:'3999',discount:'0',credit:'0',credit_to_balance:'0',currency_code:'USD',grand_total:'3999',balance:'0',total:'3999'}}});
const makeSub=()=>({id:SUB,customer_id:CUSTOMER,status:'active',currency_code:'USD',collection_mode:'automatic',items,current_billing_period:P,updated_at:'2026-12-18T12:00:00Z'});
function signature(raw,now=NOW){const ts=Math.floor(now/1000);return 'ts='+ts+';h1='+createHmac('sha256',SECRET).update(ts+':').update(raw).digest('hex');}
function event(type='transaction.completed',id=TX,extra={}){
  // Forged claims inside a valid event must not drive the financial decision.
  const raw=Buffer.from(JSON.stringify({event_id:ID('evt'),occurred_at:new Date(NOW).toISOString(),event_type:type,data:{id,status:'completed',customer_id:'wrong',...extra}}));
  return [raw,signature(raw),NOW];
}
function fixture(){
  const calls=[],providerCalls=[];
  const state={txn:makeTxn(),sub:makeSub(),adj:{id:ADJ,action:'refund',status:'approved',transaction_id:TX,subscription_id:SUB},intent:{id:INTENT,ownerId:OWNER,plan:'family',priceId:PRICE,amountCents:3999},binding:null,created:null,priceOverride:{},eligible:true,auth:true,origin:true,rate:true,failCreate:false};
  const config={enabled:true,environment:'sandbox',priceIds:{family:PRICE,family_plus:PLUS},legacyPriceIds:[LEGACY],webhookSecret:SECRET,
    authenticate:async()=>state.auth?{id:OWNER,emailVerified:true}:null,allowOrigin:async()=>state.origin,rateLimit:async()=>state.rate,purchaseEligible:async()=>state.eligible,
    provider:{environment:'sandbox',getPrice:async id=>{providerCalls.push('price');return {id,type:'standard',unit_price_overrides:[],quantity:{minimum:1,maximum:1},status:'active',billing_cycle:{interval:'month',frequency:1},trial_period:null,unit_price:{currency_code:'USD',amount:id===PRICE?'3999':'5499'},...state.priceOverride};},
      createTransaction:async data=>{providerCalls.push('create');assert.equal(Object.hasOwn(data.custom_data,'scholark_user_id'),false);if(state.failCreate)throw Error('secret');return {id:TX,status:'ready',items:data.items,collection_mode:'automatic',currency_code:'USD',custom_data:data.custom_data};},
      getTransaction:async()=>{providerCalls.push('txn');return state.txn;},getSubscription:async()=>{providerCalls.push('sub');return state.sub;},getAdjustment:async()=>{providerCalls.push('adj');return state.adj;}},
    db:{call:async(name,args)=>{calls.push([name,args]);switch(name){
      case 'new_checkout_intent':return state.created??{id:INTENT,created:true};
      case 'bind_checkout_transaction':return true;
      case 'lookup_billing_binding':return state.binding;
      case 'lookup_checkout_intent':return state.intent;
      case 'apply_paid_period':return 'applied';
      case 'apply_subscription_state':return 'unpaid';
      case 'hold_billing_adjustment':return 'held';
      default:throw Error('unexpected DB command');
    }}}};
  return {state,calls,providerCalls,config,api:createFamilyBilling(config)};
}
const req=(plan='family')=>({method:'POST',body:{plan,householdAccepted:true,ownerId:'forged',amount:1}});
test('disabled and non-sandbox modes cannot call provider or DB; SKU collisions fail closed',async()=>{
  const f=fixture(),off=createFamilyBilling({...f.config,enabled:false});
  assert.equal((await off.checkout(req())).http,404);assert.equal((await off.webhook(...event())).http,404);
  assert.deepEqual(f.providerCalls,[]);assert.deepEqual(f.calls,[]);
  for(const cfg of [{environment:'production'},{provider:{...f.config.provider,environment:'live'}},{legacyPriceIds:[PRICE]},{legacyPriceIds:[]},{priceIds:{family:PRICE,family_plus:PRICE}}])assert.throws(()=>createFamilyBilling({...f.config,...cfg}));
});
test('raw signature, constant-time digest and timestamp checks precede any provider access',async()=>{
  const f=fixture(),[raw,sig]=event();
  assert.equal(verifyFamilyPaddleSignature(raw,sig,SECRET,NOW),true);
  assert.equal(verifyFamilyPaddleSignature(raw,sig+';h1='+('0'.repeat(64)),SECRET,NOW),true);
  for(const [r,s,n] of [[Buffer.concat([raw,Buffer.from(' ')]),sig,NOW],[raw,sig,NOW+61000],[raw,sig,NOW-61000],[raw,sig+';ts=1',NOW],[raw,'h1=0',NOW],['a',sig,NOW]])assert.equal((await f.api.webhook(r,s,n)).http,401);
  assert.deepEqual(f.providerCalls,[]);assert.deepEqual(f.calls,[]);
});
test('checkout uses trusted identity, full catalog price, and private server intent; Family+ uses $54.99',async()=>{
  for(const [plan,price,amount] of [['family',PRICE,3999],['family_plus',PLUS,5499]]){
    const f=fixture(),result=await f.api.checkout(req(plan));
    assert.deepEqual(result.body,{ok:true,code:'FAMILY_SANDBOX_CHECKOUT',transactionId:TX});
    assert.deepEqual(f.calls[0],['new_checkout_intent',[OWNER,plan,price,amount,true]]);
    assert.deepEqual(f.calls[1],['bind_checkout_transaction',[OWNER,INTENT,TX]]);
  }
});
test('checkout denied before calling the provider on failed origin/auth/rate/eligibility',async()=>{
  for(const key of ['origin','auth','rate','eligible']){
    const f=fixture();f.state[key]=false;assert.ok((await f.api.checkout(req())).http>=400);
    assert.deepEqual(f.providerCalls,[]);assert.deepEqual(f.calls,[]);
  }
  const f=fixture();assert.equal((await f.api.checkout(req('pro'))).http,400);
  assert.equal((await f.api.checkout({method:'POST',body:{plan:'family'}})).http,400);
  assert.equal((await f.api.checkout({method:'GET'})).http,405);
});
test('price mismatch, trial, wrong interval or currency blocks checkout',async()=>{
  for(const override of [{status:'archived'},{type:'custom'},{quantity:{minimum:1,maximum:5}},{unit_price_overrides:[{country_codes:['SR'],unit_price:{amount:'1',currency_code:'USD'}}]},{trial_period:{interval:'day',frequency:7}},{billing_cycle:{interval:'year',frequency:1}},{unit_price:{currency_code:'EUR',amount:'3999'}},{unit_price:{currency_code:'USD',amount:'1999'}}]){
    const f=fixture();f.state.priceOverride=override;assert.equal((await f.api.checkout(req())).http,503);assert.deepEqual(f.calls,[]);assert.deepEqual(f.providerCalls,['price']);
  }
});
test('uncertain create is never retried; a bound ready transaction may safely be returned',async()=>{
  const f=fixture();f.state.failCreate=true;
  assert.equal((await f.api.checkout(req())).http,503);f.state.created={id:INTENT,created:false};
  assert.equal((await f.api.checkout(req())).http,409);
  assert.equal(f.providerCalls.filter(c=>c==='create').length,1);
  f.state.created.transactionId=TX;f.state.txn={...makeTxn(),status:'ready'};
  assert.equal((await f.api.checkout(req())).body.transactionId,TX);
  f.state.txn={...f.state.txn,status:'completed'};assert.equal((await f.api.checkout(req())).http,503);
});
test('only a provider-proven paid period grants family entitlement; renewal uses existing owner binding',async()=>{
  const f=fixture();assert.equal((await f.api.webhook(...event())).body.outcome,'applied');
  const proof=f.calls.find(([n])=>n==='apply_paid_period');
  assert.deepEqual(proof[1],[ID('evt'),new Date(NOW).toISOString(),INTENT,TX,SUB,CUSTOMER,PRICE,'family',3999,P.starts_at,P.ends_at,f.state.sub.updated_at]);
  f.state.intent=null;f.state.binding={intentId:INTENT,priceId:PRICE,plan:'family',customerId:CUSTOMER};
  assert.equal((await f.api.webhook(...event())).body.outcome,'applied');
});
test('reject partial, unpaid, wrong quantity, mismatched period or unbound purchase without granting',async()=>{
  for(const mutate of [
    f=>f.state.txn.status='paid',f=>f.state.txn.details.totals.balance='1',
    f=>f.state.txn.details.totals.discount='1',f=>f.state.txn.details.totals.credit='3999',f=>f.state.txn.details.totals.credit_to_balance='3999',f=>f.state.txn.details.totals.grand_total='0',f=>f.state.txn.details.totals.currency_code='EUR',f=>f.state.txn.details.totals.subtotal='3998',
    f=>f.state.txn.items=[{price:{id:PRICE},quantity:2}],f=>f.state.txn.currency_code='EUR',
    f=>f.state.sub.current_billing_period={...P,ends_at:'2027-02-18T12:00:00Z'},
    f=>f.state.sub.status='past_due',f=>f.state.sub.customer_id=ID('ctm','z'),
    f=>f.state.intent=null,f=>f.state.txn.custom_data={scholaverum_family_intent_id:OWNER},
    f=>{f.state.binding={intentId:INTENT,priceId:PRICE,plan:'family',customerId:ID('ctm','z')};}
  ]){const f=fixture();mutate(f);assert.equal((await f.api.webhook(...event())).http,503);assert.equal(f.calls.some(([n])=>n==='apply_paid_period'),false);}
  const f=fixture();f.state.intent=null;f.state.txn.items=[{price:{id:LEGACY},quantity:1}];
  assert.equal((await f.api.webhook(...event())).body.outcome,'ignored');
});
test('subscription-only events never grant access; mismatched SKU produces state hold input',async()=>{
  const f=fixture();assert.equal((await f.api.webhook(...event('subscription.created',SUB))).body.outcome,'unbound');
  f.state.binding={intentId:INTENT,priceId:PRICE,plan:'family',customerId:CUSTOMER};
  assert.equal((await f.api.webhook(...event('subscription.updated',SUB))).body.outcome,'unpaid');
  f.state.sub.items=[{price:{id:LEGACY},quantity:1}];
  await f.api.webhook(...event('subscription.updated',SUB));
  assert.deepEqual(f.calls.at(-1)[1].slice(-2),[null,null]);assert.equal(f.calls.some(([n])=>n==='apply_paid_period'),false);
});
test('approved refund/dispute routes to hold, not grant; pending or reversed adjustments do not clear holds',async()=>{
  const f=fixture();assert.equal((await f.api.webhook(...event('adjustment.created',ADJ))).body.outcome,'held');
  assert.deepEqual(f.calls.at(-1),['hold_billing_adjustment',[ID('evt'),new Date(NOW).toISOString(),ADJ,TX,SUB,'refund']]);
  f.state.adj.status='pending_approval';assert.equal((await f.api.webhook(...event('adjustment.updated',ADJ))).body.outcome,'ignored');
  f.state.adj.status='approved';f.state.adj.action='chargeback_reverse';assert.equal((await f.api.webhook(...event('adjustment.updated',ADJ))).body.outcome,'ignored');
  f.state.adj.action='chargeback';assert.equal((await f.api.webhook(...event('adjustment.updated',ADJ))).body.outcome,'held');
  assert.equal(f.calls.some(([n])=>n==='apply_paid_period'),false);
});
test('database adapter only calls allowlisted parameterized functions',async()=>{
  const args=[];const db=createFamilyBillingPgAdapter(async(sql,p)=>{args.push([sql,p]);return {rows:[{result:'held'}]};});
  assert.equal(await db.call('hold_billing_adjustment',[1,2,3,4,5,6]),'held');
  assert.match(args[0][0],/\$6::text/);
  await assert.rejects(db.call('SELECT * FROM auth.users',[]));
});
