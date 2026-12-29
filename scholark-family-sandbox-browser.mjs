// Browser-side sandbox bridge. No production script loader, no Paddle global,
// no secrets, no local storage, and no automatic checkout or membership creation.
const ACCOUNT='/api/family/sandbox/account',CHECKOUT='/api/family/sandbox/checkout';
const validPlan=v=>v==='family'||v==='family_plus';
const validPhase=v=>['available','member','unavailable','pending','resume','setup_ready','active','review'].includes(v);
const validTxn=v=>typeof v==='string'&&/^txn_[a-z0-9]{26}$/.test(v);
const abort=signal=>{if(signal?.aborted)throw new DOMException('Aborted','AbortError');};
const invalid=()=>new Error('FAMILY_SANDBOX_UNAVAILABLE');
export function createFamilySandboxBrowserApi({enabled=false,origin,stagingOrigin,productionOrigins,fetchImpl=globalThis.fetch,checkoutLauncher}={}){
  if(enabled!==true)return null;
  let url;try{url=new URL(origin);}catch{throw invalid();}
  if(url.origin!==origin||url.protocol!=='https:'||origin!==stagingOrigin||!Array.isArray(productionOrigins)||!productionOrigins.length||productionOrigins.includes(origin)||typeof fetchImpl!=='function'||checkoutLauncher?.environment!=='sandbox'||typeof checkoutLauncher.open!=='function'||typeof checkoutLauncher.close!=='function')throw invalid();
  async function request(path,method,body,signal){
    abort(signal);
    const result=await fetchImpl(path,{method,credentials:'same-origin',cache:'no-store',redirect:'error',signal,headers:{Accept:'application/json',...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});
    abort(signal);
    if(!result.ok)throw invalid();
    const decoded=await result.json();abort(signal);
    if(decoded?.ok!==true)throw invalid();
    return decoded;
  }
  function projectPurchase(p){
    if(!validPhase(p?.phase))throw invalid();
    const view={phase:p.phase};
    if(['resume','pending','setup_ready','active','review'].includes(p.phase)){if(!validPlan(p.plan))throw invalid();view.plan=p.plan;}
    if(['setup_ready','active'].includes(p.phase)){if(typeof p.periodEnd!=='string'||!Number.isFinite(Date.parse(p.periodEnd)))throw invalid();view.periodEnd=p.periodEnd;}
    return view;
  }
  return Object.freeze({
    async status({signal}={}){
      const account=await request(ACCOUNT,'GET',null,signal);
      const data=account.dashboard;
      if(data?.role==='member')return data; // no member payment metadata requested
      const billing=await request(CHECKOUT,'GET',null,signal);
      return {...(data??{}),purchase:projectPurchase(billing.purchase)};
    },
    async command(action,payload,{signal}={}){
      return await request(ACCOUNT,'POST',{action,payload},signal);
    },
    async checkout(plan,householdAccepted,{signal}={}){
      if(!validPlan(plan)||householdAccepted!==true||!signal)throw invalid();
      const result=await request(CHECKOUT,'POST',{plan,householdAccepted:true},signal);
      if(result.code!=='FAMILY_SANDBOX_CHECKOUT'||!validTxn(result.transactionId))throw invalid();
      abort(signal);
      const close=()=>{try{checkoutLauncher.close();}catch{}};
      signal.addEventListener('abort',close,{once:true});
      try{
        await checkoutLauncher.open({transactionId:result.transactionId,signal});
        abort(signal);
      }catch(e){close();throw e;}
      finally{signal.removeEventListener('abort',close);}
      // Launcher resolves when the overlay closes/completes, never as payment proof.
      return {opened:true};
    }
  });
}

// Initialize a fresh Paddle.js instance in a dedicated sandbox staging document.
// The caller must never supply the live site's singleton or reuse a previous live
// instance. SDK callbacks are presentation only and never grant entitlement.
const INITIALIZED=new WeakSet();
export function createPaddleSandboxCheckoutLauncher({paddle,clientToken,origin,stagingOrigin,productionOrigins}={}){
  let url;try{url=new URL(origin);}catch{throw invalid();}
  if(url.protocol!=='https:'||url.origin!==origin||origin!==stagingOrigin||!Array.isArray(productionOrigins)||!productionOrigins.length||productionOrigins.includes(origin)||
     typeof clientToken!=='string'||!/^test_[A-Za-z0-9_-]{10,120}$/.test(clientToken)||typeof paddle?.Environment?.set!=='function'||typeof paddle.Initialize!=='function'||typeof paddle?.Checkout?.open!=='function'||typeof paddle?.Checkout?.close!=='function'||INITIALIZED.has(paddle))throw invalid();
  let pending=null;
  function finish(err){
    if(!pending)return;
    const p=pending;pending=null;clearTimeout(p.timer);p.signal?.removeEventListener('abort',p.onAbort);
    if(err)p.reject(err);else p.resolve();
  }
  function close(){if(pending){finish(new DOMException('Aborted','AbortError'));try{paddle.Checkout.close();}catch{}}}
  paddle.Environment.set('sandbox');
  paddle.Initialize({token:clientToken,eventCallback:event=>{
    if(!pending||event?.data?.transaction_id!==pending.id)return;
    if(event.name==='checkout.closed'){finish();return;}
    if(event.name==='checkout.completed'){
      finish();try{paddle.Checkout.close();}catch{}
    }
  }});
  INITIALIZED.add(paddle);
  return Object.freeze({environment:'sandbox',close,open({transactionId,signal}){
    if(!validTxn(transactionId)||!signal||pending)return Promise.reject(invalid());
    abort(signal);
    return new Promise((resolve,reject)=>{
      const onAbort=()=>close();
      const timer=setTimeout(()=>{finish(invalid());try{paddle.Checkout.close();}catch{}},10*60*1000);
      pending={id:transactionId,signal,onAbort,resolve,reject,timer};
      signal.addEventListener('abort',onAbort,{once:true});
      try{paddle.Checkout.open({transactionId,settings:{displayMode:'overlay'}});}catch{finish(invalid());}
    });
  }});
}
