// Strict Render-only startup config. No default DB URL, live keys, or fallback.
import {readStageDbSecrets} from './db-secrets.mjs';
import {INDIVIDUAL_SANDBOX_PRICE_IDS} from '../scholark-family-sandbox-catalog.mjs';
const WORKSPACE='tea-dcj8vtrncjis73fqeu50';
const PROD_SERVICE='srv-d9u3r3ht0dsc73cgkch0';
const PROD_ORIGIN='https://scholark-app-shawiel.onrender.com';
const bad=()=>{throw new Error('FAMILY_STAGE_CONFIG_INVALID');};
const own=(v)=>typeof v==='string'&&v.length>0;
const secret=(v)=>typeof v==='string'&&/^[!-~]{32,250}$/.test(v);
const origin=v=>typeof v==='string'&&/^https:\/\/[a-z0-9.-]+\.[a-z]{2,}$/.test(v);
export function readFamilyStageConfig(env){
  if(!env||env.FAMILY_STAGE_ENABLED!=='true'||env.RENDER!=='true'||env.FAMILY_STAGE_WORKSPACE_ID!==WORKSPACE||
     !/^srv-[a-z0-9]{20}$/.test(env.RENDER_SERVICE_ID??'')||env.RENDER_SERVICE_ID===PROD_SERVICE||env.RENDER_SERVICE_ID!==env.FAMILY_STAGE_RENDER_SERVICE_ID||
     env.RENDER_GIT_REPO_SLUG?.toLowerCase()!=='shawiel/scholaverum'||env.RENDER_GIT_BRANCH!=='feature/family-plan-foundation'||env.IS_PULL_REQUEST==='true'||
     !/^[a-f0-9]{40}$/.test(env.FAMILY_STAGE_APPROVED_SHA??'')||env.RENDER_GIT_COMMIT!==env.FAMILY_STAGE_APPROVED_SHA||
     !/^scholaverum-family-sandbox(?:-[a-z0-9]+)?\.onrender\.com$/.test(env.RENDER_EXTERNAL_HOSTNAME??'')||/^scholaverum-family-sandbox-bootstrap(?:-|\.)/.test(env.RENDER_EXTERNAL_HOSTNAME??'')||env.RENDER_EXTERNAL_URL!=='https://'+env.RENDER_EXTERNAL_HOSTNAME)bad();
  // Explicitly refuse copied live environments. PG env vars are not a fallback.
  if(Object.keys(env).some(key=>/^(?:FAMILY_STAGE_BOOTSTRAP_.*|DATABASE_URL|DIRECT_URL|SUPABASE_.*|PADDLE_(?:API_KEY|WEBHOOK_SECRET|CLIENT_TOKEN|ENVIRONMENT)|GEMINI_API_KEY|GOOGLE_API_KEY|OPENAI_API_KEY|POLLINATIONS_.*|PG[A-Z_]+)$/.test(key)&&own(env[key])))bad();
  const host=env.FAMILY_STAGE_DB_HOST,id=env.FAMILY_STAGE_DB_ID;
  let dbSecrets;try{dbSecrets=readStageDbSecrets(env,id);}catch{bad();}
  if(!/^dpg-[a-z0-9]{20}$/.test(id??'')||typeof host!=='string'||!new RegExp('^'+id+'-[a-z]$').test(host))bad();
  if(!/^pdl_sdbx_apikey_[A-Za-z0-9_-]{30,200}$/.test(env.FAMILY_PADDLE_SANDBOX_API_KEY??'')||!/^test_[A-Za-z0-9_-]{10,120}$/.test(env.FAMILY_PADDLE_SANDBOX_CLIENT_TOKEN??'')||!secret(env.FAMILY_PADDLE_SANDBOX_WEBHOOK_SECRET))bad();
  if(!/^[0-9]{1,5}$/.test(env.PORT??'')||Number(env.PORT)<1024||Number(env.PORT)>65535||[18012,18013,19099].includes(Number(env.PORT)))bad();
  let actors,productionOrigins,legacyPriceIds;
  try{actors=JSON.parse(env.FAMILY_STAGE_ACTORS_JSON??'');productionOrigins=JSON.parse(env.FAMILY_STAGE_PRODUCTION_ORIGINS_JSON??'');legacyPriceIds=JSON.parse(env.FAMILY_PADDLE_SANDBOX_LEGACY_PRICE_IDS_JSON??'');}catch{bad();}
  if(!Array.isArray(actors)||actors.length<2||actors.length>30||!actors.every(a=>a&&Object.keys(a).length===3&&Object.hasOwn(a,'number')&&Object.hasOwn(a,'codeHash')&&Object.hasOwn(a,'purchaseEligible')))bad();
  if(!Array.isArray(productionOrigins)||!productionOrigins.includes(PROD_ORIGIN)||!productionOrigins.every(origin)||new Set(productionOrigins).size!==productionOrigins.length||productionOrigins.includes(env.RENDER_EXTERNAL_URL))bad();
  if(!Array.isArray(legacyPriceIds)||!Object.values(INDIVIDUAL_SANDBOX_PRICE_IDS).every(v=>legacyPriceIds.includes(v))||new Set(legacyPriceIds).size!==legacyPriceIds.length||!legacyPriceIds.every(v=>typeof v==='string'&&/^pri_[a-z0-9]{26}$/.test(v)))bad();
  return Object.freeze({port:Number(env.PORT),origin:env.RENDER_EXTERNAL_URL,productionOrigins,marker:dbSecrets.marker,actors,legacyPriceIds,apiKey:env.FAMILY_PADDLE_SANDBOX_API_KEY,clientToken:env.FAMILY_PADDLE_SANDBOX_CLIENT_TOKEN,webhookSecret:env.FAMILY_PADDLE_SANDBOX_WEBHOOK_SECRET,
    // Private Render hostname only. No external URL, no generic PG defaults.
    db:Object.freeze({host,port:5432,database:'family_stage',user:'family_stage_runtime',password:dbSecrets.password,ssl:false,max:4,connectionTimeoutMillis:5000,idleTimeoutMillis:10000,statement_timeout:10000,query_timeout:12000,idle_in_transaction_session_timeout:10000,application_name:'scholaverum-family-sandbox'})});
}
