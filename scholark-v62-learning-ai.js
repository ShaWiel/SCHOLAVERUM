(() => {
  if (window.__SCHOLARK_V62_LEARNING_AI__) return;
  window.__SCHOLARK_V62_LEARNING_AI__ = true;

  const $=(s,r=document)=>r.querySelector(s);
  const $$=(s,r=document)=>[...r.querySelectorAll(s)];
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const clean=s=>String(s??'').replace(/\s+/g,' ').trim();
  const multiline=s=>String(s??'').replace(/\r\n?/g,'\n').trim();
  const LANG={nl:'Dutch',en:'English',es:'Spanish',fr:'French',de:'German',pt:'Portuguese',it:'Italian',ar:'Arabic',hi:'Hindi',zh:'Chinese',ja:'Japanese',ko:'Korean',id:'Indonesian',tr:'Turkish',pl:'Polish',sw:'Swahili'};
  const level=()=>{const id=localStorage.getItem('scholark_learning_level')||'secondary',country=window.__SCHOLARK_COUNTRY__?.current?.()||localStorage.getItem('scholark_country')||'',track=localStorage.getItem('scholark_education_track')||'',sr=window.__SCHOLARK_COUNTRY__?.surinameTracks?.[track];if(country==='Suriname'&&sr)return sr.title+' · '+sr.description+' · '+sr.group+' [ai:'+id+']';const stage=window.__SCHOLARK_COUNTRY__?.stage?.(id);return stage?(stage[2]+' · '+country+' ['+id+']'):id};
  const language=()=>{const code=localStorage.getItem('scholark_ui_language')||document.documentElement.lang||'en';return window.__SCHOLARK_I18N__?.languageName?.(code)||LANG[code]||code||'English'};
  const STUDY_DRAFT_KEY='scholark_v62_study_draft';
  let studyDraftTimer=0;
  function readStudyDraft(){try{return JSON.parse(sessionStorage.getItem(STUDY_DRAFT_KEY)||'{}')||{}}catch{return{}}}
  function writeStudyDraft(){
    clearTimeout(studyDraftTimer);
    studyDraftTimer=setTimeout(()=>{
      try{sessionStorage.setItem(STUDY_DRAFT_KEY,JSON.stringify({
        field:$('#v62-field')?.value||'',
        country:$('#v62-country')?.value||'',
        school:$('#v62-school')?.value||'',
        specialization:$('#v62-specialization')?.value||'',
        depth:$('#v62-depth')?.value||'foundation',
        horizon:$('#v62-horizon')?.value||'6 months',
        weeklyHours:$('#v62-weekly-hours')?.value||'4',
        studyFocus:$('#v62-focus')?.value||'balanced',
        context:$('#v62-context')?.value||'',
        updatedAt:Date.now()
      }))}catch{}
    },80);
  }
  function bindStudyDraft(){
    const form=$('.v62-study .v62-form');if(!form||form.dataset.v62DraftBound==='1')return;
    form.dataset.v62DraftBound='1';
    form.addEventListener('input',writeStudyDraft,{passive:true});
    form.addEventListener('change',writeStudyDraft,{passive:true});
  }
  function restoreStudyDraft(){
    const d=readStudyDraft();
    if($('#v62-field')&&!$('#v62-field').value)$('#v62-field').value=d.field||'';
    if($('#v62-country')&&!$('#v62-country').value)$('#v62-country').value=d.country||'';
    if($('#v62-school')&&!$('#v62-school').value)$('#v62-school').value=d.school||'';
    if($('#v62-specialization')&&!$('#v62-specialization').value)$('#v62-specialization').value=d.specialization||'';
    if($('#v62-context')&&!$('#v62-context').value)$('#v62-context').value=d.context||'';
    if($('#v62-depth')&&d.depth&&[...$('#v62-depth').options].some(o=>o.value===d.depth))$('#v62-depth').value=d.depth;
    if($('#v62-horizon')&&d.horizon&&[...$('#v62-horizon').options].some(o=>o.value===d.horizon))$('#v62-horizon').value=d.horizon;
    if($('#v62-weekly-hours')&&d.weeklyHours&&[...$('#v62-weekly-hours').options].some(o=>o.value===String(d.weeklyHours)))$('#v62-weekly-hours').value=String(d.weeklyHours);
    if($('#v62-focus')&&d.studyFocus&&[...$('#v62-focus').options].some(o=>o.value===d.studyFocus))$('#v62-focus').value=d.studyFocus;
  }

  const css=document.createElement('style');
  css.id='scholark-v62-style';
  css.textContent='.v62-loading{display:flex;align-items:center;gap:8px;color:#6d5dfc;font:800 9px Inter;margin-top:12px}.v62-spin{width:13px;height:13px;border:2px solid #ddd8ff;border-top-color:#6d5dfc;border-radius:50%;animation:v62spin .7s linear infinite}@keyframes v62spin{to{transform:rotate(360deg)}}.v62-answer{margin-top:12px;display:grid;gap:10px}.v62-answer-card{background:#fff;border:1px solid rgba(23,25,31,.09);border-radius:17px;padding:16px;box-shadow:0 12px 34px rgba(31,27,63,.035);font:650 10.5px/1.55 Inter;color:#4d4955}.v62-answer-card h3,.v62-answer-card h4{margin:0 0 8px;color:#17191f;font:900 14px/1.1 Inter}.v62-answer-card p{margin:0 0 8px}.v62-worked{margin:8px 0;padding:10px 12px;border-left:3px solid rgba(109,93,252,.28);background:#faf9ff;border-radius:8px}.v62-worked>b{display:block;margin-bottom:5px;color:#2f2943}.v62-worked p{font-family:Cambria,Georgia,Times New Roman,serif;font-size:12px;line-height:1.65;color:#342e46}.v62-answer-card ul,.v62-answer-card ol{margin:7px 0 0;padding-left:19px}.v62-answer-card li{margin:5px 0}.v62-meta{font:800 7.5px Inter;color:#8a8592;text-transform:uppercase;letter-spacing:.08em}.v62-error{margin-top:12px;padding:12px 14px;border-radius:13px;background:#fff0f0;border:1px solid #ffd0d0;color:#8c3030;font:750 9.5px/1.45 Inter}.v62-question{background:#fff;border:1px solid rgba(23,25,31,.09);border-radius:16px;padding:15px;margin-top:9px}.v62-question h4{font:900 12px/1.35 Inter;margin:0 0 9px}.v62-choice{display:block;padding:7px 9px;border-radius:9px;background:#f6f5f2;margin:5px 0;font:650 9px Inter}.v62-reveal{border:0;background:#17191f;color:#fff;border-radius:9px;padding:8px 10px;font:850 8px Inter;cursor:pointer;margin-top:8px}.v62-solution{display:none;margin-top:9px;padding:10px;border-radius:10px;background:#eeecff;color:#443a61;font:650 9px/1.45 Inter}.v62-solution.open{display:block}.v62-study{max-width:1280px;margin:0 auto;padding:32px;font-family:Inter,system-ui;color:#17191f}.v62-study h1{font:950 clamp(38px,5vw,60px)/.95 Inter;letter-spacing:-.05em;margin:8px 0 10px}.v62-study>p{color:#706c77;font:600 11px/1.55 Inter;max-width:880px}.v62-form{margin-top:20px;background:#fff;border:1px solid rgba(23,25,31,.09);border-radius:22px;padding:20px;display:grid;gap:9px}.v62-form input,.v62-form select,.v62-form textarea{width:100%;box-sizing:border-box;border:1px solid rgba(23,25,31,.12);background:#fafafa;border-radius:12px;padding:12px 13px;font:650 10.5px Inter}.v62-form textarea{min-height:95px;resize:vertical}.v62-row{display:grid;grid-template-columns:1fr 1fr;gap:9px}.v62-btn{border:0;border-radius:12px;background:#17191f;color:#fff;padding:12px 14px;font:900 9px Inter;cursor:pointer}.v62-btn:disabled{opacity:.55;cursor:wait}.v62-results{margin-top:14px;display:grid;gap:10px}.v62-study-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.v62-branch-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(235px,1fr));gap:10px}.v62-branch{background:#fff;border:1px solid rgba(23,25,31,.09);border-radius:16px;padding:14px;display:flex;flex-direction:column;gap:7px}.v62-branch h4{margin:0;font:900 12px/1.2 Inter;color:#17191f}.v62-branch p{margin:0;color:#6f6975;font:650 9px/1.45 Inter}.v62-branch b{font:850 8px Inter;text-transform:uppercase;letter-spacing:.05em;color:#6558c8}.v62-branch button{margin-top:auto;border:0;border-radius:9px;background:#eeecff;color:#574bd1;padding:8px 10px;font:850 8px Inter;cursor:pointer}.v62-pillrow{display:flex;gap:5px;flex-wrap:wrap}.v62-pill{background:#f3f1f7;border-radius:999px;padding:5px 7px;font:750 7.5px Inter;color:#5d5764}.v62-book{padding:10px 0;border-top:1px solid #eee}.v62-book:first-child{border-top:0;padding-top:0}.v62-book strong{display:block;color:#17191f}.v62-book small{display:block;color:#817b87;margin-top:3px}.v62-study-table{display:grid;gap:7px}.v62-study-line{display:grid;grid-template-columns:minmax(90px,.35fr) 1fr;gap:10px;padding:9px 0;border-top:1px solid #eee}.v62-study-line:first-child{border-top:0}.v62-study-line b{font:850 8.5px Inter;color:#17191f}.v62-study-line span{font:650 9px/1.45 Inter;color:#5e5963}@media(max-width:700px){.v62-row,.v62-study-grid{grid-template-columns:1fr}.v62-study{padding:22px 13px}.v62-study-line{grid-template-columns:1fr}}';
  css.textContent+=' .v62-research-optin{display:flex;align-items:flex-start;gap:10px;padding:12px;border:1px solid #d5d0e5;border-radius:12px;line-height:1.5}.v62-research-optin input[type=checkbox]{flex:0 0 auto;width:18px;height:18px;margin:3px 0 0;accent-color:#6d5dfc}.v62-research-optin small{display:block;font-size:11px}.v62-branch-tradeoffs{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;overflow-wrap:anywhere}.v62-branch-tradeoffs>div{padding:8px;border:1px solid rgba(110,100,150,.2);border-radius:10px}.v62-subbranches{margin:12px 0;overflow-wrap:anywhere}.v62-subbranches summary{cursor:pointer;font-weight:800;padding:8px 0}.v62-subbranches .v62-study-line{margin:6px 0}.v62-insight-note{font-size:11px;line-height:1.5}.v62-research-sources{overflow-wrap:anywhere}.v62-research-sources li{margin:8px 0}.v62-answer-card a{text-decoration:underline}@media(max-width:650px){.v62-branch-tradeoffs{grid-template-columns:1fr}}';
  document.head.appendChild(css);

  async function call(mode,payload={}) {
    const request=window.__SCHOLARK_WORKSPACE_CORE__?.ai?.request;
    if(!request)throw new Error('SCHOLARK AI foundation is not ready yet.');
    return request(mode,{level:level(),language:language(),...payload},{timeoutMs:mode==='tutor'||mode==='study_ahead'?210000:90000});
  }

  function busy(btn,on,label){
    if(!btn)return;
    if(on){btn.dataset.v62Text=btn.textContent;btn.disabled=true;btn.textContent=label||'Working…'}
    else{btn.disabled=false;if(btn.dataset.v62Text)btn.textContent=btn.dataset.v62Text}
  }
  function error(host,e){
    if(!host)return;
    const msg=e?.name==='AbortError'?'The request reached its maximum processing time. Your question can be tried again.':clean(e?.message||'Something went wrong.');
    host.innerHTML='<div class="v62-error"><b>Could not finish this request.</b><br>'+esc(msg)+'</div>';
  }
  function list(items,ordered=false){const a=(items||[]).filter(Boolean);if(!a.length)return'';return '<'+(ordered?'ol':'ul')+'>'+a.map(x=>'<li>'+esc(x)+'</li>').join('')+'</'+(ordered?'ol':'ul')+'>';}
  function studyLegacyEmpty(label){return '<div class="v62-study-line"><b>'+esc(label||'More detail')+'</b><span>This saved track predates the advanced Study Ahead format. Rebuild the track once to populate this section with full details.</span></div>'}
  function studyBooks(items){
    const a=Array.isArray(items)?items.slice():[];
    if(!a.length)return '<div class="v62-study-table">'+studyLegacyEmpty('Reading path')+'</div>';
    return a.sort((x,y)=>(Number(x?.readingOrder)||99)-(Number(y?.readingOrder)||99)).map((x,i)=>{
      if(typeof x==='string')return '<div class="v62-book"><strong>'+esc((i+1)+'. '+x)+'</strong><small>Legacy recommendation</small><div>Rebuild this track for author, level and reading-order detail.</div></div>';
      return '<div class="v62-book"><strong>'+esc((x.readingOrder?x.readingOrder+'. ':'')+(x.title||''))+'</strong><small>'+esc(x.author||'')+(x.level?' · '+esc(x.level):'')+'</small><div>'+esc(x.why||'')+'</div></div>';
    }).join('')
  }
  function studyObjects(items,titleKey='name',detailKey='purpose'){
    const a=Array.isArray(items)?items:[];
    if(!a.length)return '<div class="v62-study-table">'+studyLegacyEmpty('Advanced detail')+'</div>';
    return '<div class="v62-study-table">'+a.map(x=>typeof x==='string'?'<div class="v62-study-line"><b>'+esc(x)+'</b><span>Rebuild the track for expanded guidance.</span></div>':'<div class="v62-study-line"><b>'+esc(x?.[titleKey]||'')+'</b><span>'+esc(x?.[detailKey]||'')+'</span></div>').join('')+'</div>'
  }
  // Same escaped rendering surface used for new and reopened cloud tracks.
  function studySafeSource(value){
    try{const u=new URL(String(value||''));return ['http:','https:'].includes(u.protocol)&&!u.username&&!u.password?u.href:''}catch{return ''}
  }
  function studyBranchInsights(branch,focusAttr='data-v62-focus-branch'){
    focusAttr=focusAttr==='data-v83-focus-branch'?'data-v83-focus-branch':'data-v62-focus-branch';
    const b=branch||{},rows=Array.isArray(b.subBranches)?b.subBranches:[],advantages=Array.isArray(b.advantages)?b.advantages:[],disadvantages=Array.isArray(b.disadvantages)?b.disadvantages:[];
    const details=rows.filter(x=>x?.name&&x.description&&x.advantages&&x.disadvantages);
    const comparison=advantages.length||disadvantages.length
      ?'<div class="v62-branch-tradeoffs"><div><b>Advantages</b>'+list(advantages)+'</div><div><b>Disadvantages / trade-offs</b>'+list(disadvantages)+'</div></div>':'<p class="v62-insight-note">Branch trade-offs are not available in this track. Rebuild with AI for a detailed comparison.</p>';
    const sub=details.length?'<details class="v62-subbranches"><summary>Explore sub-branches ('+details.length+')</summary>'+details.map(x=>'<div class="v62-study-line"><b>'+esc(x.name)+'</b><p>'+esc(x.description)+'</p><p><b>Advantage:</b> '+esc(x.advantages)+'</p><p><b>Disadvantage / trade-off:</b> '+esc(x.disadvantages)+'</p><button type="button" '+focusAttr+'="'+esc(x.name)+'">Focus this specialization</button></div>').join('')+'</details>':'';
    const incomplete=details.length<(Array.isArray(b.specializations)?b.specializations.length:0)?'<p class="v62-insight-note">Some specialization details are unavailable in this track. Rebuild with AI to expand them.</p>':'';
    return comparison+sub+incomplete;
  }
  function studyInsightPanels(r={}){
    const f=r.fieldProfile||{},examples=Array.isArray(r.sectorExamples)?r.sectorExamples:[],research=r.research||{},sources=(Array.isArray(research.sources)?research.sources:[]).map((x,i)=>({...x,index:i+1,url:studySafeSource(x?.url)})).filter(x=>x.url);
    if(!r.fieldProfile&&!r.sectorExamples&&!r.research)return '<div class="v62-answer-card"><h4>Field & sector research</h4>'+studyLegacyEmpty('Expanded field research')+'</div>';
    const groups=[['What you learn',f.whatYouLearn],['Real-world applications',f.industryApplications],['Opportunities',f.opportunities],['Challenges',f.challenges],['Emerging areas',f.emergingAreas]];
    const overview='<div class="v62-answer-card"><h4>Field overview & industry context</h4><p>'+esc(f.definition||'')+'</p><b>How you study</b><p>'+esc(f.learningExperience||'')+'</p><div class="v62-study-grid">'+groups.filter(([,items])=>Array.isArray(items)&&items.length).map(([title,items])=>'<div><b>'+esc(title)+'</b>'+list(items)+'</div>').join('')+'</div></div>';
    const status=research.status==='sources_found'?'Public search results retrieved. Source excerpts are not a full fact-check; verify the original pages.':research.status==='unavailable'?'Live research was requested but unavailable. These are general AI examples, not live-verified.':research.status==='local_fallback'?'Local preparation guide: live AI research is unavailable. Some detailed comparisons and current facts are missing.':'General study guidance. Live research was not requested; examples are not verified against current sources.';
    const names='<div class="v62-answer-card"><h4>Notable people, companies & organizations</h4><p class="v62-insight-note">Illustrative sector examples, not a popularity ranking or endorsement.</p>'+(examples.length?'<div class="v62-study-grid">'+examples.map(x=>{
      const refs=(Array.isArray(x.sourceNumbers)?x.sourceNumbers:[]).filter(n=>Number.isInteger(n)).map(n=>sources.find(source=>source.index===n)).filter(Boolean);
      const kind=x.kind==='person'?'Person':x.kind==='company'?'Company':'Organization';
      return '<div class="v62-book"><strong>'+esc(x.name||'')+'</strong><small>'+esc(kind)+(x.branch?' · '+esc(x.branch):'')+'</small><p>'+esc(x.contribution||'')+'</p><small>'+ (refs.length?'Name mentioned in: '+refs.map(source=>'<a href="'+esc(source.url)+'" target="_blank" rel="noopener noreferrer">['+source.index+']</a>').join(' '):'Not independently verified')+'</small></div>';
    }).join('')+'</div>':'<p>No reliable named examples are available in this track. Try live research with a more specific field.</p>')+'</div>';
    const researchPanel='<div class="v62-answer-card"><h4>Research & sources</h4><p>'+esc(status)+'</p>'+(sources.length?'<ol class="v62-research-sources">'+sources.map(x=>'<li value="'+x.index+'"><a href="'+esc(x.url)+'" target="_blank" rel="noopener noreferrer">'+esc(x.title||x.url)+'</a><p>'+esc(x.snippet||'')+'</p></li>').join('')+'</ol>':'')+'</div>';
    return overview+names+researchPanel;
  }
  window.__SCHOLARK_STUDY_INSIGHTS__={panels:studyInsightPanels,branch:studyBranchInsights};
  function studyBranches(items){
    const a=Array.isArray(items)?items:[];
    if(!a.length)return '<div class="v62-study-table">'+studyLegacyEmpty('Branches & specializations')+'</div>';
    return '<div class="v62-branch-grid">'+a.map(x=>'<div class="v62-branch"><h4>'+esc(x.name||'')+'</h4><p>'+esc(x.summary||'')+'</p>'+(x.whatYouDo?'<div><b>What you actually do</b><p>'+esc(x.whatYouDo)+'</p></div>':'')+'<div><b>Specializations</b><div class="v62-pillrow">'+(x.specializations||[]).map(v=>'<span class="v62-pill">'+esc(v)+'</span>').join('')+'</div></div><div><b>Foundation topics</b>'+list(x.foundationTopics)+'</div><div><b>Typical tasks</b>'+list(x.typicalTasks)+'</div><div><b>Good fit if</b>'+list(x.goodFitIf)+'</div><div><b>Starter skills</b>'+list(x.starterSkills)+'</div><div><b>Career examples</b>'+list(x.careerExamples)+'</div>'+studyBranchInsights(x)+'<button type="button" data-v62-focus-branch="'+esc(x.name||'')+'">Use this branch as my focus</button></div>').join('')+'</div>'
  }
  function studyProjects(items){
    const a=Array.isArray(items)?items:[];
    if(!a.length)return studyLegacyEmpty('Starter projects');
    return a.map((x,i)=>typeof x==='string'?'<div class="v62-study-line"><b>'+esc(x)+'</b><span>Legacy project suggestion. Rebuild for outcome and skill detail.</span></div>':'<div class="v62-study-line"><b>'+esc((x.difficulty||'starter')+' · '+(x.title||('Project '+(i+1))))+'</b><span>'+esc(x.outcome||'')+(x.skills?.length?'<br><small>Skills: '+esc(x.skills.join(', '))+'</small>':'')+'</span></div>').join('')
  }
  function studyFirstYearReview(review){
    const r=review&&typeof review==='object'?review:{},sections=[
      ['Readiness areas',r.readinessAreas],
      ['Self-check before you start',r.selfCheck],
      ['Common first-year challenges',r.commonChallenges],
      ['Before classes begin',r.beforeYouStart]
    ];
    if(!sections.some(([,items])=>Array.isArray(items)&&items.length))return '<div class="v62-study-table">'+studyLegacyEmpty('First-year readiness review')+'</div>';
    return '<div class="v62-study-grid">'+sections.map(([title,items])=>'<div><b>'+esc(title)+'</b>'+list(items)+'</div>').join('')+'</div>'
  }
  function paragraphs(s){return multiline(s).split(/\n{2,}/).map(x=>multiline(x)).filter(Boolean).map(x=>'<p>'+esc(x).replace(/\n/g,'<br>')+'</p>').join('')}
  // Keep AI Tutor equations readable inside rules, steps and memory cues.
  // Escape model output before converting newlines to visual line breaks.
  function tutorList(items,ordered=false){
    const rows=Array.isArray(items)?items.filter(x=>String(x??'').trim()):[];
    if(!rows.length)return'';
    const tag=ordered?'ol':'ul';
    return '<'+tag+' class="v62-tutor-list">'+rows.map(x=>'<li>'+esc(multiline(x)).split('\n').join('<br>')+'</li>').join('')+'</'+tag+'>';
  }
  function tutorPlain(r){
    const parts=[multiline(r.answer||r.summary)];
    if(r.rules?.length)parts.push('Rules and why they apply:\n- '+r.rules.map(multiline).join('\n- '));
    if(r.steps?.length)parts.push('How to work through it:\n'+r.steps.map((x,i)=>(i+1)+'. '+multiline(x)).join('\n'));
    if(r.memoryAids?.length)parts.push('Memory aids / ezelsbruggetjes:\n- '+r.memoryAids.map(multiline).join('\n- '));
    if(r.examples?.length)parts.push('Worked examples:\n'+r.examples.map((x,i)=>(i+1)+'. '+clean(x.title)+'\n'+multiline(x.setup)+'\n'+multiline(x.walkthrough)+'\nAnswer: '+multiline(x.answer)).join('\n\n'));
    if(r.keyPoints?.length)parts.push('Key points:\n- '+r.keyPoints.map(clean).join('\n- '));
    if(r.commonMistakes?.length)parts.push('Common mistakes:\n- '+r.commonMistakes.map(clean).join('\n- '));
    if(r.checks?.length)parts.push('Check yourself:\n- '+r.checks.map(clean).join('\n- '));
    if(r.followUp)parts.push('Next: '+clean(r.followUp));
    return parts.filter(Boolean).join('\n\n');
  }
  function tutorHtml(r,data){
    return '<div class="v62-answer-card"><h3>'+esc(r.topic||'SCHOLARK Tutor')+'</h3>'+paragraphs(r.answer||r.summary||'')+'</div>'+
      (r.rules?.length?'<div class="v62-answer-card"><h4>Rules and why they apply</h4>'+tutorList(r.rules)+'</div>':'')+
      (r.steps?.length?'<div class="v62-answer-card"><h4>Step-by-step method</h4>'+tutorList(r.steps,true)+'</div>':'')+
      (r.memoryAids?.length?'<div class="v62-answer-card"><h4>Memory aids / Ezelsbruggetjes</h4>'+tutorList(r.memoryAids)+'</div>':'')+
      (r.examples?.length?'<div class="v62-answer-card"><h4>Worked examples</h4>'+r.examples.map((x,i)=>'<div style="padding:11px 0;border-top:'+(i?'1px solid #eee':'0')+'"><b>'+esc(x.title||('Example '+(i+1)))+'</b>'+paragraphs(x.setup)+(x.walkthrough?'<div class="v62-worked"><b>Walkthrough:</b>'+paragraphs(x.walkthrough)+'</div>':'')+(x.answer?'<div class="v62-worked"><b>Answer:</b>'+paragraphs(x.answer)+'</div>':'')+'</div>').join('')+'</div>':'')+
      (r.keyPoints?.length?'<div class="v62-answer-card"><h4>Key points to remember</h4>'+list(r.keyPoints)+'</div>':'')+
      (r.commonMistakes?.length?'<div class="v62-answer-card"><h4>Common mistakes</h4>'+list(r.commonMistakes)+'</div>':'')+
      (r.checks?.length?'<div class="v62-answer-card"><h4>Check yourself</h4>'+tutorList(r.checks,true)+'</div>':'')+
      (r.followUp?'<div class="v62-answer-card"><h4>Next step</h4><p>'+esc(r.followUp)+'</p></div>':'');
  }

  // Legacy unscoped history stays untouched. Do not attribute it to a
  // different user when multiple accounts share the same device.
  function tutorOwner(){
    try{
      const live=window.__SCHOLARK_V72_CLOUD__?.currentSession?.()?.user?.id;
      const saved=JSON.parse(localStorage.getItem('scholark_supabase_session_v2')||'null')?.user?.id;
      const id=String(live||saved||'guest');
      return /^[a-zA-Z0-9-]{8,128}$/.test(id)?id:'guest';
    }catch{return 'guest'}
  }
  const tutorHistoryKey=(owner=tutorOwner())=>'scholark_v62_tutor_history:account:'+owner;
  function readTutorHistory(owner=tutorOwner()){try{const v=JSON.parse(localStorage.getItem(tutorHistoryKey(owner))||'[]');return Array.isArray(v)?v:[]}catch{return[]}}
  function writeTutorHistory(a,owner=tutorOwner()){try{localStorage.setItem(tutorHistoryKey(owner),JSON.stringify(a.slice(-70)))}catch{}}
  const tutorPendingByOwner=new Set();let tutorViewOwner=tutorOwner();
  function readAssignments(){
    try{
      const rows=JSON.parse(localStorage.getItem('scholark_v106_assignments')||'[]');
      return (Array.isArray(rows)?rows:[]).map(x=>({id:clean(x?.id),title:clean(x?.title),subject:clean(x?.subject),type:clean(x?.type)||'assignment',dueDate:clean(x?.dueDate),instructions:clean(x?.instructions),progress:Math.max(0,Math.min(100,Number(x?.progress)||0)),status:(x?.status==='complete'||Number(x?.progress)>=100)?'complete':'active'})).filter(x=>x.title);
    }catch{return[]}
  }
  function assignmentContextFor(prompt){
    const rows=readAssignments().filter(x=>x.status!=='complete').sort((a,b)=>String(a.dueDate||'9999').localeCompare(String(b.dueDate||'9999')));
    let selected='';try{selected=sessionStorage.getItem('scholark_v62_assignment_id')||''}catch{}
    if(selected){try{sessionStorage.removeItem('scholark_v62_assignment_id')}catch{}const one=rows.find(x=>x.id===selected);if(one)return {intent:true,rows:[one]}}
    const intent=/assignment|homework|project|essay|report|presentation|deadline|opdracht|huiswerk|verslag|scriptie|werkstuk|what should i do|wat moet ik doen/i.test(prompt);
    return {intent,rows:intent?rows.slice(0,10):[]};
  }
  async function runTutor(){
    if(tutorPendingByOwner.has(tutorOwner()))return;
    const q=$('#v52-tutor-q'),chat=$('#v52-chat'),btn=$('#v52-tutor-send'),attachmentApi=window.__SCHOLARK_CHAT_ATTACHMENTS__,attachments=attachmentApi?.get?.('tutor')||[],attachmentMeta=attachmentApi?.meta?.('tutor')||[],typedPrompt=multiline(q?.value);
    if(attachmentApi?.busy?.('tutor')){q?.focus();return}
    if(!typedPrompt&&!attachments.length){q?.focus();return}
    const requestOwner=tutorOwner();
    tutorPendingByOwner.add(requestOwner);
    const requestChatId=window.__SCHOLARK_V120_EXPERIENCE__?.currentTutorId?.()||'';
    // Capture the actual active chat before the user-message event mutates local history.
    const priorTurns=window.__SCHOLARK_V120_EXPERIENCE__?.tutorContext?.(requestOwner,requestChatId)||readTutorHistory(requestOwner);
    const history=priorTurns.slice(-70).map(x=>({role:x.role,content:String(x.text||x.content||'')}));
    const matchesView=()=>tutorOwner()===requestOwner&&(!requestChatId||window.__SCHOLARK_V120_EXPERIENCE__?.currentTutorId?.()===requestChatId);
    const prompt=typedPrompt||'Analyze the attached material and teach me what I need to understand from it.';
    const visiblePrompt=typedPrompt||'Attached material',attachmentHtml=attachmentApi?.messageMarkup?.(attachmentMeta)||'';
    chat?.insertAdjacentHTML('beforeend','<div class="v52-msg user">'+esc(visiblePrompt)+attachmentHtml+'</div>');
    window.dispatchEvent(new CustomEvent('scholark:tutor-user',{detail:{prompt:visiblePrompt,attachments:attachmentMeta,owner:requestOwner,chatId:requestChatId}}));
    if(q)q.value='';
    const wait=document.createElement('div');wait.className='v52-msg ai';wait.innerHTML='<span class="v62-loading"><i class="v62-spin"></i>SCHOLARK is thinking…</span>';chat?.appendChild(wait);
    busy(btn,true,'Thinking…');
    const progressTimers=[],progressSteps=[
      [18000,'Our systems are still thinking a bit about this request'],
      [50000,'Our systems are still thinking a bit about this request · Organizing the explanation carefully…'],
      [105000,'Our systems are still thinking a bit about this request · More complex lessons can take longer.'],
      [160000,'Our systems are still thinking a bit about this request · Please keep this chat open.']
    ];
    for(const [delay,message] of progressSteps)progressTimers.push(setTimeout(()=>{
      if(!wait.isConnected)return;
      const label=wait.querySelector('.v62-loading');
      if(label){label.textContent=message;label.setAttribute('role','status')}
      if(btn&&btn.disabled)btn.textContent='Still thinking…';
    },delay));
    try{
      const hist=history.map(x=>({role:x.role,text:x.content}));
      const context='';
      const assignment=assignmentContextFor(prompt);
      const tutorMode=assignment.intent?'assignment_coach':(/(?:check my|review my|grade my|mark my|correct my|controleer mijn|beoordeel mijn)/i.test(prompt)?'review_work':/(?:quiz me|test me|practice questions|oefentoets|toets me)/i.test(prompt)?'quiz_coach':/(?:study plan|revision schedule|studieplan|leerplanning)/i.test(prompt)?'study_planner':'teach');
      const data=await call('tutor',{prompt,context,history,attachments,tutorMode,assignmentContext:assignment.rows});
      const r=data.result,full=tutorPlain(r);
      if(matchesView()){wait.innerHTML=tutorHtml(r,data);attachmentApi?.clear?.('tutor')}
      hist.push({role:'user',text:prompt},{role:'assistant',text:full});
      // An answer for chat A must not overwrite the context for chat B.
      if(matchesView())writeTutorHistory(hist,requestOwner);
      window.dispatchEvent(new CustomEvent('scholark:tutor-assistant',{detail:{prompt,answer:full,result:r,provider:data.provider||'',model:data.model||'',quota:data?.usage?.quota||null,owner:requestOwner,chatId:requestChatId}}));
    }catch(e){
      wait.remove();
      if(!matchesView())return;
      const limited=['FREE_DAILY_CHAT_LIMIT','FREE_DAILY_ATTACHMENT_LIMIT','USER_RATE_LIMITED','RATE_LIMITED','BURST_RATE_LIMITED','CLIENT_CONCURRENCY_LIMIT'].includes(String(e?.code||'').toUpperCase());
      if(limited)window.__SCHOLARK_CHAT_QUOTA__?.apply?.(e?.quota||null,e?.code||'',e?.retryAfter||0);
      else{const x=document.createElement('div');x.className='v52-msg ai';chat?.appendChild(x);error(x,e)}
    }finally{for(const timer of progressTimers)clearTimeout(timer);tutorPendingByOwner.delete(requestOwner);if(tutorOwner()===requestOwner)busy(btn,false);window.__SCHOLARK_CHAT_QUOTA__?.sync?.();window.__SCHOLARK_CHAT_QUOTA__?.refresh?.(false)}
  }

  async function runCurriculum(){
    const subject=clean($('#v52-cur-subject')?.value),country=clean($('#v52-cur-country')?.value),btn=$('#v52-cur-build'),out=$('#v52-cur-out');
    if(!subject){$('#v52-cur-subject')?.focus();return}
    busy(btn,true,'Building map…');if(out)out.innerHTML='<div class="v62-loading"><i class="v62-spin"></i>Mapping the subject with AI…</div>';
    try{
      const data=await call('curriculum',{subject,country,prompt:'Build a useful learning map for '+subject});const r=data.result;
      if(out)out.innerHTML='<div class="v62-answer"><div class="v62-answer-card"><h3>'+esc(r.title||subject)+'</h3><p>'+esc(r.summary||'')+'</p></div>'+
        (r.subjects||[]).map(s=>'<div class="v62-answer-card"><h4>'+esc(s.name)+'</h4><p>'+esc(s.why||'')+'</p><b>Topics</b>'+list(s.topics)+'<b>Skills</b>'+list(s.skills)+'</div>').join('')+
        '<div class="v62-answer-card"><h4>Learning roadmap</h4>'+list(r.roadmap,true)+(r.resources?.length?'<h4 style="margin-top:12px">Resources</h4>'+list(r.resources):'')+'</div></div>';
      localStorage.setItem('scholark_education_focus',JSON.stringify({subject,country,level:level(),result:r}));
    }catch(e){error(out,e)}finally{busy(btn,false)}
  }

  function ensureExamControls(){
    const box=$('#v52-exam-build')?.closest('.v52-form');if(!box||$('#v62-exam-count',box))return;
    const row=document.createElement('div');row.className='v52-row';row.innerHTML='<select id="v62-exam-count"><option value="8">8 questions</option><option value="12" selected>12 questions</option><option value="20">20 questions</option><option value="30">30 questions</option></select><select id="v62-exam-difficulty"><option value="mixed">Mixed difficulty</option><option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option></select>';
    box.insertBefore(row,$('#v52-exam-build'));
  }
  async function runExam(){
    ensureExamControls();
    const name=clean($('#v52-exam-name')?.value)||'Practice exam',topics=String($('#v52-exam-topics')?.value||'').split(/\n|,/).map(clean).filter(Boolean),btn=$('#v52-exam-build'),out=$('#v52-exam-out');
    if(!topics.length){$('#v52-exam-topics')?.focus();return}
    const count=Math.max(1,Math.min(30,Number($('#v62-exam-count')?.value)||12)),difficulty=$('#v62-exam-difficulty')?.value||'mixed';
    busy(btn,true,'Generating exam…');if(out)out.innerHTML='<div class="v62-loading"><i class="v62-spin"></i>Writing a real practice exam…</div>';
    try{
      const data=await call('exam',{prompt:name,subject:name,topics,count,difficulty});const r=data.result;
      if(out)out.innerHTML='<div class="v62-answer"><div class="v62-answer-card"><h3>'+esc(r.title||name)+'</h3><p>'+esc(r.instructions||'')+'</p></div>'+
        (r.questions||[]).map((q,i)=>'<div class="v62-question"><div class="v62-meta">Question '+(i+1)+' · '+esc(q.difficulty||'')+'</div><h4>'+esc(q.prompt)+'</h4>'+((q.choices||[]).map((c,j)=>'<span class="v62-choice">'+String.fromCharCode(65+j)+'. '+esc(c)+'</span>').join(''))+'<button class="v62-reveal" type="button">Show answer</button><div class="v62-solution"><b>Answer:</b> '+esc(q.answer)+'<br><b>Why:</b> '+esc(q.explanation||'')+'</div></div>').join('')+
        '</div>';
      window.dispatchEvent(new CustomEvent('scholark:exam-generated',{detail:{name,topics,difficulty,result:r,provider:data.provider||'',model:data.model||'',startedAt:Date.now()}}));
    }catch(e){error(out,e)}finally{busy(btn,false)}
  }

  function studyHost(){
    document.body.classList.remove('v51-native','v51-studio','v51-pro','v51-schools','v51-book','v41-studio-open');
    document.body.classList.add('v51-workspace','v51-study');
    $('#v41-studio-workspace')?.setAttribute('hidden','');
    $('#v50-school')?.classList.remove('open');
    $('#v25-schools')?.classList.remove('open');
    $('#v25-study')?.classList.remove('open');
    $('#v25-book')?.classList.remove('open');
    $('#sv24-overlay')?.classList.remove('open');
    $$('#v51-sidebar [data-v51-tool]').forEach(b=>b.classList.toggle('active',b.dataset.v51Tool==='study'));
    history.replaceState(null,'',location.pathname+location.search+'#study');
    const main=$('#v51-main');if(!main)return null;main.classList.add('v52-fast-main');main.style.setProperty('display','block','important');
    $$('.v51-page',main).forEach(p=>{p.classList.remove('active');p.style.display='none'});
    let p=$('[data-v51-page="fallback"]',main);if(!p){p=document.createElement('section');p.className='v51-page';p.dataset.v51Page='fallback';main.appendChild(p)}p.classList.add('active');p.style.display='block';p.style.padding='0';
    let h=$('#v51-fallback',p);if(!h){h=document.createElement('div');h.id='v51-fallback';p.appendChild(h)}return h;
  }
  function openStudyAhead(){
    const h=studyHost();if(!h)return;
    // Idempotent mount: foundation/runtime recovery may call this more than once.
    // Never replace a live Study Ahead form because doing so erases what the user is typing.
    const live=$('.v62-study',h);
    if(live&&$('#v62-field',live)){
      restoreStudyDraft();bindStudyDraft();return live;
    }
    h.innerHTML='<div class="v62-study"><div class="v52-kicker">SCHOLARK · STUDY AHEAD</div><h1>Explore the whole field. Then prepare for your path.</h1><p>Explore what a field studies, where it leads, major branches and detailed specialization trade-offs. Discover prominent sector professionals and organizations, then prepare with a reading path, projects and first-year roadmap. Exact admissions requirements must be checked with the institution.</p><div class="v62-form"><div class="v62-row"><input id="v62-field" placeholder="Field of study, e.g. Medicine, Law, Computer Science"><input id="v62-country" placeholder="Country (optional)"></div><div class="v62-row"><input id="v62-specialization" placeholder="Branch / specialization you are considering (optional)"><input id="v62-school" placeholder="Target university / school (optional)"></div><div class="v62-row"><select id="v62-depth"><option value="foundation">Start from foundations</option><option value="advanced">I already know the basics</option></select><select id="v62-horizon"><option value="1 month">Prepare for 1 month</option><option value="3 months">Prepare for 3 months</option><option value="6 months" selected>Prepare for 6 months</option><option value="12 months">Prepare for 12 months</option><option value="flexible">Flexible timeline</option></select></div><div class="v62-row"><select id="v62-weekly-hours"><option value="2">2 hours / week</option><option value="4" selected>4 hours / week</option><option value="6">6 hours / week</option><option value="8">8 hours / week</option><option value="12">12+ hours / week</option></select><select id="v62-focus"><option value="balanced">Balanced preparation</option><option value="books-theory">Books & theory</option><option value="projects-practical">Hands-on projects & practice</option><option value="career-exploration">Career & specialization exploration</option><option value="research-academic">Research / academic preparation</option></select></div><textarea id="v62-context" placeholder="Goals, strengths, current subjects, interests or anything SCHOLARK should know (optional)"></textarea><label class="v62-research-optin"><input type="checkbox" id="v62-study-research"><span><b>Research current sector information online</b><small>Optional: sends only the public field, specialization and country to the search service, not your notes or target school. Do not enter personal details in those public search fields.</small></span></label><button id="v62-study-run" class="v62-btn">Build advanced Study Ahead track</button></div><div id="v62-study-results" class="v62-results"></div></div>';
    restoreStudyDraft();bindStudyDraft();return $('.v62-study',h);
  }
  async function runStudyAhead(){
    writeStudyDraft();
    const field=clean($('#v62-field')?.value),country=clean($('#v62-country')?.value),targetSchool=clean($('#v62-school')?.value),specialization=clean($('#v62-specialization')?.value),context=clean($('#v62-context')?.value),depth=$('#v62-depth')?.value||'foundation',horizon=$('#v62-horizon')?.value||'6 months',weeklyHours=$('#v62-weekly-hours')?.value||'4',studyFocus=$('#v62-focus')?.value||'balanced',btn=$('#v62-study-run'),out=$('#v62-study-results');
    if(!field){$('#v62-field')?.focus();return}
    if(btn?.disabled)return;
    const researchOnline=$('#v62-study-research')?.checked===true,requestOwner=tutorOwner();
    busy(btn,true,'Building roadmap…');if(out)out.innerHTML='<div class="v62-loading"><i class="v62-spin"></i>'+(researchOnline?'Searching public sector information and building your study track…':'Building your field analysis and preparation plan…')+'</div>';
    try{
      const depthInstruction=depth==='advanced'?'Assume I already know the basics. Focus on the harder concepts, academic expectations, advanced skills and realistic first-year preparation.':'Start from foundations. Build the prerequisites in the right order before moving into first-year concepts.';
      const data=await call('study_ahead',{field,country,targetSchool,specialization,context,depth,horizon,weeklyHours,studyFocus,researchOnline,prompt:'Prepare me to study '+field+(specialization?' with a possible specialization in '+specialization:'')+'. '+depthInstruction+' Map the major branches of the field before narrowing the plan.'});const r=data.result;
      if(requestOwner!==tutorOwner())return;
      if(out)out.innerHTML='<div class="v62-answer-card"><h3>'+esc(r.title||field)+'</h3><p>'+esc(r.overview||'')+'</p></div>'+studyInsightPanels(r)+
        '<div class="v62-answer-card"><h4>Branches & specializations</h4><p>Explore the major paths inside this field. Use “Focus this branch” to narrow a new track without losing the wider map.</p>'+studyBranches(r.branchMap)+'</div>'+
        '<div class="v62-answer-card"><h4>Recommended specialization focus</h4><p><b>'+esc(r.recommendedSpecialization?.name||specialization||'Explore first')+'</b></p><p>'+esc(r.recommendedSpecialization?.why||'')+'</p><div class="v62-study-grid"><div><b>Prerequisites</b>'+list(r.recommendedSpecialization?.prerequisites)+'</div><div><b>Next steps</b>'+list(r.recommendedSpecialization?.nextSteps)+'</div></div></div>'+
        '<div class="v62-study-grid"><div class="v62-answer-card"><h4>Skills to build</h4>'+list(r.skills)+'</div><div class="v62-answer-card"><h4>Key subjects</h4>'+list(r.keySubjects)+'</div></div>'+
        '<div class="v62-study-grid"><div class="v62-answer-card"><h4>Reading path</h4>'+studyBooks(r.books)+'</div><div class="v62-answer-card"><h4>Courses & learning resources</h4>'+studyObjects(r.learningResources,'name','purpose')+'</div></div>'+
        '<div class="v62-study-grid"><div class="v62-answer-card"><h4>Starter projects / practice</h4><div class="v62-study-table">'+studyProjects(r.starterProjects)+'</div></div><div class="v62-answer-card"><h4>Tools, software & methods</h4>'+studyObjects(r.tools,'name','purpose')+'</div></div>'+
        '<div class="v62-study-grid"><div class="v62-answer-card"><h4>First-year preview</h4>'+studyObjects(r.firstYearPreview,'topic','whyItMatters')+'</div><div class="v62-answer-card"><h4>University preparation</h4>'+list(r.universityPrep)+'</div></div>'+
        '<div class="v62-answer-card"><h4>First-year readiness review</h4>'+studyFirstYearReview(r.firstYearReview)+'</div>'+
        '<div class="v62-study-grid"><div class="v62-answer-card"><h4>Career directions</h4>'+list(r.careers)+'</div><div class="v62-answer-card"><h4>Questions to explore before choosing a branch</h4>'+list(r.questionsToExplore)+'</div></div>'+
        '<div class="v62-answer-card"><h4>Your weekly preparation plan</h4>'+(r.weeklyPlan||[]).map(x=>'<div class="v62-study-line"><b>'+esc(x.block||'Study block')+' · '+esc(x.minutes||0)+' min</b><span>'+esc(x.focus||'')+'</span></div>').join('')+'</div>'+
        '<div class="v62-answer-card"><h4>Your roadmap</h4>'+((r.roadmap||[]).map(x=>'<div class="v62-book"><strong>'+esc(x.phase||'Phase')+'</strong><small>'+esc(x.goal||'')+'</small>'+list(x.actions)+(x.milestone?'<p><b>Milestone:</b> '+esc(x.milestone)+'</p>':'')+'</div>').join(''))+'</div>';
      Array.from(out?.querySelectorAll?.('[data-v62-focus-branch]')||[]).forEach(b=>b.onclick=()=>{const v=clean(b.dataset.v62FocusBranch);if($('#v62-specialization'))$('#v62-specialization').value=v;writeStudyDraft();$('#v62-specialization')?.scrollIntoView({behavior:'smooth',block:'center'});$('#v62-specialization')?.focus()});
      window.dispatchEvent(new CustomEvent('scholark:study-ahead-generated',{detail:{field,country,targetSchool,specialization,context,depth,horizon,weeklyHours,studyFocus,researchOnline,owner:requestOwner,result:r,provider:data.provider||'',model:data.model||''}}));
    }catch(e){if(requestOwner===tutorOwner())error(out,e)}finally{busy(btn,false)}
  }

  document.addEventListener('click',e=>{
    const tutor=e.target.closest?.('#v52-tutor-send');if(tutor){e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();runTutor();return}
    const cur=e.target.closest?.('#v52-cur-build');if(cur){e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();runCurriculum();return}
    const exam=e.target.closest?.('#v52-exam-build');if(exam){e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();runExam();return}
    const reveal=e.target.closest?.('.v62-reveal');if(reveal){const sol=reveal.nextElementSibling;sol?.classList.toggle('open');reveal.textContent=sol?.classList.contains('open')?'Hide answer':'Show answer';return}
    // V51 owns the Study Ahead sidebar route so all previous tool surfaces
    // are cleared before the Study Ahead view mounts.
    const run=e.target.closest?.('#v62-study-run');if(run){e.preventDefault();runStudyAhead()}
  },true);
  document.addEventListener('keydown',e=>{if(e.target?.id==='v52-tutor-q'&&(e.ctrlKey||e.metaKey)&&e.key==='Enter'){e.preventDefault();runTutor()}});

  addEventListener('scholark:auth-changed',()=>{
    const next=tutorOwner();
    if(next===tutorViewOwner)return;
    tutorViewOwner=next;
    // Clear private study draft and unchecked search consent on account switch.
    clearTimeout(studyDraftTimer);try{sessionStorage.removeItem(STUDY_DRAFT_KEY)}catch{}
    for(const id of ['#v62-field','#v62-country','#v62-school','#v62-specialization','#v62-context']){const el=$(id);if(el)el.value=''}
    const studyResearch=$('#v62-study-research');if(studyResearch)studyResearch.checked=false;
    $('#v62-study-results')?.replaceChildren();
    // Never leave another profile's replies or unsent prompt on the screen.
    $('#v52-chat')?.replaceChildren();
    const q=$('#v52-tutor-q');if(q)q.value='';
    const send=$('#v52-tutor-send');if(send){send.disabled=tutorPendingByOwner.has(next);if(!send.disabled&&send.dataset.v62Text)send.textContent=send.dataset.v62Text}
  });
  const sync=()=>{ensureExamControls();if(String(location.hash).toLowerCase()==='#study'&&!$('#v62-field'))openStudyAhead()};
  addEventListener('hashchange',()=>{setTimeout(sync,60);setTimeout(sync,240)});
  [80,500].forEach(ms=>setTimeout(sync,ms));
  window.__SCHOLARK_ACTION_OWNERS__=Object.assign({},window.__SCHOLARK_ACTION_OWNERS__||{},{tutor:'v62',curriculum:'v62',exam:'v62'});
  window.__SCHOLARK_V62_LEARNING_API__={openStudyAhead,runStudyAhead,runTutor,runExam,runCurriculum,version:'20260930-r198'};
})();