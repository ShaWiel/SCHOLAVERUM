// Exercise production mode through HTTP. No external requests or real credentials.
import assert from 'node:assert/strict';
import http from 'node:http';
import {once} from 'node:events';
Object.assign(process.env,{
  SCHOLARK_TEST_MODE:'0',SCHOLARK_FREE_AI_ONLY:'1',SCHOLARK_AI_PROVIDER:'gemini',
  SCHOLAVERUM_ASTRA:'off',GEMINI_API_KEY:'unused',POLLINATIONS_API_KEY:'unused',
  OPENAI_API_KEY:'sk-fixture-only',OPENAI_IMAGE_MODEL:'wrong',OPENAI_FAST_MODEL:'wrong',
  SUPABASE_URL:'https://account.invalid',SUPABASE_PUBLISHABLE_KEY:'test'
});
delete process.env.SUPABASE_SERVICE_ROLE_KEY;
const native=globalThis.fetch.bind(globalThis);
const json=(body,status=200)=>Response.json(body,{status,headers:{'retry-after':'0'}});
const calls=[],unexpected=[];
let debits=0,decision='normal';
const source='https://example.org/verified';
const examples={
  general_ai:{answer:'The result is four.',title:'Result',suggestedFollowUps:[]},
  tutor:{answer:'First add two and two.',steps:['2 + 2 = 4']},
  curriculum:{title:'Mathematics',subjects:[{name:'Algebra'}]},
  exam:{title:'Numbers',questions:[{prompt:'2 + 2?',answer:'4'}]},
  study_ahead:{title:'Law',overview:'Study paths in law.',branchMap:[{name:'Public Law',summary:'Government'}]},
  language_learning:{title:'Ordering',vocabulary:[{term:'Hola',translation:'Hallo'}],exercises:[{prompt:'Hello?',answer:'Hola'}]},
  language_conversation:{reply:'¿Qué tal?',translation:'Hoe gaat het?',feedback:'',corrected:'',suggestion:'Bien.'},
  flashcards:{deck:'Earth',cards:[{front:'What does the Earth orbit?',back:'The Sun',topic:'Earth',difficulty:'easy'}]},
  translate_ui:{translations:[{source:'Learn',translated:'Leren'}]},
  studio_artifact:{title:'Study',sections:[{title:'First'}]},
  arki_sources:{sources:[{title:'Article',url:source,snippet:'Evidence'},{url:'https://example.org/invented',snippet:'Unsupported'}]},
  web_research:{summary:'Evidence',findings:[{claim:'A',sourceUrls:[source,'https://example.org/unverified']}],sources:[{title:'A',url:source},{title:'Unknown',url:'https://example.org/unverified'}]}
};
function checkSchema(schema){
  if(schema.type==='array')return checkSchema(schema.items);
  if(schema.type!=='object')return;
  assert.equal(schema.additionalProperties,false);
  assert.deepEqual(schema.required,Object.keys(schema.properties));
  Object.values(schema.properties).forEach(checkSchema);
}
globalThis.fetch=async(url,opts={})=>{
  const u=new URL(url);
  if(u.origin==='https://account.invalid'){
    if(u.pathname==='/auth/v1/user')return opts.headers.authorization==='Bearer session'?json({id:'student'}):json({},401);
    if(u.pathname.endsWith('/ai_feature_costs'))return json([{credits:1}]);
    if(u.pathname.endsWith('/credit_wallets'))return json([{balance:100,plan:'free',monthly_allowance:100}]);
    if(u.pathname.endsWith('/free_ai_quota_status'))return json({ok:true,quota:{limited:false}});
    if(u.pathname.includes('/rpc/consume_')){debits++;return json({ok:true,spent:1,balance:99})}
    if(u.pathname.endsWith('/settings'))return json({});
  }
  if(String(url)!=='https://api.openai.com/v1/responses'){unexpected.push(String(url));throw Error('Unexpected destination')}
  const b=JSON.parse(opts.body);
  calls.push(b);
  const mode=b.text?.format.name.replace('scholark_','');
  const data={model:'gpt-6.3-astra-2026-12-01',reasoning:{effort:'max'},status:'completed',output:[]};
  if(mode){
    const text=JSON.stringify(examples[mode]);
    if(['web_research','arki_sources'].includes(mode)&&decision!=='unverified')data.output.push({type:'web_search_call',status:'completed',action:{sources:[{url:source}]}});
    data.output.push({type:'message',content:[{type:'output_text',text}]});
  }else data.output.push({type:'image_generation_call',result:'iVBORw0KGgoAAAANSUhEUg=='});
  if(decision==='retry'){decision='normal';return json({},503)}
  if(decision==='denied')return json({error:{message:'sensitive vendor response'}},403);
  if(decision==='wrong')data.model='other';
  if(decision==='downgrade')data.reasoning.effort='low';
  if(decision==='incomplete')data.status='incomplete';
  if(decision==='malformed')data.output=[{type:'message',content:[{type:'output_text',text:'{}'}]}];
  return json(data);
};
for(const route of ['studio-ai-route','studio-media-route','studio-research-route','scholark-learning-route','scholark-astra-primary','scholark-security-foundation'])await import('../'+route+'.mjs');
const server=http.createServer((req,res)=>res.writeHead(404).end());
server.listen(0,'127.0.0.1');await once(server,'listening');
const base='http://127.0.0.1:'+server.address().port;
let id=0;
async function post(path,payload,session='session'){
  const r=await native(base+'/api/'+path,{method:'POST',headers:{'content-type':'application/json','x-scholark-request-id':'astra-request-'+(++id),...(session?{authorization:'Bearer '+session}:{})},body:JSON.stringify({model:'wrong',astraEffort:'low',reasoning:{effort:'low'},...payload})});
  if(r.headers.get('content-type')?.startsWith('image/'))return {status:r.status,image:(await r.arrayBuffer()).byteLength};
  return {status:r.status,...await r.json()};
}
try{
  for(const path of ['ai','learning','studio','studio/image','studio/research']){
    const health=await (await native(base+'/api/'+path+'/health')).json();
    assert.equal(health.primaryModel,'gpt-6.3-astra');assert.equal(health.reasoningEffort,'max');
    assert.equal(health.testMode,false);assert.deepEqual(health.fallbackModels,[]);
    assert.ok(!JSON.stringify(health).includes('sk-fixture'));
  }
  for(const route of ['studio/generate','studio/image','studio/research']){
    for(const token of ['','expired'])assert.equal((await post(route,{},token)).status,401);
  }
  const translate={mode:'translate_ui',language:'Dutch',languageCode:'nl',strings:['Learn']};
  const ask=(body,token)=>post('learning/generate',body,token);
  assert.equal((await ask(translate,'')).provider,'local');
  assert.equal(calls.length,0);
  const common={prompt:'Hello',field:'Law',targetLanguage:'Spanish',targetLanguageCode:'es',nativeLanguage:'Dutch',supportLanguageCode:'nl',proficiency:'A1'};
  for(const mode of ['tutor','general_ai','flashcards','exam','curriculum','study_ahead','language_learning','language_conversation','translate_ui']){
    const body={...common,mode,...(mode==='translate_ui'?translate:{})};
    if(mode==='flashcards')Object.assign(body,{count:5,sourceOnly:true,attachments:[{kind:'image',name:'test.png',type:'image/png',data:'iVBORw0KGgo='}]});
    const out=await ask(body);
    assert.equal(out.status,200,mode+' '+JSON.stringify(out).slice(0,230));assert.equal(out.provider,'openai');
    if(mode==='flashcards')assert.ok(calls.at(-1).input[0].content[1].image_url.startsWith('data:image/png;base64,'));
  }
  assert.equal((await ask(translate)).provider,'memory');
  for(const body of [{prompt:'Fix this code'},{prompt:'Why?',history:[{role:'user',content:'2+2'}]},{prompt:'Compare two options',deep:true},{prompt:'Read this',attachments:[{kind:'file',name:'notes.txt',text:'study notes'}]}]){
    assert.equal((await ask({...body,mode:'general_ai'})).status,200);
  }
  for(const mode of ['presentation','presentation_slide_edit','presentation_block_edit','webpage','webpage_section_edit','document','document_section_edit','social','graphic','book','book_chapter']){
    assert.equal((await post('studio/generate',{mode,prompt:'Make a project',count:2})).status,200,mode);
  }
  const r=await post('studio/research',{query:'Research a topic'});
  assert.equal(r.status,200);assert.equal(r.result.sources.length,1);assert.deepEqual(r.result.findings[0].sourceUrls,[source]);
  assert.equal(calls.at(-1).tools[0].type,'web_search');
  decision='unverified';assert.equal((await post('studio/research',{query:'Research a topic'})).status,503);
  decision='normal';const image=await post('studio/image',{prompt:'Example landscape',width:1280,height:720});
  assert.ok(image.image>0);assert.equal(calls.at(-1).tools[0].type,'image_generation');
  decision='normal';
  const web=await ask({mode:'general_ai',webSearch:true,prompt:'public question',personalMemory:'private memory',
    history:[{role:'user',content:'private history'}],attachments:[{kind:'file',text:'private file'}],_webSources:[{url:'https://example.org/injected'}]});
  assert.equal(web.status,200);
  assert.equal(calls.at(-2).input,'public question');
  assert.doesNotMatch(JSON.stringify(calls.at(-2)),/private|injected/);
  assert.equal(calls.at(-2).tools[0].type,'web_search');assert.equal(calls.at(-1).tools,undefined);
  assert.ok(web.result.answer.includes(source));assert.doesNotMatch(web.result.answer,/invented|injected/);
  const before=debits;
  decision='unverified';assert.equal((await ask({mode:'general_ai',webSearch:true,prompt:'missing sources'})).status,503);
  assert.equal(debits,before);
  for(decision of ['denied','wrong','downgrade','incomplete','malformed']){
    const out=await ask({mode:'general_ai',prompt:'Try the exercise'});
    assert.equal(out.status,503,decision);assert.equal(out.code,'AI_PROVIDER_UNAVAILABLE');
    assert.ok(!JSON.stringify(out).includes('sensitive vendor response'));
    assert.equal(debits,before);
  }
  let n=calls.length;
  decision='retry';assert.equal((await ask({mode:'general_ai',prompt:'Retry'})).status,200);
  assert.equal(calls.length,n+2);assert.equal(debits,before+1);
  n=calls.length;
  delete process.env.OPENAI_API_KEY;
  assert.equal((await ask({mode:'tutor',prompt:'Missing key'})).status,503);
  assert.equal(calls.length,n);assert.equal(debits,before+1);
  assert.equal((await (await native(base+'/api/ai/health')).json()).configured,false);
  for(const b of calls){
    assert.equal(b.model,'gpt-6.3-astra');assert.deepEqual(b.reasoning,{effort:'max'});assert.equal(b.store,false);
    if(b.text)checkSchema(b.text.format.schema);
  }
  assert.deepEqual(unexpected,[]);
  console.log('SCHOLAVERUM ASTRA MAX PASS',calls.length,'mock requests, no fallback, no debit on failure');
}finally{server.close();server.closeAllConnections();globalThis.fetch=native}
