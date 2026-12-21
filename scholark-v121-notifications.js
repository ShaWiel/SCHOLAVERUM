(() => {
  if(window.__SCHOLARK_NOTIFICATIONS__)return;
  const RELEASE='r314-device-reminder-reliability',SW_VERSION='20261221-r314-device-reminder-reliability';
  const VAPID_PUBLIC='BCZr66dMfGomd-lDQTaglxhFbjYCd4vZ55AKZ_Nwp_p4WC4P-UCCyOG9WL_0Nnes_HD4eCdQIi3igZ2I4kgREqA';
  const ASSIGN_KEY='scholark_v106_assignments',ONBOARD_KEY='scholark_notification_onboarding_pending',DISMISS_KEY='scholark_notification_device_prompt_until_v2';
  const $=(s,r=document)=>r?.querySelector?.(s)||null,$$=(s,r=document)=>r?.querySelectorAll?[...r.querySelectorAll(s)]:[];
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const clean=(s,n=240)=>String(s??'').replace(/\s+/g,' ').trim().slice(0,n);
  const cloud=()=>window.__SCHOLARK_V72_CLOUD__;
  let syncTimer=0,onboardTimer=0,openEpoch=0;

  const css=document.createElement('style');css.id='scholark-v121-style';css.textContent=`
    .v121{max-width:1180px;margin:0 auto;padding:32px;font-family:Inter,system-ui;color:#17191f}.v121-k{font:950 8px Inter;letter-spacing:.15em;color:#6d5dfc}.v121 h1{font:950 clamp(38px,5vw,60px)/.94 Inter;letter-spacing:-.055em;margin:8px 0}.v121>p{font:600 11px/1.6 Inter;color:#716d78;max-width:850px;margin:0 0 18px}.v121-grid{display:grid;grid-template-columns:1.05fr .95fr;gap:12px}.v121-card{background:#fff;border:1px solid rgba(23,25,31,.09);border-radius:22px;padding:18px;box-shadow:0 14px 45px rgba(31,27,63,.04)}.v121-card h2{font:950 17px Inter;margin:0 0 7px}.v121-card p{font:600 9px/1.5 Inter;color:#74707b;margin:0 0 10px}.v121-state{display:flex;gap:7px;flex-wrap:wrap;margin:9px 0}.v121-pill{padding:6px 8px;border-radius:99px;background:#f0eef8;color:#5e566b;font:850 7.5px Inter}.v121-pill.ok{background:#e9f8de;color:#406d2b}.v121-pill.warn{background:#fff0d9;color:#875512}.v121-btn{border:0;border-radius:11px;background:#17191f;color:#fff;padding:11px 13px;font:900 8.5px Inter;cursor:pointer}.v121-btn.alt{background:#ece9ff;color:#5547ca}.v121-btn.danger{background:#fff0ed;color:#9a4034}.v121-actions{display:flex;gap:7px;flex-wrap:wrap;margin-top:10px}.v121-form{display:grid;gap:8px}.v121-form input,.v121-form select{width:100%;box-sizing:border-box;border:1px solid rgba(23,25,31,.12);background:#fafafa;border-radius:12px;padding:11px 12px;font:650 9px Inter}.v121-row{display:grid;grid-template-columns:1fr 1fr;gap:8px}.v121-list{display:grid;gap:8px;margin-top:11px}.v121-item{border:1px solid rgba(23,25,31,.08);background:#faf9f7;border-radius:14px;padding:11px;display:grid;grid-template-columns:minmax(0,1fr) auto;gap:9px;align-items:center}.v121-item b{font:900 9px Inter}.v121-item span{display:block;margin-top:4px;font:650 7.5px/1.4 Inter;color:#777}.v121-settings{display:grid;gap:8px}.v121-toggle{display:flex;align-items:center;justify-content:space-between;gap:12px;border:1px solid rgba(23,25,31,.08);border-radius:13px;padding:10px 11px}.v121-toggle b{font:850 8.5px Inter}.v121-toggle input{width:18px;height:18px}.v121-note{margin-top:10px;padding:10px 11px;border-radius:12px;background:#f3f1ff;color:#655b86;font:700 8px/1.5 Inter}.v121-status{margin-top:9px;min-height:18px;font:750 8px/1.4 Inter;color:#5c527a}.v121-onboard{position:fixed;inset:0;z-index:2147483646;background:rgba(16,14,24,.62);display:none;place-items:center;padding:18px}.v121-onboard.open{display:grid}.v121-onboard-card{width:min(540px,100%);background:#fff;border-radius:24px;padding:24px;box-shadow:0 30px 100px rgba(0,0,0,.3)}.v121-onboard-card h2{font:950 28px/1 Inter;margin:8px 0}.v121-onboard-card p{font:650 10px/1.6;color:#6e6875}.v121-onboard-card small{font:900 7.5px Inter;letter-spacing:.12em;color:#6d5dfc}
    @media(max-width:820px){.v121-grid{grid-template-columns:1fr}.v121{padding:20px 12px 36px}.v121-card{padding:15px}.v121-btn{min-height:44px;font-size:10px;touch-action:manipulation}.v121-form input,.v121-form select{min-height:44px;font-size:16px}.v121-status{font-size:9px}}@media(max-width:520px){.v121-row{grid-template-columns:1fr}.v121-actions .v121-btn{flex:1 1 160px}}
  `;document.head.appendChild(css);

  const supported=()=>isSecureContext&&'serviceWorker'in navigator&&'PushManager'in window&&'Notification'in window;
  const isIOS=()=>/iphone|ipad|ipod/i.test(navigator.userAgent||'')||(/Mac/i.test(navigator.platform||'')&&Number(navigator.maxTouchPoints||0)>1);
  const standalone=()=>window.matchMedia?.('(display-mode: standalone)')?.matches||navigator.standalone===true;
  const timezone=()=>{try{return Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC'}catch{return'UTC'}};
  const uaPlatform=()=>clean(navigator.userAgentData?.platform||navigator.platform||'Device',80);
  const browserName=()=>{const u=navigator.userAgent||'';return /Edg\//.test(u)?'Edge':/Firefox\//.test(u)?'Firefox':/CriOS|Chrome\//.test(u)?'Chrome':/Safari\//.test(u)?'Safari':'Browser'};
  const deviceLabel=()=>browserName()+' on '+uaPlatform();
  const b64Key=s=>{const pad='='.repeat((4-s.length%4)%4),raw=atob((s+pad).replace(/-/g,'+').replace(/_/g,'/')),a=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)a[i]=raw.charCodeAt(i);return a};
  async function ctx(){const c=cloud(),s=await c?.session?.();return c&&s?.user?.id?{c,s,uid:s.user.id}:null}
  async function req(path,opts={}){const x=await ctx();if(!x)throw new Error('Sign in to SCHOLAVERUM first.');const r=await x.c.request(path,opts),d=await r.json().catch(()=>null);if(!r.ok)throw new Error(d?.message||d?.error||'Notification request failed.');return {x,d,r}}
  let swJob=null;
  function bounded(p,ms,message){let timer;return Promise.race([p,new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error(message)),ms)})]).finally(()=>clearTimeout(timer))}
  async function sw(){if(!supported())throw new Error('Push notifications are not supported in this browser.');
    if(!swJob)swJob=(async()=>{await bounded(navigator.serviceWorker.register('/scholark-sw.js?v='+encodeURIComponent(SW_VERSION),{scope:'/',updateViaCache:'none'}),10000,'Notification service registration timed out.');return bounded(navigator.serviceWorker.ready,10000,'Notification service is not ready. Reopen SCHOLAVERUM and try again.')})().finally(()=>{swJob=null});
    return swJob
  }
  async function subscription(){if(!supported())return null;try{const reg=await sw();return await bounded(reg.pushManager.getSubscription(),5000,'Device subscription check timed out.')}catch{return null}}
  async function serverDeviceReady(sub){
    const endpoint=String(sub?.endpoint||'');if(!endpoint)return false;
    const x=await ctx();if(!x)return false;
    try{
      const r=await x.c.request('/rest/v1/push_subscriptions?select=id,enabled&user_id=eq.'+encodeURIComponent(x.uid)+'&endpoint=eq.'+encodeURIComponent(endpoint)+'&limit=1');
      if(!r.ok)return false;
      const rows=await r.json().catch(()=>[]);
      return Array.isArray(rows)&&rows.some(row=>row?.enabled!==false);
    }catch{return false}
  }
  async function currentDeviceReady(){
    if(!supported()||Notification.permission!=='granted')return false;
    const sub=await subscription();if(!sub?.endpoint||(sub.expirationTime&&sub.expirationTime<=Date.now()))return false;
    if(navigator.onLine===false)return false;
    return serverDeviceReady(sub);
  }
  function blockingDialogOpen(){return !!document.querySelector('#v72-modal.open,#v116-dialog.open,[role="dialog"][aria-modal="true"]:not([aria-hidden="true"])')}
  function waitForPushAck(since=Date.now(),timeout=10000){
    // The provider response identifies this exact test. Buffer receipts that
    // arrive before the HTTP response; ignore unrelated reminders.
    let timer,finish,expected='',seen=new Map();
    const promise=new Promise(resolve=>{finish=v=>{clearTimeout(timer);navigator.serviceWorker?.removeEventListener?.('message',on);resolve(v||null)};timer=setTimeout(()=>finish(null),timeout)});
    function on(e){const d=e?.data;if(d?.type!=='scholark-push-received'||Number(d.at||0)<since-250||!String(d.tag||'').startsWith('test:'))return;if(seen.size<20)seen.set(d.tag,d);if(d.tag===expected)finish(d)}
    navigator.serviceWorker?.addEventListener?.('message',on);
    return {match(tag){expected=String(tag||'');if(seen.has(expected))finish(seen.get(expected));return promise},cancel(){finish(null)}}
  }
  async function localDisplayProbe(){
    if(!supported()||Notification.permission!=='granted')return false;
    try{
      const reg=await sw(),tag='scholaverum-local-check-'+Date.now();
      await reg.showNotification('SCHOLAVERUM notification display check',{body:'Local notification display is working on this device.',tag,icon:'/scholaverum-notification-icon-192-v2.png',badge:'/scholaverum-notification-badge-96-v2.png',renotify:true,requireInteraction:true,silent:false,data:{url:'/#reminders',kind:'test'}});
      return true;
    }catch{return false}
  }
  async function ensureReminderDelivery(){
    if(isIOS()&&!standalone())return {linked:false,message:' Open the Home Screen version to link this iPhone or iPad.'};
    if(!supported())return {linked:false,message:' This browser cannot receive Web Push; reminders can still reach your other linked devices.'};
    if(Notification.permission==='denied')return {linked:false,message:' Notifications are blocked on this device. Check browser and system notification settings.'};
    if(await currentDeviceReady())return {linked:true,message:''};
    return {linked:false,message:' Link this device in Devices to receive push alerts here.'};
  }
  async function linkDevice(){
    const c=cloud(),cached=c?.currentSession?.();
    if(!cached?.user?.id){c?.openAuth?.('signin');throw new Error('Sign in, then link this device.')}
    if(isIOS()&&!standalone())throw new Error('On iPhone/iPad, add SCHOLAVERUM to your Home Screen first, open it from there, then link this device.');
    if(!supported())throw new Error('This browser does not support web push notifications.');
    let permission=Notification.permission;
    if(permission==='default')permission=await Notification.requestPermission();
    if(permission!=='granted')throw new Error('Notification permission is blocked. Allow notifications for SCHOLAVERUM in your browser/device settings, then try again.');
    const x=await ctx();if(!x||x.uid!==cached.user.id)throw new Error('Your SCHOLAVERUM session changed. Sign in and try again.');
    const reg=await sw();let sub=await reg.pushManager.getSubscription();
    if(sub?.expirationTime&&sub.expirationTime<=Date.now()){await sub.unsubscribe();sub=null}
    if(!sub)sub=await bounded(reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:b64Key(VAPID_PUBLIC)}),15000,'Push subscription timed out. Check your connection and try again.');
    if(x.c.currentSession?.()?.user?.id!==x.uid)throw new Error('Your SCHOLAVERUM session changed. Try again.');
    const j=sub.toJSON();if(!j.endpoint||!j.keys?.p256dh||!j.keys?.auth)throw new Error('This browser returned an incomplete subscription. Try again.');
    const body={user_id:x.uid,endpoint:j.endpoint,p256dh:j.keys?.p256dh||'',auth:j.keys?.auth||'',expiration_time:j.expirationTime||null,user_agent:(navigator.userAgent||'').slice(0,500),platform:uaPlatform(),device_label:deviceLabel(),enabled:true,last_seen_at:new Date().toISOString(),updated_at:new Date().toISOString()};
    const r=await x.c.request('/rest/v1/push_subscriptions?on_conflict=user_id,endpoint&select=id,device_label,platform,enabled,last_seen_at',{method:'POST',headers:{Prefer:'resolution=merge-duplicates,return=representation'},body:JSON.stringify(body)});
    if(!r.ok){const d=await r.json().catch(()=>({}));throw new Error(d?.message||'Could not link this device.')}
    // Do not overwrite the account study timezone when linking a travelling device.
    await savePrefs({device_onboarding_done:true},x.uid);
    try{localStorage.removeItem(ONBOARD_KEY);localStorage.removeItem(DISMISS_KEY)}catch{}
    return true
  }
  async function savePrefs(patch,expectedUid=null){
    const x=await ctx();if(!x||(expectedUid&&x.uid!==expectedUid))return false;
    const body={user_id:x.uid,updated_at:new Date().toISOString(),...patch};
    if(!('timezone'in patch)){const existing=await x.c.request('/rest/v1/notification_preferences?select=timezone&user_id=eq.'+encodeURIComponent(x.uid)+'&limit=1');if(!existing.ok)return false;const rows=await existing.json().catch(()=>null);if(!Array.isArray(rows))return false;if(rows.length){if(x.c.currentSession?.()?.user?.id!==x.uid)return false;const updated=await x.c.request('/rest/v1/notification_preferences?user_id=eq.'+encodeURIComponent(x.uid),{method:'PATCH',headers:{Prefer:'return=minimal'},body:JSON.stringify(patch)});return updated.ok}body.timezone=timezone()}
    if(x.c.currentSession?.()?.user?.id!==x.uid)return false;
    const r=await x.c.request('/rest/v1/notification_preferences?on_conflict=user_id',{method:'POST',headers:{Prefer:'resolution=merge-duplicates,return=minimal'},body:JSON.stringify(body)});
    return r.ok
  }
  const inboxReadKey=uid=>'scholark_notification_read_v1:account:'+uid;
  function inboxRead(uid){
    try{const rows=JSON.parse(localStorage.getItem(inboxReadKey(uid))||'[]');return new Set(Array.isArray(rows)?rows.filter(x=>typeof x==='string').slice(-500):[])}catch{return new Set()}
  }
  function markInboxRead(uid,ids){
    if(cloud()?.currentSession?.()?.user?.id!==uid)return false;
    try{const seen=inboxRead(uid);for(const id of ids){seen.delete(id);seen.add(id)}localStorage.setItem(inboxReadKey(uid),JSON.stringify([...seen].slice(-500)));return true}catch{return false}
  }
  async function syncInboxRead(uid,ids){
    const c=cloud();
    if(c?.currentSession?.()?.user?.id!==uid)return false;
    const unique=[...new Set(ids)].filter(id=>/^[a-f0-9-]{36}$/i.test(id)).slice(0,100);
    if(!unique.length)return true;
    const r=await c.request('/rest/v1/notification_reminders?user_id=eq.'+encodeURIComponent(uid)+'&status=eq.sent&read_at=is.null&id=in.('+unique.join(',')+')',{method:'PATCH',headers:{Prefer:'return=minimal'},body:JSON.stringify({read_at:new Date().toISOString()})});
    return r.ok&&c.currentSession?.()?.user?.id===uid;
  }
  async function load(){
    const x=await ctx();if(!x)return null;
    const [p,d,r,h]=await Promise.all([
      x.c.request('/rest/v1/notification_preferences?select=*&user_id=eq.'+encodeURIComponent(x.uid)+'&limit=1'),
      x.c.request('/rest/v1/push_subscriptions?select=id,endpoint,device_label,platform,enabled,last_seen_at,created_at&user_id=eq.'+encodeURIComponent(x.uid)+'&order=last_seen_at.desc'),
      x.c.request('/rest/v1/notification_reminders?select=id,kind,title,body,url,due_at,status,created_at&user_id=eq.'+encodeURIComponent(x.uid)+'&status=eq.pending&order=due_at.asc&limit=100'),
      x.c.request('/rest/v1/notification_reminders?select=id,kind,title,url,due_at,sent_at,read_at&user_id=eq.'+encodeURIComponent(x.uid)+'&status=eq.sent&order=sent_at.desc&limit=100')
    ]);
    if(!p.ok||!d.ok||!r.ok)throw Error('Could not load notification settings or reminders. Try again.');
    const pd=await p.json().catch(()=>null),dd=await d.json().catch(()=>null),rd=await r.json().catch(()=>null),hd=h.ok?await h.json().catch(()=>null):null;
    if(!Array.isArray(pd)||!Array.isArray(dd)||!Array.isArray(rd))throw Error('Notification data could not be read. Try again.');
    if(x.c.currentSession?.()?.user?.id!==x.uid)return null;
    const pref=(Array.isArray(pd)?pd[0]:pd)||{enabled:true,study_reminders:true,task_reminders:true,payment_reminders:true,timezone:timezone(),task_lead_minutes:60,quiet_hours_start:'22:00:00',quiet_hours_end:'07:00:00'};
    return {x,pref,devices:Array.isArray(dd)?dd:[],reminders:Array.isArray(rd)?rd:[],inbox:Array.isArray(hd)?hd:[],inboxAvailable:Array.isArray(hd)}
  }
  async function createReminder({title,body='',kind='custom',when,url='/#reminders',dedupeKey=null}){
    const x=await ctx();if(!x)throw new Error('Sign in first.');
    const dt=new Date(when);if(!title||!Number.isFinite(dt.getTime())||dt.getTime()<Date.now()-60000)throw new Error('Choose a valid reminder time.');
    const payload={user_id:x.uid,kind:['study','task','assignment','homework','payment','update','custom'].includes(kind)?kind:'custom',title:clean(title,180),body:clean(body,600),url:safeUrl(url),due_at:dt.toISOString(),dedupe_key:dedupeKey,status:'pending',updated_at:new Date().toISOString()};
    const r=await x.c.request('/rest/v1/notification_reminders',{method:'POST',headers:{Prefer:'return=representation'},body:JSON.stringify(payload)}),d=await r.json().catch(()=>null);
    if(!r.ok)throw new Error(d?.message||'Could not save reminder.');return d
  }
  function safeUrl(v){try{const s=String(v||'/#reminders');if(!s.startsWith('/')||s.startsWith('//'))return '/#reminders';const u=new URL(s,location.origin);return u.origin===location.origin?u.pathname+u.search+u.hash:'/#reminders'}catch{return '/#reminders'}}
  async function cancelReminder(id){const x=await ctx();if(!x)throw Error('Sign in first.');const r=await x.c.request('/rest/v1/notification_reminders?id=eq.'+encodeURIComponent(id)+'&user_id=eq.'+encodeURIComponent(x.uid)+'&status=eq.pending',{method:'PATCH',headers:{Prefer:'return=representation'},body:JSON.stringify({status:'cancelled',updated_at:new Date().toISOString()})});const rows=await r.json().catch(()=>null);if(!r.ok||!Array.isArray(rows)||!rows.length)throw Error('Reminder could not be cancelled or is no longer pending.');return true}
  async function unlinkDevice(id){
    const x=await ctx();if(!x)return;
    let endpoint='';
    try{
      const q=await x.c.request('/rest/v1/push_subscriptions?select=id,endpoint&user_id=eq.'+encodeURIComponent(x.uid)+'&id=eq.'+encodeURIComponent(id)+'&limit=1');
      if(q.ok){const rows=await q.json().catch(()=>[]);endpoint=String(Array.isArray(rows)?rows[0]?.endpoint||'':'')}
    }catch{}
    const r=await x.c.request('/rest/v1/push_subscriptions?id=eq.'+encodeURIComponent(id),{method:'DELETE',headers:{Prefer:'return=minimal'}});
    if(!r.ok)throw new Error('Could not unlink this device.');
    const sub=await subscription();
    if(endpoint&&sub?.endpoint===endpoint){try{await sub.unsubscribe()}catch{}}
    try{localStorage.setItem(DISMISS_KEY,String(Date.now()+86400000))}catch{}
  }
  function localAssignments(){try{const a=JSON.parse(localStorage.getItem(ASSIGN_KEY)||'[]');return Array.isArray(a)?a:[]}catch{return[]}}
  async function syncAssignments(){
    clearTimeout(syncTimer);
    const x=await ctx();if(!x)return;
    const s=await load();if(!s||s.x.uid!==x.uid)return;
    const stillOwner=()=>x.c.currentSession?.()?.user?.id===x.uid;
    if(!stillOwner())return;
    const lead=Math.max(5,Math.min(1440,Number(s.pref.task_lead_minutes)||60)),active=localAssignments().filter(a=>a&&a.status!=='complete'&&a.dueDate&&a.id);
    const existingReq=await x.c.request('/rest/v1/notification_reminders?select=id,dedupe_key,status,due_at&user_id=eq.'+encodeURIComponent(x.uid)+'&dedupe_key=like.local-assignment:%');
    if(!existingReq.ok||!stillOwner())return;
    const existing=await existingReq.json().catch(()=>null);
    if(!Array.isArray(existing))return;
    const want=new Set();
    for(const a of active){
      if(!stillOwner())return;
      const due=new Date(a.dueDate+'T18:00:00');if(!Number.isFinite(due.getTime()))continue;
      const key='local-assignment:'+clean(a.id,90)+':'+a.dueDate;want.add(key);
      const old=existing.find(r=>r.dedupe_key===key);
      // Never re-arm a delivered, cancelled or in-flight reminder, or create one for an expired assignment.
      if((old&&old.status!=='pending')||due.getTime()<=Date.now())continue;
      const ideal=due.getTime()-lead*60000,existingDue=Date.parse(old?.due_at||'');
      const remind=new Date(ideal>Date.now()?ideal:Number.isFinite(existingDue)?existingDue:Math.min(due.getTime(),Date.now()+60000));
      const kind=String(a.type||'assignment').toLowerCase()==='homework'?'homework':'assignment',payload={kind,title:kind==='homework'?'Homework reminder':'Assignment reminder',body:'Open SCHOLAVERUM to view your assignment.',url:'/#assignments',due_at:remind.toISOString(),updated_at:new Date().toISOString()};
      if(old)await x.c.request('/rest/v1/notification_reminders?id=eq.'+encodeURIComponent(old.id)+'&user_id=eq.'+encodeURIComponent(x.uid)+'&status=eq.pending',{method:'PATCH',headers:{Prefer:'return=minimal'},body:JSON.stringify(payload)});
      else await x.c.request('/rest/v1/notification_reminders',{method:'POST',headers:{Prefer:'return=minimal'},body:JSON.stringify({user_id:x.uid,dedupe_key:key,status:'pending',...payload})});
    }
    // A different device can have a partial local assignment list. Only cancel a known completed assignment here.
    const completed=new Set(localAssignments().filter(a=>a?.status==='complete'&&a.id&&a.dueDate).map(a=>'local-assignment:'+clean(a.id,90)+':'+a.dueDate));
    for(const old of existing)if(completed.has(old.dedupe_key)&&!want.has(old.dedupe_key)&&old.status==='pending'){
      if(!stillOwner())return;
      await x.c.request('/rest/v1/notification_reminders?id=eq.'+encodeURIComponent(old.id)+'&user_id=eq.'+encodeURIComponent(x.uid)+'&status=eq.pending',{method:'PATCH',headers:{Prefer:'return=minimal'},body:JSON.stringify({status:'cancelled',updated_at:new Date().toISOString()})});
    }
  }
  function fmt(v){try{return new Intl.DateTimeFormat(undefined,{dateStyle:'medium',timeStyle:'short'}).format(new Date(v))}catch{return String(v||'')}}
  async function open(){
    const epoch=++openEpoch,host=$('#v51-fallback');if(!host)return;
    let s;try{s=await load()}catch(e){if(epoch!==openEpoch||!host.isConnected||String(location.hash||'').toLowerCase()!=='#reminders')return;host.innerHTML='<div class="v121"><h1>Reminders unavailable</h1><p>'+esc(e.message||'Could not load reminders.')+'</p><button type="button" class="v121-btn" id="v121-retry">Retry</button></div>';$('#v121-retry').onclick=()=>open();return}
    if(epoch!==openEpoch||!host.isConnected||String(location.hash||'').toLowerCase()!=='#reminders')return;
    if(!s){host.innerHTML='<div class="v121"><div class="v121-k">SCHOLAVERUM · REMINDERS</div><h1>Reminders & notifications.</h1><p>Sign in to link devices and keep reminders synced.</p><button class="v121-btn" id="v121-signin">Sign in / Create account</button></div>';$('#v121-signin').onclick=()=>cloud()?.openAuth?.('signin');return}
    const sub=await bounded(subscription(),1500,'Device status timed out.').catch(()=>null);if(epoch!==openEpoch||!host.isConnected||String(location.hash||'').toLowerCase()!=='#reminders'||s.x.c.currentSession?.()?.user?.id!==s.x.uid)return;
    const current=s.devices.find(d=>d.endpoint===sub?.endpoint&&d.enabled);
    const perm=supported()?Notification.permission:'unsupported',linked=s.devices.filter(x=>x.enabled).length,seen=new Set(s.inbox.filter(r=>r.read_at).map(r=>r.id)),unread=s.inbox.filter(r=>!seen.has(r.id)).length;
    const iosHelp=isIOS()&&!standalone()?'<div class="v121-note">iPhone/iPad: add SCHOLAVERUM to your Home Screen and open it there before linking push notifications.</div>':'';
    host.innerHTML=`<div class="v121"><div class="v121-k">SCHOLAVERUM · REMINDERS</div><h1>Stay ahead without keeping SCHOLAVERUM open.</h1><p>Link the devices you use, set your own reminders and let SCHOLAVERUM remind you about tasks, homework, assignments and upcoming payments.</p>
      <div class="v121-grid"><section class="v121-card"><h2>Devices</h2><p>Link one or more devices to the same SCHOLAVERUM account. Each phone, tablet, laptop or PC is linked separately: open SCHOLAVERUM on that device, sign in and choose “Link this device”.</p><div class="v121-state"><span class="v121-pill ${linked?'ok':'warn'}">${linked} linked device${linked===1?'':'s'}</span><span class="v121-pill ${perm==='granted'?'ok':'warn'}">Permission: ${esc(perm)}</span><span class="v121-pill ${current&&perm==='granted'?'ok':'warn'}">${current&&perm==='granted'?'This device linked':'This device not linked'}</span></div><div class="v121-actions"><button type="button" class="v121-btn" id="v121-link">Link this device</button><button type="button" class="v121-btn alt" id="v121-test">Send test notification now</button></div>${iosHelp}<div class="v121-note">Smartwatches usually mirror notifications from the linked phone when watch notification mirroring is enabled.</div><div class="v121-list" id="v121-devices">${s.devices.length?s.devices.map(d=>'<div class="v121-item"><div><b>'+esc(d.device_label||d.platform||'Linked device')+(d.id===current?.id?' · This device':'')+'</b><span>Last seen '+esc(fmt(d.last_seen_at))+(d.enabled?' · enabled':' · disabled')+'</span></div><button class="v121-btn danger" data-v121-unlink="'+esc(d.id)+'">Unlink</button></div>').join(''):'<div class="v121-item"><div><b>No linked devices yet</b><span>Link this device to receive push reminders.</span></div></div>'}</div></section>
      <section class="v121-card"><h2>Set a reminder</h2><div class="v121-form"><input id="v121-title" placeholder="What should SCHOLAVERUM remind you about?"><div class="v121-row"><input id="v121-date" type="date"><input id="v121-time" type="time"></div><select id="v121-kind"><option value="custom">General reminder</option><option value="study">Study reminder</option><option value="homework">Homework</option><option value="assignment">Assignment</option></select><button type="button" class="v121-btn" id="v121-create">Set reminder</button></div><div class="v121-status" id="v121-status"></div><div class="v121-list" id="v121-reminders">${s.reminders.length?s.reminders.map(r=>'<div class="v121-item"><div><b>'+esc(r.title)+'</b><span>'+esc(r.kind)+' · '+esc(fmt(r.due_at))+'</span></div><button class="v121-btn danger" data-v121-cancel="'+esc(r.id)+'">Cancel</button></div>').join(''):'<div class="v121-item"><div><b>No pending reminders</b><span>Create one above whenever you need it.</span></div></div>'}</div></section>
      <section class="v121-card"><h2>Automatic reminders</h2><div class="v121-settings"><label class="v121-toggle"><b>Notifications enabled</b><input id="v121-enabled" type="checkbox" ${s.pref.enabled!==false?'checked':''}></label><label class="v121-toggle"><b>Assignments, homework & Planner tasks</b><input id="v121-task" type="checkbox" ${s.pref.task_reminders!==false?'checked':''}></label><label class="v121-toggle"><b>Payment & renewal reminders</b><input id="v121-payment" type="checkbox" ${s.pref.payment_reminders!==false?'checked':''}></label><label class="v121-toggle"><b>Study reminders</b><input id="v121-study" type="checkbox" ${s.pref.study_reminders!==false?'checked':''}></label><div class="v121-row"><label class="v121-form"><span>Daily study time</span><input id="v121-study-time" type="time" value="${esc(String(s.pref.study_time||'19:00').slice(0,5))}"></label><label class="v121-form"><span>Remind before task</span><select id="v121-lead">${[[15,'15 minutes'],[30,'30 minutes'],[60,'1 hour'],[120,'2 hours'],[1440,'1 day']].map(x=>'<option value="'+x[0]+'" '+(Number(s.pref.task_lead_minutes)===x[0]?'selected':'')+'>'+x[1]+'</option>').join('')}</select></label><label class="v121-form"><span>Account timezone (save to use ${esc(timezone())})</span><input value="${esc(s.pref.timezone||timezone())}" disabled></label></div><div class="v121-row"><label class="v121-form"><span>Quiet hours start</span><input id="v121-quiet-start" type="time" value="${esc(String(s.pref.quiet_hours_start||'22:00').slice(0,5))}"></label><label class="v121-form"><span>Quiet hours end</span><input id="v121-quiet-end" type="time" value="${esc(String(s.pref.quiet_hours_end||'07:00').slice(0,5))}"></label></div><button type="button" class="v121-btn alt" id="v121-save">Save notification settings</button></div></section>
      <section class="v121-card"><h2>Notification history · ${unread} unread</h2><p>Sent reminders from your account. Read status is synchronized across signed-in devices; “sent” means accepted for delivery, not confirmed displayed.</p><button type="button" class="v121-btn alt" id="v121-read-all" ${unread?'':'disabled'}>Mark all as read</button><div class="v121-list">${!s.inboxAvailable?'<p>History could not be loaded. Reopen this page to retry.</p>':s.inbox.length?s.inbox.map(r=>'<div class="v121-item"><div><b>'+esc(r.title)+'</b><span>'+esc(fmt(r.sent_at||r.due_at))+' · '+(seen.has(r.id)?'Read':'Unread')+'</span></div><button type="button" class="v121-btn alt" data-v121-read="'+esc(r.id)+'">'+(seen.has(r.id)?'Open':'Read &amp; open')+'</button></div>').join(''):'<p>No sent reminders yet.</p>'}</div></section>
      <section class="v121-card"><h2>How device linking works</h2><p>SCHOLAVERUM never links a device silently. Browser notification permission is only requested after you press “Link this device”. You can unlink any device here at any time.</p><div class="v121-note">Android, Windows, macOS and most modern desktop/mobile browsers support Web Push. On iPhone/iPad, Web Push works from an installed Home Screen web app. A smartwatch normally receives the phone’s mirrored notification rather than registering directly with the website.</div></section></div></div>`;
    const st=$('#v121-status');
    $('#v121-read-all').onclick=async()=>{try{if(await syncInboxRead(s.x.uid,s.inbox.map(r=>r.id)))open();else st.textContent='Could not synchronize read status.'}catch{st.textContent='Could not synchronize read status.'}};
    $$('[data-v121-read]').forEach(b=>b.onclick=async()=>{const r=s.inbox.find(z=>z.id===b.dataset.v121Read);if(!r)return;try{if(!await syncInboxRead(s.x.uid,[r.id]))throw Error('Could not synchronize read status.');const url=safeUrl(r.url);if(url==='/#reminders')open();else location.assign(url)}catch(e){st.textContent=clean(e.message||e,200)}});
    $('#v121-link').onclick=async e=>{const btn=e.currentTarget;btn.disabled=true;st.textContent='Linking this device…';try{await linkDevice();if(st.isConnected)st.textContent='Device linked. SCHOLAVERUM can now send notifications here.';setTimeout(open,450)}catch(err){if(st.isConnected)st.textContent=clean(err?.message||err,300)}finally{if(btn?.isConnected)btn.disabled=false}};
    $('#v121-test').onclick=async e=>{
      const btn=e.currentTarget;btn.disabled=true;st.textContent='Testing this device now…';
      let ackWait;
      try{
        const delivery=await ensureReminderDelivery();if(!delivery.linked)throw new Error(delivery.message.trim());const sub=await subscription();
        if(!sub?.endpoint)throw new Error('This device does not have an active push subscription yet. Link this device first.');
        const x=await ctx();if(!x)throw new Error('Sign in first.');
        const started=Date.now();ackWait=waitForPushAck(started,15000);
        const r=await x.c.request('/functions/v1/scholark-notify',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({action:'test',endpoint:sub.endpoint})}),d=await r.json().catch(()=>null);
        if(!r.ok||!d?.ok)throw new Error(d?.error||d?.code||'Test notification failed.');
        if(!d.sent)throw new Error(d?.noDevices?'This device is not linked on the server.':'The push service did not accept the test notification.');
        const ack=await ackWait.match(d.tag);
        if(ack?.displayOk===true){
          st.textContent='Test push reached this device and the service worker requested a system notification.'+(delivery.message||'');
        }else if(ack?.displayOk===false){
          throw new Error('The push reached this device, but the browser could not display the system notification: '+clean(ack.error||'unknown display error',180));
        }else{
          const local=await localDisplayProbe();
          st.textContent=local?'The push provider accepted the test, but this page did not receive a service-worker receipt. A local system-notification display check was requested.':'The push provider accepted the test, but no service-worker receipt arrived. Re-link this device and try again.';
        }
      }catch(err){st.textContent=clean(err?.message||err,300)}
      finally{ackWait?.cancel();if(btn?.isConnected)btn.disabled=false}
    };
    $('#v121-create').onclick=async e=>{const btn=e.currentTarget,title=clean($('#v121-title').value,180),date=$('#v121-date').value,time=$('#v121-time').value||'18:00';if(!title||!date){st.textContent='Add a reminder title and date.';return}btn.disabled=true;try{const kind=$('#v121-kind').value,when=new Date(date+'T'+time+':00');await createReminder({title,kind,when,url:'/#reminders'});const delivery=await ensureReminderDelivery().catch(()=>({message:' Device status could not be checked.'}));if(st.isConnected)st.textContent='Reminder saved.'+(delivery.message||'');setTimeout(()=>{if(String(location.hash||'').toLowerCase()!=='#reminders')history.replaceState(history.state,'',location.pathname+location.search+'#reminders');open()},350)}catch(err){if(st.isConnected)st.textContent=clean(err?.message||err,300)}finally{if(btn?.isConnected)btn.disabled=false}};
    $$('[data-v121-cancel]').forEach(b=>b.onclick=async()=>{b.disabled=true;try{await cancelReminder(b.dataset.v121Cancel);open()}catch(e){st.textContent=clean(e.message||e,200);b.disabled=false}});
    $$('[data-v121-unlink]').forEach(b=>b.onclick=async()=>{b.disabled=true;try{await unlinkDevice(b.dataset.v121Unlink);open()}catch(e){st.textContent=clean(e.message||e,200);b.disabled=false}});
    $('#v121-save').onclick=async e=>{const b=e.currentTarget;b.disabled=true;try{const saved=await savePrefs({enabled:$('#v121-enabled').checked,task_reminders:$('#v121-task').checked,payment_reminders:$('#v121-payment').checked,study_reminders:$('#v121-study').checked,study_time:$('#v121-study-time').value||'19:00',task_lead_minutes:Number($('#v121-lead').value)||60,quiet_hours_start:$('#v121-quiet-start').value||'22:00',quiet_hours_end:$('#v121-quiet-end').value||'07:00',timezone:timezone()});if(!saved)throw Error('Settings could not be saved.');st.textContent='Notification settings saved.';scheduleAssignmentSync(100)}catch(err){st.textContent=clean(err.message||err,200)}finally{b.disabled=false}};
    const tomorrow=new Date(Date.now()+86400000),localTomorrow=new Date(tomorrow.getTime()-tomorrow.getTimezoneOffset()*60000);$('#v121-date').value=localTomorrow.toISOString().slice(0,10);$('#v121-time').value='18:00';
  }
  async function onboardingNeeded(){
    const x=await ctx();if(!x)return false;
    try{const until=Number(localStorage.getItem(DISMISS_KEY)||0);if(until>Date.now())return false;if(localStorage.getItem(ONBOARD_KEY)==='1')return true}catch{}
    if(isIOS()&&!standalone())return true;
    if(!supported())return false;
    if(await currentDeviceReady())return false;
    return Notification.permission!=='denied';
  }
  function offerDeviceLink(){
    clearTimeout(onboardTimer);onboardTimer=setTimeout(async()=>{
      if(!(await onboardingNeeded()))return;
      if(blockingDialogOpen()){onboardTimer=setTimeout(offerDeviceLink,1200);return}
      let modal=$('#v121-onboard');if(!modal){modal=document.createElement('div');modal.id='v121-onboard';modal.className='v121-onboard';document.body.appendChild(modal)}
      modal.innerHTML='<div class="v121-onboard-card"><small>SCHOLAVERUM DEVICES</small><h2>Link one or more devices for reminders?</h2><p>Link this device now so SCHOLAVERUM can remind you about homework, assignments, reminders you create yourself and upcoming payments. You can link more phones, tablets, laptops or PCs later by signing in to the same account on each device. Compatible smartwatches normally receive the same SCHOLAVERUM alerts through notification mirroring from the linked phone.</p><div class="v121-actions"><button class="v121-btn" data-v121-onboard-link>Link this device</button><button class="v121-btn alt" data-v121-onboard-later>Not now</button></div><div class="v121-status"></div></div>';modal.classList.add('open');
      $('[data-v121-onboard-later]',modal).onclick=async()=>{try{localStorage.removeItem(ONBOARD_KEY);localStorage.setItem(DISMISS_KEY,String(Date.now()+86400000))}catch{}modal.classList.remove('open')};
      $('[data-v121-onboard-link]',modal).onclick=async e=>{const btn=e.currentTarget,st=$('.v121-status',modal);btn.disabled=true;try{await linkDevice();if(st?.isConnected)st.textContent='Device linked.';setTimeout(()=>modal.classList.remove('open'),550)}catch(err){if(st?.isConnected)st.textContent=clean(err?.message||err,300);if(btn?.isConnected)btn.disabled=false}};
    },500)
  }
  function scheduleAssignmentSync(ms=600){clearTimeout(syncTimer);syncTimer=setTimeout(()=>syncAssignments().catch(()=>{}),ms)}
  let lastResume=0;
  function resumeSync(){if(document.visibilityState==='hidden'||navigator.onLine===false||Date.now()-lastResume<30000)return;lastResume=Date.now();scheduleAssignmentSync(600)}
  addEventListener('online',resumeSync);
  document.addEventListener('visibilitychange',resumeSync);
  addEventListener('pageshow',resumeSync);
  addEventListener('scholark:assignments-changed',()=>scheduleAssignmentSync(450));
  addEventListener('scholark:notification-onboarding',()=>offerDeviceLink());
  addEventListener('scholark:auth-changed',e=>{openEpoch++;if(String(location.hash||'').toLowerCase()==='#reminders'){const h=$('#v51-fallback');if(h)h.textContent='Loading reminders…';open().catch(()=>{})}if(e.detail?.signedIn){offerDeviceLink();scheduleAssignmentSync(900)}});
  addEventListener('scholark-runtime-ready',()=>{sw().catch(()=>{});setTimeout(()=>{offerDeviceLink();scheduleAssignmentSync(1600)},900)},{once:true});
  window.__SCHOLARK_NOTIFICATIONS__={open,linkDevice,currentDeviceReady,offerDeviceLink,onboardingNeeded,syncAssignments,createReminder,release:RELEASE};
})();
