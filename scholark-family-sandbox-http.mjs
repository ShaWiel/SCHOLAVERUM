// Fixed-path dispatch for a separate sandbox staging origin; never self-mounts.
// Caller must inject existing trusted auth/session, origin and rate-limit adapters
// and use an isolated disposable database. Never mount on the production host.
import {createFamilyBilling} from './scholark-family-billing.mjs';
import {createFamilyAccountApi} from './scholark-family-account-api.mjs';
export const FAMILY_SANDBOX_PATHS=Object.freeze({account:'/api/family/sandbox/account',checkout:'/api/family/sandbox/checkout',webhook:'/api/family/sandbox/webhook'});
const response=(http,body)=>new Response(JSON.stringify(body),{status:http,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const bad=(http,code)=>response(http,{ok:false,code});
async function readBounded(request,limit){
  if(!/^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type')??'')||!request.body)throw 415;
  const length=request.headers.get('content-length');
  if(length!==null&&(!/^\d+$/.test(length)||Number(length)>limit))throw 413;
  const encoding=request.headers.get('content-encoding');if(encoding&&encoding.toLowerCase()!=='identity')throw 415;
  const reader=request.body.getReader(),chunks=[];let total=0;
  try{
    while(true){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>limit){await reader.cancel();throw 413;}chunks.push(Buffer.from(value));}
    if(length!==null&&Number(length)!==total)throw 400;
    return Buffer.concat(chunks,total);
  }finally{reader.releaseLock();}
}
const exactOrigin=value=>{try{const u=new URL(value);return u.protocol==='https:'&&value===u.origin&&u.hostname.includes('.')&&!u.username&&!u.password;}catch{return false;}};
export function createFamilySandboxHttp({enabled=false,stagingOrigin,productionOrigins,accountConfig,billingConfig}={}){
  if(enabled!==true)return async()=>bad(404,'FAMILY_NOT_AVAILABLE');
  if(!exactOrigin(stagingOrigin)||!Array.isArray(productionOrigins)||!productionOrigins.length||!productionOrigins.every(exactOrigin)||productionOrigins.includes(stagingOrigin)||billingConfig?.environment!=='sandbox')throw new TypeError('separate HTTPS staging origin and sandbox required');
  // Each domain must independently enforce verified actor, origin and rate guards.
  const account=createFamilyAccountApi({...accountConfig,enabled:true}),billing=createFamilyBilling({...billingConfig,enabled:true});
  return async function handle(request){
    try{
      if(!(request instanceof Request))return bad(400,'INVALID_FAMILY_REQUEST');
      const u=new URL(request.url);
      if(u.origin!==stagingOrigin||u.search||u.hash)return bad(404,'FAMILY_NOT_AVAILABLE');
      const route=Object.entries(FAMILY_SANDBOX_PATHS).find(([,p])=>p===u.pathname)?.[0];
      if(!route)return bad(404,'FAMILY_NOT_AVAILABLE'); // never falls through to legacy
      if(!['GET','POST'].includes(request.method)||(route==='webhook'&&request.method!=='POST'))return bad(405,'METHOD_NOT_ALLOWED');
      if(route!=='webhook'&&request.method==='POST'&&request.headers.get('origin')!==stagingOrigin)return bad(403,'CROSS_ORIGIN_BLOCKED');
      if(route!=='webhook'&&request.headers.get('sec-fetch-site')==='cross-site')return bad(403,'CROSS_ORIGIN_BLOCKED');
      let result;
      if(route==='webhook'){
        const bytes=await readBounded(request,1024*1024);
        result=await billing.webhook(bytes,request.headers.get('paddle-signature'));
      }else{
        let body;
        if(request.method==='POST'){
          const bytes=await readBounded(request,64*1024);
          try{body=JSON.parse(bytes.toString('utf8'));}catch{return bad(400,'INVALID_FAMILY_REQUEST');}
          if(!body||typeof body!=='object'||Array.isArray(body))return bad(400,'INVALID_FAMILY_REQUEST');
        }
        const guardedRequest={method:request.method,headers:request.headers,body,rawRequest:request};
        result=route==='account'?await account(guardedRequest):request.method==='GET'?await billing.status(guardedRequest):await billing.checkout(guardedRequest);
      }
      return response(result.http,result.body);
    }catch(e){return typeof e==='number'&&[400,413,415].includes(e)?bad(e,'INVALID_FAMILY_REQUEST'):bad(503,'FAMILY_TEMPORARILY_UNAVAILABLE');}
  };
}
