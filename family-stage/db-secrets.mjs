// Render-generated 256-bit seed: shared only by this sandbox's two services.
// Domain-separated derivations bind the marker and runtime password to the
// complete verified Render database ID (including the instance suffix). No secret is printed, committed or sent to the client.
import {createHmac} from 'node:crypto';
export function readStageDbSecrets(env,id){
  const invalid=()=>{throw new Error('FAMILY_STAGE_DB_SECRET_INVALID');};
  if(!env||!/^dpg-[a-z0-9]{20}-a$/.test(id??''))invalid();
  if(Object.hasOwn(env,'FAMILY_STAGE_DB_SEED')){
    // Explicit modes are mutually exclusive, including empty overrides.
    if(Object.hasOwn(env,'FAMILY_STAGE_DB_PASSWORD')||Object.hasOwn(env,'FAMILY_STAGE_DB_MARKER'))invalid();
    const value=env.FAMILY_STAGE_DB_SEED;
    if(typeof value!=='string'||! /^[A-Za-z0-9+/]{43}=$/.test(value))invalid();
    const seed=Buffer.from(value,'base64');
    if(seed.length!==32||seed.toString('base64')!==value)invalid();
    const derive=purpose=>createHmac('sha256',seed).update('scholaverum/family-stage/v1/'+id+'/'+purpose).digest('hex');
    return Object.freeze({marker:derive('database-marker').slice(0,48),password:derive('runtime-login')});
  }
  const marker=env.FAMILY_STAGE_DB_MARKER,password=env.FAMILY_STAGE_DB_PASSWORD;
  if(typeof marker!=='string'||! /^[a-f0-9]{48}$/.test(marker)||typeof password!=='string'||! /^[!-~]{32,250}$/.test(password))invalid();
  return Object.freeze({marker,password});
}
