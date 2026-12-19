// Separate one-shot admin image only. Never a command of the serving image.
import {readStageDbSecrets} from './db-secrets.mjs';
const workspace='tea-dcj8vtrncjis73fqeu50';
const productionService='srv-d9u3r3ht0dsc73cgkch0';
const secret=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{40,128}$/.test(v);
export function readBootstrapConfig(env){
  const invalid=()=>{throw new Error('FAMILY_STAGE_BOOTSTRAP_CONFIG_INVALID');};
  if(!env||env.FAMILY_STAGE_BOOTSTRAP_ENABLED!=='true'||env.RENDER!=='true'||env.FAMILY_STAGE_WORKSPACE_ID!==workspace||
    !/^srv-[a-z0-9]{20}$/.test(env.RENDER_SERVICE_ID??'')||env.RENDER_SERVICE_ID===productionService||env.RENDER_SERVICE_ID!==env.FAMILY_STAGE_BOOTSTRAP_SERVICE_ID||
    env.RENDER_GIT_REPO_SLUG?.toLowerCase()!=='shawiel/scholaverum'||env.RENDER_GIT_BRANCH!=='feature/family-plan-foundation'||env.IS_PULL_REQUEST==='true'||
    !/^[a-f0-9]{40}$/.test(env.FAMILY_STAGE_APPROVED_SHA??'')||env.RENDER_GIT_COMMIT!==env.FAMILY_STAGE_APPROVED_SHA||
    !/^scholaverum-family-sandbox-bootstrap(?:-[a-z0-9]+)?\.onrender\.com$/.test(env.RENDER_EXTERNAL_HOSTNAME??'')||env.RENDER_EXTERNAL_URL!=='https://'+env.RENDER_EXTERNAL_HOSTNAME)invalid();
  if(Object.keys(env).some(k=>/^(?:DATABASE_URL|DIRECT_URL|SUPABASE_.*|PADDLE_.*|FAMILY_PADDLE_.*|GEMINI_API_KEY|GOOGLE_API_KEY|OPENAI_API_KEY|POLLINATIONS_.*|PG[A-Z_]+)$/.test(k)&&env[k]))invalid();
  const id=env.FAMILY_STAGE_DB_ID,host=env.FAMILY_STAGE_DB_HOST,admin=env.FAMILY_STAGE_BOOTSTRAP_ADMIN_PASSWORD;
  let marker,runtime;try{const db=readStageDbSecrets(env,id);marker=db.marker;runtime=db.password;}catch{invalid();}
  if(!/^dpg-[a-z0-9]{20}$/.test(id??'')||typeof host!=='string'||!new RegExp('^'+id+'-[a-z]$').test(host)||! /^[a-f0-9]{48}$/.test(marker??'')||!secret(admin)||!secret(runtime)||admin===runtime||
    env.FAMILY_STAGE_BOOTSTRAP_CONFIRM!==`${id}:family_stage:fresh-only`)invalid();
  return Object.freeze({marker,admin:Object.freeze({host,port:5432,database:'family_stage',user:'family_stage_admin',password:admin,ssl:false,connectionTimeoutMillis:5000,statement_timeout:30000,query_timeout:35000,application_name:'family-stage-bootstrap'}),runtimePassword:runtime});
}
