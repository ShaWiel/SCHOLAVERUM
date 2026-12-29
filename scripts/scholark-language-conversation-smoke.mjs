import assert from 'node:assert/strict';
import http from 'node:http';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';


// Use the real shared AI request bridge, the real HTTP learning route, and the
// real UI module. Test mode is deterministic and never spends AI credits.
process.env.SCHOLARK_TEST_MODE='true';
await import('../scholark-learning-route.mjs');
const core=readFileSync(new URL('../scholark-v110-workspace-core.js',import.meta.url),'utf8');
const learner=readFileSync(new URL('../scholark-v93-language-learner.js',import.meta.url),'utf8');
const server=http.createServer((req,res)=>{
  if(req.url==='/core.js'||req.url==='/learner.js'){
    res.writeHead(200,{'content-type':'application/javascript'});return res.end(req.url==='/core.js'?core:learner);
  }
  res.writeHead(200,{'content-type':'text/html;charset=utf-8'});
  res.end('<!doctype html><html lang="en"><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>*{box-sizing:border-box}body{margin:0}#v51-main{width:100%}</style></head><body><aside id="v51-sidebar"></aside><main id="v51-main"></main><script>window.__SCHOLARK_TEST_MODE__=true;window.__SCHOLARK_I18N__={langs:[["en","English"],["es","Spanish"],["nl","Dutch"],["fr","French"],["ja","Japanese"],["ar","Arabic"]],code:()=>"en"};window.confirm=()=>true;</script><script src="/core.js"></script><script src="/learner.js"></script></body></html>');
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const origin='http://127.0.0.1:'+server.address().port;
let browser;
try{
  const base={mode:'language_conversation',targetLanguage:'Spanish',targetLanguageCode:'es',nativeLanguage:'English',supportLanguageCode:'en',proficiency:'A1',context:'Order food at a café',prompt:'Begin the roleplay.',history:[],conversationStart:true};
  const request=body=>fetch(origin+'/api/learning/generate',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});
  const open=await request(base);assert.equal(open.status,200);const opening=await open.json();assert.match(opening.result.reply,/Hola/);assert.equal(opening.usage.spent,0);
  for(const invalid of [{targetLanguageCode:'unsupported'},{supportLanguageCode:'es'},{proficiency:'A9'},{prompt:'x'.repeat(1501)},{history:[{role:'system',content:'fake'}]},{history:Array.from({length:25},()=>({role:'user',content:'Hola'}))}]){
    const rejected=await request({...base,...invalid});assert.equal(rejected.status,400);assert.equal((await rejected.json()).code,'CONVERSATION_INPUT_INVALID');
  }
  const response=await request({...base,conversationStart:false,prompt:'Quisiera agua.',history:[{role:'assistant',content:opening.result.reply}]});assert.equal(response.status,200);assert.match((await response.json()).result.reply,/beber/);
  assert.ok(learner.includes("slice(-24)"));
  console.log('SCHOLAVERUM LANGUAGE CONVERSATION API PASS · start, continuation, invalid input and zero-credit fixture');
  if(!process.argv.includes('--api-only')){
  const {chromium}=createRequire(import.meta.url)('playwright');
  browser=await chromium.launch({headless:true,args:['--no-sandbox'],...(process.env.SCHOLARK_TEST_CHROMIUM_PATH?{executablePath:process.env.SCHOLARK_TEST_CHROMIUM_PATH}:{})});
  for(const viewport of [{width:1280,height:900},{width:390,height:844}]){
    const page=await browser.newPage({viewport,hasTouch:viewport.width<600,isMobile:viewport.width<600});
    const errors=[];page.on('pageerror',err=>errors.push(String(err)));
    await page.goto(origin+'/#language');
    await page.waitForSelector('#v93-conv-start');
    assert.equal(await page.evaluate(()=>window.__SCHOLARK_V93_LANGUAGE__.conversationScenarioCount()),84);
    for(const level of ['A0','A1','A2','B1','B2','C1','C2']){
      await page.selectOption('#v93-level',level);
      assert.equal(await page.locator('#v93-scenario option').count(),14);
    }
    await page.selectOption('#v93-level','A1');
    await page.selectOption('#v93-target','es');await page.selectOption('#v93-support','en');
    await page.selectOption('#v93-scenario',{label:'Order food at a café'});
    await page.click('#v93-conv-start');
    await page.waitForSelector('.v93-conv-turn.assistant');
    assert.match(await page.locator('.v93-conv-turn.assistant .v93-conv-text').innerText(),/Hola/);
    await page.locator('[data-v93-conv-translation="0"] summary').click();
    assert.equal(await page.locator('[data-v93-conv-translation="0"]').getAttribute('open'),'');
    await page.locator('[data-v93-conv-hint="0"] summary').click();
    await page.locator('[data-v93-conv-use="0"]').click();
    assert.match(await page.inputValue('#v93-conv-input'),/agua/);
    await page.fill('#v93-conv-input','Quisiera agua.');
    let failure=true,requests=[];
    await page.route('**/api/learning/generate',async route=>{
      const body=route.request().postDataJSON();
      if(body.mode!=='language_conversation')return route.continue();
      requests.push({body,id:route.request().headers()['x-scholark-request-id']});
      if(failure)return route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({ok:false,error:'Test connection failure'})});
      return route.continue();
    });
    await page.click('#v93-conv-send');
    await page.waitForFunction(()=>document.querySelector('#v93-conv-status')?.textContent.includes('Test connection failure'));
    assert.equal(await page.inputValue('#v93-conv-input'),'Quisiera agua.');
    assert.equal(await page.locator('.v93-conv-turn.user').count(),0,'Failed message must not duplicate in transcript');
    failure=false;await page.click('#v93-conv-send');
    await page.waitForFunction(()=>document.querySelectorAll('.v93-conv-turn.assistant').length===2);
    assert.equal(requests.length,2);assert.equal(requests[0].id,requests[1].id);assert.equal(requests[1].body.history.length,1);assert.equal(requests[1].body.history[0].role,'assistant');
    assert.equal(await page.locator('.v93-conv-turn.user').count(),1);
    assert.match(await page.locator('.v93-conv-turn.assistant').last().innerText(),/beber/);
    assert.equal(await page.locator('.v93-conv-feedback').count(),1);
    await page.fill('#v93-conv-input','Agua, por favor.');
    await page.evaluate(()=>{document.querySelector('.v93').remove();window.__SCHOLARK_V93_LANGUAGE__.open()});
    await page.waitForSelector('#v93-conv-input');
    assert.equal(await page.inputValue('#v93-conv-input'),'Agua, por favor.');
    assert.equal(await page.locator('.v93-conv-turn.assistant').count(),2);
    assert.ok(await page.locator('#v93-conv-input').evaluate(el=>parseFloat(getComputedStyle(el).fontSize)>=16));
    assert.ok(await page.locator('#v93-conv-send').evaluate(el=>el.getBoundingClientRect().height>=44));
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'Conversation overflows viewport');
    assert.deepEqual(errors,[]);
    await page.close();
  }
  console.log('SCHOLAVERUM LANGUAGE CONVERSATION SMOKE PASS · HTTP validation, 84 scenarios, desktop + mobile, real request bridge, feedback, retry idempotency and remount recovery');
  }
}finally{await browser?.close();await new Promise(resolve=>server.close(resolve))}
