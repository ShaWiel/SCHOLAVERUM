(() => {
'use strict';
if(window.__SCHOLAVERUM_R280_REBUILD__)return;
window.__SCHOLAVERUM_R280_REBUILD__=true;
const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>Array.from(r.querySelectorAll(s));
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const home=()=>{const p=(location.pathname||'/').replace(/\/+$/,'')||'/';const h=(location.hash||'').replace(/^#/,'').split(/[?&]/)[0].toLowerCase();return(p==='/'||p==='/index.html')&&(h===''||h==='home'||h==='start'||h==='pricing')};
const reduced=()=>!!window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
const lang=()=>{try{return localStorage.getItem('scholark_ui_language')||document.documentElement.lang||'en'}catch{return document.documentElement.lang||'en'}};
const EN={
'nav.how':'The idea','nav.pricing':'Plans & pricing','nav.demo':'Explore','nav.future':'Go further','nav.tools':'Everything inside',
'hero.eyebrow':'THE FUTURE OF LEARNING, REIMAGINED','hero.1':'LEARN','hero.2':'WITHOUT','hero.3':'LIMITS.',
'hero.pitch':'One beautiful space to ask bigger questions, understand the hard stuff and build what comes next. Meet SCHOLAVERUM.',
'hero.start':'Start with ARKI','hero.see':'Explore the experience','hero.note':'One workspace. More possibilities. Built around you.','hero.scroll':'Scroll to explore',
'tape.1':'ONE PLATFORM','tape.2':'INFINITE CURIOSITY','tape.3':'AI THAT HELPS YOU GROW',
'intro.over':'THE WAY FORWARD','intro.1':'NOT MORE','intro.2':'TOOLS.','intro.3':'MORE','intro.4':'POSSIBILITY.',
'intro.copy':'Your questions, your lessons, your plans and your progress belong together. SCHOLAVERUM connects them into a learning experience that moves with you.',
'intro.note':'CREATED FOR STUDENTS, DREAMERS AND EVERYONE STILL LEARNING',
'theater.over':'MEET YOUR NEW WORKSPACE','theater.title':'One place. Countless ways to grow.','theater.sub':'See how the tools work together, then open the workspace and make them yours.',
'theater.foot':'From your first question to your next achievement, every tool is within reach.','theater.open':'Open this tool',
'tabs.arki':'ARKI','tabs.tutor':'AI Tutor','tabs.language':'Languages','tabs.schools':'Find schools',
'demo.arki.title':'What will you discover today?','demo.arki.user':'Explain the difference between speed and velocity.',
'demo.arki.ai':'Speed tells you how fast something moves. Velocity adds direction. Let us make that click with a simple example.',
'demo.tutor.title':'Your next lesson, made clearer.','demo.tutor.q':'Which part of a plant absorbs sunlight?',
'demo.tutor.a':'A. Roots','demo.tutor.b':'B. Leaves ✓','demo.tutor.c':'C. Stem',
'demo.language.title':'A whole world of words.','demo.language.caption':'Build confidence through real-world language practice.',
'demo.schools.title':'Discover your next school.','demo.schools.map':'Nearby learning opportunities',
'duo.lang.over':'LEARN BEYOND BORDERS','duo.lang.head':'THE WORLD SPEAKS. YOU CAN TOO.',
'duo.lang.body':'Explore new languages with guided practice, lessons and review made for your pace.','duo.lang.btn':'Explore Language Learner',
'duo.schools.over':'FIND YOUR NEXT STEP','duo.schools.head':'YOUR NEXT CHAPTER STARTS HERE.',
'duo.schools.body':'Explore schools around you and get a clearer view of the educational path ahead.','duo.schools.btn':'Find schools near me',
'tools.over':'EVERYTHING CONNECTS','tools.title':'All your learning tools. Finally together.',
'tool.1.name':'Ask ARKI','tool.1.desc':'Write, code, brainstorm, explain and solve with a general-purpose assistant.',
'tool.2.name':'AI Tutor','tool.2.desc':'Work through difficult topics with explanations, questions and feedback.',
'tool.3.name':'Study planning','tool.3.desc':'Turn deadlines and goals into a manageable learning routine.',
'tool.4.name':'Flashcards','tool.4.desc':'Learn actively and revisit ideas when you need them.',
'tool.5.name':'Progress','tool.5.desc':'Understand where you are improving and where to focus next.',
'tool.6.name':'Schools Near Me','tool.6.desc':'Discover and compare nearby options for your educational future.',
'final.over':'WELCOME TO WHAT IS NEXT','final.head':'MAKE YOUR NEXT MOVE.','final.sub':'Your best ideas start with a question. Your next chapter starts here.',
'final.button':'Enter the workspace','footer.copy':'Built for curiosity. Designed for what comes next.'
};
const NL={
'nav.how':'Het idee','nav.pricing':'Prijzen & plannen','nav.demo':'Ontdekken','nav.future':'Verder groeien','nav.tools':'Alle functies',
'hero.eyebrow':'DE TOEKOMST VAN LEREN, OPNIEUW BEDACHT','hero.1':'LEER','hero.2':'ZONDER','hero.3':'GRENZEN.',
'hero.pitch':'Eén prachtige plek om grotere vragen te stellen, moeilijke onderwerpen te begrijpen en je toekomst vorm te geven. Ontdek SCHOLAVERUM.',
'hero.start':'Begin met ARKI','hero.see':'Ontdek de ervaring','hero.note':'Eén werkruimte. Meer mogelijkheden. Speciaal voor jou.','hero.scroll':'Scroll om te ontdekken',
'tape.1':'ÉÉN PLATFORM','tape.2':'ONEINDIGE NIEUWSGIERIGHEID','tape.3':'AI DIE JE HELPT GROEIEN',
'intro.over':'DE WEG VOORUIT','intro.1':'NIET MEER','intro.2':'TOOLS.','intro.3':'MAAR MEER','intro.4':'KANSEN.',
'intro.copy':'Je vragen, lessen, planning en voortgang horen bij elkaar. SCHOLAVERUM brengt ze samen in één leerervaring die met je meegroeit.',
'intro.note':'VOOR STUDENTEN, DROMERS EN IEDEREEN DIE BLIJFT LEREN',
'theater.over':'ONTDEK JE NIEUWE WERKRUIMTE','theater.title':'Eén plek. Eindeloos veel mogelijkheden.',
'theater.sub':'Ontdek hoe de functies samenwerken en open daarna je werkruimte om zelf aan de slag te gaan.',
'theater.foot':'Van je eerste vraag tot je volgende prestatie: alles is binnen handbereik.','theater.open':'Open deze functie',
'tabs.arki':'ARKI','tabs.tutor':'AI Tutor','tabs.language':'Talen','tabs.schools':'Scholen zoeken',
'demo.arki.title':'Wat ga jij vandaag ontdekken?','demo.arki.user':'Leg het verschil uit tussen snelheid en velocity.',
'demo.arki.ai':'Snelheid vertelt hoe snel iets beweegt. Velocity voegt de richting toe. Laten we dit verduidelijken met een voorbeeld.',
'demo.tutor.title':'Je volgende les, beter uitgelegd.','demo.tutor.q':'Welk deel van een plant neemt zonlicht op?',
'demo.tutor.a':'A. Wortels','demo.tutor.b':'B. Bladeren ✓','demo.tutor.c':'C. Stengel',
'demo.language.title':'Een wereld vol woorden.','demo.language.caption':'Leer met praktische oefeningen en bouw zelfvertrouwen op.',
'demo.schools.title':'Ontdek je volgende school.','demo.schools.map':'Onderwijsmogelijkheden in je omgeving',
'duo.lang.over':'LEER OVER GRENZEN HEEN','duo.lang.head':'DE WERELD SPREEKT. JIJ OOK.',
'duo.lang.body':'Ontdek nieuwe talen met lessen en oefeningen in jouw eigen tempo.','duo.lang.btn':'Ontdek Language Learner',
'duo.schools.over':'VIND JE VOLGENDE STAP','duo.schools.head':'JE VOLGENDE HOOFDSTUK BEGINT HIER.',
'duo.schools.body':'Ontdek scholen in de buurt en maak een beter geïnformeerde studiekeuze.','duo.schools.btn':'Zoek scholen in de buurt',
'tools.over':'ALLES WERKT SAMEN','tools.title':'Al je studietools. Eindelijk samen.',
'tool.1.name':'Vraag ARKI','tool.1.desc':'Schrijf, programmeer, bedenk, analyseer en los problemen op met AI.',
'tool.2.name':'AI Tutor','tool.2.desc':'Begrijp moeilijke onderwerpen met uitleg, vragen en feedback.',
'tool.3.name':'Studieplanning','tool.3.desc':'Zet deadlines en doelen om in een haalbaar leerplan.',
'tool.4.name':'Flashcards','tool.4.desc':'Oefen actief en herhaal wat belangrijk is.',
'tool.5.name':'Voortgang','tool.5.desc':'Ontdek wat beter gaat en waar je nog aandacht aan kunt besteden.',
'tool.6.name':'Schools Near Me','tool.6.desc':'Vind en vergelijk scholen voor je toekomst.',
'final.over':'WELKOM BIJ DE TOEKOMST','final.head':'ZET JE VOLGENDE STAP.','final.sub':'Een mooi idee begint met een vraag. Jouw volgende hoofdstuk begint hier.',
'final.button':'Open de werkruimte','footer.copy':'Gebouwd voor nieuwsgierigheid. Ontworpen voor wat komt.'
};
Object.assign(EN,{"hero.eyebrow":"YOUR STUDY SPACE","hero.1":"Study smarter.","hero.2":"Learn deeply.","hero.3":"Grow daily.","hero.pitch":"Ask questions, prepare for exams, organize your notes and build skills — all in one student workspace.","hero.note":"Start free. Learn at your own pace.","intro.over":"A BETTER STUDY ROUTINE","intro.1":"From a question","intro.2":"to understanding.","intro.3":"From practice","intro.4":"to progress.","motion.pause":"Pause animations","motion.resume":"Resume animations","study.notes":"Notes","study.progress":"Progress","study.saved":"Example workspace","path.1":"Ask","path.2":"Understand","path.3":"Practice","path.4":"Grow","tool.7.name":"Study Ahead","tool.7.desc":"Prepare for upcoming topics.","tool.8.name":"Focus Sessions","tool.8.desc":"Make time for focused learning.","tool.9.name":"Files & Notes","tool.9.desc":"Keep your study materials organized."});Object.assign(NL,{"hero.eyebrow":"JOUW STUDIEOMGEVING","hero.1":"Studeer slimmer.","hero.2":"Leer grondig.","hero.3":"Groei elke dag.","hero.pitch":"Stel vragen, bereid examens voor, organiseer notities en ontwikkel vaardigheden — in één werkruimte.","hero.note":"Begin gratis. Leer op jouw tempo.","intro.over":"EEN BETERE STUDIEROUTINE","intro.1":"Van een vraag","intro.2":"naar begrip.","intro.3":"Van oefenen","intro.4":"naar vooruitgang.","motion.pause":"Pauzeer animaties","motion.resume":"Hervat animaties","study.notes":"Notities","study.progress":"Voortgang","study.saved":"Voorbeeldwerkruimte","path.1":"Vraag","path.2":"Begrijp","path.3":"Oefen","path.4":"Groei","tool.7.name":"Study Ahead","tool.7.desc":"Bereid je voor op nieuwe onderwerpen.","tool.8.name":"Focus Sessions","tool.8.desc":"Maak tijd voor geconcentreerd leren.","tool.9.name":"Files & Notes","tool.9.desc":"Organiseer je studiemateriaal."});
const dicts=new Map([['en',EN],['nl',NL]]),pending=new Map();let translationEpoch=0;
const t=key=>(dicts.get(lang())||EN)[key]||EN[key]||key;
const k=(key,tag='span')=>'<'+tag+' data-v280-copy="'+key+'">'+esc(t(key))+'</'+tag+'>';
const cta=(key,route,cls='acid')=>'<button type="button" class="v280-cta '+cls+'" data-v280-route="'+route+'">'+k(key)+' <span aria-hidden="true">↗</span></button>';
const over=key=>'<div class="v280-overline">'+k(key)+'</div>';

function markup(){
 const tabs=['arki','tutor','language','schools'].map((id,i)=>'<button class="v280-choice" type="button" role="tab" id="v280-tab-'+id+'" aria-selected="'+(i===0)+'" aria-controls="v280-demo" tabindex="'+(i===0?0:-1)+'" data-v280-tab="'+id+'">'+k('tabs.'+id)+'</button>').join('');
 const graphic=(id,body)=>'<div class="study-motion study-'+id+'" data-study-motion aria-hidden="true">'+body+'</div>';
 const bars='<div class="study-bars"><i></i><i></i><i></i><i></i><i></i></div>';
 const tools=[
 ['ai','✳','<div class="study-chat"><i></i><i></i><i></i></div>'],
 ['tutor','∑','<div class="study-equation"><b>x² = 49</b><b>x = ±7</b></div>'],
 ['planner','▦','<div class="study-calendar">'+Array.from({length:14},()=>'<i></i>').join('')+'</div>'],
 ['flashcards','▤','<div class="study-flash"><span>?</span><span>✓</span></div>'],
 ['progress','↗',bars],
 ['schools','⌖','<div class="study-map"><i></i><i></i><i></i></div>'],
 ['study','↗','<div class="study-steps"><i></i><i></i><i></i><i></i></div>'],
 ['focus','◷','<div class="study-clock"><i></i></div>'],
 ['files','▤','<div class="study-paper"><i></i><i></i><i></i></div>']
 ].map(([route,icon,art],i)=>'<article class="v280-tool"><span class="study-icon" aria-hidden="true">'+icon+'</span>'+graphic(route,art)+'<h3>'+k('tool.'+(i+1)+'.name')+'</h3><p>'+k('tool.'+(i+1)+'.desc')+'</p></article>').join('');
 return [
 '<section class="v280-hero" id="v280-hero" aria-labelledby="v280-headline"><div class="v280-max study-hero-grid"><div class="v280-hero-copy">',
 over('hero.eyebrow')+'<h1 id="v280-headline">'+k('hero.1')+' <em>'+k('hero.2')+'</em> '+k('hero.3')+'</h1><p class="v280-hero-pitch">'+k('hero.pitch')+'</p><div class="v280-hero-actions">'+cta('hero.start','ai')+'<button type="button" class="v280-cta ghost" data-v280-scroll="v280-intro">'+k('hero.see')+' ↓</button></div><p class="v280-hero-under">'+k('hero.note')+'</p><button class="study-pause" type="button" data-study-pause aria-pressed="false">'+k('motion.pause')+'</button></div>',
 '<div class="v280-hero-art study-motion" data-study-motion aria-hidden="true"><div class="study-desk"><div class="study-desk-head"><img src="/scholaverum-official-logo-r290.webp" alt="" width="38" height="38"><b>SCHOLAVERUM</b><span>•••</span></div><div class="study-desk-content"><div class="study-notebook"><small>01 / '+k('study.notes')+'</small><strong>f(x) = x²</strong><svg viewBox="0 0 220 110" aria-hidden="true"><path d="M10 90H210M110 8V100" stroke="#7886a4" fill="none"/><path d="M22 12 Q110 175 198 12" stroke="#b3f56a" fill="none" stroke-width="3" stroke-linecap="round" class="study-curve"/></svg><div class="study-paper"><i></i><i></i><i></i></div></div><div class="study-side"><div class="study-mini"><small>02 / ARKI</small><div class="study-chat"><i></i><i></i><i></i></div></div><div class="study-mini"><small>03 / '+k('study.progress')+'</small>'+bars+'</div></div></div><div class="study-desk-foot"><span>✓ '+k('study.saved')+'</span><span>◷ 25:00</span></div></div></div></div></section>',
 '<section class="v280-intro" id="v280-intro"><div class="v280-max"><div class="study-section-heading">'+over('intro.over')+'<h2>'+k('intro.1')+' '+k('intro.2')+' <em>'+k('intro.3')+' '+k('intro.4')+'</em></h2><p>'+k('intro.copy')+'</p></div><div class="study-path study-motion" data-study-motion>'+['path.1','path.2','path.3','path.4'].map((x,i)=>'<div><b>0'+(i+1)+'</b>'+k(x)+'</div>').join('')+'</div></div></section>',
 '<section class="v280-feature-theater" id="v280-theater"><div class="v280-max"><div class="study-section-heading">'+over('theater.over')+'<h2 id="v280-theater-title">'+k('theater.title')+'</h2><p>'+k('theater.sub')+'</p></div><div class="v280-showcase"><div class="v280-selector"><div class="v280-selector-tabs" role="tablist" aria-label="Workspace feature previews">'+tabs+'</div><small>'+k('theater.foot')+'</small><button type="button" class="v280-cta acid" data-v280-open-feature>'+k('theater.open')+' ↗</button></div><div class="v280-screen study-motion" data-study-motion id="v280-demo" role="tabpanel" aria-labelledby="v280-tab-arki" tabindex="0"><div class="v280-app" id="v280-app-preview"></div></div></div></div></section>',
 '<div class="v280-duo v280-max" id="v280-future"><section class="v280-panel lime">'+over('duo.lang.over')+'<h2>'+k('duo.lang.head')+'</h2><p>'+k('duo.lang.body')+'</p>'+graphic('language','<div class="study-words"><b>Hola</b><b>Bonjour</b><b>你好</b></div>')+cta('duo.lang.btn','language','ink')+'</section><section class="v280-panel purple">'+over('duo.schools.over')+'<h2>'+k('duo.schools.head')+'</h2><p>'+k('duo.schools.body')+'</p>'+graphic('schools','<div class="study-map"><i></i><i></i><i></i></div>')+cta('duo.schools.btn','schools','ink')+'</section></div>',
 '<section class="v280-toolkit" id="v280-tools"><div class="v280-max"><div class="study-section-heading">'+over('tools.over')+'<h2>'+k('tools.title')+'</h2></div><div class="v280-tools">'+tools+'</div></div></section>',
 '<div class="v280-pricing-slot" id="v280-pricing-slot" aria-label="SCHOLAVERUM plans and pricing"></div>',
 '<section class="v280-final" id="v280-start">'+over('final.over')+'<h2>'+k('final.head')+'</h2><p>'+k('final.sub')+'</p>'+cta('final.button','dashboard')+'</section>',
 '<footer class="v280-footer"><strong>SCHOLAVERUM</strong><span>'+k('footer.copy')+'</span><a href="#home" data-v280-scroll="v280-hero">↑</a></footer>'
 ].join('');
}

let chosen='arki';
function scene(id){
 const frame='<div class="v280-app-top"><b>SCHOLAVERUM</b><span>● ● ●</span></div>';
 const label=(key,tag='p',cls='')=>'<'+tag+(cls?' class="'+cls+'"':'')+' data-v280-copy="'+key+'">'+esc(t(key))+'</'+tag+'>';
 if(id==='arki')return frame+'<div class="v280-app-inner">'+label('demo.arki.title','h3')+label('demo.arki.user','div','v280-message user')+label('demo.arki.ai','div','v280-message ai')+'<div class="v280-chart"><i style="--v280-height:37%"></i><i style="--v280-height:68%"></i><i style="--v280-height:50%"></i><i style="--v280-height:90%"></i><i style="--v280-height:75%"></i></div></div>';
 if(id==='tutor')return frame+'<div class="v280-app-inner">'+label('demo.tutor.title','h3')+label('demo.tutor.q')+label('demo.tutor.a','div','v280-quiz-option')+label('demo.tutor.b','div','v280-quiz-option good')+label('demo.tutor.c','div','v280-quiz-option')+'</div>';
 if(id==='language')return frame+'<div class="v280-app-inner">'+label('demo.language.title','h3')+label('demo.language.caption')+'<div class="v280-words"><div class="v280-word">Hola</div><div class="v280-word">Bonjour</div><div class="v280-word">你好</div></div></div>';
 return frame+'<div class="v280-app-inner">'+label('demo.schools.title','h3')+'<div class="v280-map"><i class="v280-pin one"></i><i class="v280-pin two"></i><i class="v280-pin three"></i>'+label('demo.schools.map','span','v280-map-label')+'</div></div>';
}
function choose(id){
 if(!['arki','tutor','language','schools'].includes(id))id='arki';chosen=id;
 $$('#v280-editorial-home [data-v280-tab]').forEach(btn=>{const selected=btn.dataset.v280Tab===id;btn.setAttribute('aria-selected',String(selected));btn.tabIndex=selected?0:-1});
 $('#v280-demo')?.setAttribute('aria-labelledby','v280-tab-'+id);
 const preview=$('#v280-app-preview');if(preview&&preview.dataset.scene!==id){preview.innerHTML=scene(id);preview.dataset.scene=id;}
}
function mount(){
 const layer=$('#v29-home-layer');if(!layer)return;
 if($('#v280-editorial-home',layer))return;
 const root=document.createElement('div');root.id='v280-editorial-home';root.setAttribute('data-sch-i18n-owned','1');root.innerHTML=markup();layer.appendChild(root);choose(chosen);
 window.dispatchEvent(new Event('scholaverum:editorial-home-mounted'));
}
function bridgeWorkspaceCTA(){
 const existing=$('#v55-workspace-cta'),actions=$('#v280-hero .v280-hero-actions');
 if(existing&&actions&&existing.parentElement!==actions)actions.appendChild(existing);
}
function removeRetiredHeaderLinks(){
 $('#v280-header-links')?.remove();
}
function renderCopy(dict){
 const root=$('#v280-editorial-home');
 [root].filter(Boolean).forEach(node=>$$('[data-v280-copy]',node).forEach(el=>{const key=el.dataset.v280Copy;if(dict[key])el.textContent=dict[key]}));
}
async function translate(){
 const code=lang(),tick=++translationEpoch;renderCopy(dicts.get(code)||EN);
 if(dicts.has(code))return;
 const api=window.__SCHOLARK_I18N__;if(!api||typeof api.translateStrings!=='function')return;
 try{
   if(!pending.has(code)){const promise=Promise.resolve(api.translateStrings(code,Object.values(EN),'r280_home'));pending.set(code,promise);promise.finally(()=>{if(pending.get(code)===promise)pending.delete(code)}).catch(()=>{})}
   const result=await pending.get(code);if(tick!==translationEpoch||code!==lang())return;
   const out={};for(const [key,value] of Object.entries(EN))out[key]=result?.[value]||value;
   dicts.set(code,out);renderCopy(out);
 }catch{}
}

let observer=null,observedRoot=null,paused=false;
const inView=new Set();
function v281Refresh(){
 const root=$('#v280-editorial-home'),enabled=home()&&!document.hidden&&!reduced()&&!paused;
 document.body?.classList.toggle('v281-motion-paused',!enabled);
 if(!root)return;
 for(const el of $$('[data-study-motion]',root))el.classList.toggle('study-active',enabled&&inView.has(el));
}
function v281Setup(){
 const root=$('#v280-editorial-home');if(!root)return;
 if(root!==observedRoot){
  observer?.disconnect();inView.clear();observedRoot=root;
  if('IntersectionObserver' in window){
   observer=new IntersectionObserver(entries=>{for(const e of entries){if(e.isIntersecting)inView.add(e.target);else inView.delete(e.target)}v281Refresh()},{threshold:.05});
   $$('[data-study-motion]',root).forEach(el=>observer.observe(el));
  }
 }
 v281Refresh();
}
document.addEventListener('visibilitychange',v281Refresh);
window.addEventListener('pagehide',()=>{document.body?.classList.add('v281-motion-paused');for(const el of inView)el.classList.remove('study-active')});
window.addEventListener('pageshow',v281Refresh);
window.matchMedia?.('(prefers-reduced-motion: reduce)')?.addEventListener?.('change',v281Refresh);
document.addEventListener('click',e=>{const btn=e.target.closest?.('[data-study-pause]');if(!btn||!home())return;paused=!paused;btn.setAttribute('aria-pressed',String(paused));const copy=btn.querySelector('[data-v280-copy]');if(copy){copy.dataset.v280Copy=paused?'motion.resume':'motion.pause';copy.textContent=t(copy.dataset.v280Copy)}v281Refresh()});

let pricingEntryPending=false;
function normalizePricingEntry(){
 if((location.hash||'').toLowerCase()!=='#pricing')return;
 pricingEntryPending=true;
 // All homepage owners already agree on #home. Avoid reopening the retired
 // route-dependent homepage while preserving a direct link to its price cards.
 // history.replaceState never emits hashchange; older route owners otherwise
 // keep #v29-home-layer hidden after the URL has already become #home.
 const oldURL=location.href;
 history.replaceState(null,'',location.pathname+location.search+'#home');
 window.dispatchEvent(new HashChangeEvent('hashchange',{oldURL,newURL:location.href}));
}
function revealPricingOnEntry(attempt=0){
 if(!pricingEntryPending)return;
 const pricing=$('#v41-home-pricing'),slot=$('#v280-pricing-slot');
 if(pricing&&slot&&pricing.parentElement===slot&&getComputedStyle(pricing).display!=='none'){
  pricingEntryPending=false;
  setTimeout(()=>slot.scrollIntoView({behavior:reduced()?'instant':'smooth',block:'start'}),120);
 }else if(attempt<18)setTimeout(()=>revealPricingOnEntry(attempt+1),150);
}
function sync(){
 if(!document.body)return;
 normalizePricingEntry();
 const active=home();document.body.classList.toggle('v280-home-rebuild',active);
 const bar=$('#v280-progress')||(()=>{const el=document.createElement('div');el.id='v280-progress';el.setAttribute('aria-hidden','true');document.body.appendChild(el);return el})();
 bar.hidden=!active;if(!active){v281Refresh();observer?.disconnect();observer=null;observedRoot=null;inView.clear();return;}
 mount();
 const pricing=$('#v41-home-pricing'),slot=$('#v280-pricing-slot');
 if(pricing&&slot&&pricing.parentElement!==slot)slot.appendChild(pricing);
 bridgeWorkspaceCTA();removeRetiredHeaderLinks();v281Setup();translate();window.__SCHOLARK_V30_DEMO__?.stop?.();
 revealPricingOnEntry();
}
document.addEventListener('click',ev=>{
 const hit=ev.target.closest?.('[data-v280-route],[data-v306-go],[data-v280-scroll],[data-v280-tab],[data-v280-open-feature]');if(!hit||!home())return;
 if(hit.dataset.v280Tab){choose(hit.dataset.v280Tab);return}
 if(hit.hasAttribute('data-v306-go')){ev.preventDefault();location.hash='#'+hit.dataset.v306Go;return}
 if(hit.hasAttribute('data-v280-route')){ev.preventDefault();location.hash='#'+hit.dataset.v280Route;return}
 if(hit.hasAttribute('data-v280-open-feature')){ev.preventDefault();location.hash='#'+(chosen==='arki'?'ai':chosen);return}
 if(hit.hasAttribute('data-v280-scroll')){ev.preventDefault();document.getElementById(hit.dataset.v280Scroll)?.scrollIntoView({behavior:reduced()?'instant':'smooth',block:'start'})}
});
document.addEventListener('keydown',ev=>{
 const btn=ev.target.closest?.('[data-v280-tab]');if(!btn||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(ev.key))return;
 const ids=['arki','tutor','language','schools'];let at=ids.indexOf(btn.dataset.v280Tab);
 if(ev.key==='Home')at=0;else if(ev.key==='End')at=3;else at=(at+(['ArrowRight','ArrowDown'].includes(ev.key)?1:-1)+ids.length)%ids.length;
 ev.preventDefault();choose(ids[at]);$('#v280-tab-'+ids[at])?.focus();
});

let syncTimer=0;const scheduleSync=(delay=40)=>{if(syncTimer)return;syncTimer=setTimeout(()=>{syncTimer=0;sync()},delay)};
// Canonicalize direct pricing navigation synchronously; layout work remains deferred.
window.addEventListener('hashchange',()=>{normalizePricingEntry();scheduleSync(60)},{capture:true});window.addEventListener('pageshow',()=>{normalizePricingEntry();scheduleSync(40)});
['scholark:canonical-home-host-ready','scholark:topbar-ready','scholark-runtime-ready','scholark-return-home','scholark-route-painted'].forEach(event=>window.addEventListener(event,()=>scheduleSync(50)));
['scholark-language-ready','scholark-language-applied','scholark-language-change'].forEach(event=>window.addEventListener(event,()=>setTimeout(translate,100)));
const stylesheetUrl='scholark-v124-editorial-home.css?v=20261202-r311-student-depth';
let stylesheet=document.getElementById('scholaverum-home-style');
if(!stylesheet){stylesheet=document.createElement('link');stylesheet.id='scholaverum-home-style';stylesheet.rel='stylesheet';document.head.appendChild(stylesheet)}
if(stylesheet.getAttribute('href')!==stylesheetUrl)stylesheet.href=stylesheetUrl;
// Normalize an initial #pricing URL before the first scheduled layout pass.
normalizePricingEntry();
[0,160,500,1300].forEach(ms=>setTimeout(()=>scheduleSync(0),ms));
window.__SCHOLAVERUM_R280_HOME__={sync,choose,home,version:'r311-student-depth'};
})();