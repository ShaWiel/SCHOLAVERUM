// Separate synthetic test identities only; no production auth, emails or memory.
import {createHash,randomBytes,timingSafeEqual} from 'node:crypto';
const TOKEN=/^[A-Za-z0-9_-]{43}$/;
const SHA=/^[a-f0-9]{64}$/;
const COOKIE='__Host-family-stage';
const SESSION_MS=60*60*1000;
const MINUTE=60_000;
const digest=value=>createHash('sha256').update(value).digest('hex');
const fixed=(a,b)=>timingSafeEqual(Buffer.from(a,'hex'),Buffer.from(b,'hex'));
const cookieValue=token=>`${COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${SESSION_MS/1000}`;
export const clearStageCookie=`${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`;
export const stageJson=(status,value,extra={})=>new Response(JSON.stringify(value),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Robots-Tag':'noindex, nofollow','X-Frame-Options':'DENY',...extra}});
export const stageError=(status,code)=>stageJson(status,{ok:false,code});
export function stageOrigin(value){try{const url=new URL(value);return url.protocol==='https:'&&value===url.origin&&url.hostname.includes('.')&&!url.port;}catch{return false;}}
// Only exact, distinct HTTPS origins belong to the production exclusion list.
export function separateFamilyOrigins(values,stage){
  if(!stageOrigin(stage)||!Array.isArray(values)||!values.every(value=>typeof value==='string'&&/^https:\/\/[a-z0-9.-]+\.[a-z]{2,}$/.test(value)&&stageOrigin(value)))return false;
  const production=new Set(values);
  return production.size===values.length&&production.has('https://scholark-app-shawiel.onrender.com')&&!production.has(stage);
}

// Fixed synthetic actor IDs match the disposable PostgreSQL fixture. No client may
// set IDs, email verification or payer eligibility. Store only high-entropy code hashes.
export function createFamilyStageSecurity({origin,actors,now=Date.now}={}){
  if(!stageOrigin(origin)||!Array.isArray(actors)||actors.length<2||actors.length>30||typeof now!=='function')throw new TypeError('isolated stage identities required');
  const byNumber=new Map(),byEmail=new Map(),hashes=new Set();
  for(const {number,codeHash,purchaseEligible} of actors){
    if(!Number.isInteger(number)||number<1||number>30||!SHA.test(codeHash??'')||hashes.has(codeHash)||byNumber.has(number)||typeof purchaseEligible!=='boolean')throw new TypeError('unique synthetic actor and code hash required');
    const actor=Object.freeze({id:'00000000-0000-4000-8000-'+String(number).padStart(12,'0'),email:`stage-${number}@example.test`,emailVerified:true});
    const record=Object.freeze({actor,codeHash,purchaseEligible});byNumber.set(number,record);byEmail.set(actor.email,record);hashes.add(codeHash);
  }
  const sessions=new Map(),actorSessions=new Map(),buckets=new Map(),inboxes=new Map();
  // Bounded keys: per configured synthetic account, fixed global and per actor/method.
  function take(key,max){const at=now(),previous=buckets.get(key);const b=previous&&at-previous.at<MINUTE?previous:{at,count:0};if(b.count>=max)return false;b.count++;buckets.set(key,b);return true;}
  const sameOrigin=request=>request.headers.get('origin')===origin&&request.headers.get('sec-fetch-site')!=='cross-site';
  function getToken(headers){const parts=(headers.get('cookie')??'').split(';').map(v=>v.trim()).filter(v=>v.startsWith(COOKIE+'='));if(parts.length!==1)return null;const value=parts[0].slice(COOKIE.length+1);return TOKEN.test(value)?digest(value):null;}
  function session(headers){const key=getToken(headers),entry=key?sessions.get(key):null;if(!entry)return null;if(entry.expires<=now()){sessions.delete(key);if(actorSessions.get(entry.record.actor.id)===key)actorSessions.delete(entry.record.actor.id);return null;}return {key,...entry};}
  const authenticate=async request=>request.headers.get('sec-fetch-site')==='cross-site'?null:session(request.headers)?.record.actor??null;
  const purchaseEligible=async actor=>{const record=byEmail.get(actor?.email);return !!record&&record.actor.id===actor?.id&&record.purchaseEligible===true;};
  const rateLimit=async ({actorId,method})=>[...byNumber.values()].some(r=>r.actor.id===actorId)&&['GET','POST'].includes(method)&&take(actorId+':'+method,method==='POST'?30:120);
  // Private, volatile sink: only the named synthetic recipient can retrieve tokens.
  // No email, no external push, no logs. Expired entries removed before access.
  function pending(email){const list=(inboxes.get(email)??[]).filter(i=>i.expires>now());inboxes.set(email,list);return list;}
  async function deliverInvite({recipientEmail,token,expiresAt}){
    const email=String(recipientEmail??'').toLowerCase();const expires=Date.parse(expiresAt);
    if(!byEmail.has(email)||!TOKEN.test(token??'')||!Number.isFinite(expires)||expires<=now()||expires>now()+8*86400000)return false;
    const list=pending(email);if(list.length>=8)return false;list.push({token,expires});return true;
  }
  async function handle(request){
    const url=new URL(request.url);
    if(url.origin!==origin||url.search||url.hash||request.headers.get('sec-fetch-site')==='cross-site')return stageError(404,'FAMILY_NOT_AVAILABLE');
    if(url.pathname==='/stage/session'&&request.method==='POST'){
      if(!sameOrigin(request))return stageError(403,'CROSS_ORIGIN_BLOCKED');
      if(!take('login-global',40))return stageError(429,'RATE_LIMITED');
      if(!/^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type')??'')||!request.body)return stageError(415,'INVALID_TEST_LOGIN');
      let data;try{const reader=request.body.getReader(),parts=[];let count=0;try{while(true){const {done,value}=await reader.read();if(done)break;count+=value.byteLength;if(count>512){await reader.cancel();return stageError(413,'INVALID_TEST_LOGIN');}parts.push(Buffer.from(value));}}finally{reader.releaseLock();}data=JSON.parse(Buffer.concat(parts).toString('utf8'));}catch{return stageError(400,'INVALID_TEST_LOGIN');}
      const record=Number.isInteger(data?.account)?byNumber.get(data.account):null;
      if(record&&!take('login:'+data.account,6))return stageError(429,'RATE_LIMITED');
      const valid=typeof data?.code==='string'&&TOKEN.test(data.code);const computed=digest(valid?data.code:'invalid');
      if(!fixed(computed,record?.codeHash??'0'.repeat(64))||!record||!valid)return stageError(401,'AUTH_REQUIRED');
      // Replace any previous session for this synthetic actor; never reuse cookies.
      const old=actorSessions.get(record.actor.id),existing=session(request.headers);if(old)sessions.delete(old);if(existing){sessions.delete(existing.key);actorSessions.delete(existing.record.actor.id);}
      const token=randomBytes(32).toString('base64url'),key=digest(token);sessions.set(key,{record,expires:now()+SESSION_MS});actorSessions.set(record.actor.id,key);
      return stageJson(200,{ok:true},{'Set-Cookie':cookieValue(token)});
    }
    if(url.pathname==='/stage/logout'&&request.method==='POST'){
      if(!sameOrigin(request))return stageError(403,'CROSS_ORIGIN_BLOCKED');const s=session(request.headers);if(s){sessions.delete(s.key);actorSessions.delete(s.record.actor.id);}return stageJson(200,{ok:true},{'Set-Cookie':clearStageCookie});
    }
    if(['/stage/session','/stage/invitations'].includes(url.pathname)&&request.method==='GET'){
      const actor=await authenticate(request);if(!actor)return stageError(401,'AUTH_REQUIRED');if(!await rateLimit({actorId:actor.id,method:'GET'}))return stageError(429,'RATE_LIMITED');
      return url.pathname==='/stage/session'?stageJson(200,{ok:true,actorId:actor.id,email:actor.email}):stageJson(200,{ok:true,invitations:pending(actor.email).map(i=>({token:i.token,expiresAt:new Date(i.expires).toISOString()}))});
    }
    return stageError(404,'FAMILY_NOT_AVAILABLE');
  }
  return Object.freeze({authenticate,allowOrigin:async r=>sameOrigin(r),rateLimit,purchaseEligible,deliverInvite,handle});
}
