// Independent Family staging host assembly. No import in the production server.
// This module does not open a listener, migrate a database or read environment secrets.
import {createServer} from 'node:http';
import {createFamilyStageSecurity,stageError,stageJson,stageOrigin} from './scholark-family-stage-security.mjs';
import {createConfiguredFamilySandboxHttp} from './scholark-family-sandbox-catalog.mjs';
import {createFamilyPgAdapter} from './scholark-family-account-api.mjs';
import {createFamilyBillingPgAdapter} from './scholark-family-billing.mjs';
import {FAMILY_SANDBOX_PATHS} from './scholark-family-sandbox-http.mjs';
const SESSION_ROUTES=new Set(['/stage/session','/stage/logout','/stage/invitations']);
export const FAMILY_STAGE_PAGE_ROUTES=Object.freeze(['/','/stage/assets/dashboard.css','/stage/assets/app.mjs','/stage/assets/scholark-family-dashboard.mjs','/stage/assets/scholark-family-learning-panel.mjs','/stage/assets/scholark-family-learning.mjs','/stage/assets/scholark-family-sandbox-browser.mjs']);
const FAMILY_ROUTES=new Set(Object.values(FAMILY_SANDBOX_PATHS));
const RESERVED_PROD='https://scholark-app-shawiel.onrender.com';
export const FAMILY_STAGE_DB_GUARD_SQL=`SELECT current_database() AS db, current_user AS role, session_user AS session_role,
  (SELECT nonce FROM scholaverum_stage_meta.marker) AS marker,
  (SELECT rolcanlogin AND NOT (rolsuper OR rolcreaterole OR rolcreatedb OR rolreplication OR rolbypassrls) FROM pg_catalog.pg_roles WHERE rolname=current_user) AS restricted,
  NOT pg_catalog.has_database_privilege(current_user,current_database(),'CREATE,TEMPORARY') AND NOT EXISTS (SELECT 1 FROM pg_catalog.pg_auth_members WHERE member=(SELECT oid FROM pg_catalog.pg_roles WHERE rolname=current_user))
  AND NOT pg_catalog.has_schema_privilege(current_user,'auth','CREATE,USAGE') AND NOT pg_catalog.has_schema_privilege(current_user,'scholaverum_family','CREATE')
  AND NOT pg_catalog.has_schema_privilege(current_user,'scholaverum_stage_meta','CREATE')
  AND NOT pg_catalog.has_schema_privilege(current_user,'public','CREATE')
  AND NOT pg_catalog.has_table_privilege(current_user,(SELECT c.oid FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='auth' AND c.relname='users'),'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
  AND NOT pg_catalog.has_table_privilege(current_user,'scholaverum_stage_meta.marker','INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') AS scoped,
  NOT EXISTS (SELECT 1 FROM pg_catalog.pg_namespace WHERE nspname NOT IN ('public','auth','scholaverum_family','scholaverum_stage_meta','information_schema') AND nspname NOT LIKE 'pg_%') AS separate`;
function configuration({enabled,origin,productionOrigins,marker,connect,webhookSecret}){
  if(enabled!==true||!stageOrigin(origin)||!Array.isArray(productionOrigins)||!productionOrigins.includes(RESERVED_PROD)||!productionOrigins.every(stageOrigin)||productionOrigins.includes(origin)||!/^https:\/\/scholaverum-family-sandbox(?:-[a-z0-9]+)?\.onrender\.com$/.test(origin)||!/^[a-f0-9]{48}$/.test(marker??'')||typeof connect!=='function'||typeof webhookSecret!=='string'||webhookSecret.length<32)throw new TypeError('explicit separate Family sandbox configuration required');
}
// A fresh, private connection for every operation. No SQL from HTTP inputs; only
// fixed statements from the existing account and billing adapters. No fallback.
export function createAttestedFamilyStageQuery({connect,marker}={}){
  if(typeof connect!=='function'||!/^[a-f0-9]{48}$/.test(marker??''))throw new TypeError('private stage database marker required');
  async function using(operation){
    const client=await connect();if(typeof client?.query!=='function'||typeof client?.release!=='function')throw new Error('FAMILY_STAGE_DB_UNAVAILABLE');
    let discard=true;
    try{
      const result=await client.query(FAMILY_STAGE_DB_GUARD_SQL,[]),row=result?.rows?.[0];
      if(result.rows.length!==1||row?.db!=='family_stage'||row.role!=='family_stage_runtime'||row.session_role!==row.role||row.marker!==marker||row.restricted!==true||row.scoped!==true||row.separate!==true)throw new Error('FAMILY_STAGE_DB_ISOLATION_REQUIRED');
      discard=false;return await operation(client);
    }finally{client.release(discard);}
  }
  return Object.freeze({verify:()=>using(async()=>true),query:(sql,args)=>using(client=>client.query(sql,args))});
}
export async function createFamilyStageHost(config={}){
  configuration(config);
  const {origin,productionOrigins,marker,connect,provider,legacyPriceIds,webhookSecret,actors,browserClientToken}=config;
  if(browserClientToken!==undefined&&(typeof browserClientToken!=='string'||!/^test_[A-Za-z0-9_-]{10,120}$/.test(browserClientToken)))throw new TypeError('sandbox browser token required');
  const security=createFamilyStageSecurity({origin,actors});
  const db=createAttestedFamilyStageQuery({connect,marker});await db.verify(); // fail before contacting even sandbox provider
  const auth={authenticate:security.authenticate,allowOrigin:security.allowOrigin,rateLimit:security.rateLimit,purchaseEligible:security.purchaseEligible};
  const family=await createConfiguredFamilySandboxHttp({enabled:true,stagingOrigin:origin,productionOrigins,accountConfig:{...auth,db:createFamilyPgAdapter(db.query),deliverInvite:security.deliverInvite,learningEnabled:true,creditManagementEnabled:true,familyAiEnabled:false},billingConfig:{...auth,db:createFamilyBillingPgAdapter(db.query),environment:'sandbox',provider,legacyPriceIds,webhookSecret}});
  return async request=>{
    const url=new URL(request.url);if(url.origin!==origin||url.search||url.hash)return stageError(404,'FAMILY_NOT_AVAILABLE');
    if(url.pathname==='/healthz'&&request.method==='GET'){
      try{await db.verify();return stageJson(200,{ok:true});}catch{return stageError(503,'FAMILY_TEMPORARILY_UNAVAILABLE');}
    }
    if(url.pathname==='/stage/config'&&request.method==='GET'&&browserClientToken){
      const actor=await security.authenticate(request);if(!actor)return stageError(401,'AUTH_REQUIRED');
      if(!await security.purchaseEligible(actor))return stageError(403,'FAMILY_CHECKOUT_UNAVAILABLE');
      if(!await security.rateLimit({actorId:actor.id,method:'GET'}))return stageError(429,'RATE_LIMITED');
      return stageJson(200,{ok:true,clientToken:browserClientToken});
    }
    if(SESSION_ROUTES.has(url.pathname))return security.handle(request);
    if(FAMILY_ROUTES.has(url.pathname))return family(request);
    return stageError(404,'FAMILY_NOT_AVAILABLE');
  };
}
// Node's HTTP listener is independent of the primary app. Render terminates TLS;
// Host must be the exact staging host, not an untrusted X-Forwarded-* header.
// All inputs are bounded before forwarding to the web-standard dispatcher.
export function createFamilyStageServer({origin,handle}={}){
  if(!stageOrigin(origin)||typeof handle!=='function')throw new TypeError('stage handler required');
  const host=new URL(origin).host;let active=0;
  const known=new Set([...SESSION_ROUTES,...FAMILY_ROUTES,...FAMILY_STAGE_PAGE_ROUTES,'/stage/config','/healthz']);
  const single=new Set(['host','origin','cookie','content-length','transfer-encoding','content-type','content-encoding','sec-fetch-site','paddle-signature']);
  const server=createServer({maxHeaderSize:8192,requestTimeout:15000,headersTimeout:10000,keepAliveTimeout:3000},async (req,res)=>{
    const send=async response=>{if(res.destroyed||res.writableEnded)return;res.writeHead(response.status,Object.fromEntries(response.headers));res.end(Buffer.from(await response.arrayBuffer()));};
    if(active>=16){res.setHeader('Connection','close');await send(stageError(503,'FAMILY_TEMPORARILY_UNAVAILABLE'));return;}
    active++;
    try{
      const count=new Set(),headers=new Headers();
      for(let i=0;i<req.rawHeaders.length;i+=2){const name=req.rawHeaders[i].toLowerCase();if(single.has(name)&&count.has(name)){res.setHeader('Connection','close');await send(stageError(400,'INVALID_FAMILY_REQUEST'));return;}count.add(name);headers.append(name,req.rawHeaders[i+1]);}
      if(headers.get('host')!==host||!known.has(req.url)){res.setHeader('Connection','close');await send(stageError(404,'FAMILY_NOT_AVAILABLE'));return;}
      if(!['GET','POST'].includes(req.method)){res.setHeader('Connection','close');await send(stageError(405,'METHOD_NOT_ALLOWED'));return;}
      const limit=req.url===FAMILY_SANDBOX_PATHS.webhook?1024*1024:req.url==='/stage/session'?512:64*1024;
      const length=headers.get('content-length');if(length!==null&&(!/^\d+$/.test(length)||Number(length)>limit)){res.setHeader('Connection','close');await send(stageError(413,'INVALID_FAMILY_REQUEST'));return;}
      if(req.method==='GET'&&((length!==null&&Number(length)>0)||headers.has('transfer-encoding'))){res.setHeader('Connection','close');await send(stageError(400,'INVALID_FAMILY_REQUEST'));return;}
      if(headers.has('content-encoding')&&headers.get('content-encoding')!=='identity'){res.setHeader('Connection','close');await send(stageError(415,'INVALID_FAMILY_REQUEST'));return;}
      const parts=[];let bytes=0;
      // Iterate manually; on an oversize chunk stop reading, respond, and close
      // rather than buffering a hostile payload or aborting the socket before reply.
      for await(const chunk of req.iterator({destroyOnReturn:false})){bytes+=chunk.length;if(bytes>limit){res.setHeader('Connection','close');await send(stageError(413,'INVALID_FAMILY_REQUEST'));return;}parts.push(chunk);}
      if(length!==null&&Number(length)!==bytes){await send(stageError(400,'INVALID_FAMILY_REQUEST'));return;}
      const response=await handle(new Request(origin+req.url,{method:req.method,headers,body:req.method==='POST'?Buffer.concat(parts,bytes):undefined}));
      await send(response);
    }catch{await send(stageError(503,'FAMILY_TEMPORARILY_UNAVAILABLE'));}finally{active--;}
  });
  server.maxConnections=32;server.maxRequestsPerSocket=100;server.setTimeout(45000,socket=>socket.destroy());
  return server;
}
