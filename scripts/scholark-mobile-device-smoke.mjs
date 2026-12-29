import { chromium, webkit } from 'playwright';

const base=(process.argv[2]||'http://127.0.0.1:10000').replace(/\/$/,'');
const failures=[];
const results=[];
const check=(cond,msg)=>{if(!cond)failures.push(msg)};
const profiles=[
  {
    name:'iphone-webkit',
    browserType:webkit,
    context:{
      viewport:{width:390,height:844},
      screen:{width:390,height:844},
      deviceScaleFactor:3,
      isMobile:true,
      hasTouch:true,
      userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'
    }
  },
  {
    name:'android-chromium',
    browserType:chromium,
    context:{
      viewport:{width:412,height:915},
      screen:{width:412,height:915},
      deviceScaleFactor:2.625,
      isMobile:true,
      hasTouch:true,
      userAgent:'Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/154.0.0.0 Mobile Safari/537.36'
    }
  }
];

async function visible(page,sel,timeout=8000){
  try{await page.waitForSelector(sel,{state:'visible',timeout});return true}catch{return false}
}
async function noCriticalDupes(page,label){
  const state=await page.evaluate(()=>({
    topbar:document.querySelectorAll('#v55-topbar').length,
    store:document.querySelectorAll('#v117-credit-store-page').length,
    main:document.querySelectorAll('#v51-main').length,
    side:document.querySelectorAll('#v51-sidebar').length,
    topActions:document.querySelectorAll('#v51-top-actions').length,
    sidebarActions:document.querySelectorAll('#v51-sidebar-actions').length,
    workspaceHelp:document.querySelectorAll('#v51-sidebar-actions #v116-workspace-help').length,
    language:document.querySelectorAll('#v55-language').length,
    storeHome:document.querySelectorAll('#v117-store-return-home').length,
    storeWorkspace:document.querySelectorAll('#v117-store-return-workspace').length,
    publicHelp:document.querySelectorAll('#v55-topbar .v116-public-actions').length,
    walletPanel:document.querySelectorAll('.v85-topbar-wallet-panel').length,
    storeBar:document.querySelectorAll('#v117-credit-store-page .v117-storebar').length,
    visibleTopbars:[...document.querySelectorAll('#v55-topbar,#v51-top-actions,.v117-storebar')].filter(el=>{const r=el.getBoundingClientRect(),s=getComputedStyle(el);return r.width>0&&r.height>0&&s.display!=='none'&&s.visibility!=='hidden'&&Number(s.opacity||1)>0}).length
  }));
  check(Object.entries(state).filter(([k])=>k!=='visibleTopbars').every(([,n])=>n<=1),label+': duplicate critical surface '+JSON.stringify(state));
  check(state.storeBar===0,label+': duplicate internal Credit Store bar '+JSON.stringify(state));
  check(state.topActions===0,label+': obsolete Workspace topbar returned '+JSON.stringify(state));
  check(state.visibleTopbars<=1,label+': multiple visible topbar surfaces '+JSON.stringify(state));
}
async function checkViewport(page,label){
  const state=await page.evaluate(()=>({
    width:innerWidth,
    doc:document.documentElement.scrollWidth,
    body:document.body?.scrollWidth||0,
    touch:matchMedia('(pointer: coarse)').matches,
    topbarWidth:document.querySelector('#v55-topbar')?.getBoundingClientRect().width||0
  }));
  check(state.touch,label+': coarse/touch media query is not active');
  check(Math.max(state.doc,state.body)<=state.width+3,label+': document horizontally overflows mobile viewport '+JSON.stringify(state));
  check(!state.topbarWidth||state.topbarWidth<=state.width+3,label+': topbar exceeds viewport '+JSON.stringify(state));
}
async function geolocationOutcome(page){
  return page.evaluate(()=>new Promise(resolve=>{
    if(!navigator.geolocation)return resolve('unsupported');
    navigator.geolocation.getCurrentPosition(
      p=>resolve({ok:true,lat:Math.round(p.coords.latitude*1000)/1000,lng:Math.round(p.coords.longitude*1000)/1000}),
      e=>resolve({ok:false,code:e.code,message:e.message}),
      {enableHighAccuracy:false,timeout:2500,maximumAge:0}
    );
  }));
}

for(const profile of profiles){
  const startFailures=failures.length;
  const browser=await profile.browserType.launch({headless:true});
  try{
    const context=await browser.newContext(profile.context);
    const page=await context.newPage();
    const pageErrors=[];
    page.on('pageerror',e=>pageErrors.push(String(e?.message||e)));
    page.on('console',m=>{if(m.type()==='error'&&/Uncaught|TypeError|ReferenceError|\[SCHOLARK\]/i.test(m.text()))pageErrors.push(m.text())});

    await context.clearPermissions();
    await page.goto(base+'/#home',{waitUntil:'domcontentloaded',timeout:30000});
    await page.waitForFunction(()=>!document.documentElement.classList.contains('scholark-prepaint'),{timeout:10000}).catch(()=>{});
    check(await visible(page,'#v55-topbar'),profile.name+': homepage topbar missing');
    check(await visible(page,'#v117-credit-store-button'),profile.name+': Credit Store button missing');
    check(await visible(page,'.v116-public-help-toggle',5000),profile.name+': Help & Support toggle missing');
    check(await visible(page,'#v55-topbar .v85-topbar-credit',5000),profile.name+': Wallet topbar action missing');
    const mobileWalletLabel=(await page.locator('#v55-topbar .v85-topbar-credit').innerText()).replace(/\s+/g,' ').trim();
    check(/^\$\s*Wallet$/i.test(mobileWalletLabel)&&!/\d/.test(mobileWalletLabel),profile.name+': topbar should show Wallet instead of a raw credit balance');
    await page.click('#v55-topbar .v85-topbar-credit');
    const firstWalletOpen=await visible(page,'.v85-topbar-wallet-panel.open',3000);
    const firstWalletState=firstWalletOpen?null:await page.evaluate(()=>window.__SCHOLARK_CREDITS__?.debugWallet?.()||null);
    check(firstWalletOpen,profile.name+': Wallet panel did not open '+JSON.stringify(firstWalletState));
    check(await page.locator('.v85-topbar-wallet-panel').count()===1,profile.name+': Wallet panel duplicated');
    await checkViewport(page,profile.name+' wallet');
    await page.keyboard.press('Escape');
    check(await page.locator('.v85-topbar-wallet-panel.open').count()===0,profile.name+': Wallet panel did not close with Escape');

    // Reproduce the mobile remount race repeatedly: a capture listener
    // replaces the clicked Wallet button before SCHOLARK's delegated document
    // handler sees the event. Recovery must be deterministic, not a one-run
    // timing success.
    for(let race=1;race<=3;race++){
      const sabotageEvent=race===1?'pointerdown':'click';
      await page.evaluate(eventType=>{
        const sabotage=e=>{
          const old=e.target?.closest?.('#v55-topbar .v85-topbar-credit');
          if(!old)return;
          const clone=old.cloneNode(true);
          old.replaceWith(clone);
        };
        window.addEventListener(eventType,sabotage,{capture:true,once:true});
      },sabotageEvent);
      await page.click('#v55-topbar .v85-topbar-credit');
      const raceOpen=await visible(page,'.v85-topbar-wallet-panel.open',3000);
      const raceState=raceOpen?null:await page.evaluate(()=>window.__SCHOLARK_CREDITS__?.debugWallet?.()||null);
      check(raceOpen,profile.name+': Wallet remount-race recovery failed on cycle '+race+' ('+sabotageEvent+') '+JSON.stringify(raceState));
      check(await page.locator('.v85-topbar-wallet-panel').count()===1,profile.name+': Wallet remount-race duplicated the panel on cycle '+race);
      await page.keyboard.press('Escape');
      check(await page.locator('.v85-topbar-wallet-panel.open').count()===0,profile.name+': Wallet remount-race did not close on cycle '+race);
    }
    check(await page.locator('.v116-public-help-menu [data-v116-public-help]').count()===4,profile.name+': Help & Support menu items incomplete');
    check(await page.locator('[data-v116-public-support],[data-v116-public-feedback],[data-v116-public-privacy]').count()===0,profile.name+': legacy standalone help actions remain');
    await checkViewport(page,profile.name+' home');
    await noCriticalDupes(page,profile.name+' home');

    const auth='#v55-auth';
    if(await visible(page,auth,3000)){
      await page.click(auth);
      check(await visible(page,'#v72-modal.open',3000),profile.name+': auth modal did not open');
      check(await page.locator('#v72-modal [data-tab="signin"]').count()===1,profile.name+': sign-in tab missing');
      check(await page.locator('#v72-modal [data-tab="signup"]').count()===1,profile.name+': sign-up tab missing');
      await page.click('#v72-modal [data-tab="signup"]');
      check(await page.locator('#v72-modal [data-tab="signup"]').evaluate(el=>el.classList.contains('active')).catch(()=>false),profile.name+': sign-up tab did not activate');
      check(await page.locator('#v72-modal [data-v72-terms]').count()===1,profile.name+': terms consent missing on mobile signup');
      await page.click('#v72-modal .v72-x');
    }

    const language='#v55-language';
    if(await visible(page,language,3000)){
      await page.selectOption(language,'es');
      await page.waitForFunction(()=>localStorage.getItem('scholark_ui_language')==='es',{timeout:5000});
      await page.waitForFunction(()=>!document.querySelector('#v90-language-overlay')?.classList.contains('open'),{timeout:6000}).catch(()=>{});
      check(await page.locator(language).inputValue()==='es',profile.name+': Spanish language switch did not settle');
      await page.selectOption(language,'ar');
      await page.waitForFunction(()=>document.documentElement.lang==='ar'&&document.documentElement.dir==='rtl',{timeout:5000});
      await page.waitForFunction(()=>!document.querySelector('#v90-language-overlay')?.classList.contains('open'),{timeout:6000}).catch(()=>{});
      check(await page.evaluate(()=>document.documentElement.dir==='rtl'),profile.name+': Arabic did not enable RTL');
      await page.selectOption(language,'en');
      await page.waitForFunction(()=>document.documentElement.lang==='en'&&document.documentElement.dir==='ltr',{timeout:5000});
    }

    await page.click('#v117-credit-store-button');
    await page.waitForFunction(()=>location.hash==='#credit-store',{timeout:5000});
    check(await visible(page,'#v117-credit-store-page',6000),profile.name+': Credit Store did not open');
    check(await visible(page,'#v117-store-return-home',4000),profile.name+': Store home return missing');
    check(await visible(page,'#v117-store-return-workspace',4000),profile.name+': Store workspace return missing');
    check(await page.locator('#v51-top-actions').count()===0,profile.name+': Workspace topbar leaked into Credit Store');
    check(await page.locator('#v117-credit-store-page .v117-storebar').count()===0,profile.name+': duplicate internal Store bar remains');
    await checkViewport(page,profile.name+' store');
    await noCriticalDupes(page,profile.name+' store');

    await page.goBack();
    await page.waitForFunction(()=>location.hash==='#home',{timeout:5000});
    check(await visible(page,'#v29-home-layer',7000),profile.name+': Back from Store did not recover Home');
    await page.goForward();
    await page.waitForFunction(()=>location.hash==='#credit-store',{timeout:5000});
    check(await visible(page,'#v117-credit-store-page',7000),profile.name+': Forward did not recover Store');
    await page.reload({waitUntil:'domcontentloaded',timeout:30000});
    check(await visible(page,'#v117-credit-store-page',9000),profile.name+': Store hard refresh failed');

    await page.click('#v117-store-return-workspace');
    await page.waitForFunction(()=>location.hash==='#dashboard',{timeout:5000});
    check(await visible(page,'#v51-main [data-v51-page="dashboard"].active',12000),profile.name+': Workspace dashboard did not open');
    check(await page.locator('#v51-top-actions').count()===0,profile.name+': Workspace should not have a topbar');
    check(await page.locator('#v55-topbar').count()===0,profile.name+': public topbar leaked into Workspace');
    check(await visible(page,'#v51-sidebar-actions',6000),profile.name+': Workspace sidebar actions missing');
    check(await page.locator('#v51-sidebar-actions #v51-help').count()===1&&await page.locator('#v51-sidebar-actions #v51-account').count()===1&&await page.locator('#v51-sidebar > #v51-home').count()===1&&await page.locator('#v51-sidebar-actions #v51-home').count()===0&&await page.locator('#v51-sidebar .v51-brand + #v51-home').count()===1,profile.name+': Workspace sidebar action ownership incomplete');
    await page.click('#v51-help');
    check(await page.locator('#v116-workspace-help [data-v116-help-action]').count()===4,profile.name+': Help & Support menu is incomplete');
    await page.keyboard.press('Escape');
    const mobileStandaloneSignout=await page.evaluate(()=>[...document.querySelectorAll('button,a,[role="button"]')].filter(el=>!el.closest('#v89-account,#v72-modal,#v116-workspace-help')&&/^(sign\s*out|log\s*out|logout|uitloggen)$/i.test((el.textContent||'').trim())).length);
    check(mobileStandaloneSignout===0,profile.name+': standalone Workspace Sign out remains');
    await checkViewport(page,profile.name+' dashboard');
    await noCriticalDupes(page,profile.name+' dashboard');

    await page.reload({waitUntil:'domcontentloaded',timeout:30000});
    check(await visible(page,'#v51-main [data-v51-page="dashboard"].active',12000),profile.name+': Workspace hard refresh failed');

    await page.evaluate(()=>window.__SCHOLARK_WORKSPACE__?.openTool?.('reminders'));
    check(await visible(page,'#v51-fallback .v121',9000),profile.name+': Reminders did not mount');
    check(await page.locator('#v51-fallback .v121').count()===1,profile.name+': Reminders duplicated before viewport change');
    const originalViewport={...profile.context.viewport};
    await page.setViewportSize({width:originalViewport.width,height:Math.max(640,originalViewport.height-140)});
    await page.waitForTimeout(320);
    await page.evaluate(()=>window.dispatchEvent(new Event('orientationchange')));
    await page.waitForTimeout(320);
    await page.setViewportSize(originalViewport);
    await page.waitForTimeout(320);
    check(await page.locator('#v51-fallback .v121').count()===1,profile.name+': Reminders duplicated after mobile viewport/orientation recovery');
    await noCriticalDupes(page,profile.name+' reminders-viewport');
    check(pageErrors.length===0,profile.name+': Reminders/viewport flow emitted browser errors: '+pageErrors.join(' | '));

    locationHash: {
      await page.evaluate(async()=>{
        location.hash='ai';
        try{await window.__SCHOLARK_RUNTIME__?.ensure?.('ai')}catch{}
        try{window.__SCHOLARK_WORKSPACE__?.openTool?.('ai')}catch{}
      });
      await page.waitForSelector('#v107-ai',{state:'visible',timeout:12000}).catch(()=>{});
      await page.evaluate(()=>window.__SCHOLARK_CHAT_ATTACHMENTS__?.ensure?.('arki'));
      await page.waitForTimeout(120);
      check(await page.locator('#v51-main').count()===1,profile.name+': ARKI route damaged Workspace shell');
      const attachReady=await visible(page,'#v120-attach-arki',8000);
      check(attachReady,profile.name+': ARKI mobile attachment + control missing');
      check(await page.locator('[data-v120-attach-pick^="arki:"]').count()===3,profile.name+': ARKI mobile + menu does not expose Photos, Camera and Files');
      check(await page.evaluate(()=>window.__SCHOLARK_CHAT_ATTACHMENTS__?.limit===10),profile.name+': ARKI mobile attachment limit is not 10');
      if(attachReady){
        await page.click('[data-v120-attach-plus="arki"]');
        check(await page.locator('[data-v120-attach-menu="arki"].open').count()===1,profile.name+': ARKI mobile attachment menu did not open');
        await page.keyboard.press('Escape').catch(()=>{});
      }
      // Touch Enter must insert a newline, not trigger an AI request. Retain the
      // exact unfinished draft across a keyboard-sized viewport and orientation.
      const arkiInput=page.locator('#v107-q');
      check(await arkiInput.evaluate(el=>parseFloat(getComputedStyle(el).fontSize)>=16),profile.name+': ARKI input still causes mobile zoom');
      await arkiInput.fill('Cross-device draft');
      await arkiInput.press('End');
      await arkiInput.press('Enter');
      const arkiDraft=await arkiInput.inputValue();
      check(arkiDraft==='Cross-device draft\n',profile.name+': ARKI touch Enter submitted or lost a draft');
      await page.setViewportSize({width:originalViewport.width,height:420});
      await page.waitForTimeout(240);
      await page.setViewportSize(originalViewport);
      await page.waitForTimeout(240);
      check(await arkiInput.inputValue()===arkiDraft,profile.name+': ARKI draft lost after keyboard-sized resize');
      check(await page.locator('#v107-send').evaluate(el=>el.getBoundingClientRect().height>=43),profile.name+': ARKI send touch target is too small');
      await arkiInput.fill('');
      await checkViewport(page,profile.name+' ARKI attachments');
      check(pageErrors.length===0,profile.name+': ARKI route emitted browser errors: '+pageErrors.join(' | '));
    }

    await page.evaluate(()=>window.__SCHOLARK_WORKSPACE__?.openTool?.('tutor'));
    check(await visible(page,'#v52-tutor-q',10000),profile.name+': Tutor composer did not mount');
    const tutorInput=page.locator('#v52-tutor-q');
    if(await tutorInput.count()===1){
      check(await tutorInput.evaluate(el=>parseFloat(getComputedStyle(el).fontSize)>=16),profile.name+': Tutor input still causes mobile zoom');
      await tutorInput.fill('Tutor mobile draft');
      await tutorInput.press('End');await tutorInput.press('Enter');
      check(await tutorInput.inputValue()==='Tutor mobile draft\n',profile.name+': Tutor touch Enter submitted or lost its draft');
      await tutorInput.fill('');
    }
    await page.evaluate(()=>window.__SCHOLARK_WORKSPACE__?.openTool?.('focus'));
    check(await visible(page,'#v106-focus-main',10000),profile.name+': Focus session did not mount');
    const stepper=await page.locator('[data-v106-minute-step]').evaluateAll(buttons=>buttons.map(el=>{const r=el.getBoundingClientRect();return {h:r.height,top:r.top,bottom:r.bottom}}));
    check(stepper.length===2&&stepper.every(x=>x.h>=43)&&stepper[0].bottom<=stepper[1].top+1,profile.name+': Focus touch stepper clipped or overlapped');
    // Focus must finish even after navigating to a different study tool.
    await page.evaluate(()=>{const now=Date.now();localStorage.setItem('scholark_v106_focus',JSON.stringify({task:'Device resume test',duration:5,running:true,endAt:now-5000,startedAt:now-305000}));window.__SCHOLARK_WORKSPACE__?.openTool?.('flashcards')});
    check(await visible(page,'#v106-root[data-tool="flashcards"]',10000),profile.name+': Flashcards did not mount');
    await page.evaluate(()=>window.dispatchEvent(new Event('pageshow')));
    const focusStatus=await page.evaluate(()=>({running:window.__SCHOLARK_V106_POWER__?.focus.state().running,records:window.__SCHOLARK_V106_POWER__?.focus.history().filter(x=>x.task==='Device resume test').length}));
    check(focusStatus.running===false&&focusStatus.records===1,profile.name+': Focus completion did not survive leaving the tool');
    check(await page.locator('#v106-source-text').isVisible(),profile.name+': Study material entry missing on mobile');
    await page.locator('#v106-source-text').fill('The Earth orbits the Sun. The Moon orbits the Earth.');
    // Repeated Workspace mounting was detaching the mobile editor before Save.
    await page.evaluate(()=>window.__SCHOLARK_V106_POWER__?.open?.('flashcards'));
    check(await page.locator('#v106-source-text').inputValue()==='The Earth orbits the Sun. The Moon orbits the Earth.',profile.name+': Study material lost on repeated mount');
    check(await page.locator('#v106-source-text').evaluate(el=>parseFloat(getComputedStyle(el).fontSize)>=16),profile.name+': Source entry causes mobile zoom');
    check(await page.locator('#v106-choose-photos').isVisible()&&await page.locator('#v106-choose-file').isVisible(),profile.name+': Photo or file upload not visible');
    check(await page.locator('#v106-choose-photos').evaluate(el=>el.getBoundingClientRect().height>=60),profile.name+': Photo upload touch target too small');
    // Exercise the native gallery path on both phone engines without submitting material to an AI.
    const galleryImage=await page.evaluate(()=>{
      const c=document.createElement('canvas');c.width=160;c.height=90;
      c.getContext('2d').fillText('Study material',10,30);
      return c.toDataURL('image/png').split(',')[1];
    });
    const galleryFiles=Array.from({length:4},(_,i)=>({name:'lesson-'+i+'.png',mimeType:'image/png',buffer:Buffer.from(galleryImage,'base64')}));
    await page.locator('#v106-source-photos').setInputFiles(galleryFiles);
    await page.waitForFunction(()=>document.querySelectorAll('[data-remove-photo]').length===4,null,{timeout:10000});
    await page.locator('#v106-source-photos').setInputFiles(galleryFiles[0]);
    check((await page.locator('[data-remove-photo]').count())===4,profile.name+': Extra photo displaced existing pages');
    await page.locator('[data-remove-photo]').first().click();
    check((await page.locator('[data-remove-photo]').count())===3,profile.name+': Incorrect number of gallery pages removed');
    check((await page.locator('#v106-source-text').inputValue()).startsWith('The Earth'),profile.name+': Photo selection removed the study draft');
    await page.locator('#v106-source-clear').click();
    check((await page.locator('[data-remove-photo]').count())===0,profile.name+': Cleared gallery still shows study photos');
    await page.locator('#v106-mode-manual').click();
    check(await page.locator('#v106-card-front').evaluate(el=>parseFloat(getComputedStyle(el).fontSize)>=16),profile.name+': Flashcard editor causes mobile zoom');
    check(await page.locator('#v106-card-add').evaluate(el=>el.getBoundingClientRect().height>=43),profile.name+': Flashcard save touch target too small');
    await page.locator('#v106-card-deck').fill('Mobile study');
    await page.locator('#v106-card-front').fill('Mobile question?');
    await page.locator('#v106-card-back').fill('Mobile answer');
    await page.locator('#v106-card-add').click();
    check(await page.evaluate(()=>JSON.parse(localStorage.getItem('scholark_v106_flashcards')||'[]').some(c=>c.front==='Mobile question?'&&c.deck==='Mobile study')),profile.name+': Mobile flashcard did not persist');
    await page.locator('#v106-deck-filter').selectOption('deck:Mobile study');
    await page.locator('#v106-study-start').click();
    check(!(await page.locator('#v106-flash-answer').isVisible()),profile.name+': Mobile review revealed answer too early');
    await page.locator('#v106-flip').click();
    check(await page.locator('#v106-flash-answer').isVisible(),profile.name+': Mobile review reveal did not work');
    await page.locator('[data-rate="good"]').click();
    check(await page.evaluate(()=>JSON.parse(localStorage.getItem('scholark_v106_flashcards')||'[]').some(c=>c.front==='Mobile question?'&&c.reps===1)),profile.name+': Mobile review did not save');
    await page.locator('#v106-study-stop').click();
    await checkViewport(page,profile.name+' flashcards');
    // Exercise direct hash transitions, without manually calling openTool.
    await page.evaluate(()=>{location.hash='schools'});
    const schoolSurface=await visible(page,'body.v51-schools #v50-school.open',12000);
    check(await page.locator('#v50-school').count()===1,profile.name+': School finder missing or duplicated');
    check(schoolSurface,profile.name+': Schools surface did not mount from Flashcards');
    check(await page.locator('#v50-country').evaluate(el=>document.activeElement!==el).catch(()=>false),profile.name+': Schools opened mobile keyboard automatically');
    const denied=await geolocationOutcome(page);
    check(denied==='unsupported'||denied?.ok===false,profile.name+': geolocation should be denied before permission grant');
    // Check the actual form, not just the wrapper or arbitrary buttons.
    // WebKit can briefly relayout after a denied native permission prompt.
    const manualSelectors=['#v50-country','#v50-city','#v50-level','#v50-go'];
    let manualReady=false;
    try{await page.waitForFunction(selectors=>selectors.every(sel=>{
      const el=document.querySelector(sel);if(!el||el.disabled)return false;
      const r=el.getBoundingClientRect(),cs=getComputedStyle(el);
      return r.width>=70&&r.height>=34&&cs.display!=='none'&&cs.visibility!=='hidden';
    }),manualSelectors,{timeout:8000});manualReady=true}catch{}
    const manualDetails=await page.evaluate(selectors=>({route:location.hash,body:document.body.className,root:document.querySelector('#v50-school')?.className,controls:selectors.map(sel=>{
      const el=document.querySelector(sel);if(!el)return{sel,missing:true};
      const r=el.getBoundingClientRect(),cs=getComputedStyle(el);return{sel,w:Math.round(r.width),h:Math.round(r.height),display:cs.display,visibility:cs.visibility,disabled:el.disabled};
    })}),manualSelectors);
    check(manualReady,profile.name+': Schools manual fallback controls unavailable with GPS denied '+JSON.stringify(manualDetails));
    if(manualReady){
      // Exercise SCHOLAVERUM's real GPS denial handler, not only navigator.
      await page.locator('#v50-country').fill('Suriname');
      await page.locator('#v50-city').fill('Paramaribo');
      await page.locator('#v50-location-btn').click({timeout:8000});
      let handled=false;
      try{await page.waitForFunction(()=>!document.querySelector('#v50-location-btn')?.disabled&&/manually/i.test(document.querySelector('#v50-location')?.textContent||''),undefined,{timeout:17000});handled=true}catch{}
      check(handled,profile.name+': Schools GPS denial did not restore manual search');
      check(await page.locator('#v50-country').inputValue()==='Suriname'&&await page.locator('#v50-city').inputValue()==='Paramaribo',profile.name+': GPS denial changed entered manual location');
      await page.locator('#v50-city').fill('Wanica');
      check(await page.locator('#v50-city').inputValue()==='Wanica',profile.name+': manual school search field not editable after denial');
    }

    // A direct exit must close the school overlay; reopening must not duplicate it.
    await page.evaluate(()=>{location.hash='dashboard'});
    check(await visible(page,'#v51-main [data-v51-page="dashboard"].active',10000),profile.name+': direct exit from Schools did not recover dashboard');
    check(await page.locator('body.v51-schools #v50-school.open').count()===0,profile.name+': school overlay remained after direct exit');
    await page.evaluate(()=>{location.hash='schools'});
    check(await visible(page,'body.v51-schools #v50-school.open',12000),profile.name+': direct re-entry into Schools failed');
    check(await page.locator('#v50-school').count()===1,profile.name+': Schools duplicated after re-entry');
    await context.grantPermissions(['geolocation'],{origin:base});
    await context.setGeolocation({latitude:5.852,longitude:-55.203});
    await page.reload({waitUntil:'domcontentloaded',timeout:30000});
    await page.waitForTimeout(900);
    const allowed=await geolocationOutcome(page);
    check(allowed?.ok===true,profile.name+': geolocation permission grant did not work after permission-state reload');
    check(await page.locator('#v51-main').count()<=1,profile.name+': reload after GPS grant duplicated Workspace');
    await checkViewport(page,profile.name+' schools-gps');

    const tapTargets=await page.evaluate(()=>[...document.querySelectorAll('button')].filter(el=>{
      const r=el.getBoundingClientRect(),cs=getComputedStyle(el);return r.width>0&&r.height>0&&cs.display!=='none'&&cs.visibility!=='hidden'
    }).slice(0,80).map(el=>({h:el.getBoundingClientRect().height,text:(el.textContent||'').trim().slice(0,40)})));
    const tiny=tapTargets.filter(x=>x.h>0&&x.h<34);
    check(tiny.length===0,profile.name+': found undersized mobile tap targets '+JSON.stringify(tiny.slice(0,8)));

    check(pageErrors.length===0,profile.name+': browser errors: '+pageErrors.join(' | '));
    results.push(profile.name+(failures.length===startFailures?' PASS':' FAIL'));
    await context.close();
  } finally {
    await browser.close();
  }
}

console.log('\nSCHOLARK MOBILE DEVICE EMULATION');
for(const r of results)console.log(' ✓ '+r);
if(failures.length){
  console.error('\nSCHOLARK MOBILE DEVICE EMULATION FAILED');
  failures.forEach(x=>console.error(' - '+x));
  process.exit(1);
}
console.log('SCHOLARK MOBILE DEVICE EMULATION PASS');
