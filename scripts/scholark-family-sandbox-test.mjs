import test from 'node:test';
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {createPaddleSandboxProvider} from '../scholark-family-paddle-sandbox.mjs';
import {createFamilySandboxHttp,FAMILY_SANDBOX_PATHS as paths} from '../scholark-family-sandbox-http.mjs';
import {createFamilySandboxBrowserApi,createPaddleSandboxCheckoutLauncher} from '../scholark-family-sandbox-browser.mjs';
const ID=(p,c='a')=>p+'_'+c.repeat(26);
const stage='https://family-stage.example.test',prod='https://production.example.test';
const owner='00000000-0000-4000-8000-000000000024',intent='00000000-0000-4000-8000-000000000025';
const price=ID('pri'),plus=ID('pri','b'),legacy=ID('pri','c'),txn=ID('txn'),sub=ID('sub'),customer=ID('ctm');
const webhookSecret='synthetic-family-webhook';
const sandboxKey='pdl_sdbx_apikey_'+'x'.repeat(45);
const period={starts_at:'2026-12-01T00:00:00Z',ends_at:'2027-01-01T00:00:00Z'};
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json'}});
function harness(){
  const calls=[],httpCalls=[],providerCalls=[];
  const actor={id:owner,email:'owner@example.test',emailVerified:true};
  let phase='available',bound=false,paid=false,member=false,allowed=true;
  const transaction=()=>({id:txn,status:paid?'completed':'ready',items:[{price:{id:price},quantity:1}],collection_mode:'automatic',currency_code:'USD',custom_data:{scholaverum_family_intent_id:intent,scholaverum_purchase_type:'family'},subscription_id:sub,customer_id:customer,billing_period:period,details:{totals:{subtotal:'3999',discount:'0',credit:'0',credit_to_balance:'0',currency_code:'USD',grand_total:'3999',balance:'0',total:'3999'}}});
  const subscription={id:sub,customer_id:customer,status:'active',currency_code:'USD',collection_mode:'automatic',items:[{price:{id:price},quantity:1}],current_billing_period:period,updated_at:period.starts_at};
  const provider=createPaddleSandboxProvider({apiKey:sandboxKey,fetchImpl:async(url,opt)=>{
    assert.ok(url.startsWith('https://sandbox-api.paddle.com/'));assert.equal(opt.redirect,'error');assert.equal(opt.headers.Authorization,'Bearer '+sandboxKey);assert.equal(opt.headers['Paddle-Version'],'1');
    providerCalls.push([url,opt.method]);
    if(url.endsWith('/prices/'+price))return json({data:{id:price,type:'standard',status:'active',unit_price_overrides:[],quantity:{minimum:1,maximum:1},billing_cycle:{interval:'month',frequency:1},trial_period:null,unit_price:{amount:'3999',currency_code:'USD'}}});
    if(url.endsWith('/transactions')&&opt.method==='POST'){assert.deepEqual(JSON.parse(opt.body),{items:[{price_id:price,quantity:1}],collection_mode:'automatic',currency_code:'USD',custom_data:{scholaverum_family_intent_id:intent,scholaverum_purchase_type:'family'}});return json({data:transaction()});}
    if(url.endsWith('/transactions/'+txn))return json({data:transaction()});
    if(url.endsWith('/subscriptions/'+sub))return json({data:subscription});
    return json({error:{secret:'must not leak'}},403);
  }});
  const db={async call(name,args){calls.push([name,args]);switch(name){
    case 'read_dashboard':return member?{role:'owner',groupId:intent,active:true,plan:'family',occupiedSeats:1,maxSeats:5,memberIds:[],space:[]}:null;
    case 'read_purchase_status':return {phase, ...(phase!=='available'?{plan:'family'}:{}),...(['setup_ready','active'].includes(phase)?{periodEnd:period.ends_at}:{}) ,customerId:'PRIVATE',transactionId:'PRIVATE'};
    case 'new_checkout_intent':return bound?{id:intent,created:false,transactionId:txn}:{id:intent,created:true};
    case 'bind_checkout_transaction':bound=true;phase='resume';return true;
    case 'lookup_billing_binding':return null;
    case 'lookup_checkout_intent':return bound?{id:intent,plan:'family',priceId:price,amountCents:3999}:null;
    case 'apply_paid_period':phase='setup_ready';return 'applied';
    case 'create_group':if(phase!=='setup_ready')throw Error('FAMILY_ACCESS_REQUIRED');member=true;phase='active';return intent;
    default:throw Error('unexpected database command');
  }}};
  const authenticate=async r=>r.headers.get('authorization')==='Bearer verified-test-session'?actor:null,allowOrigin=async()=>true,purchaseEligible=async()=>allowed,rateLimit=async()=>true;
  const config={enabled:true,stagingOrigin:stage,productionOrigins:[prod],accountConfig:{db,authenticate,allowOrigin,rateLimit,purchaseEligible,deliverInvite:async()=>true},billingConfig:{environment:'sandbox',priceIds:{family:price,family_plus:plus},legacyPriceIds:[legacy],webhookSecret,provider,db,authenticate,allowOrigin,rateLimit,purchaseEligible}};
  const route=createFamilySandboxHttp(config);
  const call=(path,method='GET',body,options={})=>route(new Request(stage+path,{method,headers:{Authorization:'Bearer verified-test-session',...(method==='POST'?{'Content-Type':'application/json',Origin:stage}:{}),...options.headers},...(body!==undefined?{body:typeof body==='string'?body:JSON.stringify(body)}:{})}));
  const launcher={environment:'sandbox',open:async({transactionId})=>{assert.equal(transactionId,txn);httpCalls.push('opened');},close:()=>{httpCalls.push('closed');}};
  const browserApi=createFamilySandboxBrowserApi({enabled:true,origin:stage,stagingOrigin:stage,productionOrigins:[prod],checkoutLauncher:launcher,fetchImpl:async(path,opt)=>{httpCalls.push(path);return call(path,opt.method,opt.body);}});
  return {calls,httpCalls,providerCalls,route,call,config,provider,browserApi,setPaid(){paid=true;},setAllowed(v){allowed=v;},setPhase(v){phase=v;}};
}
test('sandbox provider rejects live keys and non-ID paths; sanitizes errors and payloads',async()=>{
  assert.throws(()=>createPaddleSandboxProvider({apiKey:'pdl_live_apikey_'+'a'.repeat(45)}));
  const calls=[];
  const p=createPaddleSandboxProvider({apiKey:sandboxKey,fetchImpl:async(url,opt)=>{calls.push([url,opt]);return json({error:'secret'},500);}});
  assert.throws(()=>p.getPrice('../transactions'));
  await assert.rejects(p.getPrice(price),{message:'FAMILY_SANDBOX_PROVIDER_UNAVAILABLE'});
  assert.equal(calls.length,1);assert.equal(calls[0][1].redirect,'error');
  assert.throws(()=>p.createTransaction({items:[{price_id:price,quantity:5}]}));
  assert.equal(calls.length,1);
});
test('staging dispatcher default off and rejects production origin, unknown paths and cross-site requests',async()=>{
  const h=harness();const off=createFamilySandboxHttp({...h.config,enabled:false});assert.equal((await off(new Request(stage+paths.account))).status,404);
  assert.throws(()=>createFamilySandboxHttp({...h.config,stagingOrigin:prod}));
  assert.equal((await h.route(new Request(prod+paths.checkout))).status,404);
  assert.equal((await h.call('/api/billing/webhook','POST',{})).status,404);
  assert.equal((await h.call(paths.checkout+'?secret=x')).status,404);
  assert.equal((await h.call(paths.checkout,'POST',{}, {headers:{Origin:prod}})).status,403);
  assert.equal((await h.call(paths.checkout,'GET',undefined,{headers:{Authorization:'wrong'}})).status,401);
  assert.equal((await h.call(paths.webhook,'GET')).status,405);
  assert.deepEqual(h.calls,[]);assert.deepEqual(h.providerCalls,[]);
});
test('bounded JSON and raw webhook validation before provider lookup',async()=>{
  const h=harness();
  assert.equal((await h.call(paths.checkout,'POST','{bad')).status,400);
  assert.equal((await h.call(paths.checkout,'POST','x'.repeat(65537))).status,413);
  assert.equal((await h.call(paths.checkout,'POST','{}',{headers:{'Content-Type':'text/plain'}})).status,415);
  assert.equal((await h.call(paths.webhook,'POST','{}')).status,401);
  assert.equal((await h.call(paths.webhook,'POST','x'.repeat(1024*1024+1))).status,413);
  assert.deepEqual(h.providerCalls,[]);assert.deepEqual(h.calls,[]);
});
test('browser to HTTP provider flow never activates from checkout callback, proof enables setup',async()=>{
  const h=harness(),signal=new AbortController().signal;
  assert.deepEqual(await h.browserApi.status({signal}),{purchase:{phase:'available'}});
  await assert.rejects(h.browserApi.command('create_family',{householdAccepted:true},{signal}));
  await h.browserApi.checkout('family',true,{signal});
  assert.deepEqual(await h.browserApi.status({signal}),{purchase:{phase:'resume',plan:'family'}});
  assert.equal(h.calls.some(([n])=>n==='apply_paid_period'),false);
  await h.browserApi.checkout('family',true,{signal}); // same transaction, no additional creation
  assert.equal(h.providerCalls.filter(([,m])=>m==='POST').length,1);
  h.setPaid();const ts=Math.floor(Date.now()/1000);
  const raw=JSON.stringify({event_id:ID('evt'),event_type:'transaction.completed',occurred_at:new Date().toISOString(),data:{id:txn,status:'forged'}});
  const sig='ts='+ts+';h1='+createHmac('sha256',webhookSecret).update(ts+':').update(raw).digest('hex');
  assert.equal((await h.call(paths.webhook,'POST',raw,{headers:{'Paddle-Signature':sig}})).status,200);
  assert.deepEqual(await h.browserApi.status({signal}),{purchase:{phase:'setup_ready',plan:'family',periodEnd:period.ends_at}});
  await h.browserApi.command('create_family',{householdAccepted:true},{signal});
  const status=await h.browserApi.status({signal});assert.equal(status.role,'owner');assert.equal(status.purchase.phase,'active');assert.equal(JSON.stringify(status).includes('PRIVATE'),false);
});
test('ineligible purchase projection, no checkout on false consent, aborted request cannot open',async()=>{
  const h=harness();h.setAllowed(false);assert.deepEqual((await h.browserApi.status()).purchase,{phase:'unavailable'});
  await assert.rejects(h.browserApi.checkout('family',false,{signal:new AbortController().signal}));assert.equal(h.providerCalls.length,0);
  const controller=new AbortController();controller.abort();
  await assert.rejects(h.browserApi.checkout('family',true,{signal:controller.signal}),{name:'AbortError'});
  assert.equal(h.httpCalls.includes('opened'),false);
});
test('isolated Paddle.js launcher uses sandbox only and ignores unrelated callbacks',async()=>{
  let callback;const calls=[];
  const paddle={Environment:{set:v=>calls.push(v)},Initialize:config=>{callback=config.eventCallback;calls.push('init');},Checkout:{open:opts=>calls.push(opts),close:()=>calls.push('close')}};
  const config={paddle,clientToken:'test_'+'x'.repeat(29),origin:stage,stagingOrigin:stage,productionOrigins:[prod]};
  assert.throws(()=>createPaddleSandboxCheckoutLauncher({...config,clientToken:'live_'+'x'.repeat(29)}));
  const launcher=createPaddleSandboxCheckoutLauncher(config);
  assert.deepEqual(calls,['sandbox','init']);
  const controller=new AbortController(),promise=launcher.open({transactionId:txn,signal:controller.signal});
  assert.equal(calls.at(-1).transactionId,txn);
  callback({name:'checkout.completed',data:{transaction_id:ID('txn','z')}});
  await assert.rejects(launcher.open({transactionId:txn,signal:controller.signal}));
  callback({name:'checkout.completed',data:{transaction_id:txn}});await promise;
  assert.equal(calls.at(-1),'close');
  const next=new AbortController(),pending=launcher.open({transactionId:txn,signal:next.signal});
  next.abort();await assert.rejects(pending,{name:'AbortError'});
  assert.throws(()=>createPaddleSandboxCheckoutLauncher(config));
});
