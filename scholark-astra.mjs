// The only generative gateway. Routes construct their own inputs, never forward a request body.
import {setTimeout as wait} from 'node:timers/promises';

export const ASTRA_MODEL = 'gpt-6.3-astra';
export const ASTRA_EFFORT = 'max';
export const ROUTER_VERSION = 'r321-astra-max-1';
export const TEST_MODE = /^(1|true|yes|on)$/i.test(String(process.env.SCHOLARK_TEST_MODE||''));
const apiKey=()=>String(process.env.OPENAI_API_KEY||'').trim();
const configured=()=>/^sk-[^\s]+$/.test(apiKey());
const endpoint='https://api.openai.com/v1/responses';
const pinnedModel=/^gpt-6\.3-astra(?:-\d{4}-\d{2}-\d{2})?$/;
let lastSuccessAt=null;
export function engineHealth(){
  return {ok:true,testMode:TEST_MODE,configured:configured(),primary:'openai',
    primaryModel:ASTRA_MODEL,model:ASTRA_MODEL,reasoningEffort:ASTRA_EFFORT,
    routerVersion:ROUTER_VERSION,fallbackModels:[],lastSuccessAt};
}
export function unavailable(){
  return Object.assign(new Error('The AI service could not complete this request. Please try again.'),{code:'AI_PROVIDER_UNAVAILABLE'});
}
export function responseSignal(res){
  const ctrl=new AbortController();
  if(res.destroyed)ctrl.abort();
  else res.once('close',()=>{if(!res.writableFinished)ctrl.abort()});
  return ctrl.signal;
}
// Structured Outputs requires every property at every nesting level to be required.
// Existing optional array/string fields are emitted as [] or "" when unused.
function strictSchema(schema){
  if(schema.type==='array')return {...schema,items:strictSchema(schema.items)};
  if(schema.type!=='object')return schema;
  const properties=Object.fromEntries(Object.entries(schema.properties).map(([k,v])=>[k,strictSchema(v)]));
  return {...schema,properties,additionalProperties:false,required:Object.keys(properties)};
}
export function structured(name,schema,verbosity='medium'){
  return {verbosity,format:{type:'json_schema',name,strict:true,schema:strictSchema(schema)}};
}
export async function runAstra({input,instructions,text,tools,tool_choice,include,safety_identifier,max_output_tokens=16384},{timeoutMs=80000,signal}={}){
  if(TEST_MODE||!configured())throw unavailable();
  const deadline=AbortSignal.timeout(timeoutMs);
  const combined=signal?AbortSignal.any([deadline,signal]):deadline;
  const body=JSON.stringify({model:ASTRA_MODEL,reasoning:{effort:ASTRA_EFFORT},store:false,
    input,instructions,text,tools,tool_choice,include,safety_identifier,max_output_tokens});
  try{
    // Retry only an explicit transient refusal. Never replay an ambiguous network failure.
    for(let attempt=0;attempt<2;attempt++){
      combined.throwIfAborted();
      const response=await fetch(endpoint,{method:'POST',redirect:'error',signal:combined,body,
        headers:{authorization:'Bearer '+apiKey(),'content-type':'application/json'}});
      if(!response.ok){
        await response.body?.cancel();
        const seconds=Number(response.headers.get('retry-after')||1);
        if(attempt===0&&[429,503].includes(response.status)&&seconds>=0&&seconds<=3){
          await wait(Math.max(250,seconds*1000),undefined,{signal:combined});
          continue;
        }
        throw unavailable();
      }
      const data=await response.json();
      if(!pinnedModel.test(data.model)||data.status!=='completed'||data.error||data.incomplete_details||
          (data.reasoning?.effort!=null&&data.reasoning.effort!==ASTRA_EFFORT))throw unavailable();
      if((data.output||[]).some(item=>item.type==='message'&&item.content?.some(part=>part.type==='refusal')))throw unavailable();
      const output_text=data.output_text||(data.output||[]).filter(x=>x.type==='message')
        .flatMap(x=>x.content||[]).filter(x=>x.type==='output_text').map(x=>x.text).join('');
      if(!output_text.trim()&&!data.output?.some(x=>x.type==='image_generation_call'&&x.result))throw unavailable();
      lastSuccessAt=new Date().toISOString();
      return {...data,output_text};
    }
  }catch{
    // Do not leak vendor errors, request content, identifiers, or credentials to clients.
    throw unavailable();
  }
  throw unavailable();
}
export async function runAstraImage(prompt,size,{signal,safety_identifier}={}){
  const data=await runAstra({input:prompt,safety_identifier,tools:[{type:'image_generation',size,output_format:'png'}],
    tool_choice:{type:'image_generation'}},{signal,timeoutMs:120000});
  const result=data.output?.find(x=>x.type==='image_generation_call'&&x.result)?.result;
  if(!result||result.length>20*1024*1024||!result.startsWith('iVBORw0KGgo'))throw unavailable();
  return {data,base64:result};
}

// Only surface URLs actually returned by a completed web search or its citations.
export function verifiedWebSources(data){
  const verified=new Set();
  let searched=false;
  function accept(url){
    if(typeof url!=='string'||url.length>1800)return;
    try{
      const source=new URL(url);
      if(['https:','http:'].includes(source.protocol)&&!source.username&&!source.password)verified.add(url);
    }catch{}
  }
  for(const item of data.output||[]){
    if(item.type==='web_search_call'&&item.status==='completed'){
      searched=true;
      for(const ref of item.action?.sources||[])accept(ref.url);
    }
    if(item.type==='message')for(const part of item.content||[]){
      for(const ref of part.annotations||[])if(ref.type==='url_citation')accept(ref.url);
    }
  }
  return searched?verified:new Set();
}
