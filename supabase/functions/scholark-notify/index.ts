import { createClient } from "jsr:@supabase/supabase-js@2";
import webpushPkg from "npm:web-push@3.6.7";

const webpush:any=webpushPkg;
const SUPABASE_URL=Deno.env.get("SUPABASE_URL")||"";
const SERVICE_KEY=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||"";
const sb=createClient(SUPABASE_URL,SERVICE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
const SITE="https://scholark-app-shawiel.onrender.com";
const CORS_HEADERS={
  "access-control-allow-origin":SITE,
  "access-control-allow-headers":"authorization, apikey, x-client-info, content-type, x-retry-count, traceparent, tracestate, baggage, x-scholark-dispatch-key",
  "access-control-allow-methods":"POST, OPTIONS",
  "access-control-max-age":"86400",
  "vary":"Origin"
};
const j=(body:any,status=200)=>new Response(JSON.stringify(body),{status,headers:{...CORS_HEADERS,"content-type":"application/json","cache-control":"no-store"}});

function safeEq(a:string,b:string){if(!a||!b||a.length!==b.length)return false;let x=0;for(let i=0;i<a.length;i++)x|=a.charCodeAt(i)^b.charCodeAt(i);return x===0}
function hhmm(v:any){const m=String(v||"").match(/^(\d{1,2}):(\d{2})/);return m?Math.min(1439,Math.max(0,Number(m[1])*60+Number(m[2]))):0}
function localParts(tz:string){try{const parts=new Intl.DateTimeFormat("en-CA",{timeZone:tz||"UTC",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(new Date()),get=(k:string)=>parts.find(x=>x.type===k)?.value||"";return {minutes:Number(get("hour")||0)*60+Number(get("minute")||0),date:get("year")+"-"+get("month")+"-"+get("day")}}catch{const d=new Date();return {minutes:d.getUTCHours()*60+d.getUTCMinutes(),date:d.toISOString().slice(0,10)}}}
function localMinutes(tz:string){return localParts(tz).minutes}
function quiet(p:any){const now=localMinutes(p?.timezone||"UTC"),a=hhmm(p?.quiet_hours_start||"22:00"),b=hhmm(p?.quiet_hours_end||"07:00");return a===b?false:(a<b?now>=a&&now<b:now>=a||now<b)}
function safeUrl(v:any){const s=String(v||"/#dashboard").trim();return s.startsWith("/")&&!s.startsWith("//")?s:"/#dashboard"}
async function config(){const {data,error}=await sb.rpc("get_notification_dispatch_config");if(error||!data)throw new Error("notification_config_unavailable");return data}
async function prefs(uid:string){const {data,error}=await sb.from("notification_preferences").select("*").eq("user_id",uid).maybeSingle();if(error)throw new Error("notification_preferences_unavailable");return data||{enabled:true,task_reminders:true,payment_reminders:true,timezone:"UTC",task_lead_minutes:60,quiet_hours_start:"22:00",quiet_hours_end:"07:00"}}
// The delivery log already has a unique (user_id, subscription_id, dedupe_key).
// A short lease uses the existing failed state until the provider accepts the push.
// Conditional updates prevent concurrent claims during the lease; a crash after provider acceptance can still require a retry.
const CLAIM_MS=120000;
async function claimDelivery(uid:string,subscriptionId:string,key:string,previous:any){
  const stamp=new Date().toISOString();
  const row={user_id:uid,subscription_id:subscriptionId,dedupe_key:key,status:"failed",error:"dispatch-in-progress",delivered_at:stamp};
  if(!previous){
    const {data,error}=await sb.from("notification_delivery_log").insert(row).select("id").maybeSingle();
    if(error?.code==="23505")return null;
    if(error)throw new Error("notification_delivery_claim_failed");
    return data?{id:data.id,stamp}:null;
  }
  if(previous.status==="sent"||Date.now()-Date.parse(previous.delivered_at)<CLAIM_MS)return null;
  const {data,error}=await sb.from("notification_delivery_log").update(row).eq("id",previous.id).eq("status","failed").eq("delivered_at",previous.delivered_at).select("id").maybeSingle();
  if(error)throw new Error("notification_delivery_retry_claim_failed");
  return data?{id:data.id,stamp}:null;
}
async function finishDelivery(claim:any,status:string,errorText:string|null){
  const {error}=await sb.from("notification_delivery_log").update({status,error:errorText,delivered_at:new Date().toISOString()}).eq("id",claim.id).eq("delivered_at",claim.stamp);
  if(error)throw new Error("notification_delivery_finish_failed");
}
async function pushUser(uid:string,key:string,payload:any,cfg:any,targetEndpoint=""){
  let q=sb.from("push_subscriptions").select("id,endpoint,p256dh,auth").eq("user_id",uid).eq("enabled",true);
  if(targetEndpoint)q=q.eq("endpoint",targetEndpoint);
  const {data:subs,error:subError}=await q.order("id").limit(100);
  if(subError)throw new Error("notification_devices_unavailable");
  const {data:history,error:logError}=await sb.from("notification_delivery_log").select("id,subscription_id,status,delivered_at").eq("user_id",uid).eq("dedupe_key",key);
  if(logError)throw new Error("notification_delivery_history_unavailable");
  const logs=new Map<string,any>((history||[]).map((r:any)=>[r.subscription_id,r]));
  let sent=0,failed=0,pending=0,accepted=(history||[]).filter((r:any)=>r.status==="sent").length;
  if(!subs?.length)return {sent,failed,pending,accepted,noDevices:true};
  const isImmediate=String(payload?.kind||"")==="custom";
  const isTest=key.startsWith("test:")||key.startsWith("admin-test:");
  // Short-lived tests should never appear hours later. Scheduled push can wait
  // for a temporarily offline device instead of being discarded after one hour.
  const ttl=isTest?300:Math.max(60,Math.min(86400,Number(payload?.ttl)||3600));
  async function deliver(sub:any){
    const old=logs.get(sub.id);
    if(old?.status==="sent")return;
    const claim=await claimDelivery(uid,sub.id,key,old);
    if(!claim){pending++;return}
    let deliveryError:any=null;
    try{
      await webpush.sendNotification({endpoint:sub.endpoint,keys:{p256dh:sub.p256dh,auth:sub.auth}},JSON.stringify(payload),{TTL:ttl,urgency:isImmediate||isTest?"high":"normal",timeout:10000,vapidDetails:{subject:SITE,publicKey:cfg.vapid_public,privateKey:cfg.vapid_private}});
    }catch(e:any){deliveryError=e}
    if(!deliveryError){
      await finishDelivery(claim,"sent",null);
      sent++;accepted++;
    }else{
      const code=Number(deliveryError?.statusCode||deliveryError?.status||0);
      // Do not store provider responses: they may include a subscription endpoint.
      await finishDelivery(claim,"failed",code?"push_http_"+code:"push_transport_error");
      failed++;
      if(code===404||code===410){
        const {error}=await sb.from("push_subscriptions").update({enabled:false,updated_at:new Date().toISOString()}).eq("id",sub.id);
        if(error)pending++;
      }else pending++;
    }
  }
  for(let i=0;i<subs.length;i+=5)await Promise.all(subs.slice(i,i+5).map(deliver));
  return {sent,failed,pending,accepted};
}
async function dispatchCustom(cfg:any){
  const now=new Date();
  const {data:rows,error:readError}=await sb.from("notification_reminders").select("id,user_id,kind,title,body,url,due_at,dedupe_key").eq("status","pending").lte("due_at",now.toISOString()).order("due_at").limit(300);
  if(readError)throw new Error("notification_dispatch_read_failed");
  let sent=0;
  for(const r of rows||[]){
    const p=await prefs(r.user_id),explicit=!String(r.dedupe_key||'').startsWith('local-assignment:');if(p.enabled===false||(!explicit&&quiet(p)))continue;
    if(r.kind==="payment"&&p.payment_reminders===false)continue;
    if(["task","assignment","homework"].includes(r.kind)&&p.task_reminders===false)continue;
    const key=r.dedupe_key||("reminder:"+r.id);
    const out=await pushUser(r.user_id,key,{title:r.title||"SCHOLAVERUM reminder",body:r.body||"",url:safeUrl(r.url),tag:key,kind:r.kind,ttl:explicit?86400:3600},cfg);
    sent+=out.sent||0;
    if(out.accepted>0&&(out.pending===0||now.getTime()-Date.parse(r.due_at)>86400000)){const {error}=await sb.from("notification_reminders").update({status:"sent",sent_at:new Date().toISOString(),updated_at:new Date().toISOString()}).eq("id",r.id).eq("status","pending");if(error)throw new Error("notification_reminder_completion_failed")}
  }
  return sent;
}
function plannerType(notes:any){const s=String(notes||"");const m=s.match(/"type"\s*:\s*"([^"]+)"/i);return String(m?.[1]||"task").toLowerCase()}
async function dispatchPlanner(cfg:any){
  const now=Date.now(),until=new Date(now+24*60*60*1000).toISOString(),from=new Date(now-60*60*1000).toISOString();
  const {data:rows,error:readError}=await sb.from("planner_tasks").select("id,user_id,title,subject,notes,due_at,status").in("status",["todo","doing"]).not("due_at","is",null).gte("due_at",from).lte("due_at",until).limit(500);
  if(readError)throw new Error("notification_dispatch_read_failed");
  let sent=0;
  for(const r of rows||[]){
    const p=await prefs(r.user_id);if(p.enabled===false||p.task_reminders===false||quiet(p))continue;
    const due=new Date(r.due_at).getTime(),lead=Math.max(5,Math.min(1440,Number(p.task_lead_minutes)||60))*60000;
    if(now<due-lead||now>due+15*60000)continue;
    const type=plannerType(r.notes),kind=type==="homework"?"homework":"task",key="planner:"+r.id+":"+r.due_at+":"+Math.round(lead/60000);
    const out=await pushUser(r.user_id,key,{title:kind==="homework"?"Homework reminder":"Task reminder",body:(r.title||"Study task")+(r.subject?" · "+r.subject:""),url:"/#planner",tag:key,kind,ttl:Math.max(60,Math.floor((due+15*60000-now)/1000))},cfg);sent+=out.sent||0;
  }
  return sent;
}
async function dispatchPayments(cfg:any){
  const now=Date.now(),until=new Date(now+4*24*60*60*1000).toISOString();
  const {data:rows,error:readError}=await sb.from("billing_subscriptions").select("user_id,plan,status,current_period_end,paddle_subscription_id").in("status",["active","past_due"]).not("current_period_end","is",null).lte("current_period_end",until).limit(500);
  if(readError)throw new Error("notification_dispatch_read_failed");
  let sent=0;
  for(const r of rows||[]){
    const p=await prefs(r.user_id);if(p.enabled===false||p.payment_reminders===false||quiet(p))continue;
    const end=new Date(r.current_period_end).getTime(),remaining=end-now;
    let key="",title="",body="";
    if(r.status==="past_due"){const day=new Date().toISOString().slice(0,10);key="payment:past-due:"+String(r.paddle_subscription_id||r.user_id)+":"+day;title="SCHOLAVERUM payment needs attention";body="Your "+String(r.plan||"paid")+" plan payment is past due. Open billing to review it."}
    else if(remaining>0&&remaining<=24*60*60*1000){key="payment:1d:"+String(r.paddle_subscription_id||r.user_id)+":"+r.current_period_end;title="SCHOLAVERUM payment reminder";body="Your "+String(r.plan||"paid")+" plan is scheduled to renew within 24 hours."}
    else if(remaining>24*60*60*1000&&remaining<=72*60*60*1000){key="payment:3d:"+String(r.paddle_subscription_id||r.user_id)+":"+r.current_period_end;title="SCHOLAVERUM payment reminder";body="Your "+String(r.plan||"paid")+" plan is scheduled to renew within 3 days."}
    if(!key)continue;
    const out=await pushUser(r.user_id,key,{title,body,url:"/#home",tag:key,kind:"payment"},cfg);sent+=out.sent||0;
  }
  return sent;
}
async function dispatchStudy(cfg:any){
  const {data:rows,error:readError}=await sb.from("notification_preferences").select("user_id,enabled,study_reminders,study_time,timezone,quiet_hours_start,quiet_hours_end").eq("enabled",true).eq("study_reminders",true).limit(500);
  if(readError)throw new Error("notification_dispatch_read_failed");
  let sent=0;
  for(const p of rows||[]){
    if(quiet(p))continue;
    const local=localParts(p.timezone||"UTC"),target=hhmm(p.study_time||"19:00");
    // Catch up after a delayed cron run, but never send before the scheduled minute.
    if(local.minutes<target||local.minutes-target>30)continue;
    const key="study:daily:"+p.user_id+":"+local.date;
    const out=await pushUser(p.user_id,key,{title:"Time to study with SCHOLAVERUM",body:"Your study reminder is here. Open your workspace and continue where you left off.",url:"/#dashboard",tag:key,kind:"study",ttl:Math.max(60,(31-(local.minutes-target))*60)},cfg);sent+=out.sent||0;
  }
  return sent;
}

async function requestUser(req:Request){
  const raw=req.headers.get("authorization")||"";
  const token=raw.replace(/^Bearer\s+/i,"").trim();
  if(!token)return null;
  const {data,error}=await sb.auth.getUser(token);
  return error?null:(data?.user||null);
}

Deno.serve(async(req)=>{
  if(req.method==="OPTIONS")return new Response(null,{status:204,headers:CORS_HEADERS});
  if(req.method!=="POST")return j({ok:false,code:"METHOD_NOT_ALLOWED"},405);
  try{
    const body=await req.json().catch(()=>({})),action=String(body?.action||"dispatch"),cfg=await config();
    if(action==="test"){
      const user=await requestUser(req);
      if(!user)return j({ok:false,code:"UNAUTHORIZED"},401);
      const endpoint=String(body?.endpoint||"").slice(0,2048);
      if(!endpoint.startsWith("https://"))return j({ok:false,code:"INVALID_ENDPOINT"},400);
      const key="test:"+user.id+":"+Date.now();
      const out=await pushUser(user.id,key,{title:"SCHOLAVERUM test notification",body:"Your linked device is ready for reminders.",url:"/#reminders",tag:key,kind:"custom"},cfg,endpoint);
      return j({ok:(out.sent||0)>0,tag:key,targeted:true,...out});
    }
    const key=req.headers.get("x-scholark-dispatch-key")||"";
    if(!safeEq(key,String(cfg.dispatch_secret||"")))return j({ok:false,code:"UNAUTHORIZED"},401);
    if(action==="admin_test"){
      const uid=String(body?.user_id||"");
      if(!/^[0-9a-f-]{36}$/i.test(uid))return j({ok:false,code:"INVALID_USER"},400);
      const dedupe="admin-test:"+uid+":"+Date.now();
      const out=await pushUser(uid,dedupe,{title:"SCHOLAVERUM reminder test",body:"Push delivery is working on this linked device.",url:"/#reminders",tag:dedupe,kind:"custom"},cfg);
      return j({ok:(out.sent||0)>0,...out});
    }
    if(action!=="dispatch")return j({ok:false,code:"UNKNOWN_ACTION"},400);
    const [custom,planner,payments,study]=await Promise.all([dispatchCustom(cfg),dispatchPlanner(cfg),dispatchPayments(cfg),dispatchStudy(cfg)]);
    return j({ok:true,custom,planner,payments,study,at:new Date().toISOString()});
  }catch(e:any){return j({ok:false,code:"DISPATCH_FAILED",error:String(e?.message||e).slice(0,300)},500)}
});

