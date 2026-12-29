(() => {
  if(window.__SCHOLARK_V50_SCHOOL_FINDER__)return;
  window.__SCHOLARK_V50_SCHOOL_FINDER__=true;
  const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  let root=null,currentPos=null,renderedItems=[],renderOpts=null,visibleLimit=0,compareOpen=false,searchEpoch=0,searchController=null,schoolI18nTimer=0;
  let locationRequestEpoch=0,locationRequestPending=false;
  const PAGE_SIZE=80;
  const SAVED_KEY='scholark_saved_schools_v1';
  const savedIds=new Set((()=>{try{return JSON.parse(localStorage.getItem(SAVED_KEY)||'[]')}catch{return[]}})());
  const compareIds=new Set();
  const schoolId=x=>String(x?.name||'').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
  const persistSaved=()=>{try{localStorage.setItem(SAVED_KEY,JSON.stringify([...savedIds]))}catch{}};
  const isVerified=x=>!!(x?.official||x?.verifiedCurrent||x?.verifiedPublic||x?.db||/official|offici[eë]le|nuffic|minowc|verified|geverifieerd|school website/i.test(String(x?.source||'')));
  function schoolType(x){
    const hay=[x?.description,x?.tags?.denomination,x?.tags?.operator,x?.source].filter(Boolean).join(' ').toLowerCase();
    if(/international/.test(hay))return'international';
    if(/particulier|private/.test(hay))return'private';
    if(/openbaar|\bos\b|public/.test(hay))return'public';
    if(/rk|ebg|sanatan|hindoe|bijzonder|relig/.test(hay))return'special';
    return'other';
  }
  const STUDY_FIELD_LEVELS=new Set(['havo','vwo','mbo','hbo','wo','upper_secondary','vocational','higher','adult']);
  const cloud=()=>window.__SCHOLARK_V72_CLOUD__;
  function syncStudyField(){
    const level=$('#v50-level')?.value||'all',study=$('#v50-study'),controls=document.querySelector('#v50-school .v50-controls');
    if(!study||!controls)return false;
    const visible=STUDY_FIELD_LEVELS.has(level);
    study.hidden=!visible;study.disabled=!visible;study.setAttribute('aria-hidden',visible?'false':'true');
    controls.classList.toggle('v50-has-study',visible);
    return visible;
  }

  const css=document.createElement('style');css.id='scholark-v50-school-style';css.textContent=`
    #v50-school{position:fixed;inset:0;z-index:2147483647;background:#f4f3ef;display:none;padding:28px;overflow-y:auto;overflow-x:hidden;overscroll-behavior:contain;scrollbar-gutter:stable;scroll-behavior:smooth;-webkit-overflow-scrolling:touch;font-family:Inter,system-ui,sans-serif;box-sizing:border-box}#v50-school.open{display:block}.v50-box{width:min(1450px,100%);min-height:calc(100vh - 56px);margin:0 auto;background:#fff;color:#17191f;border-radius:28px;box-shadow:0 22px 70px rgba(31,27,63,.07);padding:28px;box-sizing:border-box}.v50-head{display:flex;align-items:flex-start;justify-content:space-between;gap:20px}.v50-head small{font:950 8px Inter;letter-spacing:.15em;color:#6d5dfc}.v50-head h2{font:950 clamp(34px,5vw,55px)/.96 Inter;margin:7px 0 9px;letter-spacing:-.05em}.v50-head p{font:600 11px/1.55 Inter;color:#706c77;max-width:850px;margin:0}.v50-x{display:none}.v50-controls{display:grid;grid-template-columns:1fr 1fr 1fr 210px 180px;gap:8px;margin:22px 0 8px}.v50-controls:not(.v50-has-study){grid-template-columns:1fr 1fr 1fr 210px}.v50-controls2{display:grid;grid-template-columns:1fr 180px 190px auto;gap:8px;margin-bottom:10px}.v50-controls input,.v50-controls select,.v50-controls2 input,.v50-controls2 select{border:1px solid rgba(23,25,31,.12);background:#fafafa;border-radius:13px;padding:12px 13px;font:700 10.5px Inter;outline:0;box-sizing:border-box;width:100%}.v50-controls2 button,.v50-search{border:0;border-radius:13px;background:#17191f;color:#fff;padding:12px 15px;font:900 9px Inter;cursor:pointer;white-space:nowrap}.v50-controls2 button.secondary{background:#eceaf4;color:#312b3c}.v50-search span{color:#c9ff6a}.v50-location{font:700 9px/1.45 Inter;color:#777;margin:6px 0 12px}.v50-info{padding:11px 12px;border-radius:13px;background:#ece9ff;color:#51486f;font:650 9px/1.45 Inter;margin-bottom:13px}.v50-toolbar{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:12px 0 8px;flex-wrap:wrap}.v50-toolbar strong{font:900 10px Inter}.v50-toolbar-actions{display:flex;gap:7px;flex-wrap:wrap}.v50-toolbar-actions button{border:1px solid rgba(23,25,31,.1);background:#fff;border-radius:10px;padding:8px 10px;font:850 8px Inter;cursor:pointer}.v50-toolbar-actions button.active{background:#17191f;color:#fff}.v50-compare-panel{display:none;margin:10px 0 12px;padding:14px;border-radius:16px;background:#f8f7fb;border:1px solid rgba(23,25,31,.08)}.v50-compare-panel.open{display:block}.v50-compare-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:8px}.v50-compare-card{background:#fff;border:1px solid rgba(23,25,31,.08);border-radius:13px;padding:11px}.v50-compare-card h4{margin:0 0 6px;font:900 11px Inter}.v50-compare-card p{margin:3px 0;font:650 8.5px/1.45 Inter;color:#666}.v50-metric{display:inline-flex;margin-top:7px;padding:6px 8px;border-radius:999px;background:#eaf7ee;color:#215b35;font:900 8px Inter}.v50-verified{background:#e8f0ff;color:#234f99}.v50-saved{background:#fff5cf;color:#6f5700}.v50-results{display:grid;gap:9px}.v50-row{background:#fff;border:1px solid rgba(23,25,31,.09);border-radius:17px;padding:14px;display:grid;grid-template-columns:1fr auto;gap:14px;box-shadow:0 8px 24px rgba(31,27,63,.025)}.v50-row h3{font:900 14px/1.2 Inter;margin:0 0 5px}.v50-row p{font:600 9.5px/1.45 Inter;color:#6e6974;margin:3px 0}.v50-rank{display:flex;gap:7px;align-items:center;flex-wrap:wrap;margin-top:8px}.v50-score{font:950 9px Inter;padding:6px 8px;border-radius:999px;background:#17191f;color:#c9ff6a}.v50-grade{font:900 8px Inter;padding:6px 8px;border-radius:999px;background:#eef0f4;color:#4d4855}.v50-tags{display:flex;gap:5px;flex-wrap:wrap;margin-top:8px}.v50-tag{padding:5px 7px;border-radius:999px;background:#f0edff;color:#5748d6;font:850 7.5px Inter}.v50-tag.near{background:#efffcf;color:#405e0e}.v50-links{display:grid;gap:6px;min-width:135px;align-content:start}.v50-links a,.v50-links button{padding:8px 9px;border:0;border-radius:10px;text-decoration:none;text-align:center;background:#17191f;color:#fff;font:850 8px Inter;cursor:pointer}.v50-links a.alt,.v50-links button.alt{background:#eeecf4;color:#332e3a}.v50-review{grid-column:1/-1;margin-top:2px;padding:12px;border-radius:13px;background:#f8f7fb;border:1px solid rgba(23,25,31,.08);font:650 9px/1.5 Inter;color:#55505d}.v50-review b{font-weight:900;color:#2e2934}.v50-review ul{margin:7px 0 0;padding-left:18px}.v50-review-sources{display:flex;gap:6px;flex-wrap:wrap;margin-top:9px}.v50-review-sources a{padding:5px 7px;border-radius:8px;background:#eeecff;color:#5144c7;text-decoration:none;font:850 7.5px Inter}.v50-more{width:100%;border:1px solid rgba(23,25,31,.1);background:#fff;border-radius:14px;padding:12px;font:900 9px Inter;cursor:pointer}.v50-state{padding:18px;border-radius:15px;background:#fafafa;color:#666;font:750 10px/1.5 Inter}.v50-state.err{background:#fff0ed;color:#7a332b}@media(max-width:950px){.v50-controls,.v50-controls:not(.v50-has-study),.v50-controls2{grid-template-columns:repeat(2,minmax(0,1fr))}.v50-row{grid-template-columns:1fr}}@media(max-width:620px){#v50-school{padding:12px}.v50-box{padding:17px;border-radius:20px}.v50-controls,.v50-controls:not(.v50-has-study),.v50-controls2{grid-template-columns:minmax(0,1fr)}.v50-links{grid-template-columns:1fr 1fr}}
  `;document.head.appendChild(css);
  const savedStyle=document.createElement('style');savedStyle.id='v50-saved-management-style';savedStyle.textContent=".v50-saved-panel{margin:14px 0;padding:15px;border:1px solid rgba(30,38,48,.12);background:#fff;border-radius:17px;display:grid;gap:10px}.v50-saved-panel[hidden]{display:none!important}.v50-saved-header,.v50-saved-item{display:flex;align-items:center;justify-content:space-between;gap:12px}.v50-saved-item{padding:9px 0;border-top:1px solid rgba(30,38,48,.08)}.v50-saved-item span{overflow-wrap:anywhere}.v50-saved-panel button,.v50-clear-saved{border:1px solid #ddd;border-radius:9px;background:#f4f4f1;color:#24252a;font-weight:800;padding:9px 12px;cursor:pointer}.v50-saved-panel button:hover,.v50-clear-saved:hover{background:#e7f4cf}.v50-clear-saved:disabled{opacity:.45;cursor:not-allowed}";document.head.appendChild(savedStyle);

  const rad=x=>x*Math.PI/180;function dist(a,b,c,d){const R=6371,p=rad(c-a),q=rad(d-b),z=Math.sin(p/2)**2+Math.cos(rad(a))*Math.cos(rad(c))*Math.sin(q/2)**2;return 2*R*Math.asin(Math.sqrt(z));}
  async function json(url,ms=12000){const c=new AbortController(),t=setTimeout(()=>c.abort(),ms);try{const r=await fetch(url,{signal:c.signal,headers:{Accept:'application/json'}});if(!r.ok)throw new Error('HTTP '+r.status);return await r.json()}finally{clearTimeout(t)}}
  async function postJson(url,body,ms=12000){const c=new AbortController(),t=setTimeout(()=>c.abort(),ms);try{const r=await fetch(url,{method:'POST',signal:c.signal,headers:{Accept:'application/json','content-type':'application/json'},body:JSON.stringify(body||{})});const d=await r.json().catch(()=>null);if(!r.ok)throw new Error(d?.error||('HTTP '+r.status));return d}finally{clearTimeout(t)}}
  function geo(){
    return new Promise((res,rej)=>{
      let timer;
      const fail=e=>{clearTimeout(timer);rej(e)},success=p=>{clearTimeout(timer);res({lat:p.coords.latitude,lon:p.coords.longitude,accuracy:p.coords.accuracy})};
      // Some mobile permission prompts can outlive the browser's own GPS timeout.
      // Manual search is never blocked indefinitely by a stalled prompt.
      timer=setTimeout(()=>fail(new Error('Location request timed out')),13000);
      try{if(navigator.geolocation)navigator.geolocation.getCurrentPosition(success,fail,{enableHighAccuracy:true,timeout:12000,maximumAge:180000});else fail(new Error('No geolocation'))}catch(e){fail(e)}
    })
  }
  async function reverse(pos){
    try{
      const d=await postJson('/api/schools/location',{lat:pos.lat,lon:pos.lon},9000);
      if(d?.ok)return{display_name:d.display||'',address:{country:d.country||'',country_code:String(d.countryCode||'').toLowerCase(),city:d.city||''}};
    }catch(e){console.warn('[SCHOLARK] server location resolver fallback:',String(e?.message||e))}
    const u=`https://nominatim.openstreetmap.org/reverse?format=jsonv2&addressdetails=1&lat=${pos.lat}&lon=${pos.lon}`;return json(u,9000)
  }
  async function geocode(country,city){
    const q=[city,country].filter(Boolean).join(', ');
    try{
      const u='https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=1&q='+encodeURIComponent(q),d=await json(u,9000);
      if(d?.[0])return{lat:+d[0].lat,lon:+d[0].lon,country:d[0].address?.country||country,countryCode:(d[0].address?.country_code||'').toUpperCase(),display:d[0].display_name||q};
    }catch{}
    const p=await json('https://photon.komoot.io/api/?limit=1&q='+encodeURIComponent(q),9000),f=p?.features?.[0],props=f?.properties||{},coords=f?.geometry?.coordinates||[];
    if(!f||!Number.isFinite(Number(coords[1]))||!Number.isFinite(Number(coords[0])))throw new Error('Place not found');
    return{lat:Number(coords[1]),lon:Number(coords[0]),country:props.country||country,countryCode:String(props.countrycode||props.countryCode||'').toUpperCase(),display:[props.name||props.city,props.state,props.country].filter(Boolean).join(', ')||q};
  }
  async function dbSchools(country,city,level,study,pos){
    const req=cloud()?.publicRequest;if(!req)return[];
    try{
      const r=await req('/rest/v1/rpc/search_schools',{method:'POST',body:JSON.stringify({p_country:country,p_city:city||null,p_level:level||'all',p_study:study||null,p_limit:1000})});
      const rows=await r.json().catch(()=>[]);if(!r.ok||!Array.isArray(rows))return[];
      return rows.map(s=>{
        const lat=Number(s.latitude),lon=Number(s.longitude),has=Number.isFinite(lat)&&Number.isFinite(lon);
        const programmes=Array.isArray(s.programs)?s.programs.slice(0,4):[];
        const tuition=s.tuition_min!=null?(String(s.tuition_currency||'')+' '+Number(s.tuition_min).toLocaleString()+(s.tuition_max!=null?'–'+Number(s.tuition_max).toLocaleString():'')):'';
        return{name:s.name||'Education institution',description:[s.institution_type,s.address,s.city,programmes.length?'Programs: '+programmes.join(', '):'',tuition?'Tuition: '+tuition:''].filter(Boolean).join(' · '),lat:has?lat:null,lon:has?lon:null,distance:has&&pos?dist(pos.lat,pos.lon,lat,lon):null,website:s.website||'',source:s.source_name||'SCHOLARK school database',tags:{name:s.name,amenity:s.institution_type||'school',programs:programmes.join(' '),study_types:(s.study_types||[]).join(' ')},level:(s.institution_type||'school').toLowerCase(),db:true,verifiedAt:s.verified_at||null,requirements:s.entry_requirements||{},scholarships:s.scholarships||[]}
      });
    }catch{return[]}
  }

  function levelOf(t){
    const a=String(t.amenity||'').toLowerCase(),i=String(t['isced:level']||t.isced||'').toLowerCase();
    const n=[t.name,t['name:en'],t.operator,t.education,t.description,t['school:level'],t.grades,t.education_level].filter(Boolean).join(' ').toLowerCase();
    if(a==='kindergarten'||/[0]/.test(i)||/preschool|pre-school|nursery|kindergarten|kleuterschool|kleuteronderwijs|maternelle|infantil|przedszkole|anaokulu|детск(ий|ого) сад|幼儿园|幼稚園|保育園|유치원|روضة|बालवाड़ी|mầm non|taman kanak|อนุบาล/.test(n))return'kindergarten';
    if(/[1]/.test(i)||/primary|elementary|basisschool|lagere school|\bglo\b|grundschule|école primaire|primaria|szkoła podstawowa|ilkokul|начальн(ая|ої) школ|小学|小学校|초등학교|ابتدائ|प्राथमिक|tiểu học|sekolah dasar|\bsd\b|ประถม/.test(n))return'primary';
    if(/\badekus\b|anton de kom|university|universiteit|université|universität|universidad|università|uniwersytet|üniversite|университет|університет|大学|대학교|جامعة|विश्वविद्यालय|đại học|universitas|มหาวิทยาลัย/.test(n)||a==='university')return'wo';
    if(/\bhbo\b|hogeschool|university of applied sciences/.test(n))return'hbo';
    if(/\bnatin\b|\bimeao\b|kweekschool|\bmbo\b/.test(n))return'mbo';
    if(/\bvwo\b|atheneum|gymnasium/.test(n))return'vwo';
    if(/\bhavo\b/.test(n))return'havo';
    if(/\bmulo\b/.test(n))return'mulo';
    if(/\blbo\b/.test(n))return'lbo';
    if(a==='college'||/college|polytechnic|cao đẳng|전문대/.test(n))return /technical|vocational|trade|beroeps|technisch|technikum|meslek|职业|専門学校|مهني|तकनीकी|\bsmk\b/.test(n)?'vocational':'higher';
    if(a==='language_school'||/adult education|continuing education|training centre|training center|volwassenenonderwijs/.test(n))return'adult';
    if(/technical|vocational|trade school|beroeps|technisch|formación profesional|formation professionnelle|technikum|meslek|техникум|职业|専門学校|مهني|तकनीकी|\bsmk\b|อาชีว/.test(n))return'vocational';
    if(/[34]/.test(i)||/upper secondary|senior secondary|high school|sixth form|lycée|bachiller|liceum|lise\b|高中|高等学校|高校|고등학교|ثانو|उच्च माध्यमिक|trung học phổ thông|\bsma\b|มัธยมปลาย/.test(n))return'upper_secondary';
    if(/[2]/.test(i)||/secondary|middle school|junior high|collège|ortaokul|gimnazjum|初中|中学校|중학교|إعداد|متوسط|माध्यमिक|trung học cơ sở|\bsmp\b|มัธยมต้น/.test(n))return'secondary';
    if(a==='school')return'school';return'other';
  }
  const levelLabel={all:'All levels',kindergarten:'Kleuterschool / Kleuteronderwijs',primary:'Lagere school / Basisschool',mulo:'MULO',lbo:'LBO',havo:'HAVO',vwo:'VWO',mbo:'MBO',hbo:'HBO',wo:'WO / Universiteit',secondary:'Secondary school',upper_secondary:'Upper secondary',vocational:'Vocational / technical',higher:'College / university',adult:'Adult / professional',school:'School',other:'Education'};
  const UI_COPY={
    nl:{excellent:'Zeer sterke match',veryGood:'Sterke match',good:'Goede match',fair:'Redelijke match',low:'Beperkte match',verified:'Geverifieerde bron',save:'Bewaar',saved:'Bewaard',compare:'Vergelijk',remove:'Verwijder',source:'Bron',performance:'Prestatiegegeven',compareTitle:'Schoolvergelijking',noCompare:'Selecteer 2–4 scholen om ze naast elkaar te vergelijken.'},
    en:{excellent:'Excellent match',veryGood:'Very good match',good:'Good match',fair:'Fair match',low:'Limited match',verified:'Verified source',save:'Save',saved:'Saved',compare:'Compare',remove:'Remove',source:'Source',performance:'Performance data',compareTitle:'School comparison',noCompare:'Select 2–4 schools to compare them side by side.'},
    es:{excellent:'Coincidencia excelente',veryGood:'Coincidencia muy buena',good:'Buena coincidencia',fair:'Coincidencia razonable',low:'Coincidencia limitada',verified:'Fuente verificada',save:'Guardar',saved:'Guardado',compare:'Comparar',remove:'Quitar',source:'Fuente',performance:'Dato de rendimiento',compareTitle:'Comparación de escuelas',noCompare:'Selecciona 2–4 escuelas para compararlas.'},
    fr:{excellent:'Excellente correspondance',veryGood:'Très bonne correspondance',good:'Bonne correspondance',fair:'Correspondance correcte',low:'Correspondance limitée',verified:'Source vérifiée',save:'Enregistrer',saved:'Enregistrée',compare:'Comparer',remove:'Retirer',source:'Source',performance:'Donnée de performance',compareTitle:'Comparaison des écoles',noCompare:'Sélectionnez 2 à 4 écoles pour les comparer.'},
    de:{excellent:'Sehr starke Übereinstimmung',veryGood:'Starke Übereinstimmung',good:'Gute Übereinstimmung',fair:'Ordentliche Übereinstimmung',low:'Begrenzte Übereinstimmung',verified:'Verifizierte Quelle',save:'Speichern',saved:'Gespeichert',compare:'Vergleichen',remove:'Entfernen',source:'Quelle',performance:'Leistungsdaten',compareTitle:'Schulvergleich',noCompare:'Wählen Sie 2–4 Schulen zum Vergleich aus.'},
    pt:{excellent:'Correspondência excelente',veryGood:'Correspondência muito boa',good:'Boa correspondência',fair:'Correspondência razoável',low:'Correspondência limitada',verified:'Fonte verificada',save:'Salvar',saved:'Salvo',compare:'Comparar',remove:'Remover',source:'Fonte',performance:'Dado de desempenho',compareTitle:'Comparação de escolas',noCompare:'Selecione 2–4 escolas para comparar.'},
    it:{excellent:'Corrispondenza eccellente',veryGood:'Corrispondenza molto buona',good:'Buona corrispondenza',fair:'Corrispondenza discreta',low:'Corrispondenza limitata',verified:'Fonte verificata',save:'Salva',saved:'Salvata',compare:'Confronta',remove:'Rimuovi',source:'Fonte',performance:'Dato di rendimento',compareTitle:'Confronto scuole',noCompare:'Seleziona 2–4 scuole per confrontarle.'}
  };
  const ui=()=>UI_COPY[localStorage.getItem('scholark_ui_language')||'nl']||UI_COPY.nl;
  function levelMatch(found,wanted){if(wanted==='all')return 1;if(found===wanted)return 1;if(found==='school'&&['kindergarten','primary','mulo','lbo','havo','vwo','mbo','secondary'].includes(wanted))return .5;if(['hbo','wo'].includes(found)&&wanted==='higher')return .9;if(found==='higher'&&['hbo','wo'].includes(wanted))return .3;if(found==='mbo'&&wanted==='vocational')return .9;if(found==='vocational'&&wanted==='mbo')return .5;return .08}
  function words(s){return String(s||'').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(x=>x.length>2)}
  function nameMatch(x,q){
    const terms=words(q);if(!terms.length)return true;
    const hay=[x?.name,x?.description,x?.tags?.aliases,x?.tags?.operator].filter(Boolean).join(' ').toLowerCase();
    return terms.every(term=>hay.includes(term));
  }

  const OVERPASS_EPS=['https://overpass.kumi.systems/api/interpreter?data=','https://overpass-api.de/api/interpreter?data=','https://overpass.nchc.org.tw/api/interpreter?data='];
  async function overpassQuery(q,ms=20000){
    let d=null;for(const e of OVERPASS_EPS){try{d=await json(e+encodeURIComponent(q),ms);if(d?.elements?.length)break}catch{}}return d?.elements||[];
  }
  async function overpass(pos,radius,countryCode='',countryName='',includeNearbyCountries=false){
    const km=Math.max(1,Math.min(250,Number(radius)||25)),iso=String(countryCode||'').toUpperCase().replace(/[^A-Z]/g,'').slice(0,2),name=String(countryName||'').replace(/["\\]/g,'');
    const scope=includeNearbyCountries?'':iso?`area["ISO3166-1"="${iso}"]["admin_level"="2"]->.country;`:name?`area["name"="${name}"]["boundary"="administrative"]["admin_level"="2"]->.country;`:'';
    const around=`(around:${km*1000},${pos.lat},${pos.lon})`,area=scope?'(area.country)':'';
    const q=`[out:json][timeout:28];${scope}(node["amenity"~"school|college|university|language_school"]${area}${around};way["amenity"~"school|college|university|language_school"]${area}${around};relation["amenity"~"school|college|university|language_school"]${area}${around};);out center tags 1200;`;
    return overpassQuery(q,22000);
  }
  async function overpassCountry(countryCode='',countryName=''){
    const iso=String(countryCode||'').toUpperCase().replace(/[^A-Z]/g,'').slice(0,2),name=String(countryName||'').replace(/["\\]/g,'');
    if(iso==='SR'){
      const box='1.75,-58.25,6.25,-53.75';
      const q=`[out:json][timeout:35];(node["amenity"~"school|college|university|language_school"](${box});way["amenity"~"school|college|university|language_school"](${box});relation["amenity"~"school|college|university|language_school"](${box});node["building"="school"](${box});way["building"="school"](${box});relation["building"="school"](${box});node["office"="educational_institution"](${box});way["office"="educational_institution"](${box});relation["office"="educational_institution"](${box}););out center tags 1800;`;
      const rows=await overpassQuery(q,22000);if(rows.length)return rows;
    }
    if(iso){
      const q=`[out:json][timeout:35];area["ISO3166-1"="${iso}"]["admin_level"="2"]->.country;(node["amenity"~"school|college|university|language_school"](area.country);way["amenity"~"school|college|university|language_school"](area.country);relation["amenity"~"school|college|university|language_school"](area.country);node["building"="school"](area.country);way["building"="school"](area.country);relation["building"="school"](area.country););out center tags 1800;`;
      const rows=await overpassQuery(q,22000);if(rows.length)return rows;
    }
    if(!name)return[];
    const byName=`[out:json][timeout:30];area["name"="${name}"]["boundary"="administrative"]["admin_level"="2"]->.country;(node["amenity"~"school|college|university|language_school"](area.country);way["amenity"~"school|college|university|language_school"](area.country);relation["amenity"~"school|college|university|language_school"](area.country););out center tags 1800;`;
    return overpassQuery(byName,18000);
  }
  async function wikiGeo(pos,radius){const r=Math.min(10000,Math.max(1000,radius*1000)),u=`https://en.wikipedia.org/w/api.php?action=query&list=geosearch&format=json&origin=*&gslimit=50&gsradius=${r}&gscoord=${pos.lat}%7C${pos.lon}`;try{const j=await json(u,8000);return(j.query?.geosearch||[]).filter(x=>/school|university|college|academy|institute|polytechnic|lyceum|gymnasium/i.test(x.title)).map(x=>({name:x.title,lat:x.lat,lon:x.lon,distance:x.dist!=null?x.dist/1000:null,wiki:'https://en.wikipedia.org/?curid='+x.pageid,source:'Knowledge search',tags:{name:x.title,amenity:'school'}}))}catch{return[]}}

  function fromOsm(e,pos){const t=e.tags||{},lat=e.lat??e.center?.lat,lon=e.lon??e.center?.lon,name=t.name||t['name:en']||t.operator||t.ref||'';if(lat==null||lon==null||!String(name).trim())return null;return{name,description:[t.description,t.operator,t['addr:street'],t['addr:city']||t['addr:town']].filter(Boolean).join(' · '),lat,lon,distance:dist(pos.lat,pos.lon,lat,lon),website:t.website||t['contact:website']||'',phone:t.phone||t['contact:phone']||'',email:t.email||t['contact:email']||'',source:'OpenStreetMap',tags:t,level:levelOf(t)}}
  function merge(...sets){const out=[],seen=new Set();for(const x of sets.flat()){if(!x?.name)continue;const k=x.name.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();if(!k||seen.has(k))continue;seen.add(k);out.push(x)}return out}

  function score(x,opts){
    const lm=levelMatch(x.level||levelOf(x.tags||{}),opts.level);
    const levelScore=lm*55;
    const locationScore=x.distance==null?18:Math.max(0,22-(x.distance/Math.max(5,opts.radius))*22);
    const evidenceScore=(isVerified(x)?8:0)+(x.website?3:0)+(x.phone||x.email?2:0)+(x.description?2:0)+(x.db?2:0);
    const studyWords=words(opts.study),hay=[x.name,x.description,x.tags?.subject,x.tags?.faculty,x.tags?.department,x.tags?.education,x.tags?.operator].filter(Boolean).join(' ').toLowerCase(),studyHits=studyWords.reduce((n,w)=>n+(hay.includes(w)?1:0),0),studyScore=studyWords.length?Math.min(10,(studyHits/studyWords.length)*10):7;
    return Math.max(0,Math.min(100,Math.round(levelScore+locationScore+evidenceScore+studyScore)));
  }
  function grade(s){const t=ui();return s>=88?t.excellent:s>=76?t.veryGood:s>=62?t.good:s>=48?t.fair:t.low}
  function syncCountryContext(value,source='schools',countryCode=''){
    const api=window.__SCHOLARK_COUNTRY__,fromCode=api?.fromCode?.(countryCode),country=String(fromCode||value||'').trim();if(!country)return;
    try{api?.set?.(country,source)}catch{}
    setTimeout(syncStudyField,0);
  }
  function scheduleSchoolLocalization(deep=false){
    const i18n=window.__SCHOLARK_I18N__;if(!root||!i18n)return;
    try{i18n.apply?.(root)}catch{}
    if(!deep)return;
    clearTimeout(schoolI18nTimer);
    schoolI18nTimer=setTimeout(()=>{if(root?.classList.contains('open')&&(localStorage.getItem('scholark_ui_language')||'nl')!=='en')i18n.translateCurrentPage?.(false)},180);
  }
  function markLocationBinding(country,city){
    if(!root)return;root.dataset.locationCountry=String(country||'').trim();root.dataset.locationCity=String(city||'').trim();
  }
  const MANUAL_LOCATION='Your location could not be read. Enter country + city/area manually.';
  function cancelLocationRequest(message=MANUAL_LOCATION){
    if(!locationRequestPending)return;
    locationRequestEpoch++;locationRequestPending=false;
    const btn=$('#v50-location-btn'),loc=$('#v50-location');
    if(btn)btn.disabled=false;
    if(loc)loc.textContent=message;
  }
  function invalidateLocationIfEdited(){
    if(!root)return;
    if(locationRequestPending)cancelLocationRequest('Using your manually entered country and city/area.');
    if(!currentPos)return;
    const country=$('#v50-country')?.value?.trim()||'',city=$('#v50-city')?.value?.trim()||'';
    if(country!==String(root.dataset.locationCountry||'')||city!==String(root.dataset.locationCity||'')){currentPos=null;delete root.dataset.locationCountry;delete root.dataset.locationCity}
  }
  function map(x){return Number.isFinite(x.lat)&&Number.isFinite(x.lon)?`https://www.openstreetmap.org/?mlat=${x.lat}&mlon=${x.lon}#map=15/${x.lat}/${x.lon}`:''}

  function metricMarkup(x){
    const m=x?.metrics;if(!m)return'';
    if(Number.isFinite(Number(m.directPassRate))){
      const year=m.schoolYear?String(m.schoolYear):'';
      return '<span class="v50-metric">'+esc((year?year+' · ':'')+Number(m.directPassRate).toLocaleString(undefined,{maximumFractionDigits:1})+'% direct geslaagd')+'</span>';
    }
    return'';
  }
  function sourceLink(x){
    return x?.sourceUrl&&/^https?:/i.test(String(x.sourceUrl))?'<a class="alt" href="'+esc(x.sourceUrl)+'" target="_blank" rel="noopener">'+esc(ui().source)+' ↗</a>':'';
  }
  function comparePanel(){
    const panel=$('#v50-compare-panel');if(!panel)return;
    const selected=renderedItems.filter(x=>compareIds.has(schoolId(x))).slice(0,4),t=ui();
    panel.classList.toggle('open',compareOpen);
    if(!compareOpen)return;
    panel.innerHTML='<strong>'+esc(t.compareTitle)+'</strong>'+(selected.length<2?'<div class="v50-state">'+esc(t.noCompare)+'</div>':'<div class="v50-compare-grid">'+selected.map(x=>'<div class="v50-compare-card"><h4 data-sch-school-name="1">'+esc(x.name)+'</h4><p><b>'+esc(levelLabel[x.level]||'Education')+'</b></p><p>'+esc(x.description||'')+'</p><p>'+esc(x.source||'')+'</p>'+(isVerified(x)?'<span class="v50-tag v50-verified">'+esc(t.verified)+'</span>':'')+metricMarkup(x)+(x.phone?'<p>'+esc(x.phone)+'</p>':'')+'</div>').join('')+'</div>');
  }
  async function schoolPhoto(x,slot){
    const page=/^https:\/\/en\.wikipedia\.org\/\?curid=(\d+)$/.exec(x.wiki||'')?.[1];
    const geo=Number.isFinite(x.lat)&&Number.isFinite(x.lon);
    if(!page&&!geo)return;
    try{
      const query=new URLSearchParams({action:'query',format:'json',origin:'*',prop:'pageimages',piprop:'thumbnail|name',pilicense:'free',pithumbsize:'560',...(page?{pageids:page}:{generator:'geosearch',ggscoord:x.lat+'|'+x.lon,ggsradius:'450',ggslimit:'20'})});
      const response=await fetch('https://en.wikipedia.org/w/api.php?'+query,{signal:AbortSignal.timeout(6500),credentials:'omit',referrerPolicy:'no-referrer',redirect:'error'});
      if(!response.ok)return;
      const data=await response.json();
      const key=v=>String(v).normalize('NFC').trim().toLowerCase();
      const matches=Object.values(data.query?.pages||{}).filter(r=>page?String(r.pageid)===page:key(r.title)===key(x.name));
      const row=matches.length===1?matches[0]:null,url=row?.thumbnail?.source;
      const filename=String(row?.pageimage||'').trim();
      if(!/\.(?:jpe?g|png|webp|avif)$/i.test(filename)||/logo|crest|seal|coat.of.arms|flag|map\./i.test(filename))return;
      if(typeof url!=='string'||!url.startsWith('https://upload.wikimedia.org/wikipedia/commons/'))return;
      x._photo={url,title:row.pageimage};
    }catch{}finally{if(slot.isConnected)slot.innerHTML=photoMarkup(x)}
  }
  function photoMarkup(x){
    const p=x._photo;
    return p?'<img loading="lazy" referrerpolicy="no-referrer" style="display:block;width:100%;max-width:560px;height:auto;max-height:260px;object-fit:contain;border-radius:14px" src="'+esc(p.url)+'" alt="'+esc(x.name)+'"><a href="https://commons.wikimedia.org/wiki/File:'+encodeURIComponent(p.title)+'" target="_blank" rel="noopener">Wikimedia Commons · photo credits and licence</a>':'<small>No verified photo available</small>';
  }
  function reviewMarkup(x){
    const r=x?._review;if(!r)return '<div class="v50-review">Reviews appear here when available.</div>';
    if(r.loading)return '<div class="v50-review">Looking for school reviews…</div>';
    if(r.error)return '<div class="v50-review"><b>Review check unavailable.</b> '+esc(r.error)+'</div>';
    const findings=(r.findings||[]).slice(0,4),sources=(r.sources||[]).filter(s=>/^https?:/i.test(String(s.url||''))).slice(0,6);
    return '<div class="v50-review"><b>School review sources</b><div>'+esc(r.summary||'No reliable review summary was returned.')+'</div>'+(findings.length?'<ul>'+findings.map(f=>'<li><b>'+esc(f.claim||'Finding')+':</b> '+esc(f.detail||'')+'</li>').join('')+'</ul>':'')+(sources.length?'<div class="v50-review-sources">'+sources.map(s=>'<a href="'+esc(s.url)+'" target="_blank" rel="noopener">'+esc(s.title||s.publisher||'Review source')+' ↗</a>').join('')+'</div>':'')+'<div style="margin-top:7px;color:#817b89">These excerpts come from public websites. Review quality and availability vary by school.</div></div>';
  }
  function paintSavedPanel(){
    const panel=$('#v50-saved-panel');if(!panel)return;
    const list=[...savedIds],names=new Map(renderedItems.map(x=>[schoolId(x),x.name]));
    panel.innerHTML='<div class="v50-saved-header"><strong>Saved schools ('+list.length+')</strong><button type="button" data-v50-close-saved>Close</button></div>'+
      (list.length?list.map(id=>'<div class="v50-saved-item"><span>'+esc(names.get(id)||id)+'</span><button type="button" data-v50-remove-saved="'+esc(id)+'">'+esc(ui().remove||'Remove')+'</button></div>').join(''):'<p>No saved schools yet.</p>');
    panel.querySelector('[data-v50-close-saved]')?.addEventListener('click',()=>{panel.hidden=true});
    panel.querySelectorAll('[data-v50-remove-saved]').forEach(btn=>btn.addEventListener('click',()=>{
      if(!savedIds.delete(btn.dataset.v50RemoveSaved))return;
      persistSaved();paintSavedPanel();if(renderOpts)paintResults();
    }));
    const clear=$('#v50-clear-saved-btn');if(clear)clear.disabled=!list.length;
  }
  function paintResults(){
    const h=$('#v50-results'),items=renderedItems,opts=renderOpts;if(!h||!opts)return;
    const shown=items.slice(0,visibleLimit);
    h.querySelectorAll('[data-school-photo]').forEach(el=>el._schoolObserver?.disconnect());
    h.innerHTML=shown.map((x,i)=>{const d=x.distance!=null?`${x.distance.toFixed(x.distance<10?1:0)} km away`:'',id=schoolId(x),t=ui(),saved=savedIds.has(id),compared=compareIds.has(id);return`<article class="v50-row"><div><h3 data-sch-school-name="1"><span data-sch-rank="1">${i+1}. </span><span data-sch-school-name-text="1">${esc(x.name)}</span></h3><div data-school-photo="${i}">${photoMarkup(x)}</div><p>${esc(x.description||'Education institution')}</p><div class="v50-rank"><span class="v50-score">Match ${x.score}%</span><span class="v50-grade">${grade(x.score)}</span><span class="v50-grade">${esc(levelLabel[x.level]||'Education')}</span>${isVerified(x)?`<span class="v50-tag v50-verified">${esc(t.verified)}</span>`:''}${saved?`<span class="v50-tag v50-saved">${esc(t.saved)}</span>`:''}</div>${metricMarkup(x)}<div class="v50-tags">${d?`<span class="v50-tag near">${esc(d)}</span>`:''}<span class="v50-tag">${esc(x.source)}</span>${opts.countryWide?'<span class="v50-tag">'+esc(opts.country||'Country')+' · country-wide</span>':''}${opts.study?`<span class="v50-tag">study interest optional</span>`:''}</div></div><div class="v50-links">${x.website&&/^https?:/i.test(x.website)?`<a href="${esc(x.website)}" target="_blank" rel="noopener">Official site ↗</a>`:''}${sourceLink(x)}<button class="alt" data-v50-save="${i}">${esc(saved?t.saved:t.save)}</button><button class="alt" data-v50-compare="${i}">${esc(compared?t.remove:t.compare)}</button><button class="alt" data-v50-review="${i}">View reviews</button>${map(x)?`<a class="alt" href="${esc(map(x))}" target="_blank" rel="noopener">Map ↗</a>`:''}${x.wiki?`<a class="alt" href="${esc(x.wiki)}" target="_blank" rel="noopener">About ↗</a>`:''}</div>${reviewMarkup(x)}</article>`}).join('');
    h.querySelectorAll('[data-school-photo]').forEach(slot=>{
      const i=Number(slot.dataset.schoolPhoto),x=shown[i];
      const show=()=>{if(!slot.isConnected||renderedItems[i]!==x)return;
        if(!x._photoChecked){x._photoChecked=true;void schoolPhoto(x,slot).then(()=>{if(renderedItems[i]===x){const live=h.querySelector('[data-school-photo="'+i+'"]');if(live)live.innerHTML=photoMarkup(x)}})}
        if(!x._review)void loadReviews(i);
      };
      if('IntersectionObserver'in window){const observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){observer.disconnect();show()}},{rootMargin:'80px'});observer.observe(slot);slot._schoolObserver=observer}
      else if(i<3)setTimeout(show,0);
    });
    if(visibleLimit<items.length)h.insertAdjacentHTML('beforeend',`<button class="v50-more" id="v50-more">Show ${Math.min(PAGE_SIZE,items.length-visibleLimit)} more schools · ${items.length-visibleLimit} remaining</button>`);
    const cb=$('#v50-compare-btn');if(cb){cb.textContent=(ui().compare+' ('+compareIds.size+')');cb.classList.toggle('active',compareOpen)}
    comparePanel();if($('#v50-saved-panel')&&!$('#v50-saved-panel').hidden)paintSavedPanel();scheduleSchoolLocalization(true);
  }
  function render(items,opts){
    const h=$('#v50-results');
    items=(items||[]).filter(x=>(!opts.type||opts.type==='all'||schoolType(x)===opts.type)&&(!opts.verifiedOnly||isVerified(x)));
    if(!items.length){renderedItems=[];renderOpts=opts;h.innerHTML='<div class="v50-state err">No schools matched these filters. Try All types, turn off Verified only, or widen the search.</div>';$('#v50-count').textContent='0 schools';comparePanel();return}
    items.forEach(x=>x.score=score(x,opts));
    if(opts.sort==='distance')items.sort((a,b)=>(a.distance??9999)-(b.distance??9999)||b.score-a.score);
    else if(opts.sort==='name')items.sort((a,b)=>String(a.name||'').localeCompare(String(b.name||'')));
    else items.sort((a,b)=>b.score-a.score||String(a.name||'').localeCompare(String(b.name||'')));
    renderedItems=items;renderOpts=opts;visibleLimit=Math.min(PAGE_SIZE,items.length);
    const sortLabel=opts.sort==='distance'?'nearest first':opts.sort==='name'?'A–Z':'best match first';
    $('#v50-count').textContent=`${items.length} schools · ${opts.countryWide?'country-wide '+(opts.country||'')+' · ':''}${sortLabel}`;
    paintResults();
  }
  async function loadReviews(index){
    const x=renderedItems[index];if(!x||x._review?.loading)return;
    if(x._review&&!x._review.error){
      const panel=$('#v50-results')?.querySelector('[data-school-photo="'+index+'"]')?.closest('article')?.querySelector('.v50-review');
      panel?.scrollIntoView({block:'nearest'});return;
    }
    const update=()=>{if(renderedItems[index]!==x)return;const el=$('#v50-results')?.querySelector('[data-school-photo="'+index+'"]')?.closest('article')?.querySelector('.v50-review');if(el)el.outerHTML=reviewMarkup(x)};
    x._review={loading:true};update();
    try{
      const res=await fetch('/api/schools/reviews',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({name:x.name,country:renderOpts?.country||'',city:renderOpts?.city||''})});
      const data=await res.json().catch(()=>({}));if(!res.ok||!data?.ok)throw new Error(data?.error||'Public review search failed');
      const results=(Array.isArray(data.results)?data.results:[]).filter(r=>r?.snippet&&r.title&&/^https?:\/\//i.test(r.url)).slice(0,4);
      x._review={
        loading:false,
        summary:results.length?'Public excerpts may include general information about the school.':'No matching review excerpts found for this school.',
        findings:results.filter(r=>r.snippet).slice(0,4).map(r=>({claim:r.title||'Public review source',detail:r.snippet})),
        sources:results.filter(r=>/^https?:/i.test(String(r.url||''))).map(r=>({title:r.title||'Review source',url:r.url,publisher:'Public web'}))
      };
    }catch{x._review={loading:false,error:'Try View reviews again in a moment.'}}
    update();
  }

  function build(){
    if(root)return;root=document.createElement('div');root.id='v50-school';root.innerHTML=`<div class="v50-box"><div class="v50-head"><div><small>SCHOLARK · SCHOOLS NEAR ME</small><h2>Find the right schools around you.</h2><p>Find education worldwide, from early childhood and primary school through secondary, vocational, college and university. Country is required; city/area or your location gives the strongest nearby results.</p></div><button class="v50-x">×</button></div>
    <div class="v50-controls"><input id="v50-country" placeholder="Country you are in or going to"><input id="v50-city" placeholder="City / area (recommended)"><input id="v50-name" placeholder="School name (optional)"><select id="v50-level"><option value="all">Alle niveaus</option><optgroup label="Basisonderwijs"><option value="kindergarten">Kleuterschool / Kleuteronderwijs · Leerjaar 1–2 · 4–6 jaar</option><option value="primary">Lagere school / Basisschool · Leerjaar 3–8 · 6–12 jaar</option></optgroup><optgroup label="Voortgezet Onderwijs Junioren (VOJ)"><option value="mulo">MULO · 12–16 jaar</option><option value="lbo">LBO · 12–16 jaar</option></optgroup><optgroup label="Voortgezet Onderwijs Senioren (VOS)"><option value="havo">HAVO · 16–18 jaar</option><option value="vwo">VWO · 16–19 jaar</option><option value="mbo">MBO · NATIN, IMEAO, Kweekschool · 16–20+ jaar</option></optgroup><optgroup label="Hoger Onderwijs"><option value="hbo">HBO · 18/19+ jaar</option><option value="wo">WO / Universiteit · AdeKUS · 19+ jaar</option></optgroup></select><input id="v50-study" placeholder="Study / field (optional)"></div>
    <div class="v50-controls2"><select id="v50-radius"><option value="auto" selected>Auto nearby · 25 → 50 → 100 → 150 → 250 km</option><option value="25">Within 25 km</option><option value="50">Within 50 km</option><option value="100">Within 100 km</option><option value="150">Within 150 km</option><option value="250">Within 250 km</option></select><select id="v50-type"><option value="all">All school types</option><option value="public">Public</option><option value="private">Private</option><option value="special">Special / religious</option><option value="international">International</option></select><select id="v50-sort"><option value="best" selected>Best match first</option><option value="distance">Nearest first</option><option value="name">Name A–Z</option></select><label class="secondary" style="display:flex;align-items:center;justify-content:center;gap:7px"><input type="checkbox" id="v50-verified"> Verified only</label><label class="secondary" style="display:flex;align-items:center;justify-content:center;gap:7px"><input type="checkbox" id="v50-crossborder"> Include nearby countries</label><button class="secondary" id="v50-location-btn">Use my current location</button><button class="v50-search" id="v50-go">Search with <span>SCHOLARK</span></button></div>
    <div class="v50-location" id="v50-location" role="status" aria-live="polite">Enter the country you are in or travelling to. Add a city/area for much better nearby results, or use your real location.</div>
    <div class="v50-info">The SCHOLARK <b>match score measures fit with your search criteria — it is not a school-quality grade or academic ranking</b>. Exact level, location, verified source coverage and optional study relevance influence the score. Country-only searches use a country-wide discovery pass; city/area or current-location searches start at 25 km and expand only when needed, up to 250 km. Nearby searches stay inside the selected country unless you explicitly enable “Include nearby countries”. Where reliable performance data exists, SCHOLARK shows that separately as a factual metric.</div><div class="v50-toolbar"><strong id="v50-count">Ready to search</strong><div class="v50-toolbar-actions"><button id="v50-compare-btn">Compare (0)</button><button id="v50-saved-btn">Saved schools</button><button type="button" id="v50-clear-saved-btn" class="v50-clear-saved">Remove all saved</button></div></div><div class="v50-saved-panel" id="v50-saved-panel" hidden></div><div class="v50-compare-panel" id="v50-compare-panel"></div><div class="v50-results" id="v50-results"></div></div>`;
    document.body.appendChild(root);$('#v50-go').onclick=search;$('#v50-location-btn').onclick=useLocation;$('.v50-x',root).onclick=close;$('#v50-level').addEventListener('change',syncStudyField);
    $('#v50-country').addEventListener('change',e=>{invalidateLocationIfEdited();syncCountryContext(e.target.value,'schools-country')});
    $('#v50-country').addEventListener('input',invalidateLocationIfEdited,{passive:true});$('#v50-city').addEventListener('input',invalidateLocationIfEdited,{passive:true});
    syncStudyField();scheduleSchoolLocalization(false);
    $('#v50-compare-btn').onclick=()=>{compareOpen=!compareOpen;comparePanel();paintResults()};
    $('#v50-saved-btn').onclick=()=>{
      const panel=$('#v50-saved-panel');if(!panel)return;panel.hidden=!panel.hidden;if(!panel.hidden)paintSavedPanel();
    };
    $('#v50-clear-saved-btn').onclick=()=>{
      if(!savedIds.size)return;
      if(!confirm('Remove all '+savedIds.size+' saved schools from this device?'))return;
      savedIds.clear();persistSaved();paintSavedPanel();if(renderOpts)paintResults();
    };
    $('#v50-results').addEventListener('click',e=>{
      const save=e.target.closest?.('[data-v50-save]');if(save){e.preventDefault();const x=renderedItems[+save.dataset.v50Save];if(x){const id=schoolId(x);savedIds.has(id)?savedIds.delete(id):savedIds.add(id);persistSaved();paintResults()}return}
      const compare=e.target.closest?.('[data-v50-compare]');if(compare){e.preventDefault();const x=renderedItems[+compare.dataset.v50Compare];if(x){const id=schoolId(x);if(compareIds.has(id))compareIds.delete(id);else if(compareIds.size<4)compareIds.add(id);compareOpen=true;paintResults()}return}
      const review=e.target.closest?.('[data-v50-review]');if(review){e.preventDefault();return loadReviews(+review.dataset.v50Review)}
      if(e.target.closest?.('#v50-more')){visibleLimit=Math.min(renderedItems.length,visibleLimit+PAGE_SIZE);paintResults()}
    });
  }

  async function useLocation(){
    const loc=$('#v50-location'),btn=$('#v50-location-btn');
    if(!loc||!btn||locationRequestPending)return;
    const epoch=++locationRequestEpoch;
    locationRequestPending=true;btn.disabled=true;loc.textContent='Requesting your current location…';
    const isCurrent=()=>epoch===locationRequestEpoch&&root?.classList.contains('open')&&String(location.hash||'').toLowerCase()==='#schools';
    try{
      const pos=await geo();if(!isCurrent())return;
      const r=await reverse(pos);if(!isCurrent())return;
      const a=r.address||{},country=a.country||'',city=a.city||a.town||a.village||a.suburb||'';
      if(!country)throw new Error('Could not resolve country from location');
      currentPos={...pos,countryCode:String(a.country_code||'').toUpperCase(),country};
      $('#v50-country').value=country;$('#v50-city').value=city;markLocationBinding(country,city);
      syncCountryContext(country,'schools-location',currentPos.countryCode);
      loc.textContent=`Current location ready · accuracy about ${Math.round(currentPos.accuracy||0)} m · ${r.display_name||''}`;
      scheduleSchoolLocalization(false)
    }catch{
      if(isCurrent()){
        currentPos=null;delete root.dataset.locationCountry;delete root.dataset.locationCity;
        loc.textContent=MANUAL_LOCATION;scheduleSchoolLocalization(false)
      }
    }finally{
      if(epoch===locationRequestEpoch){locationRequestPending=false;btn.disabled=false}
    }
  }

  async function search(){
    // Explicit manual search takes precedence over a pending GPS lookup.
    if(locationRequestPending)cancelLocationRequest('Using your manually entered country and city/area.');
    const country=$('#v50-country').value.trim(),city=$('#v50-city').value.trim(),nameQuery=$('#v50-name')?.value.trim()||'',level=$('#v50-level').value,study=STUDY_FIELD_LEVELS.has($('#v50-level').value)?$('#v50-study').value.trim():'',radiusChoice=$('#v50-radius').value,autoRadius=radiusChoice==='auto',radius=autoRadius?25:Math.min(250,Math.max(25,+radiusChoice||25)),includeNearbyCountries=!!$('#v50-crossborder')?.checked,type=$('#v50-type')?.value||'all',verifiedOnly=!!$('#v50-verified')?.checked,sort=$('#v50-sort').value||'best',h=$('#v50-results'),loc=$('#v50-location');
    if(!country){h.innerHTML='<div class="v50-state err">Tell SCHOLARK which country you are in or going to first.</div>';return $('#v50-country').focus()}
    const epoch=++searchEpoch;try{searchController?.abort()}catch{}searchController=new AbortController();
    window.__SCHOLARK_COUNTRY__?.set?.(country,'schools');
    h.innerHTML='<div class="v50-state">Finding schools through SCHOLARK server-side public sources…</div>';
    try{
      const payload={country,city,name:nameQuery,level,radius,autoRadius,includeNearbyCountries,lat:currentPos?.lat,lon:currentPos?.lon,countryCode:currentPos?.countryCode||''};
      const response=await fetch('/api/schools/search',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(payload),signal:searchController.signal});
      const live=await response.json().catch(()=>({}));if(epoch!==searchEpoch)return;
      if(!response.ok||!live?.ok)throw new Error(live?.error||'SCHOLARK school discovery route failed');
      const resolvedCountry=String(live.resolvedCountry||country).trim(),resolvedCode=String(live.center?.countryCode||'').toUpperCase();if(resolvedCountry||resolvedCode)syncCountryContext(resolvedCountry,'schools-search',resolvedCode);
      const pos={lat:Number(live.center?.lat),lon:Number(live.center?.lon)},countryWide=!!live.countryWide;
      const db=await dbSchools(country,countryWide?'':city,level,study,pos).catch(()=>[]);if(epoch!==searchEpoch)return;
      const items=merge(db,Array.isArray(live.schools)?live.schools:[]).filter(x=>x.level!=='early'&&nameMatch(x,nameQuery));
      const effectiveRadius=countryWide?250:Math.min(250,Number(live.radius)||radius);render(items,{country,city,nameQuery,level,study,radius:effectiveRadius,includeNearbyCountries,type,verifiedOnly,sort,countryWide,national:!!live.national});
      const sourceCount=(live.sourceStatus||[]).filter(x=>x.ok).reduce((n,x)=>n+(Number(x.count)||0),0);
      loc.textContent=countryWide
        ? 'Country-wide '+(live.resolvedCountry||country)+' search complete · '+items.length+' named education institutions'+(nameQuery?' matching “'+nameQuery+'”':'')+' · provider: '+(live.provider||'public school sources')+(sourceCount?' · '+sourceCount+' source records scanned':'')
        : 'School search complete around '+(live.center?.display||city||country)+' · '+items.length+' named education institutions'+(nameQuery?' matching “'+nameQuery+'”':'')+' · within '+effectiveRadius+' km.'+(live.autoRadius&&live.expandedRadius?' SCHOLARK expanded the nearby search automatically.':'')+(includeNearbyCountries?' Nearby-country results were allowed.':' Same-country boundary protection stayed on.');
      if(live.degraded)loc.textContent+=' · resilient fallback providers were used.';if(db.length)loc.textContent+=' · '+db.length+' curated SCHOLARK database matches merged.';
    }catch(serverError){
      if(serverError?.name==='AbortError'||epoch!==searchEpoch)return;
      console.warn('[SCHOLARK] server school search failed, trying browser fallback:',serverError);
      let pos=currentPos,countryCode=String(currentPos?.countryCode||'').toUpperCase(),geoResult=null;
      try{
        if(!pos||city){geoResult=await geocode(country,city);pos={lat:geoResult.lat,lon:geoResult.lon,countryCode:geoResult.countryCode};countryCode=geoResult.countryCode}
        if(epoch!==searchEpoch)return;
        const countryWide=!city&&!currentPos;
        let fallbackRadius=radius,raw=[];if(!countryWide&&autoRadius){for(const step of [25,50,100,150,250]){fallbackRadius=step;raw=await overpass(pos,step,countryCode,country,includeNearbyCountries);if(raw.length>=6)break}}else raw=countryWide?await overpassCountry(countryCode||'',country):await overpass(pos,radius,countryCode,country,includeNearbyCountries);const [db,wiki]=await Promise.all([dbSchools(country,countryWide?'':city,level,study,pos),countryWide||!includeNearbyCountries?Promise.resolve([]):wikiGeo(pos,fallbackRadius)]);
        if(epoch!==searchEpoch)return;
        const local=raw.map(e=>fromOsm(e,pos)).filter(Boolean).map(x=>countryWide?{...x,distance:null}:x),wikiItems=wiki.map(x=>({...x,level:'school'})),items=merge(db,local,wikiItems).filter(x=>x.level!=='early'&&nameMatch(x,nameQuery));
        render(items,{country,city,nameQuery,level,study,radius:countryWide?250:fallbackRadius,includeNearbyCountries,type,verifiedOnly,sort,countryWide,national:/^suriname$/i.test(country)&&countryWide});
        loc.textContent=(countryWide?'Country-wide browser fallback':'Nearby browser fallback')+' used · '+items.length+' named education institutions found.';
      }catch(e){
        if(epoch!==searchEpoch)return;
        h.innerHTML='<div class="v50-state err">SCHOLARK could not reach the school data sources right now. The app itself is still responsive; retry this search in a moment.</div>';
        $('#v50-count').textContent='School source unavailable';
        loc.textContent='Server route and browser fallback both failed.';
      }
    }
  }

  function open(){build();paintSavedPanel();root.classList.add('open');root.scrollTop=0;window.__SCHOLARK_COUNTRY__?.apply?.();syncStudyField();scheduleSchoolLocalization(true);history.replaceState(null,'',location.pathname+location.search+'#schools');if(!window.matchMedia?.('(pointer: coarse)').matches)requestAnimationFrame(()=>{if(root?.classList.contains('open')&&String(location.hash||'').toLowerCase()==='#schools')$('#v50-country')?.focus({preventScroll:true})})}
  function close(){cancelLocationRequest();root?.classList.remove('open')}
  function selection(){return {country:$('#v50-country')?.value?.trim()||'',city:$('#v50-city')?.value?.trim()||'',name:$('#v50-name')?.value?.trim()||'',level:$('#v50-level')?.value||'all',study:$('#v50-study')?.value?.trim()||'',results:renderedItems.slice(0,25).map(x=>({name:x.name,description:x.description||'',level:x.level||'',score:x.score||0,website:x.website||''})),compared:renderedItems.filter(x=>compareIds.has(schoolId(x))).slice(0,4).map(x=>({name:x.name,description:x.description||'',level:x.level||'',score:x.score||0,website:x.website||''}))}}
  window.__SCHOLARK_V50_SCHOOLS__={open,close,build,search,useLocation,syncStudyField,selection,studyFieldLevels:[...STUDY_FIELD_LEVELS],version:'20261001-r203',global:true};
  build();
})();