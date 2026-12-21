// Real Chromium exercising the unmounted Family dashboard on a fully intercepted
// synthetic staging origin. No production page, Paddle CDN, or real transactions.
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright');
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const origin='https://family-stage.example.test',production='https://production.example.test';
const allowed=new Set(['scholark-family-dashboard.mjs','scholark-family-learning-panel.mjs','scholark-family-learning.mjs','scholark-family-sandbox-browser.mjs']);
const txn='txn_'+'a'.repeat(26);
const html=`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Family sandbox test harness</title><style>label{display:block;margin-block:.6rem}button,select,input{max-width:100%}section{overflow-wrap:anywhere}</style></head><body><main id="family"></main><script type="module">
import {mountFamilyDashboard} from '/scholark-family-dashboard.mjs';
import {createFamilySandboxBrowserApi} from '/scholark-family-sandbox-browser.mjs';
window.opened=[];
const api=createFamilySandboxBrowserApi({enabled:true,origin:location.origin,stagingOrigin:'${origin}',productionOrigins:['${production}'],
checkoutLauncher:{environment:'sandbox',open:async({transactionId})=>{window.opened.push(transactionId);},close:()=>{}}});
const root=document.querySelector('#family');let view;
window.mount=()=>{view?.unmount();view=mountFamilyDashboard(root,{enabled:true,api});};
window.unmount=()=>view.unmount();window.mount();
</script></body></html>`;
const browser=await chromium.launch({headless:true,...(process.env.FAMILY_TEST_CHROMIUM?{executablePath:process.env.FAMILY_TEST_CHROMIUM}:{})});
try{
  const page=await browser.newPage({viewport:{width:390,height:844}});
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  let phase='available',role=null,checkoutPosts=0,setupPosts=0,billingReads=0;
  await page.route('**/*',async route=>{
    const req=route.request(),u=new URL(req.url());
    if(u.origin!==origin)return route.abort();
    if(u.pathname==='/')return route.fulfill({contentType:'text/html',body:html});
    const filename=u.pathname.slice(1);
    if(allowed.has(filename))return route.fulfill({contentType:'text/javascript',body:await readFile(new URL('../'+filename,import.meta.url),'utf8')});
    const reply=body=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({ok:true,...body})});
    if(u.pathname==='/api/family/sandbox/account'){
      if(req.method()==='POST'){
        assert.equal(req.postDataJSON().action,'create_family');assert.equal(phase,'setup_ready');setupPosts++;role='owner';phase='active';return reply({});
      }
      return reply({dashboard:role?{role,plan:'family_plus',active:true,occupiedSeats:role==='owner'?1:2,maxSeats:5,initialSeatsRemaining:4,replacementsRemaining:2,memberIds:[],space:[]}:null});
    }
    if(u.pathname==='/api/family/sandbox/checkout'){
      if(req.method()==='POST'){
        assert.deepEqual(req.postDataJSON(),{plan:'family_plus',householdAccepted:true});checkoutPosts++;phase='resume';return reply({code:'FAMILY_SANDBOX_CHECKOUT',transactionId:txn});
      }
      billingReads++;return reply({purchase:{phase,...(phase!=='available'?{plan:'family_plus'}:{}),...(['setup_ready','active'].includes(phase)?{periodEnd:'2027-01-01T00:00:00Z'}:{})}});
    }
    return route.abort();
  });
  await page.goto(origin);
  await page.getByRole('heading',{name:'Family subscription — sandbox test'}).waitFor();
  assert.equal(await page.getByRole('button',{name:'Set up purchased family plan'}).count(),0);
  await page.getByLabel('Choose a monthly test plan').selectOption('family_plus');
  await page.getByRole('button',{name:'Open test checkout'}).click();
  assert.equal(checkoutPosts,0); // native required-household validation
  await page.getByLabel('I accept the household requirement for up to five accounts.').check();
  await page.getByRole('button',{name:'Open test checkout'}).click();
  await page.getByRole('button',{name:'Resume test checkout'}).waitFor();
  assert.deepEqual(await page.evaluate(()=>window.opened),[txn]);
  assert.equal(await page.getByRole('button',{name:'Set up purchased family plan'}).count(),0);
  assert.equal(setupPosts,0);
  phase='setup_ready';
  await page.getByRole('button',{name:'Check payment status'}).click();
  await page.getByRole('button',{name:'Set up purchased family plan'}).waitFor();
  await page.getByLabel('I accept the household requirement and already have a verified Family subscription.').check();
  await page.getByRole('button',{name:'Set up purchased family plan'}).click();
  await page.getByText('Family Manager',{exact:true}).waitFor();
  assert.equal(setupPosts,1);
  const layout=await page.evaluate(()=>({width:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));
  assert.ok(layout.scroll<=layout.width+1,'mobile dashboard fixture overflow');
  await page.evaluate(()=>window.unmount());assert.equal(await page.locator('main').innerText(),'');
  role='member';const before=billingReads;
  await page.evaluate(()=>window.mount());await page.getByText('Family member',{exact:true}).waitFor();
  assert.equal(billingReads,before,'members must not request manager billing details');
  assert.equal(await page.getByRole('heading',{name:'Family subscription — sandbox test'}).count(),0);
  assert.equal(await page.getByRole('button',{name:'Open test checkout'}).count(),0);
  assert.deepEqual(errors,[]);
  console.log('Family sandbox Chromium dashboard, household consent, verified setup, mobile width and member privacy passed.');
}finally{await browser.close();}
