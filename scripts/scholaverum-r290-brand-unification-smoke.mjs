import assert from 'node:assert/strict';
import {chromium} from 'playwright';

const base=(process.argv[2]||'http://127.0.0.1:10000').replace(/\/$/,'');
const NEW='/scholaverum-official-logo-r290.webp';
const ICON='/scholaverum-official-icon-r290.png';
const browser=await chromium.launch({headless:true});
const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'no-preference'});
const errors=[];
page.on('pageerror',e=>errors.push(e.message));
try{
 const logo=await page.request.get(base+NEW);
 const icon=await page.request.get(base+ICON);
 assert.equal(logo.status(),200,'canonical logo is publicly served');
 assert.equal(icon.status(),200,'canonical install icon is publicly served');
 assert.match(logo.headers()['content-type']||'',/image\/webp/i);
 assert.match(icon.headers()['content-type']||'',/image\/png/i);
 const manifest=await (await page.request.get(base+'/scholark.webmanifest')).json();
 const expectedInstallIcons=[
  ['/scholaverum-notification-icon-192-v2.png','192x192','any'],
  ['/scholaverum-notification-icon-512-safe.png','512x512','any'],
  ['/scholaverum-notification-icon-512-maskable.png','512x512','maskable']
 ];
 assert.deepEqual(manifest.icons.map(({src,sizes,purpose})=>[src,sizes,purpose]),expectedInstallIcons,'installed PWA uses complete approved orbital logo with safe padding');
 for(const [src] of expectedInstallIcons){
  const asset=await page.request.get(base+src);
  assert.equal(asset.status(),200,'install icon is publicly served: '+src);
  assert.match(asset.headers()['content-type']||'',/image\/png/i);
 }
 const html=await (await page.request.get(base+'/#dashboard')).text();
 assert.ok(html.includes('href="'+NEW+'"'),'first-paint preloader must use official logo');
 assert.ok(html.includes('center/clamp(245px,31vw,380px) auto no-repeat'),'loading screen official emblem is slightly larger than previous build');
 assert.ok(html.includes('content="https://scholark-app-shawiel.onrender.com'+NEW+'"'),'social metadata must use the new official logo');
 assert.ok(html.includes(ICON),'favicon/apple icon must come from the new approved brand');
 await page.goto(base+'/#dashboard',{waitUntil:'domcontentloaded',timeout:45000});
 await page.waitForSelector('[data-workspace-layout="r285"] .v288-orbit-emblem img',{state:'visible',timeout:30000});
 await page.waitForFunction(()=>{
  const imgs=[document.querySelector('.v288-orbit-emblem img'),document.querySelector('#v51-sidebar .v51-logo img')];
  return imgs.every(x=>x?.complete&&x.naturalWidth>0);
 },null,{timeout:12000});
 const desktop=await page.evaluate(()=>{
  const dash=document.querySelector('.v288-orbit-emblem img');
  const side=document.querySelector('#v51-sidebar .v51-logo img');
  const urls=[dash?.getAttribute('src'),side?.getAttribute('src')];
  return {urls,description:dash?.alt||'',slogan:document.querySelectorAll('.v285-orbit-caption').length,main:document.querySelectorAll('#v51-main').length};
 });
 assert.deepEqual(desktop.urls,[NEW,NEW],'same approved logo is used in Dashboard and sidebar');
 assert.equal(desktop.slogan,0,'obsolete tagline stays removed');
 assert.equal(desktop.main,1,'Workspace singleton remains intact');
 await page.setViewportSize({width:390,height:844});
 await page.waitForTimeout(100);
 const mobile=await page.locator('.v288-orbit-emblem img').evaluate(el=>({width:el.getBoundingClientRect().width,natural:el.naturalWidth,display:getComputedStyle(el).display}));
 assert.ok(mobile.width>90&&mobile.natural>0&&mobile.display!=='none','official Dashboard brand remains visible on mobile');
 await page.setViewportSize({width:1440,height:900});
 await page.goto(base+'/#home',{waitUntil:'domcontentloaded',timeout:45000});

 await page.waitForSelector('#v280-hero .study-desk img',{state:'visible',timeout:35000});
 const hero=await page.locator('#v280-hero .study-desk img').evaluate(el=>({src:el.getAttribute('src'),width:el.getBoundingClientRect().width}));
 assert.equal(hero.src,NEW,'official logo remains in the student desk');
 assert.ok(hero.width>20);
 assert.equal(await page.locator('#v280-hero .study-desk').count(),1);
 assert.equal(await page.locator('#v280-editorial-home canvas,.v292-sphere-stage,.v299-universe').count(),0);
 assert.equal(await page.locator('#v298-nav-what').count(),0);
 await page.setViewportSize({width:390,height:844});
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth<=8));
 const reduced=await browser.newPage({viewport:{width:1100,height:800},reducedMotion:'reduce'});
 await reduced.goto(base+'/#home',{waitUntil:'domcontentloaded',timeout:45000});
 await reduced.waitForSelector('#v280-hero .study-desk',{state:'visible',timeout:30000});
 assert.equal(await reduced.locator('.study-bars i').first().evaluate(el=>getComputedStyle(el).animationName),'none');
 await reduced.close();
 assert.deepEqual(errors,[]);
 console.log('PASS official branding, student desk, responsive and reduced motion');
}finally{await browser.close()}
