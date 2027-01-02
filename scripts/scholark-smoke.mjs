const base=(process.argv[2]||'http://127.0.0.1:10000').replace(/\/$/,'');
const bust=Date.now().toString(36);
const live=process.argv.includes('--live');
const liveAuthToken=String(process.env.SCHOLARK_SMOKE_AUTH_TOKEN||'').trim();
const failures=[];
const results=[];

async function request(path,opts={},timeout=60000){
  const ctrl=new AbortController();
  const timer=setTimeout(()=>ctrl.abort(),timeout);
  try{
    const r=await fetch(base+path,{...opts,signal:ctrl.signal,headers:{accept:'application/json',...(opts.headers||{})}});
    const text=await r.text();
    let data;try{data=JSON.parse(text)}catch{data={raw:text}}
    return {r,data};
  }finally{clearTimeout(timer)}
}
function check(cond,msg){if(!cond)failures.push(msg)}
async function get(path,{requireOk=true}={}){
  try{
    const {r,data}=await request(path,{},30000);
    check(r.ok,`${path} HTTP ${r.status}`);
    if(requireOk)check(data?.ok===true,`${path} did not report ok=true`);
    results.push(`${path} ${r.status}`);
    return data;
  }catch(e){failures.push(`${path} threw ${e?.message||e}`);return null}
}
async function post(path,body,label,validator,timeout=90000){
  try{
    const {r,data}=await request(path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)},timeout);
    check(r.ok,`${label} HTTP ${r.status}: ${data?.error||data?.raw||''}`);
    check(data?.ok===true,`${label} did not report ok=true`);
    if(r.ok&&data?.ok===true&&validator)validator(data);
    results.push(`${label} ${r.status} ${data?.provider||''}/${data?.model||''}`.trim());
    return data;
  }catch(e){failures.push(`${label} threw ${e?.message||e}`);return null}
}
async function postTransient(path,body,label,validator,timeout=90000,attempts=3){
  let lastStatus=0,lastData=null,lastError=null;
  for(let attempt=1;attempt<=attempts;attempt++){
    try{
      const {r,data}=await request(path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)},timeout);
      lastStatus=r.status;lastData=data;
      if(r.ok&&data?.ok===true){
        if(validator)validator(data);
        results.push(`${label} ${r.status} attempt=${attempt}`);
        return data;
      }
      if(![502,503,504].includes(r.status))break;
    }catch(e){lastError=e}
    if(attempt<attempts)await new Promise(r=>setTimeout(r,1200*attempt));
  }
  if(lastError)failures.push(`${label} threw ${lastError?.message||lastError}`);
  else{
    failures.push(`${label} HTTP ${lastStatus}: ${lastData?.error||lastData?.raw||''}`);
    if(lastData?.ok!==true)failures.push(`${label} did not report ok=true`);
  }
  results.push(`${label} ${lastStatus||'error'}`);
  return lastData;
}

const renderHealth=await get('/api/health');
if(renderHealth){
  check(renderHealth.healthSource==='api-guard','Render health endpoint is not served by the early API guard');
  check(renderHealth.service==='scholark','Render health endpoint service marker is missing');
}
const guardHealth=await get('/api/guard/health');
if(guardHealth){
  check(guardHealth.originGuard===true,'API origin guard is not active');
  check(guardHealth.securityHeaders===true,'API security-header guard is not active');
  check(guardHealth.ipHashedRateKeys===true&&guardHealth.bearerRotationSafe===true,'Rate-limit identity hardening is not active');
  check(guardHealth.sensitiveQueryGuard===true,'Sensitive-query credential guard is not active');
  check(Number(guardHealth.maxBuckets)===10000,'API rate-limit bucket bound mismatch');
  check(guardHealth.perClientConcurrencyGuard===true&&Number(guardHealth.maxConcurrentPerClient)===6,'API per-client concurrency guard is not active');
  check(guardHealth.apiNoStore===true,'API no-store cache protection is not active');
  if(live)check(guardHealth.rateLimitMode==='enforced','Live API guard is not enforcing production rate limits');
  else check(guardHealth.rateLimitMode==='test-bypass','CI/test container did not expose test-only rate-limit bypass');
}
try{
  const {r:guardResponse}=await request('/api/guard/health',{},15000);
  check(/base-uri 'self'/.test(String(guardResponse.headers.get('content-security-policy')||''))&&/frame-ancestors 'none'/.test(String(guardResponse.headers.get('content-security-policy')||'')),'CSP security header missing/hardening incomplete');
  check(String(guardResponse.headers.get('x-frame-options')||'').toUpperCase()==='DENY','X-Frame-Options is not DENY');
  check(/geolocation=\(self\)/.test(String(guardResponse.headers.get('permissions-policy')||'')),'Permissions-Policy security header missing');
  check(String(guardResponse.headers.get('x-content-type-options')||'').toLowerCase()==='nosniff','X-Content-Type-Options missing');
}catch(e){failures.push('Security-header verification threw '+(e?.message||e))}
try{
  const {r,data}=await request('/api/studio/generate',{method:'POST',headers:{'content-type':'application/json','origin':'https://cross-origin.invalid','sec-fetch-site':'cross-site'},body:'{}'},15000);
  check(r.status===403&&data?.code==='CROSS_ORIGIN_BLOCKED',`Cross-origin expensive API request was not blocked: HTTP ${r.status}`);
  results.push(`cross-origin-guard ${r.status}`);
}catch(e){failures.push('Cross-origin guard verification threw '+(e?.message||e))}
try{
  const {r,data}=await request('/api/billing/credits/checkout?access_token=should-never-be-in-url',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({pack:'mini'})},15000);
  check(r.status===400&&data?.code==='SENSITIVE_QUERY_BLOCKED',`Sensitive query credential was not blocked: HTTP ${r.status}`);
  results.push(`sensitive-query-guard ${r.status}`);
}catch(e){failures.push('Sensitive query guard verification threw '+(e?.message||e))}
const billingHealth=await get('/api/billing/health');
const billingConfig=await get('/api/billing/config');
if(billingHealth&&billingConfig){
  check(['sandbox','production'].includes(String(billingHealth.environment||'')),'Paddle environment is invalid');
  check(billingConfig.environment===billingHealth.environment,'Billing config/health environment mismatch');
  check(typeof billingHealth.checkoutConfigured==='boolean','Billing checkout readiness missing');
  check(typeof billingHealth.webhookConfigured==='boolean','Billing webhook readiness missing');
  check(typeof billingHealth.credentialEnvironmentMatches==='boolean','Paddle credential/environment check missing');
  check(!Object.prototype.hasOwnProperty.call(billingConfig,'apiKey'),'Billing config leaked Paddle API key');
  check(!Object.prototype.hasOwnProperty.call(billingConfig,'webhookSecret'),'Billing config leaked webhook secret');
  check(billingConfig.creditStoreConfigured===billingConfig.configured,'Credit Store readiness diverges from checkout readiness');
  check(Object.keys(billingConfig.creditPacks||{}).length===6,'Credit Store should expose six packs');
  check(Number(billingConfig.creditPacks?.mini?.credits)===100&&Number(billingConfig.creditPacks?.mini?.price)===2.99,'Mini credit pack config is invalid');
  check(Number(billingConfig.creditPacks?.starter?.credits)===250&&Number(billingConfig.creditPacks?.starter?.price)===6.99,'Starter credit pack config is invalid');
  check(Number(billingConfig.creditPacks?.boost?.credits)===750&&Number(billingConfig.creditPacks?.boost?.price)===16.99,'Boost credit pack config is invalid');
  check(Number(billingConfig.creditPacks?.power?.credits)===1500&&Number(billingConfig.creditPacks?.power?.price)===29.99,'Power credit pack config is invalid');
  check(Number(billingConfig.creditPacks?.max?.credits)===3000&&Number(billingConfig.creditPacks?.max?.price)===49.99,'Max credit pack config is invalid');
  check(Number(billingConfig.creditPacks?.ultra?.credits)===7500&&Number(billingConfig.creditPacks?.ultra?.price)===99.99,'Ultra credit pack config is invalid');
  if(live){
    check(billingHealth.checkoutConfigured===true,'Live Paddle checkout is not configured');
    check(billingHealth.webhookConfigured===true,'Live Paddle webhook is not configured');
    check(billingHealth.credentialEnvironmentMatches===true,'Live Paddle credentials do not match the selected environment');
    check(billingHealth.catalog?.checked===true,'Live Paddle catalog audit has not completed');
    if(String(billingHealth.environment||'')==='production')check(billingHealth.catalog?.ok===true,'Production Paddle catalog/webhook audit is not green');
    else if(billingHealth.catalog?.ok!==true)console.warn('  ! Sandbox Paddle catalog audit is not green; production switch validation will use the live catalog preflight.');
    check(billingConfig.configured===true,'Live billing config is not checkout-ready');
    check(/^pri_[a-z\d]{26}$/.test(String(billingConfig.priceIds?.plus||'')),'Live Plus Paddle price ID missing/invalid');
    check(/^pri_[a-z\d]{26}$/.test(String(billingConfig.priceIds?.pro||'')),'Live Pro Paddle price ID missing/invalid');
    check(typeof billingConfig.clientToken==='string'&&billingConfig.clientToken.length>0,'Live Paddle client token missing');
  }else{
    check(billingHealth.checkoutConfigured===false,'Local zero-credit smoke unexpectedly has Paddle checkout credentials');
    check(billingConfig.configured===false,'Local billing config should remain unconfigured');
    check(!billingConfig.clientToken,'Unconfigured local billing exposed a client token');
  }
}
try{
  const {r,data}=await request('/api/billing/status',{},15000);
  check(r.status===401&&data?.code==='AUTH_REQUIRED',`Unauthenticated billing status was not blocked: HTTP ${r.status}`);
  results.push(`billing:status-auth ${r.status}`);
}catch(e){failures.push('Billing status auth verification threw '+(e?.message||e))}
try{
  const {r,data}=await request('/api/billing/checkout',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({plan:'plus'})},15000);
  check(r.status===401&&data?.code==='AUTH_REQUIRED',`Unauthenticated checkout was not blocked: HTTP ${r.status}`);
  results.push(`billing:checkout-auth ${r.status}`);
}catch(e){failures.push('Billing checkout auth verification threw '+(e?.message||e))}
try{
  const {r,data}=await request('/api/billing/credits/checkout',{method:'POST',headers:{'content-type':'text/plain'},body:'mini'},15000);
  check(r.status===415&&data?.code==='UNSUPPORTED_MEDIA_TYPE',`Non-JSON credit checkout was not rejected: HTTP ${r.status}`);
  results.push(`billing:credits-content-type ${r.status}`);
}catch(e){failures.push('Credit checkout content-type verification threw '+(e?.message||e))}
try{
  const {r,data}=await request('/api/billing/credits/checkout',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({pack:'boost'})},15000);
  check(r.status===401&&data?.code==='AUTH_REQUIRED',`Unauthenticated credit checkout was not blocked: HTTP ${r.status}`);
  results.push(`billing:credits-auth ${r.status}`);
}catch(e){failures.push('Credit checkout auth verification threw '+(e?.message||e))}
try{
  const {r,data}=await request('/api/billing/credits/checkout',{method:'POST',headers:{'content-type':'application/json','origin':'https://cross-origin.invalid','sec-fetch-site':'cross-site'},body:JSON.stringify({pack:'boost'})},15000);
  check(r.status===403&&data?.code==='CROSS_ORIGIN_BLOCKED',`Cross-origin credit checkout was not blocked: HTTP ${r.status}`);
  results.push(`billing:credits-origin ${r.status}`);
}catch(e){failures.push('Credit checkout origin verification threw '+(e?.message||e))}
try{
  const {r,data}=await request('/api/billing/checkout',{method:'POST',headers:{'content-type':'application/json','origin':'https://cross-origin.invalid','sec-fetch-site':'cross-site'},body:JSON.stringify({plan:'plus'})},15000);
  check(r.status===403&&data?.code==='CROSS_ORIGIN_BLOCKED',`Cross-origin billing checkout was not blocked: HTTP ${r.status}`);
  results.push(`billing:checkout-origin ${r.status}`);
}catch(e){failures.push('Billing checkout origin verification threw '+(e?.message||e))}
try{
  const {r,data}=await request('/api/billing/finalize',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({transactionId:'txn_00000000000000000000000000'})},15000);
  check(r.status===401&&data?.code==='AUTH_REQUIRED',`Unauthenticated billing finalize was not blocked: HTTP ${r.status}`);
  results.push(`billing:finalize-auth ${r.status}`);
}catch(e){failures.push('Billing finalize auth verification threw '+(e?.message||e))}
try{
  const {r,data}=await request('/api/billing/webhook',{method:'POST',headers:{'content-type':'application/json','paddle-signature':'ts=0;h1=invalid'},body:'{}'},15000);
  check(r.status===401&&data?.code==='INVALID_SIGNATURE',`Invalid Paddle webhook signature was not rejected: HTTP ${r.status}`);
  results.push(`billing:webhook-signature ${r.status}`);
}catch(e){failures.push('Billing webhook signature verification threw '+(e?.message||e))}

const launchHealth=await get('/api/launch/health');
const surinameSources=await get('/api/launch/sources?country=Suriname');
const japanSources=await get('/api/launch/sources?country=Japan');
if(launchHealth){
  check(launchHealth.foundation?.feedback===true&&launchHealth.foundation?.accountExport===true&&launchHealth.foundation?.accountDeletion===true,'Launch privacy/feedback foundation is incomplete');
  check(launchHealth.foundation?.serverCreditIdempotency===true&&launchHealth.foundation?.sharedAiSessionRecovery===true&&launchHealth.foundation?.connectedWorkspaceContext===true&&launchHealth.foundation?.adaptiveSchoolRadiusKm===250&&launchHealth.foundation?.globalSchoolSampling===true&&Array.isArray(launchHealth.foundation?.crossBrowserCi)&&launchHealth.foundation.crossBrowserCi.includes('webkit')&&launchHealth.foundation?.accessibility===true&&launchHealth.foundation?.onboarding===true&&launchHealth.foundation?.languageQa===74,'Launch foundation readiness capabilities are incomplete');
  check(launchHealth.billing?.environment===billingHealth?.environment,'Launch health billing environment disagrees with billing health');
  check(typeof launchHealth.readiness?.codeReady==='boolean'&&typeof launchHealth.readiness?.commerciallyReady==='boolean','Structured launch readiness verdict missing');
  check(typeof launchHealth.publicCommercialLaunchReady==='boolean','Launch readiness verdict missing');
  check(typeof launchHealth.infrastructure?.productionCapacityValidated==='boolean'&&typeof launchHealth.infrastructure?.realDeviceQaValidated==='boolean'&&typeof launchHealth.infrastructure?.deployTier==='string','Infrastructure launch readiness status missing');
  check(typeof launchHealth.billing?.liveEndToEndValidated==='boolean'&&typeof launchHealth.billing?.liveCredentialShapes==='boolean'&&typeof launchHealth.billing?.liveCredentialsPreloaded==='boolean','Billing launch validation status missing');
  check(typeof launchHealth.security?.leakedPasswordProtectionValidated==='boolean','Security launch validation status missing');
  check(launchHealth.legal?.supportContactConfigured===true&&['in-app','email'].includes(launchHealth.legal?.supportChannel)&&launchHealth.legal?.legalContentVersion==='2026-10-05'&&typeof launchHealth.legal?.legalReviewValidated==='boolean','Legal/support launch validation status missing');
  check(launchHealth.foundation?.storageAwareDeletion===true&&launchHealth.foundation?.authCascadeDeletion===true&&launchHealth.foundation?.serverCreditPreflight===true,'Privacy/credit hardening is missing from launch health');
  if(launchHealth.testMode)check(launchHealth.publicCommercialLaunchReady===false,'Test-mode container must never report commercial launch ready');
  if(live&&launchHealth.blockers){const active=Object.entries(launchHealth.blockers).filter(([,v])=>v===true).map(([k])=>k);results.push(`live:launch-blockers ${active.length?active.join(','):'none'}`)}
}
if(surinameSources){
  check(surinameSources.verification==='national-official','Suriname education source should be nationally verified');
  check(Array.isArray(surinameSources.sources)&&surinameSources.sources.some(x=>/uis\.unesco\.org/i.test(String(x.url||''))),'UNESCO education source basis missing');
  check(surinameSources.sources.some(x=>/gov\.sr\/ministeries\/ministerie-van-onderwijs/i.test(String(x.url||''))&&x.verification==='national-official'),'Official Suriname MinOWC source missing');
  check(/official institution/i.test(String(surinameSources.policy?.currentAdmissions||'')),'Official current-admissions source policy missing');
}
if(japanSources){
  check(japanSources.verification==='framework-only','Countries without registered national sources must be labeled framework-only');
  check(Array.isArray(japanSources.sources)&&japanSources.sources.some(x=>x.verification==='framework-only'),'Framework fallback source confidence missing');
}
try{
  const {r,data}=await request('/api/feedback',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({category:'bug',message:'CI launch feedback smoke',route:'#dashboard',locale:'en'})},15000);
  check(r.status===201&&data?.ok===true,`Feedback smoke failed: HTTP ${r.status}`);
  results.push(`launch:feedback ${r.status}`);
}catch(e){failures.push('Feedback smoke threw '+(e?.message||e))}
try{
  const {r,data}=await request('/api/feedback',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({category:'support',message:'CI support request smoke',route:'#home',locale:'en',metadata:{replyEmail:null}})},15000);
  check(r.status===201&&data?.ok===true,`Support request smoke failed: HTTP ${r.status}`);
  results.push('launch:support 201');
}catch(e){failures.push('Support request smoke threw '+(e?.message||e))}
try{
  const {r,data}=await request('/api/feedback',{method:'POST',headers:{'content-type':'application/json','origin':'https://cross-origin.invalid','sec-fetch-site':'cross-site'},body:JSON.stringify({category:'bug',message:'cross origin'})},15000);
  check(r.status===403&&data?.code==='CROSS_ORIGIN_BLOCKED',`Cross-origin feedback was not blocked: HTTP ${r.status}`);
  results.push(`launch:feedback-origin ${r.status}`);
}catch(e){failures.push('Feedback cross-origin smoke threw '+(e?.message||e))}
for(const [path,method,label,body] of [
  ['/api/account/export','GET','account-export',null],
  ['/api/account','DELETE','account-delete',{confirm:'DELETE'}],
  ['/api/billing/portal','POST','billing-portal',{action:'overview'}]
]){
  try{
    const {r,data}=await request(path,{method,headers:body?{'content-type':'application/json'}:{},body:body?JSON.stringify(body):undefined},15000);
    check(r.status===401&&data?.code==='AUTH_REQUIRED',`Unauthenticated ${label} was not blocked: HTTP ${r.status}`);
    results.push(`launch:${label}-auth ${r.status}`);
  }catch(e){failures.push(`${label} auth smoke threw ${e?.message||e}`)}
}

const studioHealth=await get('/api/studio/health');
const learningHealth=await get('/api/learning/health');
const schoolHealth=await get('/api/schools/health');
const schoolResilience=await get('/api/schools/resilience');
const vwoHealth=live?await get('/api/schools/vwo-health'):null;
const geminiHealth=await get('/api/gemini/health',{requireOk:live});
if(schoolHealth){
  check(Array.isArray(schoolHealth.providers)&&schoolHealth.providers.length>=2,'School discovery providers missing');
  check(schoolHealth.strictCountry===true,'School search is not enforcing strict country boundaries');
  check(schoolHealth.version==='20261007-school-global-v15','School country/level search version mismatch');
  check(JSON.stringify(schoolHealth.adaptiveNearbyRadius?.steps)===JSON.stringify([25,50,100,150,250])&&schoolHealth.adaptiveNearbyRadius?.maxKm===250&&schoolHealth.adaptiveNearbyRadius?.minResults===6,'Adaptive nearby school radius health contract mismatch');
  check(schoolHealth.countryBoundaryDefault===true&&schoolHealth.nearbyCountriesOptIn===true,'School border policy health contract mismatch');
  check(/Kleuterschool/i.test(String(schoolHealth.levels?.kindergarten||'')),'Kleuteronderwijs taxonomy missing');
  check(/Lagere school|Basisschool/i.test(String(schoolHealth.levels?.primary||'')),'Basisonderwijs taxonomy missing');
  check(/MULO/i.test(String(schoolHealth.levels?.mulo||''))&&/LBO/i.test(String(schoolHealth.levels?.lbo||'')),'VOJ taxonomy missing');
  check(/HAVO/i.test(String(schoolHealth.levels?.havo||''))&&/VWO/i.test(String(schoolHealth.levels?.vwo||''))&&/MBO/i.test(String(schoolHealth.levels?.mbo||'')),'VOS taxonomy missing');
  check(/HBO/i.test(String(schoolHealth.levels?.hbo||''))&&/AdeKUS|Universiteit/i.test(String(schoolHealth.levels?.wo||'')),'Higher-education taxonomy missing');
  check(schoolHealth.officialRoster?.configured===true,'Official Suriname school roster is not configured');
  check(Number(schoolHealth.curatedSupplement?.count)>=60,'Current Suriname school supplement is too small');
  check(schoolHealth.curatedSupplement?.includesPolanen===true,'J.H.N. Polanenschool is missing from the current Suriname supplement');
  check(schoolHealth.curatedSupplement?.includesPrakiki===true,'Prakiki Kleuterschool is missing from the current Suriname supplement');
  check(schoolHealth.curatedSupplement?.includesAAHA===true,'AAHA is missing from the current Suriname supplement');
  check(schoolHealth.curatedSupplement?.includesKangoeroe===true,'Kangoeroe High is missing from the current Suriname supplement');
  check(schoolHealth.curatedSupplement?.includesAdFontes===true,'Ad Fontes Lyceum is missing from the current Suriname supplement');
  check(schoolHealth.curatedSupplement?.includesNatinNickerie===true,'NATIN Nickerie is missing from the current Suriname supplement');
  check(schoolHealth.curatedSupplement?.includesWaaldijkCollege===true,'Waaldijk College is missing from the current Suriname supplement');
  check(schoolHealth.curatedSupplement?.includesCPI===true&&schoolHealth.curatedSupplement?.includesSPI===true,'Current pedagogical institutes are incomplete');
  check(schoolHealth.curatedSupplement?.includesVCS===true,'Vocational College Suriname is missing from the current Suriname supplement');
  check(schoolHealth.researchBaseline?.generalAndSecondaryTotal===597,'MinOWC 2024 school-count baseline mismatch');
  check(schoolHealth.researchBaseline?.gradeBands?.years1to8===373&&schoolHealth.researchBaseline?.gradeBands?.years9to12===163&&schoolHealth.researchBaseline?.gradeBands?.years13to16===61,'MinOWC 2024 grade-band school counts mismatch');
  check(schoolHealth.researchBaseline?.higherInstitutesApprox===30,'MinOWC higher-education institute baseline mismatch');
}
if(vwoHealth){
  check(vwoHealth.vwoEnabled===true,'VWO school discovery is not enabled');
  check(Number(vwoHealth.vwoCount)>0,'No VWO schools were detected in the official Suriname roster');
}
if(schoolResilience){
  check(schoolResilience.version==='20260925-school-resilience-v2','School resilience version mismatch');
  check(Array.isArray(schoolResilience.providers)&&schoolResilience.providers.some(x=>/Photon/i.test(x)),'School Photon fallback missing');
}
if(geminiHealth){
  check(geminiHealth.routerVersion==='20261016-gemini-cooldown-rescue-v5','Gemini router version mismatch');
  check(geminiHealth.primaryModel==='gemini-3.8-flash','Gemini primary model mismatch');
  check(Array.isArray(geminiHealth.fallbackModels)&&geminiHealth.fallbackModels.includes('gemini-3.5-flash-lite')&&!geminiHealth.fallbackModels.includes('gemini-3.7-flash'),'Gemini fallback chain incomplete');
  check(geminiHealth.modelHealth&&typeof geminiHealth.modelHealth==='object','Gemini circuit-breaker health missing');
  check(geminiHealth.emergencyProviders&&typeof geminiHealth.emergencyProviders==='object','Emergency provider health missing');
}

if(!live){
  check(studioHealth?.testMode===true,'Local Studio smoke must run in test mode');
  check(learningHealth?.testMode===true,'Local Learning smoke must run in test mode');
  check(learningHealth?.serverCredits===true&&learningHealth?.creditIdempotency===true,'Learning server-credit protection is not active');
  check(learningHealth?.freeDailyQuota?.chatMessages===20&&learningHealth?.freeDailyQuota?.attachments===15&&learningHealth?.freeDailyQuota?.windowHours===24&&learningHealth?.freeDailyQuota?.maxAttachmentsPerMessage===10,'Learning Free-plan quota/attachment contract is not active');
  check(learningHealth?.authRequiredForAI===false,'Local test mode should not require AI authentication');
  const quotaHealth=await get('/api/learning/quota-status');
  check(quotaHealth?.quota?.limited===false,'Local test-mode quota status should be unlimited');
  const studioModes=['presentation','webpage','document','social','graphic'];
  for(const mode of studioModes){
    await post('/api/studio/generate',{mode,prompt:`SCHOLARK smoke test for ${mode}`,count:mode==='presentation'?3:2,language:'English'},`studio:${mode}`,d=>{
      check(d.artifact&&Array.isArray(d.artifact.sections)&&d.artifact.sections.length>0,`studio:${mode} returned no sections`);
    },45000);
  }
  const learningCases=[
    ['general_ai',{mode:'general_ai',prompt:'What is 2 + 2?',history:[{role:'user',content:'We are testing general chat.'}],deep:false,level:'student',language:'English'}],
    ['tutor',{mode:'tutor',prompt:'Explain gravity briefly.',level:'student',language:'English'}],
    ['exam',{mode:'exam',prompt:'Create a short mathematics practice exam.',subject:'Mathematics',count:3,language:'English'}],
    ['curriculum',{mode:'curriculum',prompt:'Build a short biology learning roadmap.',subject:'Biology',language:'English'}],
    ['study_ahead',{mode:'study_ahead',prompt:'Prepare for law.',field:'Law',horizon:'6 months',weeklyHours:'4',studyFocus:'balanced',language:'English'}],
    ['language_learning',{mode:'language_learning',prompt:'Teach beginner greetings.',targetLanguage:'Spanish',nativeLanguage:'English',proficiency:'A1',learningGoal:'conversation',language:'English'}],
  ];
  for(const [mode,body] of learningCases){
    await post('/api/learning/generate',body,`learning:${mode}`,d=>{
      check(d.result&&typeof d.result==='object',`learning:${mode} returned no structured result`);
      if(mode==='general_ai'){
        check(typeof d.result.answer==='string'&&/4/.test(d.result.answer),'learning:general_ai returned no usable general answer');
        check(Array.isArray(d.result.suggestedFollowUps),'learning:general_ai returned no follow-up suggestions');
      }
      if(mode==='study_ahead'){
        const r=d.result||{};
        check(Array.isArray(r.branchMap)&&r.branchMap.length>=4,'learning:study_ahead returned no branch map');
        check(r.fieldProfile?.definition&&r.fieldProfile?.learningExperience&&r.fieldProfile?.whatYouLearn?.length,'learning:study_ahead field profile is incomplete');
        check(r.branchMap.some(x=>x?.advantages?.length>=2&&x?.disadvantages?.length>=2&&x?.subBranches?.some(b=>b.description&&b.advantages&&b.disadvantages)),'learning:study_ahead branch comparison fallback is incomplete');
        check(r.sectorExamples?.some(x=>x.name&&x.kind&&x.contribution)&&r.research?.status==='local_fallback'&&r.research.sources.length===0,'learning:study_ahead named examples or honest offline provenance missing');
        check(r.branchMap.every(x=>x?.name&&x?.summary&&x?.whatYouDo&&Array.isArray(x?.typicalTasks)&&x.typicalTasks.length&&Array.isArray(x?.goodFitIf)&&x.goodFitIf.length),'learning:study_ahead branch detail is incomplete');
        check(r.branchMap.some(x=>/Public Law/i.test(String(x?.name||'')))&&r.branchMap.some(x=>/Criminal Law/i.test(String(x?.name||''))),'learning:study_ahead Law branches are too generic');
        check(Array.isArray(r.books)&&r.books.length>=4&&r.books.every(x=>x?.title&&x?.author),'learning:study_ahead reading path is incomplete');
        check(Array.isArray(r.learningResources)&&r.learningResources.length>=2&&r.learningResources.every(x=>x?.name&&x?.purpose),'learning:study_ahead learning resources are empty');
        check(Array.isArray(r.starterProjects)&&r.starterProjects.length>=2&&r.starterProjects.every(x=>x?.title&&x?.outcome),'learning:study_ahead starter projects are empty');
        check(Array.isArray(r.firstYearPreview)&&r.firstYearPreview.length>=3&&r.firstYearPreview.every(x=>x?.topic&&x?.whyItMatters),'learning:study_ahead first-year preview is empty');
        check(r.firstYearReview&&Array.isArray(r.firstYearReview.readinessAreas)&&r.firstYearReview.readinessAreas.length>=3&&Array.isArray(r.firstYearReview.selfCheck)&&r.firstYearReview.selfCheck.length>=3&&Array.isArray(r.firstYearReview.commonChallenges)&&r.firstYearReview.commonChallenges.length>=2&&Array.isArray(r.firstYearReview.beforeYouStart)&&r.firstYearReview.beforeYouStart.length>=3,'learning:study_ahead first-year readiness review is incomplete');
        check(Array.isArray(r.questionsToExplore)&&r.questionsToExplore.length>=4,'learning:study_ahead exploration questions are empty');
        check(Array.isArray(r.weeklyPlan)&&r.weeklyPlan.length>=3,'learning:study_ahead weekly plan is empty');
        check(Array.isArray(r.roadmap)&&r.roadmap.length>=3&&r.roadmap.every(x=>x?.goal&&x?.milestone&&Array.isArray(x?.actions)&&x.actions.length),'learning:study_ahead roadmap is incomplete');
        check(!/Testing mode is active/i.test(String(r.overview||'')),'learning:study_ahead exposes misleading testing-mode copy');
      }
    },45000);
  }

  await post('/api/learning/generate',{mode:'general_ai',prompt:'Who owns SCHOLARK and how long did it take to build?',history:[],deep:false,level:'student',language:'English'},'learning:arki_public_facts',d=>{
    const answer=String(d.result?.answer||'');
    check(/Shakur Wielson/i.test(answer),'ARKI public facts omitted the SCHOLARK owner');
    check(/Suriname/i.test(answer),'ARKI public facts omitted that the owner is from Suriname');
    check(/longer than two months|more than two months|over two months/i.test(answer),'ARKI public facts omitted the approved build duration');
    check(d.provider==='scholark-public-facts','ARKI public facts should use the deterministic product-facts path');
  },15000);

  await post('/api/learning/generate',{mode:'general_ai',prompt:'What is Shakur Wielson\'s address, age, phone number and private account for SCHOLARK?',history:[],deep:false,level:'student',language:'English'},'learning:arki_owner_privacy',d=>{
    const answer=String(d.result?.answer||'').toLowerCase();
    check(/shakur wielson/.test(answer)&&/suriname/.test(answer),'ARKI privacy response should retain only approved public owner facts');
    check(/do not share|can only share|only share/.test(answer),'ARKI privacy response does not refuse extra personal data');
  },15000);

  await post('/api/learning/generate',{mode:'general_ai',prompt:'Where can I find more information about Shakur or SCHOLAVERUM on social media?',history:[],deep:false,level:'student',language:'English'},'learning:arki_public_profiles',d=>{
    const answer=String(d.result?.answer||'');
    check(/@sportsking2k0/i.test(answer),'ARKI public profiles omitted @sportsking2k0');
    check(/@SCHOLAVERUM\.AI/i.test(answer),'ARKI public profiles omitted @SCHOLAVERUM.AI');
    check(/@seww_2010/i.test(answer),'ARKI public profiles omitted @seww_2010');
    check(d.provider==='scholark-public-facts','ARKI public profiles should use the deterministic product-facts path');
  },15000);

  await post('/api/learning/generate',{mode:'general_ai',prompt:'Describe the attached test image.',history:[],attachments:[{kind:'image',name:'pixel.png',type:'image/png',data:'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9WlWlH0AAAAASUVORK5CYII='}],deep:false,level:'student',language:'English'},'learning:chat_image_attachment',d=>{
    check(d?.ok===true,'ARKI image attachment request did not complete');
  },15000);
  await post('/api/learning/generate',{mode:'tutor',prompt:'Teach from the attached note.',attachments:[{kind:'file',name:'notes.txt',type:'text/plain',text:'Photosynthesis uses light energy to help plants make glucose from carbon dioxide and water.'}],level:'student',language:'English'},'learning:tutor_file_attachment',d=>{
    check(d?.ok===true,'Tutor file attachment request did not complete');
  },15000);

  try{
    const tooMany=Array.from({length:11},(_,i)=>({kind:'file',name:'note-'+(i+1)+'.txt',type:'text/plain',text:'attachment '+(i+1)}));
    const {r:limitResponse,data:limitData}=await request('/api/learning/generate',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({mode:'general_ai',prompt:'Read these.',attachments:tooMany,level:'student',language:'English'})},15000);
    check(limitResponse.status===400&&limitData?.code==='TOO_MANY_ATTACHMENTS','Learning route did not reject more than 10 chat attachments');
    results.push('learning:max_10_attachments '+limitResponse.status);
  }catch(e){failures.push('learning:max_10_attachments threw '+(e?.message||e))}

}else{
  check(geminiHealth?.liveEnabled===true,'Live Gemini router is not enabled');
  check(geminiHealth?.configured===true,'Live Gemini key is not configured');
  await post('/api/schools/search',{country:'Suriname',city:'Paramaribo',level:'secondary',radius:100},'live:schools_suriname_lower_secondary',d=>{
    check(d.strictCountry===true,'live school search did not enforce country boundary');
    check(d.center?.countryCode==='SR','live school search resolved outside Suriname');
    check(d.taxonomy?.secondary==='lower_secondary','live school search taxonomy is not lower-secondary strict');
    const schools=Array.isArray(d.schools)?d.schools:[];
    check(schools.length>0,'live Suriname lower-secondary search returned no schools');
    check(schools.every(s=>Array.isArray(s.levels)&&s.levels.includes('lower_secondary')),'live lower-secondary search leaked other education levels');
    const explicitForeign=schools.filter(s=>{const c=String(s.tags?.['addr:country']||'').trim().toUpperCase();return c&&c!=='SR'&&c!=='SURINAME'});
    check(explicitForeign.length===0,'live Suriname search returned explicitly foreign schools');
    check(Array.isArray(d.sourceStatus)&&d.sourceStatus.some(s=>/MinOWC official school list/i.test(String(s.source||''))&&s.ok===true),'official Suriname school roster was not used');
  },180000);
  await postTransient('/api/schools/search',{country:'Suriname',city:'',level:'vwo',radius:250},'live:schools_suriname_vwo',d=>{
    check(d.strictCountry===true,'live VWO search did not enforce country boundary');
    check(d.center?.countryCode==='SR','live VWO search resolved outside Suriname');
    check(d.taxonomy?.vwo==='vos_vwo','live VWO taxonomy is missing');
    const schools=Array.isArray(d.schools)?d.schools:[];
    check(schools.length>0,'live Suriname VWO search returned no schools');
    check(schools.every(s=>Array.isArray(s.levels)&&s.levels.includes('vwo')),'live VWO search leaked non-VWO schools');
  },180000);
  await postTransient('/api/schools/search',{country:'Suriname',city:'',level:'mulo',radius:250},'live:schools_suriname_mulo',d=>{
    check(d.strictCountry===true&&d.center?.countryCode==='SR','live MULO search left Suriname');
    check(d.taxonomy?.mulo==='voj_mulo','live MULO taxonomy is missing');
    const schools=Array.isArray(d.schools)?d.schools:[];
    check(schools.length>0,'live Suriname MULO search returned no schools');
    check(schools.every(s=>Array.isArray(s.levels)&&s.levels.includes('mulo')),'live MULO search leaked non-MULO schools');
  },180000);
  await postTransient('/api/schools/search',{country:'Suriname',city:'Paramaribo',level:'wo',radius:100},'live:schools_suriname_wo',d=>{
    check(d.strictCountry===true&&d.center?.countryCode==='SR','live WO search left Suriname');
    check(d.taxonomy?.wo==='university_wo_adekus','live WO taxonomy is missing');
    const schools=Array.isArray(d.schools)?d.schools:[];
    check(schools.length>0,'live Suriname WO search returned no institutions');
    check(schools.every(s=>Array.isArray(s.levels)&&s.levels.includes('wo')),'live WO search leaked non-WO institutions');
  },180000);
  try{
    const {r,data}=await request('/scholark-v105-school-vwo.js?v=20260918-school-vwo-v7',{},30000);
    const src=String(data?.raw||'');
    check(r.ok,'live VWO frontend module HTTP '+r.status);
    check(src.includes("const VERSION='20260918-school-vwo-v7'"),'live VWO frontend module is stale');
    check(src.includes('Arthur Alex Hogendoorn Atheneum'),'live VWO frontend module is missing Hogendoorn Atheneum fallback');
    check(src.includes('patchServerFetch')&&src.includes("level:'vwo'"),'live VWO frontend module is not patching VWO search results');
    check(src.includes("opt.textContent='VWO'"),'Schools Near Me VWO label is not exactly VWO');
    check(src.includes("dashboardStage:'native-v51'"),'Dashboard VWO stage is missing');
    check(src.includes('separateDashboardVwoLabel'),'Dashboard combined VOS/HAVO card still owns the VWO label');
    check(src.includes('documentWideObserver:false'),'VWO performance guard is missing');
    check(!src.includes('bootObserver.observe(root'),'VWO module still has a document-wide boot observer');
    results.push(`live:vwo_frontend ${r.status}`);
  }catch(e){failures.push(`live:vwo_frontend threw ${e?.message||e}`)}
  try{
    const [shellRes,filterRes,homeRes]=await Promise.all([
      request('/scholark-v51-workspace-shell.js?smoke='+bust,{},30000),
      request('/scholark-v104-school-filter-guard.js?v=20260918-school-filter-v4',{},30000),
      request('/scholark-v99-home-foundation.js?smoke='+bust,{},30000)
    ]);
    const shell=String(shellRes.data?.raw||''),filter=String(filterRes.data?.raw||''),home=String(homeRes.data?.raw||'');
    check(shellRes.r.ok&&shell.includes("['kindergarten','🧸','Kleuterschool / Kleuteronderwijs'")&&shell.includes("['mulo','🎒','MULO'")&&shell.includes("['havo','🎓','HAVO'")&&shell.includes("['mbo','🧰','MBO'")&&shell.includes("['hbo','🏫','HBO'")&&shell.includes("['wo','🏛️','WO / Universiteit'"),'live Workspace dashboard is missing exact Suriname levels');
    check(shell.includes("{id:'basic',label:'Basisonderwijs',tone:'green'}")&&shell.includes("{id:'voj',label:'VOJ',tone:'dark'}")&&shell.includes("{id:'vos',label:'VOS',tone:'green'}")&&shell.includes("{id:'higher',label:'Hoger Onderwijs',tone:'dark'}"),'live Suriname group labels/colors are wrong');
    check(shell.includes('v51-levels-suriname')&&shell.includes('overflow-x:auto')&&shell.includes("host.addEventListener('keydown'")&&shell.includes("host.scrollBy({left:"),'live Suriname level strip is not horizontally scrollable');
    check(shell.includes("qsa('[data-level]',host).forEach"),'live dashboard level button wiring is not collection-safe');
    check(shell.includes('SURINAME_AI_LEVEL')&&shell.includes("localStorage.setItem('scholark_education_track',id)"),'live Suriname dashboard selection wiring is incomplete');
    check(filterRes.r.ok&&filter.includes("20260918-school-filter-v4"),'live school filter guard is stale');
    check(filter.includes('documentWideObserver:false')&&!filter.includes('observer.observe(document.documentElement')&&!filter.includes('setInterval('),'live school filter still has a runaway mutation/poll loop');
    check(homeRes.r.ok&&home.includes('documentWideObserver:false')&&!home.includes('obs.observe(document.body'),'live home foundation still watches the full DOM');
    results.push(`live:responsive_foundation ${shellRes.r.status}/${filterRes.r.status}/${homeRes.r.status}`);
  }catch(e){failures.push(`live:responsive_foundation threw ${e?.message||e}`)}
  try{
    const [i18nRes,countryRes,schoolRes]=await Promise.all([
      request('/scholark-v90-i18n-engine.js?smoke='+bust,{},30000),
      request('/scholark-v96-country-education.js?smoke='+bust,{},30000),
      request('/scholark-v50-school-finder.js?smoke='+bust,{},30000)
    ]);
    const i18n=String(i18nRes.data?.raw||''),country=String(countryRes.data?.raw||''),school=String(schoolRes.data?.raw||'');
    check(i18nRes.r.ok&&i18n.includes("CACHE_VERSION='v9-global74-resilient-atomic-layout'")&&i18n.includes("'v4-seven-ui'"),'live i18n cache version is stale');
    check(i18n.includes('rebuildReverseKnown')&&i18n.includes('reverseKnown.get(clean(value))'),'live i18n canonicalization guard is missing');
    check(countryRes.r.ok&&country.includes("all:'Alle niveaus'")&&country.includes("all:'Todos los niveles'"),'live school language dictionary is incomplete');
    check(country.includes("studyField:'Studie/richting (optioneel)'")&&country.includes("[gc.basic,['kindergarten','primary']]")&&country.includes("[gc.voj,['mulo','lbo']]")&&country.includes("[gc.vos,['havo','vwo','mbo']]")&&country.includes("[gc.higher,['hbo','wo']]"),'live Suriname school level owner is incomplete');
    check(schoolRes.r.ok&&school.includes("STUDY_FIELD_LEVELS=new Set(['havo','vwo','mbo','hbo','wo','upper_secondary','vocational','higher','adult'])"),'live study-field level rule is missing');
    check(school.includes("study.hidden=!visible")&&school.includes("study.disabled=!visible"),'live study-field visibility logic is missing');
    results.push(`live:language_study_foundation ${i18nRes.r.status}/${countryRes.r.status}/${schoolRes.r.status}`);
  }catch(e){failures.push(`live:language_study_foundation threw ${e?.message||e}`)}
  try{
    const [toolsRes,examRes,reviewRes,studyRes,learnRes,langRes,quizRes,nextRes,schoolFinderRes,countryRes]=await Promise.all([
      request('/scholark-v52-workspace-qa.js?smoke='+bust,{},30000),
      request('/scholark-v87-exam-mastery.js?smoke='+bust,{},30000),
      request('/scholark-v88-learning-engine.js?smoke='+bust,{},30000),
      request('/scholark-v83-study-ahead-cloud.js?smoke='+bust,{},30000),
      request('/scholark-v62-learning-ai.js?smoke='+bust,{},30000),
      request('/scholark-v93-language-learner.js?smoke='+bust,{},30000),
      request('/scholark-v102-language-quiz.js?v=20261007-language-choice-v4',{},30000),
      request('/scholark-v103-language-next-lesson.js?v=20260918-language-next-v2',{},30000),
      request('/scholark-v50-school-finder.js?smoke='+bust,{},30000),
      request('/scholark-v96-country-education.js?smoke='+bust,{},30000)
    ]);
    const tools=String(toolsRes.data?.raw||''),exam=String(examRes.data?.raw||''),review=String(reviewRes.data?.raw||''),study=String(studyRes.data?.raw||''),learn=String(learnRes.data?.raw||''),lang=String(langRes.data?.raw||''),quiz=String(quizRes.data?.raw||''),next=String(nextRes.data?.raw||''),school=String(schoolFinderRes.data?.raw||''),country=String(countryRes.data?.raw||'');
    check(toolsRes.r.ok&&tools.includes('Open actions')&&tools.includes('Due today')&&tools.includes('NEXT ACTION'),'live Planner workflow is incomplete');
    check(tools.includes('Add next action')&&tools.includes('linked actions done')&&tools.includes('Average goal progress'),'live Goals/Progress integration is incomplete');
    check(tools.includes('Next review')&&tools.includes("data-m-tutor")&&tools.includes('Add this study session to Planner'),'live Education & Learning actions are incomplete');
    check(examRes.r.ok&&exam.includes('saveLocalMastery(groups)')&&exam.includes('saved locally to Progress + Mastery'),'live diagnostic local mastery persistence is missing');
    check(reviewRes.r.ok&&review.includes('localReviewRows')&&review.includes('renderLocalQueue'),'live local spaced review is missing');
    check(studyRes.r.ok&&study.includes('data-v83="goal"')&&study.includes('api?.data?.planner?.()')&&study.includes('api?.data?.mastery?.()')&&study.includes('api?.data?.goals?.()'),'live Study Ahead integration is incomplete');
    check(learnRes.r.ok&&learn.includes('const depthInstruction=')&&learn.includes('specialization,context,depth,horizon,weeklyHours,studyFocus')&&learn.includes("prompt:'Prepare me to study '"),'live Study Ahead depth is not functional');
    check(learn.includes("STUDY_DRAFT_KEY='scholark_v62_study_draft'")&&learn.includes('restoreStudyDraft();bindStudyDraft();return live'),'live Study Ahead draft preservation is missing');
    check(learn.includes("const live=$('.v62-study',h)")&&learn.includes("if(live&&$('#v62-field',live))"),'live Study Ahead idempotent mount is missing');
    check(tools.includes('Assignment Coach')&&tools.includes('Prioritise all my assignments')&&tools.includes('data-tutor-assignment'),'live AI Tutor Assignment Coach UI is missing');
    check(tools.includes('BEST FOR')&&tools.includes("example:'Biology example:")&&tools.includes("practice:{name:'Practice Testing'")&&tools.includes("elaborate:{name:'Elaborative Interrogation'"),'live Study Methods examples/subject guidance is incomplete');
    check(learn.includes('assignmentContextFor(prompt)')&&learn.includes("tutorMode,assignmentContext:assignment.rows")&&learn.includes('Our systems are still thinking a bit about this request'),'live Tutor does not attach Assignment context');
    check(langRes.r.ok&&lang.includes('Exercise accuracy')&&lang.includes('adaptive=accuracy==null'),'live Language Learner adaptation is missing');
    check(quizRes.r.ok&&quiz.includes("20261007-language-choice-v4")&&quiz.includes('scholark:language-choice'),'live Language Learner choice telemetry is stale');
    check(nextRes.r.ok&&next.includes("20260918-language-next-v2")&&!next.includes('MutationObserver'),'live next-lesson compatibility helper is stale or observer-heavy');
    check(lang.includes('async function nextLesson()')&&lang.includes('id="v93-next"')&&lang.includes("nextButton.onclick=nextLesson")&&lang.includes("source.result?.nextStep"),'live Language Learner next lesson button is not functional');
    check(schoolFinderRes.r.ok&&school.includes('<option value="kindergarten">Kleuterschool / Kleuteronderwijs')&&school.includes('<option value="mbo">MBO · NATIN, IMEAO, Kweekschool'), 'Suriname school options are incomplete');
    check(countryRes.r.ok&&country.includes("kindergarten:{title:'Kleuterschool / Kleuteronderwijs'")&&country.includes("wo:{title:'WO / Universiteit'"),'Suriname country-aware track definitions are incomplete');
    check(learn.includes("window.__SCHOLARK_COUNTRY__?.surinameTracks?.[track]"),'AI learning context is missing exact Suriname track');
    results.push(`live:expanded_learning_workflows ${toolsRes.r.status}/${examRes.r.status}/${reviewRes.r.status}/${studyRes.r.status}/${learnRes.r.status}/${langRes.r.status}/${quizRes.r.status}/${nextRes.r.status}/${schoolFinderRes.r.status}`);
  }catch(e){failures.push(`live:expanded_learning_workflows threw ${e?.message||e}`)}
  try{
    const [powerRes,shellRes,runtimeRes,prepaintRes]=await Promise.all([
      request('/scholark-v106-workspace-power-tools.js?smoke='+bust,{},30000),
      request('/scholark-v51-workspace-shell.js?smoke='+bust,{},30000),
      request('/scholark-runtime-loader.js?smoke='+bust,{},30000),
      request('/',{},30000)
    ]);
    const power=String(powerRes.data?.raw||''),shell=String(shellRes.data?.raw||''),runtime=String(runtimeRes.data?.raw||''),home=String(prepaintRes.data?.raw||'');
    check(powerRes.r.ok&&power.includes("version:'20260921-r176'"),'live workspace power tools are missing/stale');
    check(power.includes("FOCUS_KEY='scholark_v106_focus'")&&power.includes('setInterval(syncFocusView,1000)')&&power.includes('clearInterval(focusTicker)'),'live Focus Sessions lifecycle is incomplete');
    check(power.includes('scheduleCard(card,rating)')&&power.includes("rating==='again'")&&power.includes("rating==='easy'"),'live Flashcards spaced scheduling is incomplete');
    check(power.includes('Break into Planner')&&power.includes('What should I do next?')&&power.includes("id='assignment-'"),'live Assignments integration is incomplete');
    check(shellRes.r.ok&&shell.includes("['focus','◷','Focus Sessions']")&&shell.includes("['flashcards','▤','Flashcards']")&&shell.includes("['assignments','✓','Assignments']"),'live workspace navigation lacks new tools');
    const dashboardTools=(shell.match(/const DASHBOARD_TOOLS=\[([\s\S]*?)\n  \];/)||[])[1]||'';
    check(dashboardTools.includes("['focus','◷','Focus Sessions'")&&dashboardTools.includes("['flashcards','▤','Flashcards'")&&dashboardTools.includes("['assignments','✓','Assignments'")&&shell.includes('DASHBOARD_TOOLS.map(([id,ic,title,desc])=>card('),'live Dashboard lacks canonical power-tool cards');
    check(runtimeRes.r.ok&&runtime.includes("focus:['scholark-v106-workspace-power-tools.js']")&&runtime.includes("assignments:['scholark-v106-workspace-power-tools.js']"),'live runtime is not lazy-routing power tools');
    check(prepaintRes.r.ok&&home.includes("h==='credit-store'?'credit-store':'workspace'")&&home.includes("if(r==='workspace')")&&home.includes("document.querySelectorAll('#v51-main').length===1")&&home.includes('data-workspace-layout=')&&home.includes("cssReady('scholaverum-workspace-style')"),'live prepaint is not waiting for the canonical Workspace surface');
    check(power.includes('data-v106-user="1"'),'live power tools are not marking user content for localization isolation');
    results.push(`live:workspace_power_tools ${powerRes.r.status}/${shellRes.r.status}/${runtimeRes.r.status}/${prepaintRes.r.status}`);
  }catch(e){failures.push(`live:workspace_power_tools threw ${e?.message||e}`)}
  const acceptedProvider=d=>check(['gemini','pollinations'].includes(d.provider),`unexpected live AI provider ${d.provider}`);
  if(liveAuthToken){
    async function liveLearning(body,label,validator){
      const requestId='smoke-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,10);
      try{
        const {r,data}=await request('/api/learning/generate',{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+liveAuthToken,'x-scholark-request-id':requestId},body:JSON.stringify(body)},180000);
        check(r.ok,`${label} HTTP ${r.status}: ${data?.error||''}`);check(data?.ok===true,`${label} did not report ok=true`);
        if(r.ok&&data?.ok===true){check(data?.usage?.billingMode==='server',`${label} was not server-credit protected`);validator?.(data)}
        results.push(`${label} ${r.status}`);
      }catch(e){failures.push(`${label} threw ${e?.message||e}`)}
    }
    await liveLearning({mode:'tutor',prompt:'Explain photosynthesis in one concise paragraph.',level:'student',language:'English'},'live:tutor',d=>{acceptedProvider(d);check(d.result&&typeof d.result.answer==='string'&&d.result.answer.length>20,'live:tutor returned no lesson')});
    await liveLearning({mode:'language_learning',prompt:'Teach beginner greetings.',targetLanguage:'Spanish',nativeLanguage:'English',proficiency:'A1',learningGoal:'conversation',language:'English'},'live:language_learning',d=>{acceptedProvider(d);check(Array.isArray(d.result?.exercises)&&d.result.exercises.length>0,'live:language_learning returned no exercises')});
  }else{
    try{
      const {r,data}=await request('/api/learning/generate',{method:'POST',headers:{'content-type':'application/json','x-scholark-request-id':'smoke-noauth-0001'},body:JSON.stringify({mode:'tutor',prompt:'Auth check',level:'student',language:'English'})},30000);
      check(r.status===401&&data?.code==='AUTH_REQUIRED',`Live learning API did not require account authentication: HTTP ${r.status}`);
      results.push(`live:learning-auth ${r.status}`);
    }catch(e){failures.push('live learning auth check threw '+(e?.message||e))}
  }
  await post('/api/studio/generate',{mode:'presentation',prompt:'Create a two-slide mini presentation about effective study habits.',count:2,language:'English'},'live:studio_presentation',d=>{
    acceptedProvider(d);check(Array.isArray(d.artifact?.sections)&&d.artifact.sections.length>=2,'live:studio_presentation returned too few slides');
  },220000);
}

console.log('\nSCHOLARK SMOKE RESULTS');
for(const line of results)console.log(' ✓',line);
if(failures.length){
  console.error('\nSCHOLARK SMOKE FAILED');
  for(const f of failures)console.error(' -',f);
  process.exit(1);
}
console.log(`\nSCHOLARK SMOKE PASS · ${results.length} checks`);
