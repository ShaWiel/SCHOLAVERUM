import assert from 'node:assert/strict';
import http from 'node:http';
import {once} from 'node:events';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const source=readFileSync('scholark-v50-school-finder.js','utf8');
const block=source.slice(source.indexOf('  async function schoolPhoto('),source.indexOf('  function paintSavedPanel('));
const fixture={pageid:456,title:'School A',pageimage:'main.jpg',thumbnail:{source:'https://upload.wikimedia.org/wikipedia/commons/thumb/a/a1/main.jpg/560px-main.jpg'}};
let photo=fixture;
const ui=vm.runInNewContext(block+'\n({schoolPhoto,reviewMarkup})',{
  URLSearchParams,URL,AbortSignal,esc:s=>String(s).replaceAll('<','&lt;'),
  fetch:async(url,opts)=>{
    assert.equal(new URL(url).origin,'https://en.wikipedia.org');
    assert.equal(opts.referrerPolicy,'no-referrer');
    assert.equal(opts.credentials,'omit');
    return Response.json({query:{pages:{456:photo}}});
  }
});
const slot={isConnected:true},school={name:'School A',lat:4,lon:-56};
await ui.schoolPhoto({...school},slot);assert.match(slot.innerHTML,/<img loading="lazy"/);
assert.match(slot.innerHTML,/Wikimedia Commons/);
for(photo of [{...fixture,title:'Another school'},{...fixture,pageimage:'crest.png'},
  {...fixture,pageimage:'School.svg'},{...fixture,pageimage:'school.JPG.pdf'},
  {...fixture,pageimage:'School_logo.jpg'},{...fixture,thumbnail:{source:'https://untrusted.invalid/photo.jpg'}}]){
  await ui.schoolPhoto({...school},slot);assert.doesNotMatch(slot.innerHTML,/<img/);
}
const native=globalThis.fetch;
let hits=0;
const row=(title,url,snippet)=>'<div class="result results_links results_links_deep"><a href="'+url+'" class="result__a">'+title+'</a><a class="result__snippet">'+snippet+'</a></div>';
globalThis.fetch=async target=>{
  assert.equal(new URL(target).origin,'https://html.duckduckgo.com');hits++;
  await new Promise(resolve=>setTimeout(resolve,20));
  return new Response(row('School A reviews','//duckduckgo.com/l/?uddg=https%3A%2F%2Fschool.example%2Freviews','Parent experiences')+
    row('School A review','https://school.example/reviews','Duplicate')+
    row('School A reviews','https://www.google.com/search?q=school','Search link')+
    row('School A','https://other.example','Timetables')+
    row('School A reviews','javascript:alert(1)','Unsafe link')+
    row('School B reviews','https://other.example/review','Wrong school'));
};
process.env.SCHOLARK_TEST_MODE='1';
await import('../scholark-school-route.mjs');
await import('../scholark-api-guard.mjs');
const server=http.createServer((req,res)=>res.writeHead(200).end());
server.listen(0,'127.0.0.1');await once(server,'listening');
const base='http://127.0.0.1:'+server.address().port;
try{
  const csp=(await native(base+'/')).headers.get('content-security-policy');
  assert.match(csp,/connect-src [^;]*https:\/\/en\.wikipedia\.org\/w\/api\.php/);
  const reviews=async name=>{
    const r=await native(base+'/api/schools/reviews',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({name,country:'Suriname'})});
    assert.equal(r.status,200);
    return (await r.json()).results;
  };
  const [a,b]=await Promise.all([reviews('School A'),reviews('School A')]);
  assert.deepEqual(a,[{title:'School A reviews',snippet:'Parent experiences',url:'https://school.example/reviews'}]);
  assert.deepEqual(a,b);assert.deepEqual(a,await reviews('School A'));assert.equal(hits,1);
  assert.deepEqual(await reviews('Other name'),[]);
  assert.equal(hits,2);
  console.log('PASS school photo selection, browser policy, relevant review excerpts, deduplication and no search redirects');
}finally{server.close();server.closeAllConnections();globalThis.fetch=native}
