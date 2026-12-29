// The base server is shipped as a versioned archive. Apply this after the v23 patch.
// Stop the build if that archive changes any of the known generative call sites.
import {readFileSync,writeFileSync} from 'node:fs';
const file=process.argv[2];
let src=readFileSync(file,'utf8');
function replace(pattern,count,change){
  if([...src.matchAll(pattern)].length!==count)throw Error('Unexpected legacy server layout: '+pattern);
  src=src.replace(pattern,change);
}
replace(/model:"gpt-5\.6-(?:sol|luna|terra)"/g,4,'model:ASTRA_MODEL');
replace(/const MODEL_PRICING_USD_PER_MTOK=\{[\s\S]*?\n\};/g,1,
  'const MODEL_PRICING_USD_PER_MTOK={ [ASTRA_MODEL]:{input:8,output:40} };');
replace(/MODEL_PRICING_USD_PER_MTOK\["gpt-5\.6-sol"\]/g,1,'MODEL_PRICING_USD_PER_MTOK[ASTRA_MODEL]');
replace(/function modelForRequest\(req\)\{.*\}/g,1,'function modelForRequest(req){return modelForPlan(req.studentosPlan);}');
replace(/openai\.responses\.create\(\{/g,4,'runAstra({');
replace(/    const result=await openai\.images\.generate\(\{[\s\S]*?const b64=result\.data\?\.\[0\]\?\.b64_json;/g,1,
  '    const {data:result,base64:b64}=await runAstraImage(prompt,size,{safety_identifier:req.safetyIdentifier});\n    await recordAiUsage(req,{response:result,model:ASTRA_MODEL,image:true});');
if(/openai\.(?!moderations\.create)|gpt-5\.6|OPENAI_IMAGE_MODEL/.test(src))throw Error('Unrouted legacy AI call');
writeFileSync(file,"import {ASTRA_MODEL,runAstra,runAstraImage} from '../scholark-astra.mjs';\n"+src);
