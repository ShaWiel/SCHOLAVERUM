import test from 'node:test';
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {FAMILY_SANDBOX_PRICE_IDS as ids,INDIVIDUAL_SANDBOX_PRICE_IDS as individual,verifyFamilySandboxCatalog,createConfiguredFamilySandboxHttp} from '../scholark-family-sandbox-catalog.mjs';
import {createPaddleSandboxProvider} from '../scholark-family-paddle-sandbox.mjs';
const ID=(p,c='a')=>p+'_'+c.repeat(26);
const stage='https://family-stage.example.test',prod='https://production.example.test';
const plans=['family','family_plus'];
const owner='00000000-0000-4000-8000-000000000024',intent='00000000-0000-4000-8000-000000000025';
const individualProducts={plus:ID('pro','c'),pro:ID('pro','d')};
const individualNames={plus:'SCHOLAVERUM Plus',pro:'SCHOLAVERUM PRO'};
const productIds={family:ID('pro','a'),family_plus:ID('pro','b')};
const amount={family:'3999',family_plus:'5499'};
const names={family:'SCHOLAVERUM Family',family_plus:'SCHOLAVERUM Family+'};
const makePrice=plan=>({id:ids[plan],product_id:productIds[plan],status:'active',type:'standard',unit_price_overrides:[],quantity:{minimum:1,maximum:1},billing_cycle:{interval:'month',frequency:1},trial_period:null,unit_price:{amount:amount[plan],currency_code:'USD'}});
const makeProduct=plan=>({id:productIds[plan],name:names[plan],type:'standard',status:'active',tax_category:'saas'});
function fixture(){
  const calls=[],dbCalls=[];
  const state={prices:Object.fromEntries(plans.map(p=>[ids[p],makePrice(p)])),products:Object.fromEntries(plans.map(p=>[productIds[p],makeProduct(p)]))};
  for(const plan of Object.keys(individual)){
    state.prices[individual[plan]]={id:individual[plan],product_id:individualProducts[plan]};
    state.products[individualProducts[plan]]={id:individualProducts[plan],name:individualNames[plan]};
  }
  const provider={environment:'sandbox',async getPrice(id){calls.push(['getPrice',id]);return state.prices[id];},async getProduct(id){calls.push(['getProduct',id]);return state.products[id];},
    async createTransaction(body){calls.push(['createTransaction',body]);return {id:ID('txn'),status:'ready',items:body.items,collection_mode:'automatic',currency_code:'USD',custom_data:body.custom_data};},
    async getTransaction(){throw Error('not needed');},async getSubscription(){throw Error('not needed');},async getAdjustment(){throw Error('not needed');}};
  const db={async call(name,args){dbCalls.push([name,args]);if(name==='new_checkout_intent')return {id:intent,created:true};if(name==='bind_checkout_transaction')return true;throw Error('unexpected');}};
  const authenticate=async()=>({id:owner,email:'owner@example.test',emailVerified:true}),allowOrigin=async()=>true,rateLimit=async()=>true,purchaseEligible=async()=>true;
  const accountConfig={db,authenticate,allowOrigin,rateLimit,purchaseEligible,deliverInvite:async()=>true};
  const billingConfig={environment:'sandbox',legacyPriceIds:Object.values(individual),webhookSecret:'synthetic-test-only',provider,db,authenticate,allowOrigin,rateLimit,purchaseEligible};
  const config={enabled:true,stagingOrigin:stage,productionOrigins:[prod],accountConfig,billingConfig};
  return {config,state,calls,dbCalls,provider};
}
test('exact user-supplied price mapping is immutable and preflight verifies both distinct catalog products read-only',async()=>{
  assert.deepEqual(ids,{family:'pri_01ma5m0c2qzt000vhhxzffvqtq',family_plus:'pri_01ma742zds24a2psye13w8h4kz'});
  assert.deepEqual(individual,{plus:'pri_01kztpnmng8crxtnxkw9ec61gt',pro:'pri_01kztpraax49g4prj6h1cm265b'});
  assert.ok(Object.isFrozen(ids));assert.ok(Object.isFrozen(individual));
  const f=fixture(),checked=await verifyFamilySandboxCatalog({provider:f.provider});
  assert.deepEqual(f.calls,[['getPrice',ids.family],['getProduct',productIds.family],['getPrice',ids.family_plus],['getProduct',productIds.family_plus],['getPrice',individual.plus],['getProduct',individualProducts.plus],['getPrice',individual.pro],['getProduct',individualProducts.pro]]);
  assert.equal(checked.family.monthlyAmountCents,3999);
  assert.equal(checked.family_plus.monthlyAmountCents,5499);
  assert.deepEqual(checked.excludedIndividualPrices,Object.keys(individual).map(plan=>({priceId:individual[plan],productId:individualProducts[plan],productName:individualNames[plan]})));
  assert.ok(Object.isFrozen(checked.excludedIndividualPrices));
  assert.deepEqual(f.dbCalls,[]);
});
test('catalog preflight refuses wrong price, quantity, currency, trial, status, overrides, product name/type/status/category',async()=>{
  for(const change of [
    f=>{f.state.prices[ids.family].unit_price.amount='5499';},
    f=>{f.state.prices[ids.family_plus].quantity.maximum=999999;},
    f=>{f.state.prices[ids.family].unit_price.currency_code='EUR';},
    f=>{f.state.prices[ids.family].trial_period={interval:'day',frequency:7};},
    f=>{f.state.prices[ids.family].status='archived';},
    f=>{f.state.prices[ids.family].unit_price_overrides=[{}];},
    f=>{f.state.prices[ids.family_plus].product_id=productIds.family;},
    f=>{f.state.products[productIds.family].name='SCHOLAVERUM Plus';},
    f=>{f.state.products[productIds.family].type='custom';},
    f=>{f.state.products[productIds.family_plus].status='archived';},
    f=>{f.state.products[productIds.family].tax_category='standard';}
  ]){
    const f=fixture();change(f);await assert.rejects(verifyFamilySandboxCatalog({provider:f.provider}),{message:'FAMILY_SANDBOX_CATALOG_MISMATCH'});
    assert.ok(f.calls.every(([method])=>['getPrice','getProduct'].includes(method)));assert.deepEqual(f.dbCalls,[]);
  }
});
test('configuration cannot enable live, override mapped IDs, omit legacy SKUs or collide; disabled does no I/O',async()=>{
  const f=fixture();
  const off=await createConfiguredFamilySandboxHttp({...f.config,enabled:false});
  assert.equal((await off(new Request(stage+'/api/family/sandbox/account'))).status,404);
  for(const billingConfig of [
    {...f.config.billingConfig,environment:'live'},
    {...f.config.billingConfig,priceIds:{...ids}},
    {...f.config.billingConfig,legacyPriceIds:[ID('pri','c')]},
    {...f.config.billingConfig,legacyPriceIds:[ids.family,ID('pri','d')]},
    {...f.config.billingConfig,legacyPriceIds:[ID('pri','c'),ID('pri','d')]},
    {...f.config.billingConfig,legacyPriceIds:[individual.plus,individual.plus]},
    {...f.config.billingConfig,legacyPriceIds:[individual.plus,individual.pro,ids.family]},
    {...f.config.billingConfig,legacyPriceIds:[individual.plus,individual.pro,individual.pro]}
  ]) await assert.rejects(createConfiguredFamilySandboxHttp({...f.config,billingConfig}));
  await assert.rejects(createConfiguredFamilySandboxHttp({...f.config,stagingOrigin:prod}));
  assert.deepEqual(f.calls,[]);assert.deepEqual(f.dbCalls,[]);
});
test('preflight rejects missing, swapped, or overlapping individual catalog records',async()=>{
  for(const change of [
    f=>{delete f.state.prices[individual.plus];},
    f=>{f.state.prices[individual.pro].id=individual.plus;},
    f=>{f.state.prices[individual.plus].product_id=individualProducts.pro;},
    f=>{f.state.prices[individual.pro].product_id=productIds.family;},
    f=>{f.state.products[individualProducts.pro].name='SCHOLAVERUM Family+';},
    f=>{delete f.state.products[individualProducts.plus];}
  ]){
    const f=fixture();change(f);
    await assert.rejects(createConfiguredFamilySandboxHttp(f.config),{message:'FAMILY_SANDBOX_CATALOG_MISMATCH'});
    assert.ok(f.calls.every(([method])=>['getPrice','getProduct'].includes(method)));
    assert.deepEqual(f.dbCalls,[]);
  }
});
test('extra legacy SKUs remain supported but must resolve to non-Family products',async()=>{
  const f=fixture(),extra=ID('pri','e');
  f.config.billingConfig.legacyPriceIds.push(extra);
  f.state.prices[extra]={id:extra,product_id:individualProducts.pro};
  const catalog=await verifyFamilySandboxCatalog({provider:f.provider,legacyPriceIds:f.config.billingConfig.legacyPriceIds});
  assert.equal(catalog.excludedIndividualPrices.length,3);
  assert.equal(catalog.excludedIndividualPrices[2].priceId,extra);
  await createConfiguredFamilySandboxHttp(f.config);
  f.state.prices[extra].product_id=productIds.family_plus;
  await assert.rejects(createConfiguredFamilySandboxHttp(f.config),{message:'FAMILY_SANDBOX_CATALOG_MISMATCH'});
  assert.ok(f.calls.every(([method])=>['getPrice','getProduct'].includes(method)));
  assert.deepEqual(f.dbCalls,[]);
});
test('configured staging wrapper uses verified Family+ ID from server map, not caller-supplied price',async()=>{
  const f=fixture();const handle=await createConfiguredFamilySandboxHttp(f.config);
  const result=await handle(new Request(stage+'/api/family/sandbox/checkout',{method:'POST',headers:{Origin:stage,'Content-Type':'application/json'},body:JSON.stringify({plan:'family_plus',householdAccepted:true,priceId:ID('pri','z'),amount:1})}));
  assert.equal(result.status,200);
  const create=f.calls.find(([method])=>method==='createTransaction');
  assert.deepEqual(create[1].items,[{price_id:ids.family_plus,quantity:1}]);
  assert.deepEqual(f.dbCalls[0],['new_checkout_intent',[owner,'family_plus',ids.family_plus,5499,true]]);
});
test('known individual plans cannot launch Family checkout or activate a Family paid period',async()=>{
  const f=fixture();
  let txn;
  f.provider.getTransaction=async()=>txn;
  f.config.billingConfig.db.call=async(name,args)=>{
    f.dbCalls.push([name,args]);
    assert.ok(['lookup_billing_binding','lookup_checkout_intent'].includes(name));
    return null;
  };
  const handle=await createConfiguredFamilySandboxHttp(f.config);
  for(const plan of Object.keys(individual)){
    const invalid=await handle(new Request(stage+'/api/family/sandbox/checkout',{method:'POST',headers:{Origin:stage,'Content-Type':'application/json'},body:JSON.stringify({plan,householdAccepted:true})}));
    assert.equal(invalid.status,400);
    assert.deepEqual(f.dbCalls,[]);
    txn={id:ID('txn'),subscription_id:ID('sub'),items:[{price:{id:individual[plan]},quantity:1}]};
    const now=Date.now(),ts=Math.floor(now/1000),raw=JSON.stringify({event_id:ID('evt'),occurred_at:new Date(now).toISOString(),event_type:'transaction.completed',data:{id:txn.id}});
    const signature='ts='+ts+';h1='+createHmac('sha256',f.config.billingConfig.webhookSecret).update(ts+':').update(raw).digest('hex');
    const webhook=await handle(new Request(stage+'/api/family/sandbox/webhook',{method:'POST',headers:{'Content-Type':'application/json','Paddle-Signature':signature},body:raw}));
    assert.equal(webhook.status,200);
    assert.equal((await webhook.json()).outcome,'ignored');
    assert.deepEqual(f.dbCalls.map(([name])=>name),['lookup_billing_binding','lookup_checkout_intent']);
    f.dbCalls.length=0;
  }
  assert.ok(f.calls.every(([method])=>['getPrice','getProduct'].includes(method)));
});
test('sandbox provider reads product by bounded fixed ID path; no arbitrary URL',async()=>{
  const calls=[];
  const provider=createPaddleSandboxProvider({apiKey:'pdl_sdbx_apikey_'+'x'.repeat(45),fetchImpl:async(url,opt)=>{calls.push([url,opt.method]);return new Response(JSON.stringify({data:makeProduct('family')}),{headers:{'Content-Type':'application/json'}});}});
  assert.deepEqual(await provider.getProduct(productIds.family),makeProduct('family'));
  assert.throws(()=>provider.getProduct('https://api.paddle.com/products/anything'));
  assert.deepEqual(calls,[['https://sandbox-api.paddle.com/products/'+productIds.family,'GET']]);
});
