// Only this dedicated, manually pinned Render service executes the stage runtime.
// No automatic migrations, no live providers, no production fallback.
import {pathToFileURL} from 'node:url';
import {Pool} from 'pg';
import {readFamilyStageConfig} from './runtime-config.mjs';
import {createFamilyStageHost,createFamilyStageServer} from '../scholark-family-stage-host.mjs';
import {createPaddleSandboxProvider} from '../scholark-family-paddle-sandbox.mjs';
import {createFamilyStageSite} from './site.mjs';
export async function startFamilyStage(env=process.env){
  const c=readFamilyStageConfig(env);let pool,server;
  try{
    pool=new Pool(c.db);pool.on('error',()=>console.error('Family staging idle database connection failed.'));
    const provider=createPaddleSandboxProvider({apiKey:c.apiKey});
    const api=await createFamilyStageHost({enabled:true,origin:c.origin,productionOrigins:c.productionOrigins,marker:c.marker,actors:c.actors,legacyPriceIds:c.legacyPriceIds,webhookSecret:c.webhookSecret,browserClientToken:c.clientToken,provider,connect:()=>pool.connect()});
    const handle=await createFamilyStageSite({origin:c.origin,api});
    server=createFamilyStageServer({origin:c.origin,handle});
    await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(c.port,'0.0.0.0',resolve);});
    server.on('error',()=>console.error('Family staging listener error.'));
    return Object.freeze({async close(){server.closeIdleConnections();await new Promise(resolve=>server.close(resolve));await pool.end();}});
  }catch{if(server?.listening)await new Promise(resolve=>server.close(resolve));if(pool)await pool.end().catch(()=>{});throw new Error('FAMILY_STAGE_STARTUP_BLOCKED');}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  try{const runtime=await startFamilyStage();console.log('Family staging ready (sandbox only).');let closing=false;const shutdown=async()=>{if(closing)return;closing=true;const hard=setTimeout(()=>process.exit(1),20000);hard.unref();try{await runtime.close();clearTimeout(hard);process.exitCode=0;}catch{process.exitCode=1;}};process.once('SIGTERM',shutdown);process.once('SIGINT',shutdown);}
  catch{console.error('Family staging startup blocked: verify isolated configuration, database identity and sandbox catalog.');process.exitCode=1;}
}
