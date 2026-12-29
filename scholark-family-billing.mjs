// Isolated SANDBOX contract. No routes, real keys, provider client, or production
// configuration are provided here. The trusted caller must isolate family events
// from legacy individual billing and bind authentication, origin and rate guards.
import { createHmac, timingSafeEqual } from 'node:crypto';

export const FAMILY_PRICE_CENTS=Object.freeze({family:3999,family_plus:5499});
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const isId=(v,p)=>typeof v==='string' && new RegExp('^'+p+'_[a-z0-9]{26}$').test(v);
const time=v=>typeof v==='string'&&/^\d{4}-\d\d-\d\dT/.test(v)?Date.parse(v):NaN;
const stamp=v=>Number.isFinite(time(v));
const period=p=>stamp(p?.starts_at)&&stamp(p?.ends_at)&&time(p.ends_at)>time(p.starts_at)&&time(p.ends_at)-time(p.starts_at)<=32*86400000;
const samePeriod=(a,b)=>period(a)&&period(b)&&time(a.starts_at)===time(b.starts_at)&&time(a.ends_at)===time(b.ends_at);
const validUuid=v=>typeof v==='string'&&UUID.test(v);
const safe=(http,code,extra={})=>({http,body:{ok:http<400,code,...extra}});
const fail=()=>{throw new Error('FAMILY_PAYMENT_RECONCILIATION_REQUIRED');};
const SUB_EVENTS=new Set(['subscription.created','subscription.updated','subscription.activated','subscription.canceled','subscription.paused','subscription.resumed','subscription.past_due','subscription.trialing']);
const ADJ_EVENTS=new Set(['adjustment.created','adjustment.updated']);
const HOLD_ACTIONS=new Set(['refund','chargeback','chargeback_warning','credit']);
const STATES=new Set(['active','past_due','paused','canceled','trialing','inactive']);

export function verifyFamilyPaddleSignature(raw,header,secret,now=Date.now()){
  if(!Buffer.isBuffer(raw)||raw.length===0||raw.length>1024*1024||typeof header!=='string'||header.length>1024||typeof secret!=='string'||!secret||!Number.isFinite(now))return false;
  const parts=header.split(';').map(v=>v.trim());
  const ts=parts.filter(v=>/^ts=\d{1,12}$/.test(v));
  const signatures=parts.filter(v=>/^h1=[a-f0-9]{64}$/i.test(v));
  if(ts.length!==1||signatures.length<1||parts.length!==1+signatures.length)return false;
  const timestamp=ts[0].slice(3);
  if(Math.abs(now/1000-Number(timestamp))>60)return false;
  const expected=createHmac('sha256',secret).update(timestamp+':').update(raw).digest();
  return signatures.some(v=>timingSafeEqual(expected,Buffer.from(v.slice(3),'hex')));
}

const SQL=Object.freeze({
  read_purchase_status:'SELECT scholaverum_family.read_purchase_status($1::uuid) AS result',
  new_checkout_intent:'SELECT scholaverum_family.new_checkout_intent($1::uuid,$2::text,$3::text,$4::int,$5::boolean) AS result',
  bind_checkout_transaction:'SELECT scholaverum_family.bind_checkout_transaction($1::uuid,$2::uuid,$3::text) AS result',
  lookup_billing_binding:'SELECT scholaverum_family.lookup_billing_binding($1::text) AS result',
  lookup_checkout_intent:'SELECT scholaverum_family.lookup_checkout_intent($1::text) AS result',
  apply_paid_period:'SELECT scholaverum_family.apply_paid_period($1::text,$2::timestamptz,$3::uuid,$4::text,$5::text,$6::text,$7::text,$8::text,$9::int,$10::timestamptz,$11::timestamptz,$12::timestamptz) AS result',
  apply_subscription_state:'SELECT scholaverum_family.apply_subscription_state($1::text,$2::timestamptz,$3::text,$4::text,$5::text,$6::timestamptz,$7::text,$8::text) AS result',
  hold_billing_adjustment:'SELECT scholaverum_family.hold_billing_adjustment($1::text,$2::timestamptz,$3::text,$4::text,$5::text,$6::text) AS result'
});
export function createFamilyBillingPgAdapter(query){
  if(typeof query!=='function')throw new TypeError('private query required');
  return Object.freeze({async call(name,args){
    if(!Object.hasOwn(SQL,name)||!Array.isArray(args))throw new TypeError('unknown family billing command');
    const result=await query(SQL[name],args);
    if(result?.rows?.length!==1||!Object.hasOwn(result.rows[0],'result'))fail();
    return result.rows[0].result;
  }});
}

// Shared, strict catalog predicate, used by both checkout proof verification and
// read-only staging preflight. No currency/quantity/price override is accepted.
export function verifiedFamilyCatalogPrice(price,plan,expectedId){
  return Object.hasOwn(FAMILY_PRICE_CENTS,plan)&&isId(expectedId,'pri')&&price?.id===expectedId&&price.status==='active'&&price.type==='standard'&&
    Array.isArray(price.unit_price_overrides)&&price.unit_price_overrides.length===0&&price.quantity?.minimum===1&&price.quantity?.maximum===1&&
    price.billing_cycle?.interval==='month'&&price.billing_cycle?.frequency===1&&price.trial_period===null&&
    price.unit_price?.currency_code==='USD'&&price.unit_price?.amount===String(FAMILY_PRICE_CENTS[plan]);
}

export function createFamilyBilling({enabled=false,environment,priceIds,legacyPriceIds,webhookSecret,provider,db,authenticate,allowOrigin,rateLimit,purchaseEligible}={}){
  if(enabled!==true)return Object.freeze({status:async()=>safe(404,'FAMILY_NOT_AVAILABLE'),checkout:async()=>safe(404,'FAMILY_NOT_AVAILABLE'),webhook:async()=>safe(404,'FAMILY_NOT_AVAILABLE')});
  if(environment!=='sandbox'||provider?.environment!=='sandbox'||!isId(priceIds?.family,'pri')||!isId(priceIds?.family_plus,'pri')||priceIds.family===priceIds.family_plus||
     !Array.isArray(legacyPriceIds)||legacyPriceIds.length<1||!legacyPriceIds.every(id=>isId(id,'pri'))||legacyPriceIds.some(id=>[priceIds.family,priceIds.family_plus].includes(id))||
     typeof webhookSecret!=='string'||!webhookSecret||
     [provider?.getPrice,provider?.createTransaction,provider?.getTransaction,provider?.getSubscription,provider?.getAdjustment,db?.call,authenticate,allowOrigin,rateLimit,purchaseEligible].some(fn=>typeof fn!=='function'))throw new TypeError('isolated sandbox billing dependencies required');
  const ids=Object.freeze({...priceIds});
  const planFor=id=>id===ids.family?'family':id===ids.family_plus?'family_plus':null;
  const call=(name,...args)=>db.call(name,args);
  const priceOf=item=>item?.price?.id??item?.price_id;
  const singleItemPrice=entity=>Array.isArray(entity?.items)&&entity.items.length===1&&entity.items[0]?.quantity===1?priceOf(entity.items[0]):null;
  const potentialFamily=entity=>Array.isArray(entity?.items)&&entity.items.some(i=>planFor(priceOf(i)));
  async function catalog(plan){
    const price=await provider.getPrice(ids[plan]);
    if(!verifiedFamilyCatalogPrice(price,plan,ids[plan]))fail();
    return price.id;
  }
  const checkoutMatches=(txn,id,intent,plan)=>txn?.id===id&&singleItemPrice(txn)===ids[plan]&&txn.collection_mode==='automatic'&&
     txn.currency_code==='USD'&&txn.custom_data?.scholaverum_family_intent_id===intent&&txn.custom_data?.scholaverum_purchase_type==='family'&&
     !Object.hasOwn(txn.custom_data,'scholark_user_id')&&['draft','ready'].includes(txn.status);
  async function status(request){
    try{
      if(request?.method!=='GET')return safe(405,'METHOD_NOT_ALLOWED');
      const actor=await authenticate(request);
      if(!validUuid(actor?.id)||actor.emailVerified!==true)return safe(401,'AUTH_REQUIRED');
      if(await rateLimit(actor.id,'family-purchase-status')!==true)return safe(429,'RATE_LIMITED');
      const result=await call('read_purchase_status',actor.id);
      if(!['available','member','unavailable','pending','resume','setup_ready','active','review'].includes(result?.phase))fail();
      const phase=(['available','resume'].includes(result.phase)&&await purchaseEligible(actor)!==true)?'unavailable':result.phase;
      const view={phase};
      if(['pending','resume','setup_ready','active','review'].includes(phase)){
        if(!Object.hasOwn(FAMILY_PRICE_CENTS,result.plan))fail();
        view.plan=result.plan;
      }
      if(['setup_ready','active'].includes(phase)){
        if(!stamp(result.periodEnd))fail();
        view.periodEnd=result.periodEnd;
      }
      return safe(200,'FAMILY_PURCHASE_STATUS',{purchase:view});
    }catch{return safe(503,'FAMILY_PAYMENT_RECONCILIATION_REQUIRED');}
  }
  async function checkout(request){
    try{
      if(request?.method!=='POST')return safe(405,'METHOD_NOT_ALLOWED');
      if(await allowOrigin(request)!==true)return safe(403,'CROSS_ORIGIN_BLOCKED');
      const actor=await authenticate(request);
      if(!validUuid(actor?.id)||actor.emailVerified!==true)return safe(401,'AUTH_REQUIRED');
      if(await rateLimit(actor.id,'family-checkout')!==true)return safe(429,'RATE_LIMITED');
      const plan=request.body?.plan;
      if(!Object.hasOwn(FAMILY_PRICE_CENTS,plan)||request.body?.householdAccepted!==true)return safe(400,'FAMILY_CHECKOUT_INVALID');
      if(await purchaseEligible(actor)!==true)return safe(409,'FAMILY_CHECKOUT_DENIED');
      const price=await catalog(plan);
      const intent=await call('new_checkout_intent',actor.id,plan,price,FAMILY_PRICE_CENTS[plan],true);
      if(!validUuid(intent?.id)||typeof intent.created!=='boolean')fail();
      if(!intent.created){
        if(!isId(intent.transactionId,'txn'))return safe(409,'FAMILY_CHECKOUT_PENDING');
        if(!checkoutMatches(await provider.getTransaction(intent.transactionId),intent.transactionId,intent.id,plan))fail();
        return safe(200,'FAMILY_SANDBOX_CHECKOUT',{transactionId:intent.transactionId});
      }
      // Never retransmit an uncertain provider creation. A DB intent remains pending
      // until a trusted operator reconciles it. No owner identity or legacy custom-data key.
      const txn=await provider.createTransaction({items:[{price_id:price,quantity:1}],collection_mode:'automatic',currency_code:'USD',custom_data:{scholaverum_family_intent_id:intent.id,scholaverum_purchase_type:'family'}});
      if(!isId(txn?.id,'txn')||!checkoutMatches(txn,txn.id,intent.id,plan))fail();
      if(await call('bind_checkout_transaction',actor.id,intent.id,txn.id)!==true)fail();
      return safe(200,'FAMILY_SANDBOX_CHECKOUT',{transactionId:txn.id});
    }catch{return safe(503,'FAMILY_CHECKOUT_RECONCILIATION_REQUIRED');}
  }
  async function verifiedTransaction(id){
    const txn=await provider.getTransaction(id);
    if(txn?.id!==id)fail();
    return txn;
  }
  async function bindingFor(subId){
    if(!isId(subId,'sub'))return null;
    return await call('lookup_billing_binding',subId);
  }
  async function paid(event,txn){
    const binding=await bindingFor(txn.subscription_id);
    const intent=await call('lookup_checkout_intent',txn.id);
    if(!binding&&!intent&&!potentialFamily(txn))return 'ignored';
    const price=singleItemPrice(txn),plan=planFor(price);
    if(!plan||!isId(txn.subscription_id,'sub')||!isId(txn.customer_id,'ctm')||txn.status!=='completed'||txn.collection_mode!=='automatic'||txn.currency_code!=='USD')fail();
    // Provider's authoritative completed status and totals, not browser-supplied
    // numbers, prove a full monthly payment. Discounts/custom prices are deferred.
    const totals=txn.details?.totals, amount=FAMILY_PRICE_CENTS[plan];
    if(totals?.subtotal!==String(amount)||totals?.discount!=='0'||totals?.credit!=='0'||totals?.credit_to_balance!=='0'||totals?.currency_code!=='USD'||totals?.grand_total!==totals?.total||totals?.balance!=='0'||typeof totals?.total!=='string'||!/^\d{1,12}$/.test(totals.total)||Number(totals.total)<amount)fail();
    if(binding){
      if(binding.priceId!==price||binding.plan!==plan||binding.customerId!==txn.customer_id||!validUuid(binding.intentId))fail();
      if(intent&&intent.id!==binding.intentId)fail();
    }else{
      if(!validUuid(intent?.id)||intent.plan!==plan||intent.priceId!==price||intent.amountCents!==amount||
         txn.custom_data?.scholaverum_family_intent_id!==intent.id||txn.custom_data?.scholaverum_purchase_type!=='family')fail();
    }
    const sub=await provider.getSubscription(txn.subscription_id);
    if(sub?.id!==txn.subscription_id||sub.customer_id!==txn.customer_id||sub.status!=='active'||sub.currency_code!=='USD'||
       sub.collection_mode!=='automatic'||singleItemPrice(sub)!==price||!stamp(sub.updated_at)||!samePeriod(txn.billing_period,sub.current_billing_period))fail();
    await catalog(plan);
    return await call('apply_paid_period',event.event_id,event.occurred_at,binding?.intentId??intent.id,txn.id,sub.id,sub.customer_id,price,plan,amount,txn.billing_period.starts_at,txn.billing_period.ends_at,sub.updated_at);
  }
  async function subscription(event,id){
    const binding=await bindingFor(id);
    if(!binding)return 'unbound';
    const sub=await provider.getSubscription(id);
    if(sub?.id!==id||sub.customer_id!==binding.customerId||!stamp(sub.updated_at)||!STATES.has(sub.status))fail();
    const price=singleItemPrice(sub);
    // Changed catalog, quantity, currency or collection mode becomes a review hold;
    // active-only events can never extend or grant access.
    let plan=planFor(price);
    if(sub.currency_code!=='USD'||sub.collection_mode!=='automatic')plan=null;
    return await call('apply_subscription_state',event.event_id,event.occurred_at,id,sub.customer_id,sub.status,sub.updated_at,plan?price:null,plan);
  }
  async function adjustment(event,id){
    const adj=await provider.getAdjustment(id);
    if(adj?.id!==id||!isId(adj.transaction_id,'txn'))fail();
    if(!HOLD_ACTIONS.has(adj.action)||adj.status!=='approved')return 'ignored';
    const txn=await verifiedTransaction(adj.transaction_id);
    const binding=await bindingFor(txn.subscription_id);
    const intent=await call('lookup_checkout_intent',txn.id);
    if(!binding&&!intent&&!potentialFamily(txn))return 'ignored';
    if(!isId(txn.subscription_id,'sub')||adj.subscription_id!==txn.subscription_id||(!binding&&!intent))fail();
    if(binding&&binding.customerId!==txn.customer_id)fail();
    if(!binding&&(intent.priceId!==singleItemPrice(txn)||txn.custom_data?.scholaverum_family_intent_id!==intent.id))fail();
    return await call('hold_billing_adjustment',event.event_id,event.occurred_at,id,txn.id,txn.subscription_id,adj.action);
  }
  async function webhook(raw,header,now=Date.now()){
    if(!verifyFamilyPaddleSignature(raw,header,webhookSecret,now))return safe(401,'INVALID_FAMILY_SIGNATURE');
    try{
      const event=JSON.parse(raw.toString('utf8'));
      if(!isId(event?.event_id,'evt')||!stamp(event.occurred_at))return safe(400,'INVALID_FAMILY_EVENT');
      const id=event.data?.id, type=event.event_type;
      let result;
      if(type==='transaction.completed'&&isId(id,'txn'))result=await paid(event,await verifiedTransaction(id));
      else if(SUB_EVENTS.has(type)&&isId(id,'sub'))result=await subscription(event,id);
      else if(ADJ_EVENTS.has(type)&&isId(id,'adj'))result=await adjustment(event,id);
      else if(type==='transaction.completed'||SUB_EVENTS.has(type)||ADJ_EVENTS.has(type))return safe(400,'INVALID_FAMILY_EVENT');
      else return safe(200,'FAMILY_EVENT_IGNORED');
      if(!['ignored','unbound','duplicate','applied','held','stale','unpaid'].includes(result))fail();
      return safe(200,'FAMILY_EVENT_PROCESSED',{outcome:result});
    }catch{return safe(503,'FAMILY_PAYMENT_RECONCILIATION_REQUIRED');}
  }
  return Object.freeze({status,checkout,webhook});
}
