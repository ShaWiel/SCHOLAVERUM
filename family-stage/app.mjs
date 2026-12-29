// Browser entry for the dedicated test site only. No production storage, auth or SDK.
import {mountFamilyDashboard} from './scholark-family-dashboard.mjs';
import {createFamilySandboxBrowserApi,createPaddleSandboxCheckoutLauncher} from './scholark-family-sandbox-browser.mjs';
const origin=location.origin,productionOrigins=['https://scholark-app-shawiel.onrender.com'];
const login=document.querySelector('#login'),form=document.querySelector('#login-form'),account=document.querySelector('#account'),notice=document.querySelector('#notice'),identity=document.querySelector('#identity'),inbox=document.querySelector('#inbox'),logout=document.querySelector('#logout'),inboxRefresh=document.querySelector('#inbox-refresh'),root=document.querySelector('#dashboard');
const sessionController=new AbortController();let dashboard=null,launcher=null,launchPromise=null,signing=false,closed=false;
function clearPrivate(){dashboard?.unmount();dashboard=null;launcher?.close();root.replaceChildren();inbox.replaceChildren();identity.textContent='';form.elements.code.value='';account.hidden=true;}
function say(text){notice.textContent=text;}
async function json(path,{method='GET',body,signal=sessionController.signal}={}){
  const response=await fetch(path,{method,signal,credentials:'same-origin',cache:'no-store',redirect:'error',headers:{Accept:'application/json',...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});
  if(response.status===401)return null;if(!response.ok)throw Error('Test request unavailable');const result=await response.json();if(result?.ok!==true)throw Error('Test request unavailable');return result;
}
function loadVendor(signal){
  return new Promise((resolve,reject)=>{
    if(signal.aborted||closed||window.Paddle)return reject(Error('Test checkout unavailable'));
    const script=document.createElement('script');script.src='https://cdn.paddle.com/paddle/v2/paddle.js';script.referrerPolicy='no-referrer';script.async=true;
    let done=false;const end=error=>{if(done)return;done=true;clearTimeout(timer);signal.removeEventListener('abort',abort);script.onload=null;script.onerror=null;if(error){script.remove();reject(error);}else resolve(window.Paddle);};
    const abort=()=>end(Error('Test checkout canceled'));const timer=setTimeout(()=>end(Error('Test checkout unavailable')),12000);
    signal.addEventListener('abort',abort,{once:true});script.onload=()=>end(window.Paddle?null:Error('Test checkout unavailable'));script.onerror=()=>end(Error('Test checkout unavailable'));document.head.append(script);
  });
}
const lazyLauncher={environment:'sandbox',close(){launcher?.close();},async open({transactionId,signal}){
  if(!launcher){if(!launchPromise)launchPromise=(async()=>{const config=await json('/stage/config',{signal});if(!/^test_[A-Za-z0-9_-]{10,120}$/.test(config?.clientToken??'')||signal.aborted||closed)throw Error('Test checkout unavailable');const paddle=await loadVendor(signal);if(signal.aborted||closed)throw Error('Test checkout unavailable');launcher=createPaddleSandboxCheckoutLauncher({paddle,clientToken:config.clientToken,origin,stagingOrigin:origin,productionOrigins});return launcher;})();try{await launchPromise;}finally{launchPromise=null;}}
  if(signal.aborted||closed||!launcher)throw Error('Test checkout unavailable');return launcher.open({transactionId,signal});
}};
function showLogin(message='Sign in with a private synthetic test code.') {clearPrivate();login.hidden=false;form.elements.account.focus();say(message);}
function showDashboard(testSession){
  if(closed)return;form.reset();login.remove();account.hidden=false;identity.textContent=testSession.email;say('Signed in to the isolated test environment.');
  const api=createFamilySandboxBrowserApi({enabled:true,origin,stagingOrigin:origin,productionOrigins,checkoutLauncher:lazyLauncher});
  dashboard=mountFamilyDashboard(root,{enabled:true,api,confirm:message=>window.confirm(message)});
}
form.addEventListener('submit',async event=>{
  event.preventDefault();if(signing||closed||!form.reportValidity())return;const n=Number(form.elements.account.value),code=form.elements.code.value;form.elements.code.value='';signing=true;form.querySelector('button').disabled=true;say('Signing in…');
  try{const result=await json('/stage/session',{method:'POST',body:{account:n,code}});if(!result){say('Test sign-in failed. Check the private code.');return;}location.replace('/');}
  catch{say('Test sign-in unavailable. Wait briefly and try again.');}finally{signing=false;form.querySelector('button').disabled=false;}
});
logout.addEventListener('click',async()=>{
  if(closed)return;logout.disabled=true;dashboard?.unmount();dashboard=null;launcher?.close();root.replaceChildren();inbox.replaceChildren();identity.textContent='';say('Signing out…');
  try{const result=await json('/stage/logout',{method:'POST'});if(!result)throw Error();closed=true;sessionController.abort();location.replace('/');}
  catch{say('Sign-out not confirmed. Retry before leaving this device.');logout.disabled=false;}
});
inboxRefresh.addEventListener('click',async()=>{
  if(closed||logout.disabled)return;inboxRefresh.disabled=true;inbox.replaceChildren();
  try{const result=await json('/stage/invitations');if(!result){closed=true;clearPrivate();location.replace('/');return;}if(closed||logout.disabled)return;const items=Array.isArray(result.invitations)?result.invitations:[];if(!items.length)inbox.textContent='No pending test invitations.';for(const item of items){if(!/^[A-Za-z0-9_-]{43}$/.test(item?.token??''))continue;const details=document.createElement('details'),summary=document.createElement('summary'),code=document.createElement('code');summary.textContent='Reveal private invitation';code.className='invite-code';code.textContent=item.token;details.append(summary,code);inbox.append(details);}}
  catch{if(!closed&&!logout.disabled)inbox.textContent='Could not check invitations.';}finally{inboxRefresh.disabled=false;}
});
window.addEventListener('pagehide',()=>{closed=true;sessionController.abort();clearPrivate();});window.addEventListener('pageshow',event=>{if(event.persisted)location.replace('/');});
(async()=>{try{if(!/^https:\/\/scholaverum-family-sandbox(?:-[a-z0-9]+)?\.onrender\.com$/.test(origin))throw Error('wrong origin');const session=await json('/stage/session');if(closed)return;if(session&&/^stage-(?:[1-9]|[12][0-9]|30)@example\.test$/.test(session.email))showDashboard(session);else showLogin();}catch{clearPrivate();say('Isolated staging is unavailable. No production account was accessed.');}})();
