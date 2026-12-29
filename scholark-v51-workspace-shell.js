(() => {
  if (window.__SCHOLARK_V51_WORKSPACE_SHELL__) return;
  window.__SCHOLARK_V51_WORKSPACE_SHELL__ = true;

  const $=(s,r=document)=>r?.querySelector?.(s)||null;
  const qsa=(s,r=document)=>r?.querySelectorAll?[...r.querySelectorAll(s)]:[];
  const text=e=>(e?.textContent||'').replace(/\s+/g,' ').trim();
  const lower=e=>text(e).toLowerCase();
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const tutorDisplayName=()=>{try{const v=String(localStorage.getItem('scholark_tutor_name_v1')||'').replace(/\s+/g,' ').trim().replace(/[<>]/g,'').slice(0,24);return v||'AI Tutor'}catch{return'AI Tutor'}};
  const route=()=>String(location.hash||'').toLowerCase();
  const workspaceRoute=()=>/dashboard|connect|studio|ai|tutor|education|language|planner|focus|flashcards|assignments|reminders|progress|goal|project|files|schools|study|book|presentation|webpage|document|report|graphic|social/.test(route());

  const LEVELS=[
    ['young','🧸','Young learner','Playful foundations, language and number sense'],
    ['primary','📚','Primary school','Math, language, exploration and smart practice'],
    ['secondary','🎒','Secondary school','Mastery, planning, study space and challenging subjects'],
    ['student','🎓','Student','Research, reports, presentations and study planning'],
    ['adult','💼','Adult','Digital skills, work skills and practical help']
  ];
  const SURINAME_LEVELS=[
    ['kindergarten','🧸','Kleuterschool / Kleuteronderwijs','Leerjaar 1–2 · 4–6 jaar','basic','young'],
    ['primary','📚','Lagere school / Basisschool','Leerjaar 3–8 · 6–12 jaar','basic','primary'],
    ['mulo','🎒','MULO','12–16 jaar','voj','secondary'],
    ['lbo','🛠️','LBO','12–16 jaar','voj','secondary'],
    ['havo','🎓','HAVO','16–18 jaar','vos','student'],
    ['vwo','🎓','VWO','16–19 jaar','vos','student'],
    ['mbo','🧰','MBO','NATIN, IMEAO, Kweekschool · 16–20+ jaar','vos','student'],
    ['hbo','🏫','HBO','18/19+ jaar','higher','adult'],
    ['wo','🏛️','WO / Universiteit','AdeKUS · 19+ jaar','higher','adult']
  ];
  const SURINAME_GROUPS=[
    {id:'basic',label:'Basisonderwijs',tone:'green'},
    {id:'voj',label:'VOJ',tone:'dark'},
    {id:'vos',label:'VOS',tone:'green'},
    {id:'higher',label:'Hoger Onderwijs',tone:'dark'}
  ];
  const UNIVERSAL_GROUPS=[
    {id:'basic',label:'Primary Education',tone:'green',levels:['young','primary']},
    {id:'voj',label:'Lower Secondary',tone:'dark',levels:['secondary']},
    {id:'vos',label:'Upper Secondary',tone:'green',levels:['student']},
    {id:'higher',label:'Higher Education',tone:'dark',levels:['adult']}
  ];
  const UNIVERSAL_GROUP_LABELS={
    nl:{basic:'Primair Onderwijs',voj:'Lager Secundair',vos:'Hoger Secundair',higher:'Hoger Onderwijs'},
    en:{basic:'Primary Education',voj:'Lower Secondary',vos:'Upper Secondary',higher:'Higher Education'},
    es:{basic:'Educación Primaria',voj:'Secundaria Inferior',vos:'Secundaria Superior',higher:'Educación Superior'},
    fr:{basic:'Enseignement primaire',voj:'Secondaire inférieur',vos:'Secondaire supérieur',higher:'Enseignement supérieur'},
    de:{basic:'Primarbildung',voj:'Sekundarstufe I',vos:'Sekundarstufe II',higher:'Hochschulbildung'},
    pt:{basic:'Ensino primário',voj:'Ensino secundário inferior',vos:'Ensino secundário superior',higher:'Ensino superior'},
    it:{basic:'Istruzione primaria',voj:'Secondaria inferiore',vos:'Secondaria superiore',higher:'Istruzione superiore'}
  };
  const SURINAME_GROUP_LABELS={
    nl:{basic:'Basisonderwijs',voj:'VOJ',vos:'VOS',higher:'Hoger Onderwijs'},
    en:{basic:'Primary Education',voj:'Lower Secondary (VOJ)',vos:'Upper Secondary (VOS)',higher:'Higher Education'},
    es:{basic:'Educación Primaria',voj:'Secundaria Inferior (VOJ)',vos:'Secundaria Superior (VOS)',higher:'Educación Superior'},
    fr:{basic:'Enseignement primaire',voj:'Secondaire inférieur (VOJ)',vos:'Secondaire supérieur (VOS)',higher:'Enseignement supérieur'},
    de:{basic:'Primarbildung',voj:'Sekundarstufe I (VOJ)',vos:'Sekundarstufe II (VOS)',higher:'Hochschulbildung'},
    pt:{basic:'Ensino primário',voj:'Ensino secundário inferior (VOJ)',vos:'Ensino secundário superior (VOS)',higher:'Ensino superior'},
    it:{basic:'Istruzione primaria',voj:'Secondaria inferiore (VOJ)',vos:'Secondaria superiore (VOS)',higher:'Istruzione superiore'}
  };
  const workspaceUiLang=()=>{const v=localStorage.getItem('scholark_ui_language')||'nl';return SURINAME_GROUP_LABELS[v]?v:'en'};
  const surinameGroupLabel=group=>SURINAME_GROUP_LABELS[workspaceUiLang()]?.[group.id]||group.label;
  const universalGroupLabel=group=>UNIVERSAL_GROUP_LABELS[workspaceUiLang()]?.[group.id]||group.label;
  const countryGroupLabel=group=>window.__SCHOLARK_COUNTRY__?.system?.()?.groups?.[group.id]||universalGroupLabel(group);

  const SURINAME_AI_LEVEL=Object.fromEntries(SURINAME_LEVELS.map(([id,,,,,ai])=>[id,ai]));
  const TOOLS=[
    ['dashboard','⌂','Dashboard'],['ai','✺','ARKI'],['tutor','AI',tutorDisplayName()],['education','◎','Education & Learning'],['language','Aa','Language Learner'],['planner','▦','Planner'],['focus','◷','Focus Sessions'],['flashcards','▤','Flashcards'],['assignments','✓','Assignments'],['reminders','◴','Reminders'],['progress','↗','Progress'],['goal','◉','Goals'],['files','▣','Files & Notes'],['project','▧','My Projects']
  ];
  const PRO=[['schools','⌖','Schools Near Me','PRO'],['study','↗','Study Ahead','PRO']];
  const COMING=[['connect','◉','Connect'],['studio','✦','Studio AI'],['book','📚','Book Studio']];
  const INACTIVE=new Set(['connect','studio','book']);
  const ALIASES={
    ai:['scholark ai','general ai','ai assistant'],tutor:['ai tutor','tutor ai','tutor'],education:['education & learning','educatie & leren','onderwijs & leren','education'],language:['language learner','language learning','talen leren','taal leren'],planner:['planner'],focus:['focus sessions','focus','concentratie'],flashcards:['flashcards','flash cards','kaartjes'],assignments:['assignments','assignment','opdrachten'],reminders:['reminders','reminder','notifications','meldingen','herinneringen'],progress:['progress','voortgang'],goal:['goals','doelen','goal'],project:['my projects','mijn projecten','projects','projecten']
  };

  const style=document.createElement('style');
  style.id='scholark-v51-style';
  style.textContent=`
    :root{--v51-side:258px}
    #v48-sidebar,#v48-dashboard,#v48-return-home,#v49-sidebar-toggle,#v41-sidebar-toggle,#v26-sidebar-toggle,#v41-workspace-home,#sv24-home,#sv24-launch{display:none!important;visibility:hidden!important;pointer-events:none!important}
    body:not(.v51-workspace) #v51-sidebar,body:not(.v51-workspace) #v51-side-toggle,body:not(.v51-workspace) #v51-main{display:none!important}
    body.v51-workspace #v29-home-layer,body.v51-workspace #v28-home{display:none!important;visibility:hidden!important;pointer-events:none!important}

    html.v51-workspace-root,body.v51-workspace{overflow:hidden!important;overscroll-behavior:none!important}
    #v51-sidebar{position:fixed;z-index:2147483400;left:0;top:0;bottom:0;width:var(--v51-side);box-sizing:border-box;background:#151821;color:#fff;padding:18px 13px 16px;overflow:auto;box-shadow:18px 0 55px rgba(20,17,48,.10);transition:transform .24s ease,opacity .18s ease}
    #v51-sidebar *{box-sizing:border-box}.v51-nav.v51-inactive{opacity:.58;cursor:not-allowed}.v51-nav.v51-inactive:hover{background:transparent;color:#d8d5df}.v51-nav.v51-inactive em{background:#fff1a8;color:#4d4200;max-width:78px;text-align:center;line-height:1.1}.v51-card.inactive{opacity:.62;cursor:not-allowed;filter:saturate(.7)}.v51-card.inactive:hover{transform:none}.v51-card.inactive b{color:#8f6f00}.v51-coming-soon{max-width:920px;margin:0 auto;padding:54px 34px;font-family:Inter,system-ui;color:#17191f}.v51-coming-card{background:#fff;border:1px solid rgba(23,25,31,.1);border-radius:28px;padding:32px;box-shadow:0 20px 70px rgba(31,27,63,.07)}.v51-coming-card .v51-coming-badge{display:inline-flex;border-radius:999px;background:#fff1a8;color:#554900;padding:8px 10px;font:950 8px Inter;letter-spacing:.1em}.v51-coming-card h1{font:950 clamp(38px,6vw,68px)/.93 Inter;letter-spacing:-.055em;margin:14px 0 10px}.v51-coming-card p{font:650 12px/1.65 Inter;color:#6f6a76;max-width:720px}.v51-coming-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:18px}.v51-coming-actions button{border:0;border-radius:13px;padding:11px 14px;font:900 9px Inter;cursor:pointer;background:#17191f;color:#fff}.v51-coming-actions button.alt{background:#eeecff;color:#5547ca}.v51-brand{display:flex;align-items:center;gap:12px;padding:5px 9px 13px;border-bottom:1px solid rgba(255,255,255,.08);margin-bottom:12px;min-height:66px}.v51-logo{width:70px;height:52px;display:grid;place-items:center;flex:0 0 70px;overflow:visible}.v51-logo img{display:block;width:100%;height:100%;object-fit:contain;object-position:center}.v51-brand-copy b{font:950 15px Inter,system-ui;letter-spacing:-.02em}.v51-brand-copy span{display:block;font:900 11px/1 Inter,system-ui;color:#d8d5df;margin-top:0;letter-spacing:.075em}.v51-section{padding:10px 10px 6px;font:900 7.5px/1 Inter;letter-spacing:.15em;color:#767281}.v51-nav{width:100%;border:0;background:transparent;color:#d8d5df;border-radius:11px;padding:10px;margin:2px 0;display:flex;align-items:center;gap:10px;text-align:left;cursor:pointer;font:800 10.5px/1.2 Inter}.v51-nav:hover,.v51-nav.active{background:rgba(201,255,106,.11);color:#fff}.v51-nav.active{box-shadow:inset 3px 0 #c9ff6a}.v51-nav i{width:24px;height:24px;border-radius:8px;background:rgba(255,255,255,.06);display:grid;place-items:center;font:900 10px Inter;font-style:normal}.v51-nav.active i{background:#c9ff6a;color:#151821}.v51-nav em{margin-left:auto;font:900 7px Inter;background:#c9ff6a;color:#151821;padding:4px 5px;border-radius:99px;font-style:normal}
    #v51-side-toggle{position:fixed;z-index:2147483500;top:88px;left:calc(var(--v51-side) - 16px);width:34px;height:34px;border:1px solid rgba(255,255,255,.18);border-radius:11px;background:#17191f;color:#c9ff6a;box-shadow:0 10px 28px rgba(0,0,0,.22);cursor:pointer;font:950 20px/1 Inter;display:grid;place-items:center;transition:left .24s ease}
    #v51-sidebar-actions{display:grid;gap:0;margin:14px 0 2px;padding:10px 0 2px;border-top:1px solid rgba(255,255,255,.08)}#v51-sidebar-actions .v51-side-action{width:100%;min-height:44px;border:0;background:transparent;color:#d8d5df;border-radius:11px;padding:10px;margin:2px 0;display:flex;align-items:center;gap:10px;text-align:left;cursor:pointer;font:800 10.5px/1.2 Inter}#v51-sidebar-actions .v51-side-action:hover{background:rgba(201,255,106,.11);color:#fff}#v51-sidebar-actions .v51-side-action i{width:24px;height:24px;border-radius:8px;background:rgba(255,255,255,.06);display:grid;place-items:center;font:900 10px Inter;font-style:normal;flex:0 0 24px}#v51-sidebar #v51-home{margin-bottom:6px}
    body.v51-collapsed{--v51-side:0px}body.v51-collapsed #v51-sidebar{transform:translateX(-102%);opacity:0;visibility:hidden;pointer-events:none}body.v51-collapsed #v51-side-toggle{left:0;border-radius:0 11px 11px 0}

    #v51-main{position:fixed;z-index:2147482100;left:var(--v51-side);top:0;right:0;bottom:0;background:#f4f3ef;color:#17191f;overflow-y:auto;overflow-x:hidden;overscroll-behavior-y:contain;scrollbar-gutter:stable;-webkit-overflow-scrolling:touch;transition:left .24s ease;font-family:Inter,system-ui,-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif}
    .v51-page{display:none;min-height:100%;padding:34px;box-sizing:border-box}.v51-page.active{display:block}.v51-shell{max-width:1450px;margin:0 auto}.v51-level-top{display:flex;align-items:center;gap:12px;margin:0 0 9px}.v51-level-label{font:900 8px Inter;letter-spacing:.14em;color:#716d7a;margin:0}.v51-levels{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin:0 0 26px}.v51-levels.v51-levels-global{grid-template-columns:repeat(5,minmax(0,1fr));gap:14px;align-items:stretch;overflow:visible}.v51-levels.v51-levels-global .v51-level-cluster{min-width:0;width:auto}.v51-levels.v51-levels-global .v51-level-cluster[data-v51-group="basic"]{grid-column:span 2}.v51-levels.v51-levels-global .v51-level-cluster-cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(0,1fr));gap:10px}.v51-levels.v51-levels-global .v51-level{width:100%;min-height:112px}.v51-levels.v51-levels-suriname{display:flex;align-items:stretch;gap:28px;overflow-x:auto;overflow-y:hidden;scroll-snap-type:x proximity;scrollbar-gutter:stable;scrollbar-width:auto;padding:2px 2px 14px;margin-bottom:22px;overscroll-behavior-x:contain;-webkit-overflow-scrolling:touch}.v51-levels.v51-levels-suriname::-webkit-scrollbar{height:10px}.v51-levels.v51-levels-suriname::-webkit-scrollbar-track{background:#e9e7e1;border-radius:99px}.v51-levels.v51-levels-suriname::-webkit-scrollbar-thumb{background:#b7b2a9;border-radius:99px}.v51-level-cluster{flex:0 0 auto;scroll-snap-align:start;min-width:max-content;background:transparent!important;box-shadow:none!important;border:0!important}.v51-level-cluster-cards{background:transparent!important;box-shadow:none!important}.v51-level-cluster.dark{background:transparent!important;box-shadow:none!important}.v51-level-group{display:inline-flex;align-items:center;min-height:28px;padding:0 11px;border-radius:999px;margin:0 0 9px;font:950 8px/1 Inter;letter-spacing:.11em;text-transform:uppercase}.v51-level-cluster.green .v51-level-group{background:#c9ff6a;color:#17191f}.v51-level-cluster.dark .v51-level-group{background:linear-gradient(135deg,#1f2b5b 0%,#385294 52%,#172349 100%);color:#fff;box-shadow:0 9px 24px rgba(23,35,73,.22)}.v51-level-cluster-cards{display:flex;gap:10px;align-items:stretch}.v51-levels.v51-levels-suriname .v51-level{width:190px;flex:0 0 190px}.v51-level{border:1px solid rgba(23,25,31,.1);background:#fff;border-radius:17px;padding:13px 12px;text-align:left;cursor:pointer;min-height:88px;min-width:0}.v51-level.active{background:#17191f;color:#fff;border-color:#17191f}.v51-level b{display:block;font:900 10px/1.25 Inter;margin:7px 0 3px;overflow-wrap:anywhere}.v51-level small{display:block;font:600 7.5px/1.42 Inter;color:#817d87;overflow-wrap:anywhere}.v51-level.active small{color:#bcb8c5}.v51-levels.v51-levels-suriname .v51-level-cluster.green .v51-level{background:#c9ff6a;color:#17191f;border-color:rgba(113,145,42,.22)}.v51-levels.v51-levels-suriname .v51-level-cluster.green .v51-level small{color:#53601f}.v51-levels.v51-levels-suriname .v51-level-cluster.dark .v51-level{background:linear-gradient(135deg,#1f2b5b 0%,#385294 52%,#172349 100%);color:#fff;border-color:rgba(23,35,73,.30);box-shadow:0 12px 30px rgba(23,35,73,.18)}.v51-level-cluster[data-v51-group="voj"] .v51-level,.v51-level-cluster[data-v51-group="higher"] .v51-level{background:linear-gradient(135deg,#1f2b5b 0%,#385294 52%,#172349 100%)!important;color:#fff!important;border-color:rgba(23,35,73,.30)!important;box-shadow:0 12px 30px rgba(23,35,73,.18)!important}.v51-level-cluster[data-v51-group="voj"] .v51-level small,.v51-level-cluster[data-v51-group="higher"] .v51-level small{color:rgba(255,255,255,.78)!important}.v51-levels.v51-levels-suriname .v51-level-cluster.dark .v51-level small{color:rgba(255,255,255,.78)}.v51-levels.v51-levels-suriname .v51-level-cluster .v51-level.active{outline:3px solid rgba(23,25,31,.88);outline-offset:-3px}.v51-levels.v51-levels-suriname .v51-level-cluster.dark .v51-level.active{outline-color:rgba(255,255,255,.9)}.v51-head{display:flex;align-items:flex-end;justify-content:space-between;gap:24px;margin-bottom:24px;padding-right:0}.v51-head small{display:block;color:#6d5dfc;font:950 9px Inter;letter-spacing:.15em;margin-bottom:8px}.v51-head h1{font:950 clamp(36px,5vw,60px)/.94 Inter;margin:0;letter-spacing:-.052em}body.v51-workspace #v51-main [data-v51-page="dashboard"] .v51-head h1{font:950 clamp(36px,5vw,60px)/.94 Inter!important;letter-spacing:-.052em!important;line-height:.94!important;position:static!important;transform:none!important;scale:1!important;width:auto!important;height:auto!important;max-width:100%!important;white-space:normal!important;overflow:visible!important}.v51-head p{max-width:760px;color:#706c77;font:600 12px/1.55 Inter;margin:10px 0 0}.v51-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:12px}.v51-card{border:1px solid rgba(23,25,31,.1);background:#fff;border-radius:22px;padding:19px;min-height:165px;text-align:left;cursor:pointer;box-shadow:0 17px 50px rgba(31,27,63,.045)}.v51-card.primary{grid-column:span 2;min-width:0;background:linear-gradient(145deg,#17191f,#30275d);color:#fff}.v51-card .icon{width:37px;height:37px;border-radius:12px;background:#eeecff;color:#5c4de0;display:grid;place-items:center;font:950 14px Inter}.v51-card.primary .icon{background:#c9ff6a;color:#17191f}.v51-card h3{font:950 20px/1.08 Inter;margin:16px 0 7px;overflow-wrap:anywhere}.v51-card p{font:600 10px/1.5 Inter;color:#77727d;margin:0;overflow-wrap:anywhere}.v51-card.primary p{color:#cac6d2}.v51-card b{display:inline-block;margin-top:16px;font:900 8.5px Inter;color:#6d5dfc}.v51-card.primary b{color:#c9ff6a}

    .v51-native-host{position:fixed!important;z-index:2147482150!important;left:var(--v51-side)!important;top:0!important;right:0!important;bottom:0!important;width:auto!important;height:auto!important;max-width:none!important;max-height:none!important;margin:0!important;transform:none!important;display:block!important;visibility:visible!important;opacity:1!important;pointer-events:auto!important;overflow-y:auto!important;overflow-x:hidden!important;overscroll-behavior-y:contain!important;scrollbar-gutter:stable!important;-webkit-overflow-scrolling:touch;background:#f4f3ef!important;transition:left .24s ease!important}.v51-native-host[hidden]{display:block!important}
    body.v51-native #v51-main{display:none!important}
    body.v51-studio #v51-main{display:none!important}body.v51-studio #v41-studio-workspace{display:block!important;visibility:visible!important;opacity:1!important;pointer-events:auto!important;position:fixed!important;z-index:2147482150!important;left:var(--v51-side)!important;top:0!important;right:0!important;bottom:0!important;width:auto!important;height:auto!important;max-width:none!important;transition:left .24s ease!important}
    body.v51-studio #v41-studio-workspace .v41-mode[data-mode="book"]{display:none!important}

    body.v51-pro #v51-main{display:none!important}
    body.v51-schools #v50-school{display:block!important;visibility:visible!important;opacity:1!important;pointer-events:auto!important;position:fixed!important;z-index:2147482150!important;inset:0 0 0 var(--v51-side)!important;left:var(--v51-side)!important;top:0!important;right:0!important;bottom:0!important;width:auto!important;height:100dvh!important;max-height:100dvh!important;background:#f4f3ef!important;backdrop-filter:none!important;padding:34px!important;overflow-y:scroll!important;overflow-x:hidden!important;overscroll-behavior-y:contain!important;scrollbar-gutter:stable both-edges!important;-webkit-overflow-scrolling:touch!important;touch-action:pan-y!important;transition:left .24s ease!important;align-items:flex-start!important;justify-content:flex-start!important;box-sizing:border-box!important}
    body.v51-schools #v50-school .v50-box{width:min(1450px,100%)!important;max-width:1450px!important;min-height:calc(100vh - 68px)!important;max-height:none!important;margin:0 auto!important;border-radius:28px!important;box-shadow:0 18px 60px rgba(31,27,63,.07)!important;background:#fff!important}
    body.v51-schools #v50-school .v50-x{display:none!important}
    body.v51-study #v25-study,body.v51-book #v25-book{display:none!important;visibility:hidden!important;pointer-events:none!important}

    .v51-fallback{max-width:1180px;margin:0 auto;padding:34px}.v51-fallback-card{background:#fff;border:1px solid rgba(23,25,31,.1);border-radius:24px;padding:24px;box-shadow:0 18px 55px rgba(31,27,63,.05)}.v51-fallback-card h2{font:950 32px/1 Inter;margin:0 0 10px}.v51-fallback-card p{font:600 12px/1.55 Inter;color:#706c77}.v51-fallback-card textarea,.v51-fallback-card input{width:100%;box-sizing:border-box;border:1px solid rgba(23,25,31,.12);background:#fafafa;border-radius:14px;padding:13px;font:650 12px Inter;outline:0;margin-top:10px}.v51-fallback-card textarea{min-height:150px;resize:vertical}.v51-fallback-card button{border:0;border-radius:13px;background:#17191f;color:#fff;padding:12px 15px;font:900 10px Inter;margin-top:10px;cursor:pointer}.v51-fallback-card button span{color:#c9ff6a}.v51-fallback-list{display:grid;gap:8px;margin-top:14px}.v51-fallback-item{padding:12px;border-radius:14px;background:#f5f4f1;font:700 10px/1.45 Inter;color:#504c57}
    @media(max-width:1180px){body:not(.v51-collapsed){--v51-side:220px}.v51-grid{grid-template-columns:repeat(auto-fit,minmax(220px,1fr))}.v51-card.primary{grid-column:1/-1}.v51-levels.v51-levels-global{grid-template-columns:repeat(2,minmax(0,1fr))}.v51-levels.v51-levels-global .v51-level-cluster[data-v51-group="basic"]{grid-column:1/-1}.v51-head{padding-right:0}}
    @media(max-width:720px){body:not(.v51-collapsed){--v51-side:74px}.v51-logo{width:52px;height:39px;flex-basis:52px}.v51-brand-copy,.v51-nav span,.v51-section,.v51-nav em{display:none}.v51-brand{justify-content:center;padding-left:0;padding-right:0}.v51-nav{justify-content:center}.v51-nav i{width:32px;height:32px}.v51-page{padding:70px 13px 50px}.v51-level-top{align-items:flex-start}.v51-levels.v51-levels-global{grid-template-columns:1fr}.v51-levels.v51-levels-global .v51-level-cluster[data-v51-group="basic"]{grid-column:auto}.v51-levels.v51-levels-global .v51-level-cluster-cards{grid-template-columns:1fr}.v51-levels.v51-levels-suriname{gap:20px}.v51-levels.v51-levels-suriname .v51-level{width:170px;flex-basis:170px}.v51-grid{grid-template-columns:1fr}.v51-card.primary{grid-column:auto}#v51-sidebar-actions{margin-left:0;margin-right:0;padding-left:0;padding-right:0}#v51-sidebar-actions .v51-side-action{justify-content:center;padding:9px}#v51-sidebar-actions .v51-side-action span{display:none}}
  `;
  document.head.appendChild(style);

  let side,main,home,toggle,sidebarActions,nativeHost=null,nativeTimer=null;
  let schoolMountGeneration=0,schoolMountPending=false;
  const state={active:'dashboard'};
  let workspaceEntryEpoch=0,homeTransitionEpoch=0,workspaceEntryTimer=0,workspaceEntryFailsafe=0,workspaceEntryFinishing=0;
  const DASHBOARD_SOURCE={
    kicker:'YOUR WORLD. YOUR NEXT STEP.',
    title:'Your next breakthrough starts here.',
    copy:'Learn, create and move forward. This is your SCHOLAVERUM.'
  };
  function workspaceIcon(id,fallback=''){
    const paths={
      dashboard:'<rect x="3" y="3" width="7" height="7" rx="1.4"/><rect x="14" y="3" width="7" height="7" rx="1.4"/><rect x="3" y="14" width="7" height="7" rx="1.4"/><rect x="14" y="14" width="7" height="7" rx="1.4"/>',
      ai:'<path d="M16 6c-1-1-2-1.5-4-1.5-3 0-5 1.5-5 3.5 0 5 10 2 10 7 0 2.5-2.5 4-5.5 4-2 0-3.5-.7-4.5-2"/><path d="M3 12a9 9 0 0 1 17-4M21 12a9 9 0 0 1-17 4" opacity=".45"/>',
      tutor:'<path d="m2 9 10-5 10 5-10 5L2 9Z"/><path d="M6 11v6c3 3 9 3 12 0v-6M22 9v7"/>',
      education:'<path d="M3 4h6a3 3 0 0 1 3 3v14a4 4 0 0 0-4-3H3V4ZM21 4h-6a3 3 0 0 0-3 3v14a4 4 0 0 1 4-3h5V4Z"/>',
      language:'<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18M5 6h14M5 18h14"/>',
      planner:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4M17 3v4M3 11h18M8 15h3M14 15h2"/>',
      focus:'<circle cx="12" cy="13" r="8"/><path d="M12 9v5l3 2M9 2h6M17 5l2-2"/>',
      flashcards:'<rect x="5" y="7" width="15" height="14" rx="2"/><path d="M3 15V5a2 2 0 0 1 2-2h12M9 12h7M9 16h4"/>',
      assignments:'<rect x="4" y="5" width="16" height="16" rx="2"/><rect x="8" y="2" width="8" height="5" rx="1"/><path d="m8 14 3 3 5-6"/>',
      reminders:'<path d="M5 9a7 7 0 0 1 14 0c0 8 3 7 3 9H2c0-2 3-1 3-9ZM9 21h6"/>',
      progress:'<path d="M3 3v18h18M7 15l5-5 4 3 5-8M17 5h4v4"/>',
      goal:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
      files:'<path d="M5 3h9l5 5v13H5V3ZM14 3v6h5M8 13h8M8 17h6"/>',
      project:'<path d="M3 6h7l2 3h9v11H3V6Z"/><path d="M3 6V4h7l2 2h7v3"/>',
      schools:'<path d="m3 9 9-6 9 6M5 9v12h14V9M9 21v-6h6v6M9 10h1M14 10h1"/>',
      study:'<path d="M5 20h14M8 16V9M12 16V4M16 16v-5M9 7l3-3 3 3"/>',
      connect:'<circle cx="5" cy="12" r="3"/><circle cx="19" cy="5" r="3"/><circle cx="19" cy="19" r="3"/><path d="m8 11 8-5M8 13l8 5"/>',
      studio:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="m8 16 4-5 5 5M15 8h2"/>',
      book:'<path d="M3 4h6a3 3 0 0 1 3 3v14a4 4 0 0 0-4-3H3V4ZM21 4h-6a3 3 0 0 0-3 3v14a4 4 0 0 1 4-3h5V4Z"/>'
    };
    return paths[id]?'<svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">'+paths[id]+'</svg>':esc(fallback);
  }

  // The dashboard is rendered from one source. Route recovery must reuse this
  // exact structure rather than resurrecting the retired card-wall dashboard.
  const DASHBOARD_TOOLS=[
    ['ai','✺','ARKI','Think, write and explore ideas.'],
    ['tutor','✧','AI Tutor','Understand the topic, step by step.'],
    ['language','Aa','Language Learner','A little practice. A new perspective.'],
    ['education','◎','Education & Learning','Find your path to understanding.'],
    ['planner','▦','Planner','Make room for what matters.'],
    ['focus','◷','Focus Sessions','One thing at a time.'],
    ['flashcards','▤','Flashcards','Turn practice into lasting knowledge.'],
    ['assignments','✓','Assignments','Give every deadline a clear next step.'],
    ['reminders','◴','Reminders','Keep the important things in view.'],
    ['files','▣','Files & Notes','Bring your learning material together.'],
    ['project','▧','My Projects','A home for your ongoing work.'],
    ['progress','↗','Progress','See how far you have come.'],
    ['goal','◉','Goals','Start small. Keep moving.'],
    ['schools','⌖','Schools Near Me','Explore your next opportunity.'],
    ['study','↗','Study Ahead','Get ready for your next chapter.'],
    ['connect','◉','Connect',''],['studio','✦','Studio AI',''],['book','▤','Book Studio','']
  ];
  function dashboardMarkup(){return `<div class="v51-shell v284-desk v285-workspace" data-workspace-owner="r284" data-workspace-layout="r285">
    <header class="v284-topline"><span><b>SCHOLAVERUM</b> <span class="v284-divider">/</span> <span>Workspace</span></span><div class="v285-command-actions"><span class="v284-date"></span><button type="button" data-v285-library><span>All tools</span> <span aria-hidden="true">↗</span></button></div></header>
    <section class="v284-welcome" aria-labelledby="v284-title">
      <div class="v51-head"><div><small>${DASHBOARD_SOURCE.kicker}</small><h1 id="v284-title">${DASHBOARD_SOURCE.title}</h1><p>${DASHBOARD_SOURCE.copy}</p></div></div>
      <div class="v285-orbit v288-orbit-emblem" aria-hidden="true"><img src="/scholaverum-official-logo-r290.webp" alt="" width="236" height="158" decoding="async"></div>
    </section>
    <section class="v285-launch-grid" aria-label="Start your next step">
     <article class="v285-ask"><div class="v285-panel-heading"><span class="v285-index">01</span><h2>Make it happen</h2><span class="v285-assistant-tag">ARKI + AI Tutor</span></div>
      <form class="v284-composer" id="v284-compose">
        <label class="v284-sr" for="v284-prompt">What would you like to learn or create?</label>
        <textarea id="v284-prompt" rows="2" maxlength="12000" placeholder="What would you like to learn or create?"></textarea>
        <div class="v284-composer-bottom"><div class="v284-modes" role="group" aria-label="Choose your assistant"><button type="button" data-v284-mode="ai" aria-pressed="true">S <span>ARKI</span></button><button type="button" data-v284-mode="tutor" aria-pressed="false">◎ <span>AI Tutor</span></button></div><button class="v284-submit" type="submit" aria-label="Open your question in the selected assistant">↗</button></div>
        <p class="v285-compose-status" aria-live="polite" hidden></p>
      </form>
      <div class="v284-starters"><button type="button" data-v284-open="tutor"><i>◎</i><span>Explain a topic</span></button><button type="button" data-v284-open="planner"><i>▦</i><span>Plan my study</span></button><button type="button" data-v284-open="flashcards"><i>▤</i><span>Review flashcards</span></button><button type="button" data-v284-open="language"><i>Aa</i><span>Learn a language</span></button></div>
     </article>
     <article class="v284-today"><div class="v285-panel-heading"><span class="v285-index">02</span><h2>Your next step</h2><span aria-hidden="true">↗</span></div><div id="v284-next"></div><div class="v285-focus-lines" aria-hidden="true"><i></i><i></i><i></i><i></i></div></article>
    </section>
    <section class="v285-metrics" aria-label="Your week in motion"><div class="v285-metric"><span aria-hidden="true">✓</span><div><strong data-v285-stat="completed">0</strong><span>Tasks completed this week</span></div></div><div class="v285-metric"><span aria-hidden="true">◷</span><div><strong data-v285-stat="focus">0</strong><span>Focus minutes this week</span></div></div><div class="v285-metric"><span aria-hidden="true">↗</span><div><strong data-v285-stat="goals">0</strong><span>Active learning goals</span></div></div></section>
    <section class="v284-overview" aria-label="Your learning at a glance"><article class="v284-continue"><div class="v284-section-label"><h2>Pick up where you left off</h2><button type="button" data-v284-open="project"><span>View projects</span> <span aria-hidden="true">↗</span></button></div><div id="v284-recent"></div></article><article class="v285-paths"><span class="v285-index">03</span><h2>Find your direction</h2><p>Get ready for your next chapter.</p><div><button type="button" data-v284-open="schools"><span>Schools Near Me</span><span aria-hidden="true">↗</span></button><button type="button" data-v284-open="study"><span>Study Ahead</span><span aria-hidden="true">↗</span></button></div></article></section>
    <section class="v285-personalize" aria-label="Make this space your own">
    <details class="v284-setup"><summary><span>✧ <span>Make this space your own</span></span><span>Quick setup ⌄</span></summary></details>
    <details class="v284-level-picker"><summary><span>◎ <span>Your learning level</span></span><span class="v284-current-level"></span></summary><div class="v51-level-top"><div class="v51-level-label">Choose your current education level</div></div><div class="v51-levels"></div></details><label class="r320-effort">AI reasoning · when Astra is available <select id="r320-effort"><option value="auto">Automatic</option><option value="low">Light</option><option value="medium">Medium</option><option value="high">High</option><option value="xhigh">Extra high</option><option value="max">Max</option></select></label>
    </section>
    <section class="v284-library" aria-labelledby="v284-tools-title"><div class="v284-section-label"><div><span class="v285-eyebrow">YOUR WORKSPACE</span><h2 id="v284-tools-title">A tool for every next step</h2></div><label class="v285-search"><span aria-hidden="true">⌕</span><span class="v284-sr">Find a tool</span><input type="search" id="v285-tool-search" placeholder="Find a tool" autocomplete="off" aria-controls="v285-tool-grid"></label></div><div class="v51-grid" id="v285-tool-grid">${DASHBOARD_TOOLS.map(([id,ic,title,desc])=>card(id,ic,id==='tutor'?tutorDisplayName():title,desc)).join('')}</div><p class="v285-no-tools" role="status" hidden>No matching tools</p></section>
    <footer class="v284-footer"><span>SCHOLAVERUM</span><span>Learn. Create. Grow.</span></footer>
  </div>`}
  let dashboardMode='ai',dashboardPaintTimer=0,dashboardSubmitEpoch=0;
  window.addEventListener('hashchange',()=>{dashboardSubmitEpoch++});
  function paintDashboardData(){
    dashboardPaintTimer=0;const desk=$('[data-workspace-owner="r284"]',main);if(!desk)return;
    let s;try{s=window.__SCHOLARK_WORKSPACE_CORE__?.compute?.()}catch{}
    const date=$('.v284-date',desk);if(date)date.textContent=new Intl.DateTimeFormat(workspaceUiLang(),{weekday:'short',month:'short',day:'numeric'}).format(new Date());
    const level=$('.v284-current-level',desk);if(level)level.textContent=dashboardLevels().find(x=>x[0]===levelId())?.[2]||'';
    for(const [key,value] of Object.entries({completed:s?.planner?.completed7d||0,focus:s?.focus?.minutes7d||0,goals:s?.goals?.active?.length||0})){const el=desk.querySelector('[data-v285-stat="'+key+'"]');if(el)el.textContent=new Intl.NumberFormat(workspaceUiLang()).format(value)}
    const next=$('#v284-next',desk),recent=$('#v284-recent',desk);
    if(next){const n=s?.next;const markup=n?`<h3 data-v106-user="1">${esc(n.title)}</h3><p>${esc(n.reason)}</p><button type="button" data-v284-open="${esc(n.tool)}">Continue <span aria-hidden="true">↗</span></button>`:'<h3>Make space for your next idea.</h3><p>Start a focused session and give your curiosity a little time.</p><button type="button" data-v284-open="focus">Start a focus session <span aria-hidden="true">↗</span></button>';if(next.dataset.signature!==markup){next.innerHTML=markup;next.dataset.signature=markup}}
    if(recent){
      const events=(s?.activity?.all||[]).filter(x=>x.tool&&x.tool!=='dashboard'&&DASHBOARD_TOOLS.some(t=>t[0]===x.tool)&&!INACTIVE.has(x.tool));
      const ids=[...new Set(events.slice().sort((a,b)=>(b.at||0)-(a.at||0)).map(x=>x.tool))].slice(0,3);
      const markup=ids.length?ids.map(id=>{const t=DASHBOARD_TOOLS.find(x=>x[0]===id);return `<button type="button" class="v284-recent-row" data-v284-open="${id}"><span class="v284-recent-icon">${workspaceIcon(id,t[1])}</span><span><b>${esc(id==='tutor'?tutorDisplayName():t[2])}</b><small>Continue exploring</small></span><span aria-hidden="true">↗</span></button>`}).join(''):'<div class="v284-empty"><span aria-hidden="true">▧</span><p>Your next chapter starts here.<small>Open a tool to begin. Your recent work will appear here.</small></p></div>';
      if(recent.dataset.signature!==markup){recent.innerHTML=markup;recent.dataset.signature=markup}
    }
    window.__SCHOLARK_I18N__?.apply?.(desk);filterDashboardTools(desk);
  }
  function scheduleDashboardData(){clearTimeout(dashboardPaintTimer);dashboardPaintTimer=setTimeout(paintDashboardData,100)}
  function filterDashboardTools(desk){const query=($('#v285-tool-search',desk)?.value||'').trim().toLocaleLowerCase();let matches=0;desk.querySelectorAll('.v51-grid .v51-card').forEach(card=>{const match=!query||(card.textContent||'').toLocaleLowerCase().includes(query);if(card.hidden===match)card.hidden=!match;if(match)matches++});const empty=$('.v285-no-tools',desk);if(empty)empty.hidden=matches!==0}
  function wireDashboard(){
    const desk=$('[data-workspace-owner="r284"]',main);if(!desk||desk.dataset.wired==='1')return;desk.dataset.wired='1';
    desk.addEventListener('click',e=>{
      const open=e.target.closest('[data-v284-open]');if(open){e.preventDefault();openTool(open.dataset.v284Open);return}
      if(e.target.closest('[data-v285-library]')){$('.v284-library',desk)?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'start'});$('#v285-tool-search',desk)?.focus({preventScroll:true});return}
      const mode=e.target.closest('[data-v284-mode]');if(mode){dashboardMode=mode.dataset.v284Mode;desk.querySelectorAll('[data-v284-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b===mode)))}
    });
    const form=$('#v284-compose',desk),prompt=$('#v284-prompt',desk);
    form?.addEventListener('submit',async e=>{e.preventDefault();const value=prompt.value.trim();if(!value){prompt.focus();return}if(form.getAttribute('aria-busy')==='true')return;const target=dashboardMode,epoch=++dashboardSubmitEpoch,submit=$('[type="submit"]',form),status=$('.v285-compose-status',form);form.setAttribute('aria-busy','true');if(submit)submit.disabled=true;if(status)status.hidden=true;try{await window.__SCHOLARK_RUNTIME__?.ensure?.('dashboard');if(epoch!==dashboardSubmitEpoch||!form.isConnected||route()!=='#dashboard')return;const api=window.__SCHOLARK_V114_ORCHESTRATOR__;if(!api?.handoff)throw new Error('Workspace handoff unavailable');await api.handoff(target,{prompt:value})}catch{if(form.isConnected&&epoch===dashboardSubmitEpoch&&status){status.textContent='Your question is saved here. Please try again.';status.hidden=false;window.__SCHOLARK_I18N__?.apply?.(status)}}finally{if(form.isConnected){form.removeAttribute('aria-busy');if(submit)submit.disabled=false}}});
    $('#v285-tool-search',desk)?.addEventListener('input',()=>filterDashboardTools(desk));
    prompt?.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing&&e.keyCode!==229&&!e.repeat&&(!window.matchMedia?.('(pointer: coarse)').matches||e.ctrlKey||e.metaKey)){e.preventDefault();form.requestSubmit()}});
    desk.querySelectorAll('.v51-card[data-v51-tool]').forEach(b=>b.addEventListener('click',e=>{e.preventDefault();openTool(b.dataset.v51Tool)}));
    paintDashboardData();
  }

  function workspaceCountry(){const api=window.__SCHOLARK_COUNTRY__;const raw=api?.current?.()||localStorage.getItem('scholark_country')||'Suriname';const normalized=api?.normalize?.(raw)||raw;const key=String(normalized).trim().toLowerCase();return key==='sr'?'suriname':key}
  function dashboardLevels(){if(workspaceCountry()==='suriname')return SURINAME_LEVELS;const api=window.__SCHOLARK_COUNTRY__;return LEVELS.map(row=>{const st=api?.stage?.(row[0]),lc=api?.localizedStage?.(row[0]);return [row[0],st?.[1]||row[1],lc?.title||st?.[2]||row[2],lc?.description||row[3]]})}
  function levelId(){
    if(workspaceCountry()==='suriname'){
      const track=localStorage.getItem('scholark_education_track')||'';
      if(SURINAME_AI_LEVEL[track])return track;
      const ai=localStorage.getItem('scholark_learning_level')||'secondary';
      return ai==='young'?'kindergarten':ai==='primary'?'primary':ai==='student'?'havo':ai==='adult'?'hbo':'mulo';
    }
    return localStorage.getItem('scholark_learning_level')||'secondary';
  }
  function setLevel(id){
    if(workspaceCountry()==='suriname'&&SURINAME_AI_LEVEL[id]){
      const ai=SURINAME_AI_LEVEL[id];
      localStorage.setItem('scholark_learning_level',ai);
      localStorage.setItem('scholark_ai_audience_level',ai);
      localStorage.setItem('scholark_education_track',id);
      if(id==='vwo')localStorage.setItem('scholark_vwo_selected','1');else localStorage.removeItem('scholark_vwo_selected');
    }else{
      if(!LEVELS.some(x=>x[0]===id))id='secondary';
      localStorage.setItem('scholark_learning_level',id);
      localStorage.setItem('scholark_ai_audience_level',id);
      localStorage.removeItem('scholark_education_track');
      localStorage.removeItem('scholark_vwo_selected');
    }
    renderLevels();scheduleDashboardData();forceQuality();setTimeout(()=>window.__SCHOLARK_COUNTRY__?.apply?.(),0);
  }
  function forceQuality(){localStorage.setItem('scholark_ai_quality','highest');localStorage.setItem('scholark_default_ai_quality','highest');localStorage.setItem('scholark_workspace_quality','highest');const q=$('#v41-quality');if(q&&[...q.options].some(o=>o.value==='highest'))q.value='highest';const d=$('#v45-depth');if(d&&[...d.options].some(o=>o.value==='expert'))d.value='expert';['v45-strict','v45-research','v45-factcheck','v45-visuals','v45-autopolish','v41-citations','v41-sources'].forEach(id=>{const e=$('#'+id);if(e&&'checked'in e)e.checked=true})}

  function officialLogoNode(){
    const bad=el=>el.closest?.('#v51-sidebar,#v48-sidebar,#v29-home-layer,#v41-studio-workspace');
    const direct=qsa('img').find(img=>!bad(img)&&/scholark|logo/i.test((img.alt||'')+' '+(img.src||'')+' '+(img.className||'')));
    if(direct)return direct.cloneNode(true);
    const brands=qsa('b,strong,span,div').filter(el=>!bad(el)&&/^scholark$/i.test(text(el)));
    for(const label of brands){let cur=label.parentElement;for(let i=0;cur&&cur!==document.body&&i<4;i++,cur=cur.parentElement){const mark=cur.querySelector('img,svg,picture');if(mark)return mark.cloneNode(true)}}
    return null;
  }
  function refreshLogo(){const host=$('.v51-logo',side);if(!host)return;const expected='/scholaverum-official-logo-r290.webp';const img=host.querySelector('img');if(img?.getAttribute('src')===expected){host.dataset.ready='1';return}host.innerHTML='<img src="'+expected+'" alt="SCHOLAVERUM logo" loading="eager" decoding="async" fetchpriority="high">';host.dataset.ready='1';}

  function keepSingleton(selector,preferred){
    const rows=document.querySelectorAll(selector),keep=preferred?.isConnected?preferred:(rows[0]||null);
    rows.forEach(x=>{if(x!==keep)x.remove()});
    return keep;
  }
  function dashboardStructureHealthy(){
    if(!main?.isConnected)return true;
    const pages=Array.from(main.querySelectorAll('[data-v51-page="dashboard"]')),dash=pages[0];
    if(pages.length!==1||!dash)return false;
    const one=sel=>dash.querySelectorAll(sel).length===1;
    if(!one(':scope > .v51-shell')||!one('.v51-level-top')||!one('.v51-levels')||!one('.v51-head')||!one('.v51-head h1')||!one('.v51-grid'))return false;
    const grid=$('.v51-grid',dash);
    const ids=Array.from(grid.querySelectorAll('[data-v51-tool]')).map(x=>x.dataset.v51Tool).filter(Boolean);
    const expected=new Set([...TOOLS,...PRO,...COMING].map(x=>x[0]).filter(x=>x!=='dashboard'));
    return ids.length===new Set(ids).size&&ids.length===expected.size&&ids.every(id=>expected.has(id));
  }
  function rebuildDashboard(){
    if(!main?.isConnected)return false;
    const pages=Array.from(main.querySelectorAll('[data-v51-page="dashboard"]')),dash=pages[0];
    pages.slice(1).forEach(x=>x.remove());
    if(!dash)return false;
    const draft=$('#v284-prompt',dash)?.value||'',query=$('#v285-tool-search',dash)?.value||'';
    dash.innerHTML=dashboardMarkup();wireDashboard();
    const prompt=$('#v284-prompt',dash);if(prompt)prompt.value=draft;
    const search=$('#v285-tool-search',dash);if(search)search.value=query;filterDashboardTools(dash);
    dash.querySelectorAll('[data-v284-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.v284Mode===dashboardMode)));
    renderLevels();resetDashboardCanonical();scheduleDashboardData();
    return true;
  }
  function ownWorkspaceTopbar(){
    document.querySelectorAll('#v55-topbar,.v116-public-actions,.v117-storebar').forEach(el=>el.remove());
    document.documentElement.classList.remove('v117-credit-store-route','v55-public-home');
    document.body.classList.remove('v117-credit-store-route','v55-public-home','v81-home');
    const storePage=document.querySelector('#v117-credit-store-page');
    if(storePage){storePage.hidden=true;storePage.setAttribute('aria-hidden','true')}
  }
  function pruneSidebarActionDuplicates(){
    if(!sidebarActions?.isConnected||!side?.isConnected)return 0;
    let removed=0;
    for(const id of ['v51-help','v51-account']){
      const nodes=[...document.querySelectorAll('#'+id)];
      const keep=nodes.find(el=>sidebarActions.contains(el))||null;
      for(const el of nodes){if(el!==keep){try{el.remove();removed++}catch{}}}
    }
    const homes=[...document.querySelectorAll('#v51-home')],keepHome=homes.find(el=>el.parentElement===side)||homes[0]||null;
    for(const el of homes){if(el!==keepHome){try{el.remove();removed++}catch{}}}
    document.querySelectorAll('#v51-top-actions').forEach(el=>el.remove());
    return removed;
  }
  function ensureSidebarActions(reason='repair'){
    if(workspaceRoute())ownWorkspaceTopbar();
    if(!side?.isConnected)return null;
    sidebarActions=keepSingleton('#v51-sidebar-actions',sidebarActions);
    if(!sidebarActions){
      sidebarActions=document.createElement('div');
      sidebarActions.id='v51-sidebar-actions';
      sidebarActions.setAttribute('aria-label','Workspace account and help');
      side.appendChild(sidebarActions);
    }
    pruneSidebarActionDuplicates();

    let homeBtn=$('#v51-home',side);
    if(!homeBtn){
      homeBtn=document.createElement('button');
      homeBtn.id='v51-home';
      homeBtn.type='button';
      homeBtn.title='Return to homepage';
      homeBtn.innerHTML='<i>⌂</i><span>Home</span>';
    }
    homeBtn.className='v51-nav v51-home-nav';
    const brand=$('.v51-brand',side);
    if(brand&&homeBtn.previousElementSibling!==brand)brand.insertAdjacentElement('afterend',homeBtn);
    else if(!brand&&homeBtn.parentElement!==side)side.prepend(homeBtn);

    let help=$('#v51-help',sidebarActions),account=$('#v51-account',sidebarActions);
    if(!help||!account){
      sidebarActions.innerHTML='<button type="button" class="v51-nav v51-side-action" id="v51-help" aria-haspopup="menu" aria-expanded="false" title="Help & Support"><i>?</i><span>Help & Support</span></button><button type="button" class="v51-nav v51-side-action" id="v51-account" title="Account"><i>◎</i><span>Account</span></button>';
      help=$('#v51-help',sidebarActions);account=$('#v51-account',sidebarActions);
    }
    help?.classList.add('v51-nav','v51-side-action');
    account?.classList.add('v51-nav','v51-side-action');
    pruneSidebarActionDuplicates();
    homeBtn=$('#v51-home',side);help=$('#v51-help',sidebarActions);account=$('#v51-account',sidebarActions);
    home=homeBtn;
    if(home)home.onclick=goHome;
    if(account)account.onclick=()=>window.__SCHOLARK_V89_ACCOUNT__?.open?.();
    if(help)help.onclick=e=>window.__SCHOLARK_LAUNCH__?.help?.(e.currentTarget);
    sidebarActions.dataset.v51SidebarActionsReady='1';
    return sidebarActions;
  }

  function sanitizeWorkspace(reason='auto'){
    side=keepSingleton('#v51-sidebar',side);main=keepSingleton('#v51-main',main);sidebarActions=keepSingleton('#v51-sidebar-actions',sidebarActions);home=keepSingleton('#v51-home',home);toggle=keepSingleton('#v51-side-toggle',toggle);
    document.querySelectorAll('#v51-top-actions').forEach(el=>el.remove());
    if(workspaceRoute()&&side?.isConnected)ensureSidebarActions(reason);
    if(main?.isConnected){
      Array.from(main.querySelectorAll(':scope > [data-v51-page="fallback"]')).slice(1).forEach(x=>x.remove());
      if(!dashboardStructureHealthy())rebuildDashboard();
    }
    if(side?.isConnected&&main?.isConnected){
      document.body.classList.remove('v53-emergency');
      document.querySelectorAll('#v53-emergency').forEach(x=>x.remove());
    }
    const dash=main?.querySelector?.('[data-v51-page="dashboard"]');
    return {reason,sidebar:document.querySelectorAll('#v51-sidebar').length,main:document.querySelectorAll('#v51-main').length,sidebarActions:document.querySelectorAll('#v51-sidebar-actions').length,topActions:document.querySelectorAll('#v51-top-actions').length,home:document.querySelectorAll('#v51-home').length,toggle:document.querySelectorAll('#v51-side-toggle').length,emergency:document.querySelectorAll('#v53-emergency').length,dashboardPages:main?.querySelectorAll?.('[data-v51-page="dashboard"]').length||0,dashboardHeads:dash?.querySelectorAll?.('.v51-head').length||0,dashboardGrids:dash?.querySelectorAll?.('.v51-grid').length||0,dashboardHealthy:dashboardStructureHealthy()};
  }

  function build(){
    sanitizeWorkspace('build');
    if(side?.isConnected&&main?.isConnected){ensureSidebarActions('build-existing');return}
    // A partial shell is more dangerous than rebuilding it: it lets legacy
    // recovery layers create a second surface beside the remaining half.
    [side,main,toggle].filter(x=>x?.isConnected).forEach(x=>x.remove());
    document.querySelectorAll('#v51-top-actions').forEach(el=>el.remove());
    side=main=home=toggle=sidebarActions=null;
    side=document.createElement('aside');side.id='v51-sidebar';side.innerHTML=`<div class="v51-brand"><div class="v51-logo"></div><div class="v51-brand-copy"><span>WORKSPACE</span></div></div><div class="v51-section">WORKSPACE</div>${TOOLS.map(([id,ic,l])=>`<button class="v51-nav ${INACTIVE.has(id)?'v51-inactive':''}" data-v51-tool="${id}" ${INACTIVE.has(id)?'data-v51-inactive="1" aria-disabled="true"':''}><i>${workspaceIcon(id,ic)}</i><span>${l}</span>${INACTIVE.has(id)?'<em>COMING SOON</em>':''}</button>`).join('')}<div class="v51-section">FUTURE & PRO</div>${PRO.map(([id,ic,l,b])=>`<button class="v51-nav ${INACTIVE.has(id)?'v51-inactive':''}" data-v51-tool="${id}" ${INACTIVE.has(id)?'data-v51-inactive="1" aria-disabled="true"':''}><i>${workspaceIcon(id,ic)}</i><span>${l}</span><em>${b}</em></button>`).join('')}<div class="v51-section">COMING SOON</div>${COMING.map(([id,ic,l])=>`<button class="v51-nav v51-inactive" data-v51-tool="${id}" data-v51-inactive="1" aria-disabled="true"><i>${workspaceIcon(id,ic)}</i><span>${l}</span><em>COMING SOON</em></button>`).join('')}`;document.body.appendChild(side);
    ensureSidebarActions('build');
    toggle=document.createElement('button');toggle.id='v51-side-toggle';toggle.type='button';toggle.onclick=()=>setCollapsed(!document.body.classList.contains('v51-collapsed'));document.body.appendChild(toggle);
    main=document.createElement('main');main.id='v51-main';main.innerHTML=`<section class="v51-page" data-v51-page="dashboard">${dashboardMarkup()}</section><section class="v51-page" data-v51-page="fallback"><div id="v51-fallback"></div></section>`;document.body.appendChild(main);
    qsa('[data-v51-tool]',side).forEach(b=>{const label=b.querySelector('span')?.textContent||b.dataset.v51Tool;b.setAttribute('aria-label',label);b.title=label;b.addEventListener('click',e=>{e.preventDefault();openTool(b.dataset.v51Tool)})});
    wireDashboard();
    renderLevels();setCollapsed(localStorage.getItem('scholark_v51_collapsed')==='1',false);refreshLogo();
    setTimeout(()=>{window.__SCHOLARK_I18N__?.upgradeSelectors?.();window.__SCHOLARK_COUNTRY__?.apply?.()},0);
  }
  function resetDashboardCanonical(){
    const dash=$('[data-v51-page="dashboard"]',main),head=$('.v51-head',dash);if(!head)return;
    const kicker=$('small',head),title=$('h1',head),copy=$('p',head);
    if(kicker)kicker.textContent=DASHBOARD_SOURCE.kicker;
    if(title){title.textContent=DASHBOARD_SOURCE.title;title.removeAttribute('style')}
    if(copy){copy.textContent=DASHBOARD_SOURCE.copy;copy.removeAttribute('style')}
    head.removeAttribute('style');head.firstElementChild?.removeAttribute?.('style');
  }
  function workspaceEntryBusy(){return document.documentElement.classList.contains('scholark-workspace-entering')}
  function beginWorkspaceEntry(reason='route'){
    if(!workspaceRoute())return 0;
    if(workspaceEntryBusy())return Number(document.documentElement.dataset.scholarkWorkspaceEntry||workspaceEntryEpoch)||workspaceEntryEpoch||1;
    ownWorkspaceTopbar();
    build();
    const homeLayer=$('#v29-home-layer');
    const canonicalWorkspace=document.body.classList.contains('v51-workspace')&&document.documentElement.classList.contains('v51-workspace-root')&&(!homeLayer||homeLayer.hidden||homeLayer.getAttribute('aria-hidden')==='true');
    // Delayed Home repair callbacks may momentarily restore a public-home class.
    // Never let a stale class alone start a second entry epoch after the
    // canonical Workspace already owns the viewport.
    if(canonicalWorkspace){
      document.body.classList.remove('v55-public-home','v81-home');
      document.documentElement.classList.remove('v55-public-home');
      return 0;
    }
    const epoch=++workspaceEntryEpoch;homeTransitionEpoch++;
    clearTimeout(workspaceEntryTimer);workspaceEntryTimer=0;clearTimeout(workspaceEntryFailsafe);
    workspaceEntryFailsafe=setTimeout(()=>{if(epoch===workspaceEntryEpoch&&workspaceRoute()&&workspaceEntryBusy())finishWorkspaceEntry(epoch)},2200);
    document.documentElement.classList.add('scholark-workspace-entering');
    document.body.classList.remove('v55-public-home','v81-home','v280-home-rebuild');
    document.documentElement.classList.remove('v55-public-home');
    document.body.classList.add('v51-workspace');document.documentElement.classList.add('v51-workspace-root');
    if(homeLayer){homeLayer.hidden=true;homeLayer.setAttribute('aria-hidden','true')}
    $('.v55-account-wrap')?.classList.remove('open');
    Array.from(document.querySelectorAll('[id="v51-main"]')).slice(1).forEach(x=>x.remove());
    Array.from(document.querySelectorAll('[id="v51-sidebar"]')).slice(1).forEach(x=>x.remove());
    resetDashboardCanonical();
    document.documentElement.dataset.scholarkWorkspaceEntry=String(epoch);
    window.dispatchEvent(new CustomEvent('scholark-workspace-entry-start',{detail:{epoch,reason}}));
    return epoch;
  }
  async function finishWorkspaceEntry(epoch){
    if(!epoch||epoch!==workspaceEntryEpoch||!workspaceRoute()||!workspaceEntryBusy()||workspaceEntryFinishing===epoch)return false;
    workspaceEntryFinishing=epoch;
    clearTimeout(workspaceEntryTimer);workspaceEntryTimer=0;
    let healthy=false,error='';
    try{
      const started=performance.now();
      while(document.documentElement.classList.contains('scholark-language-switching')&&performance.now()-started<2200)await new Promise(r=>setTimeout(r,40));
      if(epoch!==workspaceEntryEpoch||!workspaceRoute())return false;
      resetDashboardCanonical();
      renderLevels();
      syncWorkspaceLanguage(main,true);
      window.__SCHOLARK_COUNTRY__?.apply?.();
      try{if(document.fonts?.ready)await Promise.race([document.fonts.ready,new Promise(r=>setTimeout(r,700))])}catch{}
      // WebGL/Cinematic canvases can starve requestAnimationFrame in Chromium,
      // especially during fast Home -> Workspace re-entry. Do not let a
      // missing paint callback permanently strand the entering state.
      await Promise.race([
        new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))),
        new Promise(resolve=>setTimeout(resolve,320))
      ]);
      if(epoch!==workspaceEntryEpoch||!workspaceRoute())return false;
      syncWorkspaceLanguage(main,true);
      const dash=$('[data-v51-page="dashboard"]',main),h1=$('.v51-head h1',dash),grid=$('.v51-grid',dash);
      if(h1&&grid){
        const hr=h1.getBoundingClientRect(),gr=grid.getBoundingClientRect(),oversized=parseFloat(getComputedStyle(h1).fontSize||'0')>72;
        if(oversized||hr.bottom>gr.top+2){resetDashboardCanonical();syncWorkspaceLanguage(main,true);void main.offsetHeight}
      }
      healthy=true;
      return true;
    }catch(e){
      error=String(e?.message||e||'workspace entry error').slice(0,300);
      console.warn('[SCHOLAVERUM] workspace entry settle:',error);
      try{resetDashboardCanonical();renderLevels();syncWorkspaceLanguage(main,true)}catch{}
      return false;
    }finally{
      if(workspaceEntryFinishing===epoch)workspaceEntryFinishing=0;
      if(epoch===workspaceEntryEpoch&&workspaceRoute()){
        document.body.classList.remove('v280-home-rebuild');
        document.body.classList.add('v51-workspace');document.documentElement.classList.add('v51-workspace-root');
        ownWorkspaceTopbar();
        clearTimeout(workspaceEntryFailsafe);workspaceEntryFailsafe=0;
        document.documentElement.classList.remove('scholark-workspace-entering');
        delete document.documentElement.dataset.scholarkWorkspaceEntry;
        sanitizeWorkspace('entry-ready');
        window.dispatchEvent(new CustomEvent('scholark-workspace-entry-ready',{detail:{epoch,route:route(),healthy,error}}));
      }
    }
  }
  function scheduleWorkspaceEntryFinish(epoch){
    if(!epoch||workspaceEntryFinishing===epoch||workspaceEntryTimer)return;
    workspaceEntryTimer=setTimeout(()=>{workspaceEntryTimer=0;finishWorkspaceEntry(epoch)},0);
  }

  function card(id,ic,title,desc,primary=false){const inactive=INACTIVE.has(id);return `<button class="v51-card ${primary?'primary':''} ${inactive?'inactive':''}" data-v51-tool="${id}" ${inactive?'data-v51-inactive="1" aria-disabled="true"':''}><span class="icon">${workspaceIcon(id,ic)}</span><h3>${title}</h3>${inactive?'':'<p>'+desc+'</p>'}<b>${inactive?'COMING SOON':'OPEN '+title.toUpperCase()+' →'}</b></button>`}
  function wireLevelScroll(){
    const host=$('.v51-levels',main);if(!host)return;
    const horizontal=host.classList.contains('v51-levels-suriname');
    if(!horizontal){host.removeAttribute('tabindex');return}
    host.tabIndex=0;
    if(host.dataset.v51ScrollWired==='1')return;
    host.dataset.v51ScrollWired='1';
    host.addEventListener('keydown',e=>{if(!host.classList.contains('v51-levels-suriname')||(e.key!=='ArrowLeft'&&e.key!=='ArrowRight'))return;e.preventDefault();host.scrollBy({left:(e.key==='ArrowRight'?1:-1)*300,behavior:'smooth'})});
  }
  function syncLevelScrollControls(){
    const host=$('.v51-levels',main);if(!host)return;
    wireLevelScroll();
    if(!host.classList.contains('v51-levels-suriname')){if(host.scrollLeft)host.scrollLeft=0;return}
    const max=Math.max(0,host.scrollWidth-host.clientWidth);
    if(host.scrollLeft>max)host.scrollLeft=max;
  }
  let levelRenderHost=null,levelRenderKey='';
  function renderLevels(){
    if(!side)return;const host=$('.v51-levels',main);if(!host)return;
    const effort=$('#r320-effort',main);
    if(effort&&!effort.onchange){effort.value=localStorage.getItem('scholaverum_effort')||'auto';effort.onchange=()=>localStorage.setItem('scholaverum_effort',effort.value)}
    const picker=host.closest('details');
    if(picker){
      picker.onkeydown=e=>{if(e.key==='Escape'){picker.open=false;picker.querySelector('summary').focus()}};
      picker.ontoggle=()=>{if(picker.open)host.querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest'})};
    }
    const rows=dashboardLevels(),selected=levelId(),country=workspaceCountry(),suriname=country==='suriname',lang=localStorage.getItem('scholark_ui_language')||'en';
    const stage=SURINAME_AI_LEVEL[selected]||selected;
    document.documentElement.dataset.education=stage;
    const desk=host.closest('[data-workspace-layout]')||main;
    const starter=$('.v284-starters [data-v284-open="tutor"] span',desk);
    const label=({young:'Learn with a story',primary:'Learn with an example',secondary:'Practise a school topic',student:'Prepare for an exam',adult:'Explore a research question'})[stage];
    if(starter&&label&&starter.textContent!==label&&lang==='en')starter.textContent=label;
    host.classList.toggle('v51-levels-suriname',suriname);host.classList.toggle('v51-levels-global',!suriname);host.dataset.v51CountryPalette='1';
    host.setAttribute('aria-label',suriname?'Suriname education levels. Scroll horizontally for more levels.':'Country-specific education levels for '+(window.__SCHOLARK_COUNTRY__?.displayName?.(window.__SCHOLARK_COUNTRY__?.current?.())||country)+'.');
    const groups=suriname?SURINAME_GROUPS:UNIVERSAL_GROUPS;
    const html=groups.map(group=>{
      const groupRows=suriname?rows.filter(x=>x[4]===group.id):rows.filter(x=>group.levels.includes(x[0]));
      const toneStyle=group.tone==='dark'?' style="background:linear-gradient(135deg,#1f2b5b 0%,#385294 52%,#172349 100%)!important;color:#fff!important;border-color:rgba(23,35,73,.30)!important"':'';
      const cards=groupRows.map(([id,ic,l,d])=>`<button type="button" class="v51-level ${id===selected?'active':''}" aria-pressed="${id===selected}" data-level="${id}" data-v96-i18n-owned="1" data-education-group="${group.id}"${toneStyle}><span>${ic}</span><b>${l}</b><small>${d}</small></button>`).join('');
      return `<section class="v51-level-cluster ${group.tone}" data-v51-group="${group.id}" data-v96-i18n-owned="1" data-sch-i18n-owned="1"><div class="v51-level-group" data-sch-i18n-owned="1">${esc(suriname?surinameGroupLabel(group):countryGroupLabel(group))}</div><div class="v51-level-cluster-cards">${cards}</div></section>`;
    }).join('');
    const key=country+'|'+lang+'|'+selected+'|'+rows.map(x=>x.slice(0,5).join('~')).join('^');
    if(levelRenderHost===host&&levelRenderKey===key&&host.children.length){wireLevelScroll();return}
    const left=host.scrollLeft;
    host.innerHTML=html;levelRenderHost=host;levelRenderKey=key;
    qsa('[data-level]',host).forEach(b=>b.onclick=()=>{setLevel(b.dataset.level);if(picker){picker.open=false;picker.querySelector('summary').focus({preventScroll:true})}});
    wireLevelScroll();
    requestAnimationFrame(()=>{if(host.isConnected)host.scrollLeft=Math.min(left,Math.max(0,host.scrollWidth-host.clientWidth))});
  }
  function setCollapsed(on,save=true){document.body.classList.toggle('v51-collapsed',!!on);if(toggle){toggle.textContent=on?'›':'‹';toggle.title=on?'Open sidebar':'Close sidebar';toggle.setAttribute('aria-label',toggle.title)}if(save)localStorage.setItem('scholark_v51_collapsed',on?'1':'0')}

  function setRoute(id){
    const from=route(),next='#'+id;
    history.replaceState(null,'',location.pathname+location.search+next);
    if(from!==next)window.dispatchEvent(new CustomEvent('scholark-workspace-change',{detail:{from:from.replace(/^#/,'')||'home',to:id,source:'v51'}}));
  }
  function clearModes(){schoolMountGeneration++;schoolMountPending=false;document.body.classList.remove('v51-native','v51-studio','v51-pro','v51-schools','v51-study','v51-book','v41-studio-open');if(nativeHost){nativeHost.classList.remove('v51-native-host');nativeHost=null}clearTimeout(nativeTimer);nativeTimer=null;$('#v41-studio-workspace')?.setAttribute('hidden','');$('#sv24-overlay')?.classList.remove('open');window.__SCHOLARK_V50_SCHOOLS__?.close?.();$('#v50-school')?.classList.remove('open');$('#v25-study')?.classList.remove('open');$('#v25-book')?.classList.remove('open');$('#v58-suite')?.classList.remove('open');$('#v57-deck')?.classList.remove('open');$('#v57-present')?.classList.remove('open');if(main){main.style.removeProperty('display');qsa('.v51-page',main).forEach(p=>p.style.removeProperty('display'))}}
  function applyLanguageRoot(el){
    const i18n=window.__SCHOLARK_I18N__;if(!el||!i18n?.apply)return;
    // #v51-main and #v51-fallback are reused between tools. Caching by root
    // caused newly mounted panels to stay in English.
    i18n.apply(el);
  }
  function syncWorkspaceLanguage(root=null,force=false){
    const lang=localStorage.getItem('scholark_ui_language')||'nl',i18n=window.__SCHOLARK_I18N__;
    document.documentElement.lang=lang;
    i18n?.upgradeSelectors?.();
    const selector=$('#v90-language');if(selector&&[...selector.options].some(o=>o.value===lang))selector.value=lang;
    if(!force&&lang==='en'&&document.documentElement.dataset.scholarkWorkspaceLang==='en')return;
    const roots=[side,root||main,$('#v41-studio-workspace:not([hidden])'),$('#v50-school.open'),$('#v25-study.open'),$('#v51-fallback .v64-projects'),$('#v51-fallback .v65-book'),$('#v58-suite.open'),$('#v57-deck.open'),$('#v57-present.open')].filter(Boolean);
    [...new Set(roots)].forEach(applyLanguageRoot);
    document.documentElement.dataset.scholarkWorkspaceLang=lang;
    // #v41-language is the artifact OUTPUT language, not the SCHOLAVERUM UI language.
    // Keep artifact output-language support independent from the 74-language SCHOLAVERUM interface selector.
    const idle=window.requestIdleCallback||((fn)=>setTimeout(fn,90));
    if(lang!=='en'){
      idle(()=>{if(workspaceRoute())i18n?.translateCurrentPage?.(false)},{timeout:320});
      setTimeout(()=>{if(workspaceRoute()&&(localStorage.getItem('scholark_ui_language')||'nl')===lang){i18n?.upgradeSelectors?.();i18n?.translateCurrentPage?.(false)}},320);
    }
  }
  function showPage(name){qsa('.v51-page',main).forEach(p=>{p.style.removeProperty('display');p.classList.toggle('active',p.dataset.v51Page===name)});main.style.removeProperty('display')}
  function syncNav(id=state.active){if(id==='dashboard')scheduleDashboardData();qsa('[data-v51-tool]',side).forEach(b=>{const active=b.dataset.v51Tool===id;b.classList.toggle('active',active);if(active)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')})}

  function findLegacySidebar(){
    const labels=['dashboard','studio ai','ai tutor','education & learning','language learner','planner','progress','goals','my projects'];
    return qsa('aside,nav,section,div').filter(el=>!el.closest('#v51-sidebar,#v48-sidebar,#v51-main,#v29-home-layer,#v41-studio-workspace,#v50-school,#v25-study,#v25-book')).map(el=>({el,h:labels.reduce((n,x)=>n+(lower(el).includes(x)?1:0),0),len:text(el).length,nodes:el.querySelectorAll('*').length,r:el.getBoundingClientRect()})).filter(o=>o.h>=5&&o.len<14000).sort((a,b)=>b.h-a.h||a.nodes-b.nodes||a.len-b.len)[0]?.el||null;
  }
  function legacyItem(sidebar,id){
    const aliases=ALIASES[id]||[id];
    const nodes=qsa('button,a,[role="button"],[tabindex],div,span',sidebar).filter(el=>text(el).length>0&&text(el).length<90).map(el=>({el,t:lower(el),nodes:el.querySelectorAll('*').length,r:el.getBoundingClientRect()})).filter(o=>aliases.some(a=>o.t===a||o.t===a+'s'||o.t.startsWith(a+' '))).sort((a,b)=>{const ae=aliases.includes(a.t)?0:1,be=aliases.includes(b.t)?0:1;const at=['BUTTON','A'].includes(a.el.tagName)||a.el.getAttribute('role')==='button'?0:1,bt=['BUTTON','A'].includes(b.el.tagName)||b.el.getAttribute('role')==='button'?0:1;return ae-be||at-bt||a.nodes-b.nodes});
    const leaf=nodes[0]?.el;if(!leaf)return null;return leaf.closest('button,a,[role="button"],[tabindex]')||leaf;
  }
  function legacyContent(sidebar){
    let shell=sidebar;for(let i=0;i<4&&shell.parentElement&&shell.parentElement!==document.body;i++){const p=shell.parentElement,r=p.getBoundingClientRect();if(r.width>innerWidth*.55||p.querySelector('main,[role="main"]')){shell=p;break}shell=p}
    const siblings=shell.parentElement?[...shell.parentElement.children].filter(x=>x!==shell):[];
    let c=siblings.map(el=>({el,r:el.getBoundingClientRect(),txt:text(el).length})).filter(o=>o.r.width>320||o.el.matches('main,[role="main"]')||o.el.querySelector('main,[role="main"]')).sort((a,b)=>(b.r.width*b.r.height)-(a.r.width*a.r.height))[0]?.el;
    if(!c){const tagged=qsa('[data-v30-legacy-home="1"],main,[role="main"]').filter(el=>!el.closest('#v51-main,#v29-home-layer,#v41-studio-workspace,#v50-school,#v25-study,#v25-book'));c=tagged.map(el=>({el,r:el.getBoundingClientRect()})).sort((a,b)=>(b.r.width*b.r.height)-(a.r.width*a.r.height))[0]?.el}
    return c||null;
  }
  function rescue(el){if(!el)return;delete el.dataset.v30LegacyHome;el.hidden=false;el.removeAttribute('aria-hidden');['display','visibility','opacity','pointer-events','transform','width','height','max-width','max-height','margin','margin-left'].forEach(p=>el.style.removeProperty(p));let p=el.parentElement,n=0;while(p&&p!==document.body&&n<3){p.hidden=false;p.removeAttribute('aria-hidden');['display','visibility','opacity','pointer-events'].forEach(x=>p.style.removeProperty(x));p=p.parentElement;n++}}
  function openNative(id){
    clearModes();forceQuality();const legacySide=findLegacySidebar();const item=legacySide&&legacyItem(legacySide,id);if(!legacySide||!item){showFallback(id);return}
    const before=legacyContent(legacySide);try{item.click()}catch{}setRoute(id);document.body.classList.add('v51-native');state.active=id;syncNav();let tries=0;
    const settleNative=()=>{
      tries++;
      const content=legacyContent(legacySide)||before;rescue(content);
      if(content){if(nativeHost&&nativeHost!==content)nativeHost.classList.remove('v51-native-host');nativeHost=content;content.classList.add('v51-native-host')}
      if(content&&tries>=6){nativeTimer=null;return}
      if(tries>=16){nativeTimer=null;if(!nativeHost)showFallback(id);return}
      nativeTimer=setTimeout(settleNative,tries<5?100:150);
    };
    nativeTimer=setTimeout(settleNative,80)
  }

  function showFallback(id){clearModes();setRoute(id);state.active=id;syncNav();showPage('fallback');const host=$('#v51-fallback');const title=id==='tutor'?tutorDisplayName():({ai:'ARKI',education:'Education & Learning',planner:'Planner',progress:'Progress',goal:'Goals',project:'My Projects'}[id]||id);let body='';
    if(id==='planner'){body=`<input id="v51-plan-input" placeholder="Add a study task or deadline"><button id="v51-plan-add">Add to planner</button><div class="v51-fallback-list" id="v51-plan-list"></div>`}
    else if(id==='goal'){body=`<input id="v51-goal-input" placeholder="Set a learning or school goal"><button id="v51-goal-add">Add goal</button><div class="v51-fallback-list" id="v51-goal-list"></div>`}
    else if(id==='progress'){body=`<div class="v51-fallback-list" id="v51-progress-list"></div>`}
    else if(id==='project'){body=`<div class="v51-fallback-list" id="v51-project-list"></div>`}
    else if(id==='education'){body=`<div class="v51-fallback-list"><div class="v51-fallback-item"><b>Diagnostics</b><br>Identify weak and strong areas before building a learning path.</div><div class="v51-fallback-item"><b>Personal learning path</b><br>Use your selected level (${esc(LEVELS.find(x=>x[0]===levelId())?.[2]||'VOJ & VOS')}) to adapt explanation and challenge.</div><div class="v51-fallback-item"><b>Spaced review</b><br>Keep mastered topics in review instead of restarting from zero.</div></div>`}
    else body=`<textarea id="v51-tutor-question" placeholder="Ask SCHOLAVERUM anything you want to learn..."></textarea><button id="v51-tutor-send">Ask <span>ARKI</span></button><div class="v51-fallback-list" id="v51-tutor-thread"><div class="v51-fallback-item">The native Tutor view could not be mounted. This rescue screen keeps your workspace usable while SCHOLAVERUM reconnects to the original Tutor engine.</div></div>`;
    host.innerHTML=`<div class="v51-fallback"><div class="v51-fallback-card"><div class="v51-head"><div><small>SCHOLAVERUM WORKSPACE</small><h2>${esc(title)}</h2><p>Workspace rescue view. SCHOLAVERUM no longer sends you back to Dashboard when a legacy view is unavailable.</p></div></div>${body}</div></div>`;wireFallback(id)
  }
  function readStore(k){try{const x=JSON.parse(localStorage.getItem(k)||'[]');return Array.isArray(x)?x:[]}catch{return[]}}
  function writeStore(k,v){localStorage.setItem(k,JSON.stringify(v))}
  function wireFallback(id){
    if(id==='planner'){const render=()=>{$('#v51-plan-list').innerHTML=readStore('scholark_v51_planner').map((x,i)=>{const text=typeof x==='string'?x:(x?.text||x?.title||'Study action'),done=typeof x==='object'&&x?.status==='done';return `<button class="v51-fallback-item" data-i="${i}">${done?'✓':'□'} ${esc(text)}</button>`}).join('')||'<div class="v51-fallback-item">No planner items yet.</div>';qsa('[data-i]',$('#v51-plan-list')).forEach(b=>b.onclick=()=>{const a=readStore('scholark_v51_planner'),x=a[+b.dataset.i],api=window.__SCHOLARK_WORKSPACE_CORE__;if(x&&typeof x==='object'&&api?.actions?.completePlan)api.actions.completePlan(x.id,x.status!=='done');else{if(x&&typeof x==='object'){x.status=x.status==='done'?'todo':'done';x.completedAt=x.status==='done'?new Date().toISOString():'';x.updatedAt=new Date().toISOString()}else if(typeof x==='string')a[+b.dataset.i]={id:'rescue-'+Date.now().toString(36),text:x,status:'done',priority:'medium',createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()};writeStore('scholark_v51_planner',a)}render()})};$('#v51-plan-add').onclick=()=>{const i=$('#v51-plan-input'),v=i.value.trim();if(!v)return;window.__SCHOLARK_WORKSPACE_CORE__?.actions?.addPlan?.({text:v,priority:'medium'})||(()=>{const a=readStore('scholark_v51_planner');a.push({id:'rescue-'+Date.now().toString(36),text:v,status:'todo',priority:'medium',createdAt:new Date().toISOString()});writeStore('scholark_v51_planner',a)})();i.value='';render()};render()}
    if(id==='goal'){const render=()=>{$('#v51-goal-list').innerHTML=readStore('scholark_v51_goals').map((x,i)=>{const text=typeof x==='string'?x:(x?.text||'Learning goal'),done=typeof x==='object'&&x?.status==='complete';return `<button class="v51-fallback-item" data-i="${i}">${done?'✓':'◉'} ${esc(text)}</button>`}).join('')||'<div class="v51-fallback-item">No goals yet.</div>';qsa('[data-i]',$('#v51-goal-list')).forEach(b=>b.onclick=()=>{const a=readStore('scholark_v51_goals'),x=a[+b.dataset.i],api=window.__SCHOLARK_WORKSPACE_CORE__;if(x&&typeof x==='object'&&api?.actions?.updateGoal){const done=x.status!=='complete';api.actions.updateGoal(x.id,{status:done?'complete':'active',progress:done?100:Math.min(90,Number(x.progress)||0)})}else{if(x&&typeof x==='object'){x.status=x.status==='complete'?'active':'complete';x.progress=x.status==='complete'?100:Math.min(90,Number(x.progress)||0);x.updatedAt=new Date().toISOString()}else if(typeof x==='string')a[+b.dataset.i]={id:'rescue-goal-'+Date.now().toString(36),text:x,category:'learning',progress:100,status:'complete',createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()};writeStore('scholark_v51_goals',a)}render()})};$('#v51-goal-add').onclick=()=>{const i=$('#v51-goal-input'),v=i.value.trim();if(!v)return;window.__SCHOLARK_WORKSPACE_CORE__?.actions?.addGoal?.({text:v,category:'learning'})||(()=>{const a=readStore('scholark_v51_goals');a.push({id:'rescue-goal-'+Date.now().toString(36),text:v,category:'learning',progress:0,status:'active',createdAt:new Date().toISOString()});writeStore('scholark_v51_goals',a)})();i.value='';render()};render()}
    if(id==='progress'){const p=readStore('scholark_v51_planner'),g=readStore('scholark_v51_goals');$('#v51-progress-list').innerHTML=`<div class="v51-fallback-item"><b>${g.length}</b> active goals</div><div class="v51-fallback-item"><b>${p.length}</b> planned study actions</div><div class="v51-fallback-item">Native progress analytics will appear here when the original progress engine is available.</div>`}
    if(id==='project'){let arr=[];try{arr=JSON.parse(localStorage.getItem('scholark_v45_history')||'[]')}catch{}if(!arr.length){try{const x=JSON.parse(localStorage.getItem('scholark_v45_last_project')||'null');if(x)arr=[x]}catch{}}$('#v51-project-list').innerHTML=arr.length?arr.slice(0,20).map(x=>`<div class="v51-fallback-item"><b>${esc(x.project||x.mode||'Studio project')}</b><br>${esc(x.rawPrompt||x.prompt||'Saved SCHOLAVERUM creation')}</div>`).join(''):'<div class="v51-fallback-item">No saved Studio projects yet.</div>'}
  }

  function openStudio(){
    setCollapsed(false,true);
    clearModes();forceQuality();state.active='studio';syncNav();setRoute('studio');
    const s=$('#v41-studio-workspace');
    if(s){
      const openedAt=performance.now();
      // First paint wins: show the already-built Studio immediately.
      s.hidden=false;s.removeAttribute('aria-hidden');document.body.classList.add('v51-studio','v41-studio-open');
      Array.from(s.querySelectorAll('.v41-mode[data-mode="book"]')).forEach(x=>x.remove());
      window.__SCHOLARK_STUDIO_WORKSPACE__?.open?.(null,{route:false,fast:true});
      const idle=window.requestIdleCallback||((fn)=>setTimeout(fn,70));
      idle(()=>window.__SCHOLARK_RUNTIME__?.prefetchStudio?.(),{timeout:220});
      requestAnimationFrame(()=>requestAnimationFrame(()=>{
        const ms=Math.round((performance.now()-openedAt)*10)/10;
        try{sessionStorage.setItem('scholark_studio_first_paint_ms',String(ms))}catch{}
        window.dispatchEvent(new CustomEvent('scholark-route-painted',{detail:{route:'studio',ms}}));
        // Localize after first paint so translation traversal never delays opening Studio.
        syncWorkspaceLanguage(s);
      }));
      return
    }
    showFallback('studio')
  }
  function clickExternalTool(tool){const c=qsa(`[data-tool="${tool}"]`).filter(el=>!el.closest('#v51-sidebar,#v51-main'))[0];if(c){try{c.click();return true}catch{}}return false}
  function openPro(id){
    setCollapsed(false,true);clearModes();forceQuality();state.active=id;syncNav();setRoute(id);document.body.classList.add('v51-pro','v51-'+id);
    if(id==='schools'){
      // Direct transitions can race the on-demand school finder and route
      // cleanup. A missing v51-schools class is NOT a reason to discard the
      // still-current route: recover it before mounting the one school surface.
      let settled=false;
      const generation=schoolMountGeneration;
      schoolMountPending=true;
      const currentSchoolRoute=()=>route()==='#schools'&&generation===schoolMountGeneration;
      const mountSchools=()=>{
        if(!currentSchoolRoute()||settled)return settled;
        const api=window.__SCHOLARK_V50_SCHOOLS__;
        if(!api?.open)return false;
        document.body.classList.add('v51-workspace','v51-pro','v51-schools');
        try{api.open()}catch(e){console.warn('[SCHOLAVERUM] School surface recovery:',e?.message||e);return false}
        const school=$('#v50-school');
        settled=!!school?.classList.contains('open');
        if(settled){schoolMountPending=false;window.__SCHOLARK_I18N__?.apply?.(school);syncWorkspaceLanguage(school)}
        return settled;
      };
      if(mountSchools())return;
      window.__SCHOLARK_RUNTIME__?.ensure?.('schools')?.then(()=>mountSchools()).catch(e=>{
        if(currentSchoolRoute())console.warn('[SCHOLAVERUM] School module still loading:',e?.message||e);
      });
      [100,300,750,1500,3000,6000,9000].forEach((ms,index)=>setTimeout(()=>{
        if(settled||!currentSchoolRoute())return;
        if(!mountSchools()&&index===6){schoolMountPending=false;showFallback('schools')}
      },ms));
      return;
    }
    if(id==='study'){
      $('#v25-study')?.classList.remove('open');
      let settled=false;
      const mountStudy=()=>{
        if(route()!=='#study')return false;
        const api=window.__SCHOLARK_V62_LEARNING_API__;
        if(!api?.openStudyAhead)return false;
        const mounted=api.openStudyAhead();
        const ok=!!mounted||!!$('#v51-fallback .v62-study');
        if(ok){
          settled=true;
          syncWorkspaceLanguage($('#v51-fallback'));
          window.__SCHOLARK_I18N__?.apply?.($('#v51-fallback'));
        }
        return ok;
      };
      if(mountStudy())return;
      window.__SCHOLARK_RUNTIME__?.ensure?.('study')?.then(()=>{if(!settled)mountStudy()}).catch(()=>{});
      [60,180,420,900,1800].forEach(ms=>setTimeout(()=>{if(!settled)mountStudy()},ms));
      return;
    }
    if(id==='book'){
      $('#v25-book')?.classList.remove('open');
      const api=window.__SCHOLARK_V65_BOOK__;if(api?.open){api.open();setTimeout(()=>{if(route()==='#book')window.__SCHOLARK_I18N__?.apply?.($('#v51-fallback'))},20);return}
      setTimeout(()=>{if(route()!=='#book')return;window.__SCHOLARK_V65_BOOK__?.open?.();window.__SCHOLARK_I18N__?.apply?.($('#v51-fallback'))},60);return;
    }
  }

  function showComingSoon(id){
    setCollapsed(false,true);clearModes();state.active=id;syncNav();setRoute(id);showPage('fallback');
    const host=$('#v51-fallback');if(!host)return;
    const isBook=id==='book',title=id==='connect'?'Connect':isBook?'Book Studio':'Studio AI';
    host.innerHTML=`<div class="v51-coming-soon"><div class="v51-coming-card"><span class="v51-coming-badge">COMING SOON</span><h1>${title}</h1>${id==='connect'?'<p>Friends, messages, voice calls and study rooms are being prepared for a future release.</p>':''}<div class="v51-coming-actions"><button type="button" data-v51-coming="dashboard">Back to Dashboard</button></div></div></div>`;
    qsa('[data-v51-coming]',host).forEach(b=>b.onclick=()=>openTool(b.dataset.v51Coming));
    syncWorkspaceLanguage(host,true);
  }

  function openTool(id){
    // Calls from Home must become a Workspace route before entry begins.
    // This makes openTool the single safe entry point for every caller.
    if(!workspaceRoute())setRoute(id);
    const entryEpoch=beginWorkspaceEntry('open-'+id);
    build();sanitizeWorkspace('open-'+id);document.body.classList.add('v51-workspace');document.documentElement.classList.add('v51-workspace-root');document.body.classList.remove('v55-public-home','v81-home');document.documentElement.classList.remove('v55-public-home');forceQuality();state.active=id;syncNav();
    if(entryEpoch)scheduleWorkspaceEntryFinish(entryEpoch);
    if(INACTIVE.has(id)){showComingSoon(id);return}
    if(id==='dashboard'){clearModes();setRoute('dashboard');showPage('dashboard');syncWorkspaceLanguage(main);return}
    if(id==='studio'){openStudio();return}
    if(id==='connect'){
      setCollapsed(false,true);clearModes();setRoute('connect');showPage('fallback');state.active='connect';syncNav();
      const mount=()=>{if(!route().startsWith('#connect'))return false;const api=window.__SCHOLARK_CONNECT__;if(!api?.open)return false;void api.open();syncWorkspaceLanguage($('#v51-fallback'));return true};
      if(mount())return;
      window.__SCHOLARK_RUNTIME__?.ensure?.('connect')?.then(()=>{if(!mount()&&route().startsWith('#connect'))showFallback('connect')});return
    }
    if(id==='ai'){
      setCollapsed(false,true);clearModes();setRoute('ai');showPage('fallback');state.active='ai';syncNav();
      const mount=()=>{if(route()!=='#ai')return false;const api=window.__SCHOLARK_V107_GENERAL_AI__;if(!api?.open)return false;api.open();syncWorkspaceLanguage($('#v51-fallback'));return true};
      if(mount())return;
      window.__SCHOLARK_RUNTIME__?.ensure?.('ai')?.then(()=>{if(!mount()&&route()==='#ai')showFallback('ai')});
      return
    }
    if(id==='language'){clearModes();setRoute('language');showPage('fallback');state.active='language';syncNav();if(window.__SCHOLARK_V93_LANGUAGE__?.open)window.__SCHOLARK_V93_LANGUAGE__.open();else setTimeout(()=>{if(route()==='#language')window.__SCHOLARK_V93_LANGUAGE__?.open?.()},100);syncWorkspaceLanguage(main);return}
    if(['tutor','education','planner','progress','goal'].includes(id)){
      setCollapsed(false,true);clearModes();setRoute(id);showPage('fallback');state.active=id;syncNav();
      const mount=()=>{if(route()!=='#'+id)return false;const api=window.__SCHOLARK_V52_FAST__;if(!api?.open)return false;api.open(id);syncWorkspaceLanguage(main);return true};
      if(mount())return;
      // Programmatic entry (dashboard starters/context handoff) bypasses the
      // sidebar's capture listener, so it must load its own lazy dependency.
      window.__SCHOLARK_RUNTIME__?.ensure?.(id)?.then(ok=>{if(!ok||!mount()){if(route()==='#'+id)showFallback(id)}});
      syncWorkspaceLanguage(main);return
    }
    if(['focus','flashcards','assignments'].includes(id)){
      setCollapsed(false,true);clearModes();setRoute(id);showPage('fallback');state.active=id;syncNav();
      const mount=()=>{if(route()!=='#'+id)return false;const api=window.__SCHOLARK_V106_POWER__;if(!api?.open)return false;api.open(id);syncWorkspaceLanguage($('#v51-fallback'));return true};
      if(mount())return;
      window.__SCHOLARK_RUNTIME__?.ensure?.(id)?.then(()=>{if(!mount()&&route()==='#'+id)showFallback(id)});
      return
    }
    if(id==='reminders'){
      setCollapsed(false,true);clearModes();setRoute('reminders');showPage('fallback');state.active='reminders';syncNav();
      const mount=()=>{if(route()!=='#reminders')return false;const api=window.__SCHOLARK_NOTIFICATIONS__;if(!api?.open)return false;api.open();syncWorkspaceLanguage($('#v51-fallback'));return true};
      if(mount())return;
      window.__SCHOLARK_RUNTIME__?.ensure?.('reminders')?.then(()=>{if(!mount()&&route()==='#reminders')showFallback('reminders')});
      return
    }
    if(id==='files'){
      setCollapsed(false,true);clearModes();setRoute('files');showPage('fallback');state.active='files';syncNav();
      const mount=()=>{if(route()!=='#files')return false;const api=window.__SCHOLARK_V86_FILES__;if(!api?.open)return false;api.open();syncWorkspaceLanguage($('#v51-fallback'));return true};
      if(mount())return;
      window.__SCHOLARK_RUNTIME__?.ensure?.('files')?.then(()=>{if(!mount()&&route()==='#files')showFallback('files')});
      return
    }
    if(id==='project'){
      setCollapsed(false,true);clearModes();setRoute('project');showPage('fallback');
      const mount=()=>{
        if(route()!=='#project')return;
        const api=window.__SCHOLARK_V64_PROJECTS__;
        if(api?.open){api.open();syncWorkspaceLanguage($('#v51-fallback'));requestAnimationFrame(()=>{if(route()==='#project'&&!$('#v51-fallback .v64-projects'))window.__SCHOLARK_FOUNDATION__?.syncProjectSurface?.()});return true}
        return false;
      };
      const assertProject=()=>{
        if(route()!=='#project')return false;
        setCollapsed(false,true);
        const mounted=!!$('#v51-fallback .v64-projects');
        if(!mounted)mount();
        requestAnimationFrame(()=>{if(route()==='#project'){document.body.classList.remove('v51-collapsed');syncNav('project')}});
        return !!$('#v51-fallback .v64-projects');
      };
      if(mount()){requestAnimationFrame(assertProject);setTimeout(assertProject,90);return}
      window.__SCHOLARK_RUNTIME__?.ensure?.('project')?.then(()=>{if(!assertProject()&&route()==='#project')showFallback('project')});
      [30,90,220].forEach(ms=>setTimeout(assertProject,ms));
      return
    }
    if(['schools','study','book'].includes(id)){openPro(id);setTimeout(()=>syncWorkspaceLanguage(),25);return}
    openNative(id);setTimeout(()=>syncWorkspaceLanguage(),35)
  }
  function goHome(){
    clearModes();
    const homeEpoch=++homeTransitionEpoch;workspaceEntryEpoch++;clearTimeout(workspaceEntryTimer);workspaceEntryTimer=0;clearTimeout(workspaceEntryFailsafe);workspaceEntryFailsafe=0;
    document.documentElement.classList.remove('scholark-workspace-entering');delete document.documentElement.dataset.scholarkWorkspaceEntry;
    document.body.classList.remove('v51-workspace','v51-collapsed','v51-native','v51-studio','v51-pro','v51-schools','v51-study','v51-book','v41-studio-open');document.documentElement.classList.remove('v51-workspace-root');
    if(main){main.style.removeProperty('display');qsa('.v51-page',main).forEach(p=>{p.style.removeProperty('display');p.classList.remove('active')});const fallback=$('#v51-fallback',main);if(fallback)fallback.innerHTML=''}
    const oldUrl=location.href;
    window.history.replaceState(null,'',location.pathname+location.search+'#home');
    const h=$('#v29-home-layer');
    if(h){h.hidden=false;h.removeAttribute('aria-hidden');h.classList.add('v30-native-home');['display','visibility','opacity','pointer-events','position','inset','top','left','right','bottom'].forEach(p=>h.style.removeProperty(p));h.scrollTop=0}
    document.body.classList.add('v55-public-home');
    window.__SCHOLARK_V55_TOPBAR__?.sync?.();
    window.__SCHOLARK_V55_TOPBAR__?.ensureLanguageSelector?.();
    window.dispatchEvent(new CustomEvent('scholark-return-home'));
    window.dispatchEvent(new HashChangeEvent('hashchange',{oldURL:oldUrl,newURL:location.href}));
    window.scrollTo({top:0,behavior:'instant'});
    setTimeout(()=>{if(homeEpoch!==homeTransitionEpoch||workspaceRoute())return;const home=$('#v29-home-layer');if(home){home.hidden=false;home.classList.add('v30-native-home');home.scrollTop=0}window.__SCHOLARK_V55_TOPBAR__?.sync?.();window.__SCHOLARK_V55_TOPBAR__?.ensureLanguageSelector?.();window.__SCHOLARK_V30_DEMO__?.sync?.();window.__SCHOLARK_FOUNDATION__?.repair?.();refreshLogo()},80);
    setTimeout(()=>{if(homeEpoch!==homeTransitionEpoch||workspaceRoute())return;window.__SCHOLARK_V55_TOPBAR__?.ensureLanguageSelector?.()},320)
  }

  function repairSchoolHashRoute(id){
    // Browser history/direct links bypass the sidebar's click handler. Bring
    // the school surface into the current route once, without remounting it
    // during subsequent route cleanup or losing input on keyboard resize.
    if(id==='schools'){
      if(!schoolMountPending&&!(document.body.classList.contains('v51-schools')&&$('#v50-school.open')))openPro('schools');
      return true;
    }
    if(schoolMountPending||document.body.classList.contains('v51-schools')){
      openTool(id);
      return true;
    }
    return false;
  }

  function cleanConflicts(){
    build();sanitizeWorkspace('route-cleanup');$('#v49-sidebar-toggle')?.setAttribute('hidden','');$('#v48-sidebar')?.setAttribute('hidden','');$('#v48-dashboard')?.setAttribute('hidden','');$('#v48-return-home')?.setAttribute('hidden','');qsa('#v41-studio-workspace .v41-mode[data-mode="book"],#v29-home-layer .v29-type[data-mode="book"],#v29-home-layer .v29-tab[data-mode="book"]').forEach(x=>x.remove());
    const active=workspaceRoute();const entryEpoch=active?beginWorkspaceEntry('route-cleanup'):0;document.body.classList.toggle('v51-workspace',active);document.documentElement.classList.toggle('v51-workspace-root',active);if(!active){
      clearModes();document.documentElement.classList.remove('scholark-workspace-entering');
      // Workspace owns the initial hidden state of the public landing layer;
      // restore that state on direct hash navigation as well as goHome().
      if(['','#home','#start'].includes(String(route()||'').toLowerCase())){
        const landing=$('#v29-home-layer');
        if(landing){landing.hidden=false;landing.removeAttribute('aria-hidden');['display','visibility','opacity','pointer-events'].forEach(p=>landing.style.removeProperty(p))}
        window.__SCHOLARK_V55_TOPBAR__?.sync?.();
      }
      return;
    }
    document.body.classList.remove('v55-public-home','v81-home');document.documentElement.classList.remove('v55-public-home');
    if(entryEpoch)scheduleWorkspaceEntryFinish(entryEpoch);
    forceQuality();const h=route();let id='dashboard';if(h.includes('studio')||h.includes('presentation')||h.includes('webpage')||h.includes('document')||h.includes('report')||h.includes('graphic')||h.includes('social'))id='studio';else if(h.includes('schools'))id='schools';else if(h.includes('study'))id='study';else if(h.includes('book'))id='book';else if(h.startsWith('#connect'))id='connect';else if(h==='#ai'||h.startsWith('#ai?'))id='ai';else if(h.includes('tutor'))id='tutor';else if(h.includes('education'))id='education';else if(h.includes('language'))id='language';else if(h.includes('planner'))id='planner';else if(h.includes('focus'))id='focus';else if(h.includes('flashcards'))id='flashcards';else if(h.includes('assignments'))id='assignments';else if(h.includes('reminders'))id='reminders';else if(h.includes('progress'))id='progress';else if(h.includes('goal'))id='goal';else if(h.includes('project'))id='project';else if(h.includes('files'))id='files';state.active=id;syncNav(id);if(repairSchoolHashRoute(id)){refreshLogo();return}if(INACTIVE.has(id)){showComingSoon(id);return}if(id==='project'){setCollapsed(false,true);showPage('fallback');setTimeout(()=>{if(route()==='#project'){window.__SCHOLARK_V64_PROJECTS__?.open?.();syncWorkspaceLanguage($('#v51-fallback'))}},0)}else if(id==='connect'){setCollapsed(false,true);showPage('fallback');window.__SCHOLARK_RUNTIME__?.ensure?.('connect')?.then(()=>{if(route().startsWith('#connect'))window.__SCHOLARK_CONNECT__?.open?.()}).catch(()=>{})}else if(id==='dashboard'&&!document.body.classList.contains('v51-native')&&!document.body.classList.contains('v51-studio')&&!document.body.classList.contains('v51-pro'))showPage('dashboard');refreshLogo()
  }

  addEventListener('hashchange',()=>{if(workspaceRoute())ensureSidebarActions('hashchange');setTimeout(cleanConflicts,40);setTimeout(()=>{refreshLogo();if(workspaceRoute())forceQuality()},220)});
  addEventListener('popstate',()=>{if(workspaceRoute())ensureSidebarActions('popstate');setTimeout(cleanConflicts,40)});
  let viewportRepairTimer=0,viewportRepairRaf=0,viewportPaintRaf=0,viewportRevealTimer=0;
  let lastLayoutWidth=window.innerWidth,lastLayoutHeight=window.innerHeight;
  const editableInWorkspace=()=>{
    const el=document.activeElement;
    return el?.matches?.('textarea,input:not([type=checkbox]):not([type=radio]):not([type=button]):not([type=file]):not([type=range]):not([type=submit]),[contenteditable=true]')&&el.closest('#v51-main,#v50-school')?el:null;
  };
  function paintKeyboardViewport(){
    viewportPaintRaf=0;
    const root=document.documentElement,v=window.visualViewport,editable=editableInWorkspace();
    // Pin the visible surface to the keyboard viewport only when editing at
    // normal zoom. Pinch zoom and browser chrome movement are not keyboard input.
    const keyboard=workspaceRoute()&&!!editable&&!!v&&Math.abs((v.scale||1)-1)<.05&&
      window.matchMedia?.('(pointer: coarse)').matches&&Math.max(window.innerHeight,root.clientHeight)-v.height>100;
    if(!keyboard){
      delete root.dataset.scholaverumKeyboard;root.style.removeProperty('--scholaverum-visible-height');root.style.removeProperty('--scholaverum-visible-top');
      clearTimeout(viewportRevealTimer);return;
    }
    root.dataset.scholaverumKeyboard='open';
    root.style.setProperty('--scholaverum-visible-height',Math.round(v.height)+'px');
    root.style.setProperty('--scholaverum-visible-top',Math.max(0,Math.round(v.offsetTop||0))+'px');
    clearTimeout(viewportRevealTimer);
    viewportRevealTimer=setTimeout(()=>{
      if(document.activeElement!==editable||!editable.isConnected||root.dataset.scholaverumKeyboard!=='open')return;
      const rect=editable.getBoundingClientRect(),top=v.offsetTop||0,bottom=top+v.height;
      if(rect.bottom>bottom-12||rect.top<top)editable.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
    },140);
  }
  function scheduleKeyboardViewport(){if(!viewportPaintRaf)viewportPaintRaf=requestAnimationFrame(paintKeyboardViewport)}
  function scheduleViewportRepair(force=false){
    scheduleKeyboardViewport();
    const w=window.innerWidth,h=window.innerHeight,widthChanged=Math.abs(w-lastLayoutWidth)>2,heightChanged=Math.abs(h-lastLayoutHeight)>2;
    lastLayoutWidth=w;lastLayoutHeight=h;
    // Do not rebuild or run quality setters for every virtual-keyboard frame,
    // or on a pinch-zoom-only VisualViewport resize.
    if(force!==true&&(!widthChanged&&(!heightChanged||editableInWorkspace())))return;
    clearTimeout(viewportRepairTimer);
    viewportRepairTimer=setTimeout(()=>{
      cancelAnimationFrame(viewportRepairRaf);
      viewportRepairRaf=requestAnimationFrame(()=>{
        if(!workspaceRoute())return;
        sanitizeWorkspace('viewport');
        syncLevelScrollControls();
        forceQuality();
        window.__SCHOLARK_FOUNDATION__?.repairDuplicates?.();
      });
    },180);
  }
  addEventListener('resize',()=>scheduleViewportRepair(),{passive:true});
  addEventListener('orientationchange',()=>scheduleViewportRepair(true),{passive:true});
  window.visualViewport?.addEventListener?.('resize',scheduleKeyboardViewport,{passive:true});
  window.visualViewport?.addEventListener?.('scroll',scheduleKeyboardViewport,{passive:true});
  document.addEventListener('focusin',scheduleKeyboardViewport);
  document.addEventListener('focusout',scheduleKeyboardViewport);
  addEventListener('scholark-workspace-change',scheduleKeyboardViewport);
  addEventListener('hashchange',scheduleKeyboardViewport);
  addEventListener('pageshow',()=>scheduleViewportRepair(true));
  let workspaceLanguageTimer=0;
  const scheduleWorkspaceLanguageRefresh=(delay=80)=>{clearTimeout(workspaceLanguageTimer);const run=()=>{if(!workspaceRoute())return;if(document.documentElement.classList.contains('scholark-language-switching')){workspaceLanguageTimer=setTimeout(run,120);return}ensureSidebarActions('language-refresh');renderLevels();syncWorkspaceLanguage(null,true);window.__SCHOLARK_COUNTRY__?.apply?.()};workspaceLanguageTimer=setTimeout(run,delay)};
  addEventListener('scholark-language-applied',()=>scheduleWorkspaceLanguageRefresh(90));
  addEventListener('scholark-language-ready',()=>scheduleWorkspaceLanguageRefresh(120));
  addEventListener('scholark-language-complete',()=>scheduleWorkspaceLanguageRefresh(150));
  addEventListener('scholark-runtime-ready',()=>{if(workspaceRoute())setTimeout(()=>{ensureSidebarActions('runtime-ready');renderLevels();window.__SCHOLARK_COUNTRY__?.apply?.();syncWorkspaceLanguage(null,true)},20)});
  addEventListener('scholark-workspace-change',scheduleDashboardData);
  addEventListener('scholark-country-change',()=>{renderLevels();scheduleDashboardData();setTimeout(()=>window.__SCHOLARK_COUNTRY__?.apply?.(),0)});
  const sidebarActionsObserver=new MutationObserver(()=>{
    if(!workspaceRoute()||!document.body.classList.contains('v51-workspace'))return;
    document.querySelectorAll('#v51-top-actions').forEach(el=>el.remove());
    const box=$('#v51-sidebar-actions',side);
    const homeBtn=$('#v51-home',side);
    const healthy=!!box&&!!$('#v51-help',box)&&!!$('#v51-account',box)&&!!homeBtn&&homeBtn.parentElement===side&&!box.contains(homeBtn)&&document.querySelectorAll('#v51-help').length===1&&document.querySelectorAll('#v51-account').length===1&&document.querySelectorAll('#v51-home').length===1;
    if(healthy)return;
    ensureSidebarActions('mutation-repair');
    window.dispatchEvent(new CustomEvent('scholark-workspace-sidebar-actions-ready'));
  });
  if(document.body)sidebarActionsObserver.observe(document.body,{childList:true,subtree:true});
  else addEventListener('DOMContentLoaded',()=>sidebarActionsObserver.observe(document.body,{childList:true,subtree:true}),{once:true});

  setTimeout(()=>{build();cleanConflicts();if(workspaceRoute()&&!(route()==='#schools'&&(schoolMountPending||(document.body.classList.contains('v51-schools')&&$('#v50-school.open')))))openTool((route().replace('#','').split('-')[0]||'dashboard'))},80);
  window.__SCHOLARK_WORKSPACE__={openTool,clearModes,setCollapsed,syncLanguage:syncWorkspaceLanguage,goHome,ensureSidebarActions:reason=>ensureSidebarActions(reason||'external'),sanitize:reason=>sanitizeWorkspace(reason||'external'),prepareEntry:reason=>beginWorkspaceEntry(reason||'external'),finishEntry:finishWorkspaceEntry,entryState:()=>({epoch:workspaceEntryEpoch,homeEpoch:homeTransitionEpoch,busy:workspaceEntryBusy(),route:route(),bodyWorkspace:document.body.classList.contains('v51-workspace'),bodyPublic:document.body.classList.contains('v55-public-home'),htmlPublic:document.documentElement.classList.contains('v55-public-home')}),getActive:()=>state.active};
})();
