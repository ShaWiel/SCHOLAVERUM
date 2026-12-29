(() => {
  if(window.__SCHOLARK_V93_LANGUAGE_LEARNER__)return;
  window.__SCHOLARK_V93_LANGUAGE_LEARNER__=true;

  const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
  const clean=s=>String(s??'').replace(/\s+/g,' ').trim();
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const STORE='scholark_v93_language_progress',HISTORY='scholark_v93_language_lessons';
  const REVIEW_MIN_GAP=3,REVIEW_MAX_GAP=6,REVIEW_QUESTIONS=12,REVIEW_HISTORY_LIMIT=12;
  const cloud=()=>window.__SCHOLARK_V72_CLOUD__;
  let current=null,busy=false,buildEpoch=0;

  const css=document.createElement('style');css.id='scholark-v93-style';css.textContent=`
    .v93{max-width:1500px;margin:0 auto;padding:12px 30px 72px;box-sizing:border-box;font-family:Inter,system-ui;color:#17191f;background:radial-gradient(circle at 85% 2%,rgba(109,93,252,.11),transparent 28%),radial-gradient(circle at 9% 24%,rgba(201,255,106,.12),transparent 24%)}
    .v93-hero{display:grid;grid-template-columns:minmax(0,1.18fr) minmax(340px,.82fr);gap:18px;align-items:stretch}
    .v93-card,.v93-section{background:rgba(255,255,255,.94);border:1px solid rgba(23,25,31,.08);border-radius:26px;box-shadow:0 22px 70px rgba(31,27,63,.07);min-width:0}
    .v93-card{padding:24px}.v93-section{padding:22px}
    .v93-intro{background:linear-gradient(145deg,#151821 0%,#28224b 58%,#3b2e71 100%);color:#fff;position:relative;overflow:hidden;isolation:isolate;min-height:355px;display:flex;flex-direction:column;justify-content:space-between}
    .v93-intro:before,.v93-intro:after{content:'';position:absolute;border-radius:50%;z-index:-1;filter:blur(2px)}
    .v93-intro:before{width:340px;height:340px;background:rgba(201,255,106,.12);right:-110px;top:-145px}
    .v93-intro:after{width:250px;height:250px;background:rgba(109,93,252,.25);left:-95px;bottom:-135px}
    .v93-intro{background-image:linear-gradient(rgba(255,255,255,.025) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.025) 1px,transparent 1px),linear-gradient(145deg,#151821 0%,#28224b 58%,#3b2e71 100%);background-size:34px 34px,34px 34px,auto}
    .v93-language-orb{position:absolute;right:22px;top:22px;width:128px;height:128px;border-radius:50%;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;background:radial-gradient(circle at 30% 25%,rgba(255,255,255,.22),rgba(201,255,106,.13) 36%,rgba(109,93,252,.34) 100%);border:1px solid rgba(255,255,255,.14);box-shadow:0 22px 60px rgba(0,0,0,.22),inset 0 0 34px rgba(255,255,255,.05);backdrop-filter:blur(8px)}
    .v93-language-orb small{font:900 6px/1 Inter;letter-spacing:.16em;color:#bdb8c7}.v93-language-orb b{display:block;max-width:104px;margin:7px 0 5px;font:950 15px/1.05 Inter;color:#fff;overflow-wrap:anywhere}.v93-language-orb span{display:inline-flex;align-items:center;justify-content:center;min-width:35px;height:24px;padding:0 7px;border-radius:999px;background:#c9ff6a;color:#17191f;font:950 7px Inter}
    .v93-kicker{font:950 8px/1 Inter;letter-spacing:.16em;color:#6d5dfc}.v93-intro .v93-kicker{color:#c9ff6a}
    .v93 h1{font:950 clamp(42px,5.4vw,72px)/.91 Inter;margin:12px 0 14px;letter-spacing:-.062em;max-width:830px}.v93-intro p{max-width:760px;color:#d7d2df;font:650 11px/1.68 Inter;margin:0}
    .v93-flow{display:flex;gap:7px;flex-wrap:wrap;margin:22px 0 2px}.v93-flow span{display:inline-flex;align-items:center;gap:7px;padding:8px 10px;border:1px solid rgba(255,255,255,.1);border-radius:999px;background:rgba(255,255,255,.065);font:850 7px Inter;color:#eeeaf2}.v93-flow span b{display:grid;place-items:center;width:20px;height:20px;border-radius:50%;background:#c9ff6a;color:#17191f;font:950 7px Inter}
    .v93-skill-strip{display:flex;gap:7px;flex-wrap:wrap;margin-top:13px}.v93-skill-strip span{display:inline-flex;align-items:center;gap:6px;padding:7px 9px;border-radius:10px;background:rgba(0,0,0,.17);border:1px solid rgba(255,255,255,.07);font:750 6.8px Inter;color:#d8d4df}.v93-skill-strip span:before{content:'';width:6px;height:6px;border-radius:50%;background:#c9ff6a;box-shadow:0 0 0 3px rgba(201,255,106,.09)}
    .v93-progress-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin-top:22px}.v93-stat{background:rgba(255,255,255,.075);border:1px solid rgba(255,255,255,.08);border-radius:17px;padding:13px;backdrop-filter:blur(6px)}.v93-stat b{display:block;font:950 22px/1 Inter;color:#c9ff6a}.v93-stat span{display:block;margin-top:6px;font:700 7px/1.35 Inter;color:#c9c5d0}
    .v93-setup{position:relative;overflow:hidden}.v93-setup:before{content:'';position:absolute;inset:0 0 auto;height:5px;background:linear-gradient(90deg,#6d5dfc,#c9ff6a)}
    .v93-setup-head{display:flex;align-items:flex-start;justify-content:space-between;gap:14px;margin:4px 0 18px}.v93-setup-head h2{margin:4px 0 5px;font:950 25px/1 Inter;letter-spacing:-.04em}.v93-setup-head p{margin:0;font:650 8.5px/1.45 Inter;color:#77717e}.v93-setup-badge{border-radius:999px;background:#efedff;color:#594dcc;padding:8px 10px;font:900 7px Inter;white-space:nowrap}
    .v93-form{display:grid;gap:12px}.v93-form:before{content:'YOUR LESSON, YOUR PACE';font:950 6.5px Inter;letter-spacing:.14em;color:#9a94a0;margin-bottom:-3px}.v93-row{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.v93-field{min-width:0}.v93-field label{display:flex;align-items:center;justify-content:space-between;font:900 7.5px/1 Inter;letter-spacing:.08em;color:#77717e;margin:0 0 7px}.v93 input,.v93 select,.v93 textarea{width:100%;min-width:0;box-sizing:border-box;border:1px solid rgba(23,25,31,.11);background:#f8f7f4;border-radius:14px;padding:12px 13px;font:750 9px/1.35 Inter;color:#17191f;outline:0;transition:.18s ease}.v93 select{min-height:46px}.v93 textarea{min-height:92px;resize:vertical}.v93 input:focus,.v93 select:focus,.v93 textarea:focus{border-color:#6d5dfc;background:#fff;box-shadow:0 0 0 4px rgba(109,93,252,.09)}
    .v93-intro-copy{padding-top:54px}
    .v93-language-row{position:relative;grid-template-columns:minmax(0,1fr) 44px minmax(0,1fr);align-items:end;gap:8px}.v93-swap{position:static;align-self:end;width:44px;height:46px;border-radius:14px;border:1px solid rgba(109,93,252,.16);background:linear-gradient(180deg,#fbfaff,#efedff);color:#594dcc;display:grid;place-items:center;cursor:pointer;font:950 15px Inter;box-shadow:0 8px 20px rgba(89,77,204,.10);transition:transform .16s ease,box-shadow .16s ease,background .16s ease}.v93-swap:hover{transform:translateY(-1px);background:#e9e5ff;box-shadow:0 11px 24px rgba(89,77,204,.14)}.v93-swap:focus-visible{outline:0;box-shadow:0 0 0 4px rgba(109,93,252,.13)}
    .v93-quick{padding:11px 12px;border-radius:15px;background:linear-gradient(135deg,#f6f4ff,#f6f7f0);border:1px solid rgba(109,93,252,.08)}.v93-quick>span{display:block;margin-bottom:8px;font:900 6.8px Inter;letter-spacing:.12em;color:#7c7585}.v93-quick-list{display:flex;gap:7px;flex-wrap:wrap}.v93-preset{border:1px solid rgba(23,25,31,.08);background:#fff;color:#4f4957;border-radius:999px;padding:8px 10px;font:850 7.2px Inter;cursor:pointer;transition:.15s ease}.v93-preset:hover{background:#17191f;color:#c9ff6a;border-color:#17191f;transform:translateY(-1px)}
    .v93-btn{border:0;border-radius:13px;background:#17191f;color:#fff;padding:12px 14px;font:900 8.5px Inter;cursor:pointer;transition:transform .16s ease,box-shadow .16s ease}.v93-btn:hover{transform:translateY(-1px)}.v93-btn.primary{min-height:48px;background:linear-gradient(135deg,#6d5dfc,#4a3ac8);box-shadow:0 12px 28px rgba(109,93,252,.22)}.v93-btn.lime{background:#c9ff6a;color:#17191f}.v93-btn.ghost{background:#efedff;color:#594dcc}.v93-btn:disabled{opacity:.5;cursor:wait;transform:none}
    .v93-status{min-height:17px;margin-top:2px;font:750 8px/1.4 Inter;color:#6257c6}.v93-results{display:grid;gap:14px;margin-top:18px}.v93-section{position:relative;overflow:hidden}.v93-section:before{content:'';position:absolute;left:0;top:22px;bottom:22px;width:3px;border-radius:99px;background:linear-gradient(#6d5dfc,#c9ff6a);opacity:.8}.v93-section h2,.v93-section h3{margin:0 0 10px;font:950 23px/1 Inter;letter-spacing:-.038em}.v93-section p{font:650 9.5px/1.65 Inter;color:#5f5a66}.v93-objectives{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:8px;margin-top:14px}.v93-chip{padding:11px 12px;border-radius:13px;background:linear-gradient(135deg,#f2efff,#f8f7ff);border:1px solid rgba(109,93,252,.08);font:750 8px/1.45 Inter;color:#5148a9}
    .v93-vocab{display:grid;grid-template-columns:repeat(auto-fit,minmax(245px,1fr));gap:10px}.v93-word{border:1px solid rgba(23,25,31,.075);border-radius:18px;padding:15px;background:linear-gradient(145deg,#fff,#f9f8f4);box-shadow:0 8px 24px rgba(31,27,63,.04);transition:.16s ease}.v93-word:hover{transform:translateY(-2px);box-shadow:0 14px 32px rgba(31,27,63,.075)}.v93-word strong{display:block;font:950 18px/1.15 Inter}.v93-word .v93-native{display:block;margin-top:5px;font:800 9px Inter;color:#6558c8}.v93-word small{display:block;margin-top:6px;color:#7a7580;font:700 7.5px/1.4 Inter}.v93-word p{margin:9px 0 0}.v93-actions{display:flex;gap:6px;flex-wrap:wrap;margin-top:10px}.v93-mini{border:0;border-radius:10px;background:#17191f;color:#fff;padding:8px 10px;font:850 7px Inter;cursor:pointer}.v93-mini.alt{background:#eae7ff;color:#5448c5}
    .v93-grammar{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:10px}.v93-grammar-card{border:1px solid rgba(23,25,31,.06);border-radius:18px;background:#f6f4ef;padding:16px}.v93-grammar-card b{font:950 11px Inter}.v93-examples{margin:8px 0 0;padding-left:17px}.v93-examples li{font:700 8px/1.5 Inter;margin:4px 0}
    .v93-dialogue{display:grid;gap:8px}.v93-line{display:grid;grid-template-columns:86px minmax(0,1fr) auto;gap:11px;align-items:start;padding:12px 13px;border-radius:15px;background:#f7f6f3;border:1px solid rgba(23,25,31,.05)}.v93-line b{font:900 8px Inter;color:#6d5dfc}.v93-line strong{display:block;font:850 10px/1.45 Inter}.v93-line span{display:block;margin-top:4px;font:650 8px/1.4 Inter;color:#777}
    .v93-exercise{border-top:1px solid #ece9e4;padding:15px 0}.v93-exercise:first-child{border-top:0}.v93-exercise b{font:900 9px/1.45 Inter}.v93-choices{display:flex;gap:7px;flex-wrap:wrap;margin-top:9px}.v93-choice{padding:8px 10px;border-radius:10px;background:#f0eff7;font:750 7.5px Inter}.v93-answer{display:none;margin-top:10px;padding:11px;border-radius:11px;background:#ecffe1;font:700 8px/1.5 Inter}.v93-answer.open{display:block}
    .v93-review-head{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:16px;align-items:start}.v93-review-pill{display:inline-flex;align-items:center;justify-content:center;border-radius:999px;background:#17191f;color:#c9ff6a;padding:9px 12px;font:900 7px Inter;white-space:nowrap}.v93-review-meta{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px}.v93-review-meta span{border:1px solid rgba(109,93,252,.10);background:#f5f3ff;color:#594dcc;border-radius:999px;padding:7px 9px;font:850 7px Inter}.v93-review-question{padding:16px 0;border-top:1px solid #ece9e4}.v93-review-question:first-child{border-top:0}.v93-review-question>strong{display:block;font:900 9.5px/1.5 Inter}.v93-review-options{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-top:10px}.v93-review-choice{border:1px solid rgba(23,25,31,.09);background:#f7f6fb;color:#2c2935;border-radius:12px;padding:10px 11px;text-align:left;font:780 8px/1.4 Inter;cursor:pointer;transition:.15s ease}.v93-review-choice:hover:not(:disabled){transform:translateY(-1px);border-color:rgba(109,93,252,.28);background:#f0edff}.v93-review-choice:disabled{cursor:default}.v93-review-choice.correct{background:#e9ffd9;border-color:#73b743;color:#285c16}.v93-review-choice.incorrect{background:#fff0f0;border-color:#e57c7c;color:#9b3030}.v93-review-feedback{min-height:18px;margin-top:8px;font:800 8px/1.45 Inter;color:#6257c6}.v93-review-progress{height:7px;background:#eceaf0;border-radius:999px;overflow:hidden;margin-top:12px}.v93-review-progress>i{display:block;height:100%;width:0;background:linear-gradient(90deg,#6d5dfc,#c9ff6a);transition:width .2s ease}.v93-grade{margin-top:14px;padding:17px;border-radius:18px;background:linear-gradient(135deg,#17191f,#28224b);color:#fff;display:grid;grid-template-columns:auto 1fr;gap:14px;align-items:center}.v93-grade b{font:950 30px/1 Inter;color:#c9ff6a}.v93-grade span{font:750 8px/1.55 Inter;color:#ddd7e6}
    .v93-library-btn{width:100%;margin-top:14px;min-height:48px}.v93-review-offer{margin-top:14px;padding:16px;border-radius:18px;background:linear-gradient(135deg,#17191f,#30285e);color:#fff;display:flex;align-items:center;justify-content:space-between;gap:14px}.v93-review-offer b{font:950 13px Inter}.v93-review-offer p{margin:4px 0 0;color:#d9d5e0;font:650 9px/1.45 Inter}.v93-review-offer-actions{display:flex;gap:7px;flex-wrap:wrap}.v93-library-modal{position:fixed;inset:0;z-index:2147483647;background:rgba(12,13,17,.72);backdrop-filter:blur(9px);display:grid;place-items:center;padding:18px}.v93-library-card{width:min(920px,96vw);max-height:86vh;overflow:auto;background:#fff;border-radius:24px;padding:20px;box-shadow:0 28px 90px rgba(0,0,0,.3)}.v93-library-top{display:flex;align-items:center;justify-content:space-between;gap:12px}.v93-library-top h2{margin:0;font:950 24px Inter}.v93-library-list{display:grid;gap:8px;margin-top:15px}.v93-library-row{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:10px;align-items:center;padding:13px;border:1px solid rgba(23,25,31,.09);border-radius:15px;background:#faf9f7}.v93-library-row b{display:block;font:900 10px Inter}.v93-library-row span{display:block;margin-top:4px;font:650 8px Inter;color:#777}.v93-library-top-actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.v93-library-top-actions .danger{background:#ffeaea;color:#933!important}.v93-library-top-actions button:disabled{opacity:.45;cursor:not-allowed}.v93-library-actions{display:flex;gap:6px}.v93-library-actions button{border:0;border-radius:9px;padding:8px 10px;font:850 8px Inter;cursor:pointer}.v93-library-actions .danger{background:#fff0f0;color:#943c3c}@media(max-width:650px){.v93-review-offer,.v93-library-row{display:block}.v93-review-offer-actions,.v93-library-actions{margin-top:10px}}
    .v93-footer{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}.v93-footer-actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.v93-footer-actions .v93-btn{min-width:112px}.v93-history-wrap{margin-top:18px}.v93-history-head{display:flex;align-items:end;justify-content:space-between;gap:16px;margin-bottom:13px}.v93-history-head p{margin:0;max-width:560px}.v93-history{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:9px}.v93-history button{border:1px solid rgba(23,25,31,.07);background:linear-gradient(145deg,#fff,#f8f7f3);border-radius:16px;padding:13px;text-align:left;cursor:pointer;transition:.16s ease}.v93-history button:hover{transform:translateY(-2px);border-color:rgba(109,93,252,.2)}.v93-history b{display:block;font:900 9px Inter}.v93-history span{display:block;margin-top:5px;font:650 7.5px/1.45 Inter;color:#777}.v93-pronounce{margin-top:8px;font:750 8px/1.4 Inter;color:#5e52c1}
    @media(max-width:1050px){.v93{padding:26px 18px 60px}.v93-hero{grid-template-columns:1fr}.v93-row{grid-template-columns:1fr 1fr}.v93-intro{min-height:auto}.v93-intro-copy{padding-top:54px}}@media(max-width:620px){.v93{padding:24px 11px 50px}.v93-row,.v93-language-row{grid-template-columns:1fr}.v93-progress-grid{grid-template-columns:1fr 1fr}.v93-line{grid-template-columns:1fr}.v93-line .v93-mini{justify-self:start}.v93-language-row .v93-swap{margin:-2px auto 0;width:52px;height:38px}.v93-language-row .v93-swap:hover{transform:translateY(-1px)}.v93-language-orb{position:static;width:auto;height:auto;border-radius:16px;display:grid;grid-template-columns:auto 1fr auto;gap:8px;text-align:left;justify-content:stretch;margin:14px 0;padding:10px 12px}.v93-language-orb b{margin:0;max-width:none}.v93-intro-copy{padding-top:0}.v93 h1{font-size:42px;padding-right:0}.v93-review-head{grid-template-columns:1fr}.v93-review-options{grid-template-columns:1fr}.v93-grade{grid-template-columns:1fr}.v93-card,.v93-section{border-radius:21px;padding:18px}}
    .v93 .v93-form:before{display:none}
    #v51-main .v93 .v93-field label{font-size:14px!important;line-height:1.35;letter-spacing:0}
    #v51-main .v93 :is(input,select,textarea){font-size:16px!important;line-height:1.5}
    #v51-main .v93 :is(.v93-btn,.v93-mini,.v93-preset,.v93-review-choice,.v93-choice){font-size:14px!important;min-height:44px;line-height:1.4}
    #v51-main .v93 .v93-btn.primary{min-height:52px;font-size:16px!important}
    #v51-main .v93 :is(.v93-setup-head p,.v93-intro p,.v93-section p,.v93-word small,.v93-history span,.v93-review-feedback,.v93-status,.v93-answer,.v93-chip,.v93-examples li){font-size:14px!important;line-height:1.55}
    #v51-main .v93 :is(.v93-exercise b,.v93-review-question>strong,.v93-line strong,.v93-word .v93-native){font-size:16px!important;line-height:1.5}
    #v51-main .v93 :is(.v93-stat span,.v93-flow span,.v93-skill-strip span,.v93-line span,.v93-line b){font-size:12px!important;line-height:1.45}
    #v51-main .v93 :is(.v93-btn,.v93-mini,.v93-preset,.v93-choice,.v93-review-choice):focus-visible{outline:3px solid #6d5dfc;outline-offset:3px}
    .v93-conversation-choice{display:grid;gap:10px;padding:14px;border:1px solid #ddd9fa;background:#f4f2ff;border-radius:16px;color:#252243}
    .v93-conversation-choice strong{font:800 16px/1.35 Inter,system-ui}
    .v93-conversation-choice p{margin:0;font:500 14px/1.5 Inter,system-ui;color:#514b68}
    #v93-conversation[hidden]{display:none!important}
    #v93-conversation{display:grid;gap:16px;min-width:0;scroll-margin-top:18px}
    .v93-conv-head{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap}
    .v93-conv-head h2{margin:3px 0 7px!important}.v93-conv-head p{margin:0;color:#575268}
    .v93-conv-meta{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
    .v93-conv-meta span{padding:6px 10px;background:#eeebff;border-radius:8px;font:700 13px/1.4 Inter,system-ui;color:#4235a7}
    .v93-conv-thread{display:flex;flex-direction:column;gap:16px;max-height:min(54vh,620px);min-height:140px;overflow:auto;overscroll-behavior:contain;padding:6px;scrollbar-gutter:stable}
    .v93-conv-turn{max-width:88%;min-width:0;padding:14px 16px;border:1px solid #e4e0f1;border-radius:17px;background:#f5f2ff;color:#25213b;overflow-wrap:anywhere}
    .v93-conv-turn.user{align-self:flex-end;background:#e9f5db;border-color:#cbdcb5;color:#1e361d}
    .v93-conv-turn.assistant{align-self:flex-start}
    .v93-conv-turn .v93-conv-name{display:block;font:700 13px/1.3 Inter,system-ui;color:#5a526b;margin-bottom:7px}
    .v93-conv-turn .v93-conv-text{font:650 18px/1.55 Inter,system-ui;white-space:pre-wrap;unicode-bidi:plaintext}
    .v93-conv-turn details{margin-top:10px;padding-top:8px;border-top:1px solid #dcd7ed;font:500 15px/1.55 Inter,system-ui}
    .v93-conv-turn summary{cursor:pointer;min-height:32px;color:#4939ae;font-weight:700}
    .v93-conv-feedback{background:#faf9f5;border-left:3px solid #6d5dfc;padding:10px 12px;border-radius:8px;margin:10px 0 0;font:500 14px/1.6 Inter,system-ui;overflow-wrap:anywhere}
    .v93-conv-feedback b{display:block;margin-bottom:4px}
    .v93-conv-tools{display:flex;gap:8px;flex-wrap:wrap;margin-top:9px}
    .v93-conv-compose{display:grid;gap:9px;min-width:0}
    .v93-conv-compose label{font:750 15px/1.4 Inter,system-ui}
    #v93-conv-input{min-height:92px;width:100%;max-width:100%;font-size:16px!important;white-space:pre-wrap;resize:vertical}
    .v93-conv-actions{display:flex;align-items:stretch;gap:8px;flex-wrap:wrap}
    .v93-conv-actions #v93-conv-send{flex:1;min-width:145px}
    #v51-main .v93 .v93-conv-auto{display:flex;align-items:center;gap:9px;font:650 14px/1.4 Inter,system-ui;min-height:44px}#v51-main .v93 .v93-conv-auto input{width:22px;height:22px;min-width:22px;accent-color:#6d5dfc}
    .v93-conv-info{font:500 13px/1.5 Inter,system-ui;color:#575268}
    .v93-conv-status{min-height:22px;font:700 14px/1.5 Inter,system-ui;color:#5645bd}
    .v93-conv-status.is-error{color:#9c3030}
    .v93-short-answer{display:grid;gap:8px;margin-top:12px}
    .v93-short-answer textarea{min-height:64px}
    @media(max-width:620px){.v93-conv-turn{max-width:96%}.v93-conv-thread{max-height:min(48vh,480px);padding:3px}.v93-conv-actions>*{flex:1 1 135px}.v93-conv-head>.v93-conv-actions{width:100%}.v93-conv-text{font-size:17px!important}}
  `;document.head.appendChild(css);

  function langs(){return window.__SCHOLARK_I18N__?.langs||[['en','English'],['nl','Dutch'],['es','Spanish'],['fr','French']].sort((a,b)=>a[1].localeCompare(b[1],'en'))}
  function langName(code){return window.__SCHOLARK_I18N__?.languageName?.(code)||langs().find(x=>x[0]===code)?.[1]||code}
  function uiCode(){return window.__SCHOLARK_I18N__?.code?.()||localStorage.getItem('scholark_ui_language')||'en'}
  function options(selected){return langs().map(([v,n])=>'<option value="'+esc(v)+'" '+(v===selected?'selected':'')+'>'+esc(n)+'</option>').join('')}
  const CONVERSATION_SCENARIOS=Object.freeze({
    A0:['Say hello and introduce yourself','Recognise numbers and ask the price','Ask for water or a snack','Say where you are from','Say yes, no, please and thank you','Name colours and everyday objects',"Choose a fruit at the market", "Ask someone to repeat a word", "Count tickets for a bus", "Greet a classmate and say goodbye", "Ask the time", "Name objects in a classroom"],
    A1:['Meet a new friend','Order food at a café','Ask for directions','Buy clothes in a shop','Talk about family and hobbies','Make a simple appointment',"Buy a train ticket", "Describe your favourite meal", "Invite a neighbour for tea", "Find a lost bag", "Ask about opening hours", "Introduce a friend at school"],
    A2:['Check in at a hotel','Make plans for the weekend','Return an item to a shop','Describe your daily routine','Ask for help at a train station','Tell a friend about a past trip',"Change a hotel reservation", "Describe a celebration", "Explain why you missed a bus", "Compare two apartments", "Arrange a group outing", "Ask a teacher for extra help"],
    B1:['Discuss a film or book','Explain a problem to customer service','Have a job interview','Plan a trip with a friend','Share an opinion on school or work','Tell an interesting story',"Persuade a friend to try a new hobby", "Handle a delayed flight", "Explain a local tradition", "Disagree about a group project", "Describe an unexpected challenge", "Interview a volunteer"],
    B2:['Negotiate a work deadline','Discuss cultural differences','Debate remote work','Resolve a misunderstanding politely','Take part in a team meeting','Discuss a news topic without assuming current facts',"Pitch an idea to a sponsor", "Mediate a conflict between friends", "Discuss study abroad tradeoffs", "Challenge a misleading advertisement", "Handle a dissatisfied client", "Explain competing budget priorities"],
    C1:['Lead a complex project discussion','Defend an argument in a respectful debate','Give nuanced feedback to a colleague','Discuss literature and interpretation','Resolve a diplomatic disagreement','Explain a technical topic to a non-expert',"Chair a public consultation", "Defend a research method", "Discuss bias in reporting", "Respond to critical peer review", "Discuss translation choices", "Build consensus in a divided team"],
    C2:['Navigate a subtle disagreement','Discuss humour, idioms and register','Conduct a sophisticated interview','Negotiate a complex agreement','Debate an ethical dilemma','Analyse a challenging cultural or philosophical idea',"Interpret irony in a speech", "Reframe a polarising proposal", "Cross-examine a philosophical claim", "Debate the limits of artistic freedom", "Explain an ambiguous literary ending", "Switch between formal and colloquial registers"]
  });
  const speechLang=code=>code==='zh'||code==='cmn'?'zh-CN':code==='pt'?'pt-PT':code||'en';
  const conversationOwner=()=>window.__SCHOLARK_TEST_MODE__?'test':String(cloud()?.currentSession?.()?.user?.id||'guest');
  let conversation=null,recognizer=null;
  const conversationId=()=>globalThis.crypto?.randomUUID?.()||('language-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2));
  function clearMic(){if(recognizer){const old=recognizer;recognizer=null;try{old.abort()}catch{}}}
  function activeConversation(){
    if(conversation&&conversation.owner!==conversationOwner()){clearMic();conversation=null}
    return conversation;
  }
  function conversationConfig(){
    const targetCode=$('#v93-target')?.value,supportCode=$('#v93-support')?.value,level=$('#v93-level')?.value||'A1',choice=$('#v93-scenario')?.value||'0';
    const choices=CONVERSATION_SCENARIOS[level]||CONVERSATION_SCENARIOS.A1;
    const scenario=choice==='custom'?(clean($('#v93-topic')?.value).slice(0,550)||'Open everyday conversation'):choice==='free'?'Free conversation about everyday topics':choices[Number(choice)]||choices[0];
    return {targetCode,supportCode,level,scenario};
  }
  function updateScenarios(){
    const select=$('#v93-scenario');if(!select)return;const level=$('#v93-level')?.value||'A1';
    select.innerHTML=(CONVERSATION_SCENARIOS[level]||CONVERSATION_SCENARIOS.A1).map((name,i)=>'<option value="'+i+'">'+esc(name)+'</option>').join('')+'<option value="free">Free conversation</option><option value="custom">Use my lesson topic</option>';
    window.__SCHOLARK_I18N__?.apply?.(select.parentElement);
  }
  function selectScenarioFromLesson(row){
    if(!row||!$('#v93-target'))return;
    for(const [id,value] of [['v93-target',row.targetCode],['v93-support',row.supportCode],['v93-level',row.level],['v93-topic',row.topic||row.result?.title||'']]){const el=$('#'+id);if(el)el.value=value}
    syncHeroLanguage();renderStats(row.targetCode);updateScenarios();$('#v93-scenario').value='custom';beginConversation();
  }
  function beginConversation(){
    const config=conversationConfig(),st=$('#v93-status');
    if(!config.targetCode||!config.supportCode||config.targetCode===config.supportCode){if(st)st.textContent='Choose a different language for learning and for explanations.';return}
    let old=activeConversation();
    if(old&&['targetCode','supportCode','level','scenario'].every(k=>old[k]===config[k])){
      renderConversation(true);if(!old.messages.length&&!old.busy&&!old.error)sendConversation(true);return;
    }
    if(old&&(old.messages.length||old.draft||old.busy)){
      if(old.busy){if(st)st.textContent='Wait for the current AI reply before starting a different conversation.';renderConversation(true);return}
      if(!window.confirm('Start a new conversation? The current practice chat will be cleared.')){renderConversation(true);return}
    }
    clearMic();conversation={...config,owner:conversationOwner(),id:conversationId(),messages:[],draft:'',busy:false,error:'',pending:null,autoSpeak:false,translations:new Set(),hints:new Set()};
    renderConversation(true);sendConversation(true);
  }
  function conversationMessageHTML(message,index,c){
    if(message.role==='user')return '<article class="v93-conv-turn user"><span class="v93-conv-name">You</span><div class="v93-conv-text v93-ai" dir="auto" lang="'+esc(c.targetCode)+'">'+esc(message.content)+'</div></article>';
    const r=message.result||{},showTranslation=c.translations.has(index),showHint=c.hints.has(index);
    return '<article class="v93-conv-turn assistant"><span class="v93-conv-name">AI language partner</span><div class="v93-conv-text v93-ai" dir="auto" lang="'+esc(c.targetCode)+'">'+esc(message.content)+'</div>'+
      '<div class="v93-conv-tools"><button type="button" class="v93-mini" data-v93-conv-listen="'+index+'">Listen</button><button type="button" class="v93-mini alt" data-v93-conv-slow="'+index+'">Listen slowly</button></div>'+
      '<details data-v93-conv-translation="'+index+'" '+(showTranslation?'open':'')+'><summary>Show translation</summary><div class="v93-ai" dir="auto" lang="'+esc(c.supportCode)+'">'+esc(r.translation||'')+'</div></details>'+
      (r.feedback||r.corrected?'<div class="v93-conv-feedback"><b>Coach feedback</b><div class="v93-ai" dir="auto" lang="'+esc(c.supportCode)+'">'+esc(r.feedback||'')+'</div>'+(r.corrected?'<div><strong>Natural wording:</strong> <span class="v93-ai" dir="auto" lang="'+esc(c.targetCode)+'">'+esc(r.corrected)+'</span></div>':'')+'</div>':'')+
      (r.suggestion?'<details data-v93-conv-hint="'+index+'" '+(showHint?'open':'')+'><summary>Need help replying?</summary><p class="v93-ai" dir="auto" lang="'+esc(c.targetCode)+'">'+esc(r.suggestion)+'</p><button type="button" class="v93-mini alt" data-v93-conv-use="'+index+'">Use this example in my reply</button></details>':'')+'</article>';
  }
  function renderConversation(scroll=false){
    const host=$('#v93-conversation'),c=activeConversation();if(!host)return;
    if(!c){host.hidden=true;host.innerHTML='';return}
    host.hidden=false;
    const micAvailable=!!(window.SpeechRecognition||window.webkitSpeechRecognition),ready=!!c.messages.length&&!c.busy;
    host.innerHTML='<div class="v93-conv-head"><div><div class="v93-conv-meta"><span>'+esc(langName(c.targetCode))+' · '+esc(c.level)+'</span><span>'+esc(langName(c.supportCode))+' support</span></div><h2>Practise with your AI language partner</h2><p class="v93-ai">'+esc(c.scenario)+'</p></div><div class="v93-conv-actions"><button type="button" class="v93-btn ghost" id="v93-conv-reset" '+(c.busy?'disabled':'')+'>New conversation</button></div></div>'+
      '<div class="v93-conv-thread" id="v93-conv-thread" role="log" aria-label="Language conversation" aria-live="off">'+(c.messages.length?c.messages.map((m,i)=>conversationMessageHTML(m,i,c)).join(''):'<p>Let your language partner start the conversation.</p>')+'</div>'+
      '<form class="v93-conv-compose" id="v93-conv-form"><label for="v93-conv-input">Your reply in '+esc(langName(c.targetCode))+'</label><textarea id="v93-conv-input" dir="auto" lang="'+esc(c.targetCode)+'" maxlength="1500" rows="3" placeholder="Type your reply here…" '+(ready?'':'disabled')+'>'+esc(c.draft)+'</textarea><div class="v93-conv-actions"><button type="submit" class="v93-btn primary" id="v93-conv-send" '+(ready?'':'disabled')+'>Send reply</button><button type="button" class="v93-btn ghost" id="v93-conv-mic" '+(ready&&micAvailable?'':'disabled')+'>Speak using microphone</button>'+(!c.messages.length&&c.error?'<button type="button" class="v93-btn lime" id="v93-conv-retry">Try starting again</button>':'')+'</div><div class="v93-conv-status'+(c.error?' is-error':'')+'" id="v93-conv-status" role="status" aria-live="polite">'+esc(c.busy?'Your AI partner is preparing a reply…':c.error||'')+'</div><label class="v93-conv-auto"><input type="checkbox" id="v93-conv-auto" '+(c.autoSpeak?'checked':'')+' '+(('speechSynthesis'in window)?'':'disabled')+'> Read AI replies aloud automatically</label><div class="v93-conv-info">'+(micAvailable?'Microphone uses your browser’s speech recognition. Review the text before sending.':'Speech recognition is not available in this browser. You can still type and listen.')+' AI replies use the existing AI chat allowance. Conversations are kept for this browser session only.</div></form>';
    const input=$('#v93-conv-input',host),thread=$('#v93-conv-thread',host);
    input.oninput=()=>{if(activeConversation()===c)c.draft=input.value};
    $('#v93-conv-form',host).onsubmit=e=>{e.preventDefault();sendConversation(false)};
    $('#v93-conv-reset',host).onclick=()=>{if(c.messages.length&&!window.confirm('Clear this conversation and start again?'))return;clearMic();conversation=null;beginConversation()};
    $('#v93-conv-mic',host).onclick=()=>dictateConversation(c);
    $('#v93-conv-auto',host).onchange=e=>{if(activeConversation()===c)c.autoSpeak=e.currentTarget.checked};
    const retry=$('#v93-conv-retry',host);if(retry)retry.onclick=()=>sendConversation(true);
    $$('[data-v93-conv-listen]',host).forEach(b=>b.onclick=()=>speak(c.messages[Number(b.dataset.v93ConvListen)]?.content||'',c.targetCode,0.9));
    $$('[data-v93-conv-slow]',host).forEach(b=>b.onclick=()=>speak(c.messages[Number(b.dataset.v93ConvSlow)]?.content||'',c.targetCode,0.65));
    $$('[data-v93-conv-translation]',host).forEach(d=>d.ontoggle=()=>{const i=Number(d.dataset.v93ConvTranslation);if(d.open)c.translations.add(i);else c.translations.delete(i)});
    $$('[data-v93-conv-hint]',host).forEach(d=>d.ontoggle=()=>{const i=Number(d.dataset.v93ConvHint);if(d.open)c.hints.add(i);else c.hints.delete(i)});
    $$('[data-v93-conv-use]',host).forEach(b=>b.onclick=()=>{if(c.busy||activeConversation()!==c)return;const value=c.messages[Number(b.dataset.v93ConvUse)]?.result?.suggestion||'';if(input.value.trim()&&!window.confirm('Replace your draft with this example?'))return;input.value=value.slice(0,1500);c.draft=input.value;input.focus()});
    if(thread)thread.scrollTop=thread.scrollHeight;
    window.__SCHOLARK_I18N__?.apply?.(host);
    if(scroll)host.scrollIntoView({block:'start',behavior:'auto'});
  }
  async function sendConversation(start=false){
    const c=activeConversation();if(!c||c.busy||start!==!c.messages.length)return;
    const prompt=start?'Begin the roleplay with one natural question.':String(c.draft||'').trim();
    if(!prompt||prompt.length>1500){const status=$('#v93-conv-status');if(status)status.textContent='Type a reply of up to 1,500 characters.';return}
    const request=window.__SCHOLARK_WORKSPACE_CORE__?.ai?.request;if(!request){c.error='AI is still loading. Please try again.';renderConversation();return}
    clearMic();c.busy=true;c.error='';
    const key=(start?'start:':'reply:')+prompt;
    if(c.pending?.key!==key)c.pending={key,id:conversationId()};
    renderConversation();
    try{
      const history=c.messages.slice(-24).map(m=>({role:m.role,content:m.content.slice(0,2000)}));
      const payload={targetLanguage:langName(c.targetCode),targetLanguageCode:c.targetCode,nativeLanguage:langName(c.supportCode),supportLanguageCode:c.supportCode,language:langName(c.supportCode),proficiency:c.level,learningGoal:'Conversation',context:c.scenario,prompt,history,conversationStart:start};
      const data=await request('language_conversation',payload,{timeoutMs:195000,requestId:c.pending.id});
      if(activeConversation()!==c)return;
      const r=data?.result;
      if(!r||!['reply','translation','feedback','corrected','suggestion'].every(k=>typeof r[k]==='string'&&r[k].length<=2000)||!r.reply.trim()||!r.translation.trim()||!r.suggestion.trim())throw Error('No usable reply was received. Try again.');
      if(!start)c.messages.push({role:'user',content:prompt});
      c.messages.push({role:'assistant',content:r.reply,result:{translation:r.translation,feedback:r.feedback,corrected:r.corrected,suggestion:r.suggestion}});
      c.draft='';c.pending=null;if(c.autoSpeak&&String(location.hash||'').toLowerCase()==='#language')speak(r.reply,c.targetCode,0.9);
    }catch(e){if(activeConversation()===c)c.error=clean(e?.message||e)||'Could not reach the AI. Your draft is safe; try again.'}
    finally{c.busy=false;if(activeConversation()===c&&String(location.hash||'').toLowerCase()==='#language')renderConversation()}
  }
  function dictateConversation(c){
    const SR=window.SpeechRecognition||window.webkitSpeechRecognition,host=$('#v93-conv-status'),input=$('#v93-conv-input');if(!SR||!host||!input||c.busy||activeConversation()!==c)return;
    if(recognizer){clearMic();host.textContent='Microphone stopped.';$('#v93-conv-mic').textContent='Speak using microphone';return}
    let rec;try{rec=new SR();rec.lang=speechLang(c.targetCode);rec.interimResults=false;rec.maxAlternatives=1;recognizer=rec;$('#v93-conv-mic').textContent='Stop microphone';host.textContent='Listening… speak in '+langName(c.targetCode)+'.';}
    catch{host.textContent='Microphone unavailable. Type your reply instead.';return}
    rec.onresult=e=>{if(recognizer!==rec||activeConversation()!==c)return;const heard=clean(e.results?.[0]?.[0]?.transcript);if(heard){c.draft=((c.draft?c.draft+' ':'')+heard).slice(0,1500);const field=$('#v93-conv-input');if(field)field.value=c.draft;host.textContent='Review your transcribed reply and send it when ready.'}};
    rec.onerror=()=>{if(recognizer===rec)host.textContent='Could not capture speech. Check microphone permission or type your reply.'};
    rec.onend=()=>{if(recognizer===rec){recognizer=null;const mic=$('#v93-conv-mic');if(mic)mic.textContent='Speak using microphone';if(host.textContent.startsWith('Listening'))host.textContent='No speech was captured. Try again or type your reply.'}};
    try{rec.start()}catch{clearMic();const mic=$('#v93-conv-mic');if(mic)mic.textContent='Speak using microphone';host.textContent='Microphone could not start. Type your reply instead.'}
  }
  function loadProgress(){try{return JSON.parse(localStorage.getItem(STORE)||'{}')||{}}catch{return{}}}
  function saveProgress(p){try{localStorage.setItem(STORE,JSON.stringify(p))}catch{}}
  function lessonHistory(){try{return JSON.parse(localStorage.getItem(HISTORY)||'[]')||[]}catch{return[]}}
  function saveHistory(row){let h=lessonHistory();h=[row,...h.filter(x=>x.id!==row.id)].slice(0,20);try{localStorage.setItem(HISTORY,JSON.stringify(h))}catch{}}

  async function ctx(){const c=cloud(),s=await c?.session?.();return c&&s?.user?.id?{c,s,uid:s.user.id}:null}
  function compactReviews(rows){
    const seen=new Set();
    return (Array.isArray(rows)?rows:[]).filter(x=>x&&typeof x==='object').sort((a,b)=>(Number(b.at)||0)-(Number(a.at)||0)).filter(x=>{const id=String(x.id||x.at||'');if(!id||seen.has(id))return false;seen.add(id);return true}).slice(0,REVIEW_HISTORY_LIMIT);
  }
  function compactTopics(rows){
    const seen=new Set();
    return (Array.isArray(rows)?rows:[]).filter(x=>x&&typeof x==='object').sort((a,b)=>(Number(b.at)||0)-(Number(a.at)||0)).filter(x=>{const k=clean(x.topic||x.title).toLowerCase();if(!k||seen.has(k))return false;seen.add(k);return true}).slice(0,10);
  }
  async function loadCloudProgress(code){
    try{
      const x=await ctx();if(!x)return;
      const r=await x.c.request('/rest/v1/language_learning_progress?select=language_code,level,xp,streak,lessons_completed,last_topic,data,updated_at&user_id=eq.'+encodeURIComponent(x.uid)+'&language_code=eq.'+encodeURIComponent(code)+'&limit=1',{method:'GET'});
      const d=await r.json().catch(()=>[]),row=Array.isArray(d)?d[0]:d;if(!r.ok||!row)return;
      const p=loadProgress(),local=p[code]||{},data=row.data&&typeof row.data==='object'?row.data:{},remoteAt=Date.parse(row.updated_at||'')||0,localAt=Number(local.updatedAt)||0,remoteIsNewer=remoteAt>=localAt;
      p[code]={
        ...local,
        xp:Math.max(Number(local.xp)||0,Number(row.xp)||0),
        streak:remoteIsNewer?(Number(row.streak)||0):(Number(local.streak)||0),
        lessons:Math.max(Number(local.lessons)||0,Number(row.lessons_completed)||0),
        level:remoteIsNewer?(row.level||local.level||'A1'):(local.level||row.level||'A1'),
        lastTopic:remoteIsNewer?(row.last_topic||local.lastTopic||''):(local.lastTopic||row.last_topic||''),
        lastDay:remoteIsNewer?(data.lastDay||local.lastDay||''):(local.lastDay||data.lastDay||''),
        attempts:Math.max(Number(local.attempts)||0,Number(data.attempts)||0),
        correct:Math.max(Number(local.correct)||0,Number(data.correct)||0),
        incorrect:Math.max(Number(local.incorrect)||0,Number(data.incorrect)||0),
        lastWeakTopic:(remoteIsNewer?data.lastWeakTopic:local.lastWeakTopic)||data.lastWeakTopic||local.lastWeakTopic||'',
        lastCompletedLesson:(remoteIsNewer?data.lastCompletedLesson:local.lastCompletedLesson)||data.lastCompletedLesson||local.lastCompletedLesson||'',
        lastReviewLessonCount:Math.max(Number(local.lastReviewLessonCount)||0,Number(data.lastReviewLessonCount)||0),
        reviewsCompleted:Math.max(Number(local.reviewsCompleted)||0,Number(data.reviewsCompleted)||0),
        lastReviewScore:remoteIsNewer?(Number(data.lastReviewScore)||0):(Number(local.lastReviewScore)||0),
        lastReviewPercent:remoteIsNewer?(Number(data.lastReviewPercent)||0):(Number(local.lastReviewPercent)||0),
        reviews:compactReviews([...(Array.isArray(local.reviews)?local.reviews:[]),...(Array.isArray(data.reviews)?data.reviews:[])]),
        recentTopics:compactTopics([...(Array.isArray(local.recentTopics)?local.recentTopics:[]),...(Array.isArray(data.recentTopics)?data.recentTopics:[])]),
        updatedAt:Math.max(localAt,remoteAt)
      };
      saveProgress(p);renderStats(code);
    }catch{}
  }
  async function pushCloudProgress(code){
    try{
      const x=await ctx();if(!x)return;const all=loadProgress(),p=all[code]||{},now=Date.now();p.updatedAt=now;all[code]=p;saveProgress(all);
      await x.c.request('/rest/v1/language_learning_progress?on_conflict=user_id,language_code',{method:'POST',headers:{Prefer:'resolution=merge-duplicates,return=minimal'},body:JSON.stringify({
        user_id:x.uid,language_code:code,level:p.level||'A1',xp:Number(p.xp)||0,streak:Number(p.streak)||0,lessons_completed:Number(p.lessons)||0,last_topic:p.lastTopic||null,
        data:{schema:2,lastDay:p.lastDay||'',attempts:Number(p.attempts)||0,correct:Number(p.correct)||0,incorrect:Number(p.incorrect)||0,lastWeakTopic:p.lastWeakTopic||'',lastCompletedLesson:p.lastCompletedLesson||'',lastReviewLessonCount:Number(p.lastReviewLessonCount)||0,reviewsCompleted:Number(p.reviewsCompleted)||0,lastReviewScore:Number(p.lastReviewScore)||0,lastReviewPercent:Number(p.lastReviewPercent)||0,reviews:compactReviews(p.reviews),recentTopics:compactTopics(p.recentTopics)},
        updated_at:new Date(now).toISOString()
      })});
    }catch{}
  }

  function dayKey(d=new Date()){return d.toISOString().slice(0,10)}
  function daysBetween(a,b){if(!a||!b)return 99;return Math.round((new Date(b+'T00:00:00Z')-new Date(a+'T00:00:00Z'))/86400000)}
  function normalizedAnswer(v){return clean(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim()}
  function stableScore(v){let h=2166136261;for(const ch of String(v||'')){h^=ch.codePointAt(0);h=Math.imul(h,16777619)}return h>>>0}
  function stableOrder(rows,seed){return [...rows].map((x,i)=>({x,i,n:stableScore(seed+'|'+i+'|'+JSON.stringify(x))})).sort((a,b)=>a.n-b.n||a.i-b.i).map(v=>v.x)}
  function reviewGap(code,p=loadProgress()[code]||{}){const cycle=String(Number(p.reviewsCompleted)||0)+'|'+String(Number(p.lastReviewLessonCount)||0);return REVIEW_MIN_GAP+(stableScore(code+'|'+cycle)%(REVIEW_MAX_GAP-REVIEW_MIN_GAP+1))}
  function reviewDue(code){const p=loadProgress()[code]||{},done=Number(p.lessons)||0,last=Number(p.lastReviewLessonCount)||0,gap=reviewGap(code,p);return done>=REVIEW_MIN_GAP&&done-last>=gap}
  function reviewSources(code){const all=lessonHistory().filter(x=>x&&x.targetCode===code&&x.kind!=='review'&&x.result).sort((a,b)=>(Number(b.completedAt)||Number(b.at)||0)-(Number(a.completedAt)||Number(a.at)||0));if(all.length<=8)return all;const recent=all.slice(0,5),older=stableOrder(all.slice(5),'older-review-'+code+'-'+all.length).slice(0,3);return [...recent,...older]}
  function makeReview(source,variationSeed=Date.now()){
    const code=source.targetCode,rows=reviewSources(code),pairs=[],pairSeen=new Set(),questions=[],promptSeen=new Set();
    for(const row of rows){
      for(const v of (row.result?.vocabulary||[])){
        const term=clean(v?.term),translation=clean(v?.translation),k=normalizedAnswer(term)+'|'+normalizedAnswer(translation);
        if(term&&translation&&!pairSeen.has(k)){pairSeen.add(k);pairs.push({term,translation,topic:row.topic||row.result?.title||''})}
      }
    }
    const add=q=>{const k=normalizedAnswer(q.prompt);if(!k||promptSeen.has(k)||!Array.isArray(q.choices)||q.choices.length<3)return;const unique=[];const seen=new Set();for(const choice of q.choices){const ck=normalizedAnswer(choice);if(ck&&!seen.has(ck)){seen.add(ck);unique.push(clean(choice))}}if(unique.length<3||!unique.some(x=>normalizedAnswer(x)===normalizedAnswer(q.answer)))return;promptSeen.add(k);questions.push({...q,choices:stableOrder(unique,'choices-'+k)})};
    for(const row of rows){
      for(const ex of (row.result?.exercises||[])){
        if(questions.length>=5)break;
        if(Array.isArray(ex?.choices)&&ex.choices.length>=3)add({prompt:clean(ex.prompt),choices:ex.choices,answer:clean(ex.answer),explanation:clean(ex.explanation)||'Review the rule or phrase from the earlier lesson.',topic:row.topic||''});
      }
      if(questions.length>=5)break;
    }
    const translationPool=[...new Set(pairs.map(x=>x.translation).filter(Boolean))],termPool=[...new Set(pairs.map(x=>x.term).filter(Boolean))];
    for(const pair of stableOrder(pairs,'review-'+code+'-'+String(Number(loadProgress()[code]?.lessons)||0)+'|'+variationSeed)){
      if(questions.length>=REVIEW_QUESTIONS)break;
      const d=stableOrder(translationPool.filter(x=>normalizedAnswer(x)!==normalizedAnswer(pair.translation)),'to-native-'+pair.term+'|'+variationSeed).slice(0,3);
      if(d.length===3)add({prompt:'Choose the best meaning of “'+pair.term+'”.',choices:[pair.translation,...d],answer:pair.translation,explanation:'This checks whether you can recall the meaning without seeing the original lesson.',topic:pair.topic});
      if(questions.length>=REVIEW_QUESTIONS)break;
      const r=stableOrder(termPool.filter(x=>normalizedAnswer(x)!==normalizedAnswer(pair.term)),'to-target-'+pair.translation+'|'+variationSeed).slice(0,3);
      if(r.length===3)add({prompt:'Which '+langName(code)+' word or phrase best matches “'+pair.translation+'”?',choices:[pair.term,...r],answer:pair.term,explanation:'This reverse-recall question is deliberately harder than recognition alone.',topic:pair.topic});
    }
    if(questions.length<8)return null;
    const selected=stableOrder(questions,'review-final-'+code+'-'+String(Number(loadProgress()[code]?.lessons)||0)+'|'+variationSeed).slice(0,REVIEW_QUESTIONS).map((q,i)=>({...q,id:'rq-'+String(i+1)}));
    const p=loadProgress()[code]||{},reviewNumber=(Number(p.reviewsCompleted)||0)+1,nextStep=clean(source.result?.nextStep)||'Continue with the next practical lesson';
    return {id:'review-'+Date.now().toString(36),kind:'review',targetCode:source.targetCode,supportCode:source.supportCode,level:source.level,goal:source.goal,topic:'Spaced repetition checkpoint',at:Date.now(),sourceLessonIds:rows.map(x=>x.id).slice(0,6),reviewAnswers:{},result:{title:'Review checkpoint '+reviewNumber,overview:'A cumulative review of your recent lessons. The questions mix recognition, reverse recall and earlier lesson exercises, so guessing alone should not be enough.',objectives:['Recall recent vocabulary without prompts','Apply earlier lesson knowledge under mixed conditions','Identify what needs another pass before moving on'],exercises:selected,nextStep}};
  }
  function reviewResultCopy(percent){return percent>=90?'Excellent retention. You are ready to move forward with a higher challenge.':percent>=75?'Strong result. Continue, while keeping the missed items in your next practice cycle.':percent>=55?'Pass. SCHOLARK will keep the weaker material active in upcoming lessons.':'This checkpoint exposed gaps. Your next lessons will reinforce these areas before difficulty increases.'}
  function isCompleted(row=current){
    if(!row)return false;
    if(row.kind==='review')return !!row.reviewResult;
    return !!row.completedAt||loadProgress()[row.targetCode]?.lastCompletedLesson===row.id;
  }
  function complete(){
    if(!current||current.kind==='review')return;
    const code=current.targetCode,p=loadProgress(),x=p[code]||{xp:0,streak:0,lessons:0,level:current.level||'A1'},today=dayKey(),gap=daysBetween(x.lastDay,today);
    if(isCompleted(current)){const b=$('#v93-complete');if(b){b.disabled=true;b.textContent='✓ Lesson complete'}return}
    x.xp=(Number(x.xp)||0)+100;x.lessons=(Number(x.lessons)||0)+1;x.streak=x.lastDay===today?(Number(x.streak)||1):gap===1?(Number(x.streak)||0)+1:1;x.lastDay=today;x.lastTopic=current.topic||'';x.level=current.level||x.level||'A1';x.lastCompletedLesson=current.id;x.recentTopics=compactTopics([{id:current.id,topic:current.topic||'',title:current.result?.title||'',level:current.level||'',at:Date.now()},...(Array.isArray(x.recentTopics)?x.recentTopics:[])]);x.updatedAt=Date.now();p[code]=x;current.completedAt=Date.now();saveHistory(current);saveProgress(p);renderStats(code);pushCloudProgress(code);
    const due=reviewDue(code),st=$('#v93-status');if(st)st.textContent=due?'Lesson complete · +100 XP. A review is ready when you are.':'Lesson complete · +100 XP. Your progress has been saved.';const b=$('#v93-complete');if(b){b.disabled=true;b.textContent='✓ Lesson complete'}const n=$('#v93-next');if(n&&due)n.textContent='Review before next lesson';if(due)offerReview(current);
  }
  function renderReview(row){
    current=row;const r=row.result||{},out=$('#v93-results');if(!out)return;const qs=Array.isArray(r.exercises)?r.exercises:[],saved=row.reviewResult,answered=Object.keys(row.reviewAnswers||{}).length,percent=qs.length?Math.round(answered/qs.length*100):0;
    out.innerHTML='<section class="v93-section"><div class="v93-review-head"><div><div class="v93-kicker">SPACED REPETITION · '+esc(row.level||'A1')+'</div><h2>'+esc(r.title||'Review checkpoint')+'</h2><p>'+esc(r.overview||'')+'</p><div class="v93-review-meta"><span>Adaptive timing</span><span>'+qs.length+' questions</span><span>Mixes recent + older material</span></div></div><span class="v93-review-pill">'+(saved?'COMPLETED':'CHECKPOINT')+'</span></div><div class="v93-review-progress"><i id="v93-review-bar" style="width:'+(saved?100:percent)+'%"></i></div></section>'+
      '<section class="v93-section"><h3>Review questions</h3><div>'+qs.map((q,i)=>'<div class="v93-review-question" data-v93-review-q="'+i+'"><strong>'+(i+1)+'. '+esc(q.prompt||'')+'</strong><div class="v93-review-options">'+(q.choices||[]).map((choice,j)=>'<button type="button" class="v93-review-choice" data-v93-review-choice="'+i+':'+j+'" '+(saved?'disabled':'')+'>'+esc(choice)+'</button>').join('')+'</div><div class="v93-review-feedback" data-v93-review-feedback="'+i+'"></div></div>').join('')+'</div><div id="v93-review-grade">'+(saved?'<div class="v93-grade"><b>'+Number(saved.grade||0).toFixed(1)+'/10</b><span>'+Number(saved.percent||0)+'% · '+esc(reviewResultCopy(Number(saved.percent)||0))+'</span></div>':'')+'</div></section>'+
      '<section class="v93-section"><div class="v93-footer"><span class="v93-kicker" id="v93-review-count">'+(saved?qs.length:answered)+' / '+qs.length+' answered</span><div class="v93-footer-actions"><button class="v93-btn lime" id="v93-review-submit" '+((!saved&&answered===qs.length)?'':'disabled')+'>'+(saved?'Review saved':'Finish review')+'</button><button class="v93-btn ghost" id="v93-next" '+(saved?'':'disabled')+'>Continue to next lesson</button></div></div></section>';
    if(saved){
      qs.forEach((q,i)=>{const root=$('[data-v93-review-q="'+i+'"]',out);root?.querySelectorAll('.v93-review-choice').forEach((b,j)=>{if(normalizedAnswer(q.choices?.[j])===normalizedAnswer(q.answer))b.classList.add('correct')})});
    }else{
      $$('[data-v93-review-choice]',out).forEach(b=>b.onclick=()=>{const [qi,ci]=String(b.dataset.v93ReviewChoice||'').split(':').map(Number);answerReview(qi,ci,b)});
      for(const [index,a] of Object.entries(row.reviewAnswers||{})){const q=qs[Number(index)],root=$('[data-v93-review-q="'+Number(index)+'"]',out);if(!q||!root||!a)continue;root.querySelectorAll('.v93-review-choice').forEach((b,j)=>{b.disabled=true;if(normalizedAnswer(q.choices?.[j])===normalizedAnswer(q.answer))b.classList.add('correct');else if(Number(a.choiceIndex)===j)b.classList.add('incorrect')});const f=$('[data-v93-review-feedback="'+Number(index)+'"]',out);if(f)f.textContent=a.correct?'Correct · '+clean(q.explanation||''):'Not correct. The right answer is “'+clean(q.answer)+'”. '+clean(q.explanation||'')}
      const submit=$('#v93-review-submit',out);if(submit)submit.onclick=finishReview;
    }
    const next=$('#v93-next',out);if(next)next.onclick=nextLesson;
    out.scrollIntoView({behavior:'smooth',block:'start'});window.__SCHOLARK_I18N__?.apply?.(out);
    window.dispatchEvent(new CustomEvent('scholark-language-review-rendered',{detail:{id:row.id,targetCode:row.targetCode,questions:qs.length,completed:!!saved}}));
  }
  function answerReview(questionIndex,choiceIndex,button){
    if(!current||current.kind!=='review'||current.reviewResult)return;const q=current.result?.exercises?.[questionIndex];if(!q)return;current.reviewAnswers=current.reviewAnswers||{};if(current.reviewAnswers[questionIndex])return;
    const choice=clean(q.choices?.[choiceIndex]),right=normalizedAnswer(choice)===normalizedAnswer(q.answer),root=button?.closest?.('[data-v93-review-q]'),feedback=root?.querySelector?.('[data-v93-review-feedback]');
    current.reviewAnswers[questionIndex]={choiceIndex,choice,correct:right,at:Date.now()};
    root?.querySelectorAll('.v93-review-choice').forEach((b,j)=>{b.disabled=true;if(normalizedAnswer(q.choices?.[j])===normalizedAnswer(q.answer))b.classList.add('correct');else if(j===choiceIndex)b.classList.add('incorrect')});
    if(feedback)feedback.textContent=right?'Correct · '+clean(q.explanation||''):'Not correct. The right answer is “'+clean(q.answer)+'”. '+clean(q.explanation||'');
    const total=current.result.exercises.length,done=Object.keys(current.reviewAnswers).length,bar=$('#v93-review-bar'),count=$('#v93-review-count'),submit=$('#v93-review-submit');if(bar)bar.style.width=Math.round(done/total*100)+'%';if(count)count.textContent=done+' / '+total+' answered';if(submit)submit.disabled=done!==total;
    saveHistory(current);window.dispatchEvent(new CustomEvent('scholark:language-choice',{detail:{correct:right,choice,answer:q.answer,review:true,questionIndex,at:Date.now()}}));
  }
  function finishReview(){
    if(!current||current.kind!=='review'||current.reviewResult)return;const qs=current.result?.exercises||[],answers=current.reviewAnswers||{},total=qs.length,done=Object.keys(answers).length;if(!total||done<total)return;
    const correct=Object.values(answers).filter(x=>x?.correct).length,percent=Math.round(correct/total*100),grade=Math.round((correct/total*10)*10)/10,result={id:current.id,score:correct,total,percent,grade,at:Date.now(),sourceLessonIds:current.sourceLessonIds||[]};
    const missedTopics=[...new Set(Object.entries(answers).filter(([,a])=>!a?.correct).map(([i])=>clean(qs[Number(i)]?.topic)).filter(Boolean))],code=current.targetCode,p=loadProgress(),x=p[code]||{level:current.level||'A1'};x.reviews=compactReviews([result,...(Array.isArray(x.reviews)?x.reviews:[])]);x.reviewsCompleted=(Number(x.reviewsCompleted)||0)+1;x.lastReviewLessonCount=Number(x.lessons)||0;x.lastReviewScore=grade;x.lastReviewPercent=percent;x.updatedAt=Date.now();if(missedTopics.length)x.lastWeakTopic=missedTopics[0];p[code]=x;current.reviewResult=result;current.completedAt=result.at;saveProgress(p);saveHistory(current);renderStats(code);pushCloudProgress(code);
    const gradeHost=$('#v93-review-grade');if(gradeHost)gradeHost.innerHTML='<div class="v93-grade"><b>'+grade.toFixed(1)+'/10</b><span>'+percent+'% · '+esc(reviewResultCopy(percent))+'</span></div>';const submit=$('#v93-review-submit');if(submit){submit.disabled=true;submit.textContent='Review saved'}const next=$('#v93-next');if(next)next.disabled=false;const count=$('#v93-review-count');if(count)count.textContent=total+' / '+total+' answered · grade '+grade.toFixed(1)+'/10';const st=$('#v93-status');if(st)st.textContent='Review completed and saved · '+grade.toFixed(1)+'/10 ('+percent+'%).';
    window.dispatchEvent(new CustomEvent('scholark-language-review-completed',{detail:result}));
  }
  async function nextLesson(){
    if(busy||!current)return null;
    const source=current,status=$('#v93-status');
    if(source.kind==='review'&&!isCompleted(source)){if(status)status.textContent='Finish the review first so SCHOLARK can save your grade and adapt the next lesson.';return null}
    if(source.kind!=='review'&&!isCompleted(source))complete();
    if(source.kind!=='review'&&reviewDue(source.targetCode)){
      const review=makeReview(source,Date.now());
      if(review){current=review;saveHistory(review);renderReview(review);if(status)status.textContent='Review checkpoint ready. Complete it before the next lesson.';return review}
    }
    const next=clean(source.result?.nextStep)||'Continue with the next practical lesson',target=$('#v93-target'),support=$('#v93-support'),level=$('#v93-level'),goal=$('#v93-goal'),topic=$('#v93-topic'),button=$('#v93-next');
    if(target&&[...target.options].some(o=>o.value===source.targetCode))target.value=source.targetCode;if(support&&[...support.options].some(o=>o.value===source.supportCode))support.value=source.supportCode;if(level&&[...level.options].some(o=>o.value===source.level))level.value=source.level;if(goal&&[...goal.options].some(o=>o.value===source.goal))goal.value=source.goal;if(topic){topic.value=next;topic.dispatchEvent(new Event('input',{bubbles:true}))}
    if(button){button.disabled=true;button.textContent='Building next lesson…'}if(status)status.textContent='Preparing a deeper next lesson from your progress…';
    const built=await buildLesson({continuation:true,source});if(button?.isConnected){button.disabled=false;button.textContent='Next lesson'}return built;
  }

  function renderStats(code){
    const p=loadProgress()[code]||{},host=$('#v93-stats');if(!host)return;
    const attempts=Number(p.attempts)||0,accuracy=attempts?Math.round((Number(p.correct)||0)/attempts*100):0;
    host.innerHTML='<div class="v93-stat"><b>'+(Number(p.lessons)||0)+'</b><span>Lessons completed</span></div><div class="v93-stat"><b>'+(Number(p.streak)||0)+'</b><span>Current streak</span></div><div class="v93-stat"><b>'+(Number(p.xp)||0)+'</b><span>XP</span></div><div class="v93-stat"><b>'+(attempts?accuracy+'%':'—')+'</b><span>Exercise accuracy</span></div>';
    window.__SCHOLARK_I18N__?.apply?.(host);
  }
  function syncHeroLanguage(){
    const target=$('#v93-target'),level=$('#v93-level'),name=$('#v93-hero-language'),badge=$('#v93-hero-level');
    if(name&&target)name.textContent=langName(target.value);
    if(badge&&level)badge.textContent=level.value||'A1';
  }

  function shell(){
    document.body.classList.add('v51-workspace');document.body.classList.remove('v51-native','v51-studio','v51-pro','v51-schools','v51-study','v51-book','v41-studio-open');
    $$('#v51-sidebar [data-v51-tool]').forEach(b=>b.classList.toggle('active',b.dataset.v51Tool==='language'));
    history.replaceState(null,'',location.pathname+location.search+'#language');
    const main=$('#v51-main');if(!main)return null;main.style.setProperty('display','block','important');$$('.v51-page',main).forEach(p=>{p.classList.remove('active');p.style.display='none'});
    let page=$('[data-v51-page="fallback"]',main);if(!page){page=document.createElement('section');page.className='v51-page';page.dataset.v51Page='fallback';main.appendChild(page)}page.classList.add('active');page.style.display='block';page.style.padding='0';
    let host=$('#v51-fallback',page);if(!host){host=document.createElement('div');host.id='v51-fallback';page.appendChild(host)}return host;
  }

  function open(force=false){
    const host=shell();if(!host)return;
    if(!force&&location.hash.toLowerCase()==='#language'&&$('.v93',host)){
      window.dispatchEvent(new CustomEvent('scholark-tool-mounted',{detail:{tool:'language',source:'v93',reused:true}}));
      return
    }
    const p=loadProgress(),lastTarget=localStorage.getItem('scholark_v93_target')||'es',support=uiCode()===lastTarget?(lastTarget==='en'?'nl':'en'):uiCode(),level=p[lastTarget]?.level||'A1';
    host.innerHTML='<div class="v93"><div class="v93-hero"><section class="v93-card v93-intro"><div class="v93-language-orb" aria-live="polite"><small>NOW LEARNING</small><b id="v93-hero-language">'+esc(langName(lastTarget))+'</b><span id="v93-hero-level">'+esc(level)+'</span></div><div class="v93-intro-copy"><div class="v93-kicker">SCHOLARK · LANGUAGE LEARNER</div><h1>Speak more. Understand more.</h1><p>Build adaptive lessons around real situations. Learn the words, hear the language, understand the grammar, practise speaking and keep moving at your own level.</p><div class="v93-skill-strip"><span>Listening</span><span>Speaking</span><span>Vocabulary</span><span>Grammar</span></div><div class="v93-flow"><span><b>1</b>Choose</span><span><b>2</b>Learn</span><span><b>3</b>Practise</span><span><b>4</b>Progress</span></div></div><div class="v93-progress-grid" id="v93-stats"></div></section><section class="v93-card v93-setup"><div class="v93-setup-head"><div><div class="v93-kicker">BUILD YOUR NEXT LESSON</div><h2>What do you want to practise?</h2><p>Choose your languages, level and goal. SCHOLARK builds the lesson around you.</p></div><span class="v93-setup-badge">ADAPTIVE</span></div><div class="v93-form"><div class="v93-row v93-language-row"><div class="v93-field"><label for="v93-target">Target language</label><select id="v93-target">'+options(lastTarget)+'</select></div><button class="v93-swap" id="v93-swap" type="button" aria-label="Swap target and support languages" title="Swap languages">⇄</button><div class="v93-field"><label for="v93-support">Support language</label><select id="v93-support">'+options(support)+'</select></div></div><div class="v93-row"><div class="v93-field"><label for="v93-level">Current level</label><select id="v93-level"><option value="A0">A0 · Beginner from zero</option><option value="A1">A1 · Beginner</option><option value="A2">A2 · Elementary</option><option value="B1">B1 · Intermediate</option><option value="B2">B2 · Upper intermediate</option><option value="C1">C1 · Advanced</option><option value="C2">C2 · Near-native</option></select></div><div class="v93-field"><label for="v93-goal">Learning goal</label><select id="v93-goal"><option>Conversation</option><option>Travel</option><option>School</option><option>Work</option><option>Grammar</option><option>Vocabulary</option><option>Pronunciation</option><option>Exam preparation</option></select></div></div><div class="v93-quick"><span>QUICK LESSON IDEAS</span><div class="v93-quick-list"><button type="button" class="v93-preset" data-v93-preset="Introducing myself">Introductions</button><button type="button" class="v93-preset" data-v93-preset="Ordering food at a restaurant">Food & dining</button><button type="button" class="v93-preset" data-v93-preset="Travel, directions and getting around">Travel</button><button type="button" class="v93-preset" data-v93-preset="School and classroom vocabulary">School</button><button type="button" class="v93-preset" data-v93-preset="Job interview and workplace conversation">Work</button></div></div><div class="v93-field"><label for="v93-topic">Topic or situation</label><textarea id="v93-topic" placeholder="Example: ordering food, introducing myself, school vocabulary, job interview, past tense…"></textarea></div><button class="v93-btn primary" id="v93-build">Build my lesson →</button><div class="v93-conversation-choice"><strong>Practise a real conversation with AI</strong><p>Choose a situation for your level, reply by typing or speaking, and get help with your mistakes.</p><div class="v93-field"><label for="v93-scenario">Conversation situation</label><select id="v93-scenario"></select></div><button class="v93-btn lime" type="button" id="v93-conv-start">Start AI conversation →</button></div><div class="v93-status" id="v93-status" role="status" aria-live="polite"></div></div></section></div><section class="v93-section" id="v93-conversation" hidden></section><div class="v93-results" id="v93-results"></div><section class="v93-section v93-history-wrap"><div class="v93-history-head"><div><div class="v93-kicker">CONTINUE LEARNING</div><h3>Recent language lessons</h3></div><p>Open a previous lesson and continue practising without starting over.</p></div><div class="v93-history" id="v93-history"></div><button type="button" class="v93-btn primary v93-library-btn" id="v93-library">Saved language lessons & exams →</button></section></div>';
    const ls=$('#v93-level');if(ls&&[...ls.options].some(o=>o.value===level))ls.value=level;
    $('#v93-target').onchange=()=>{const code=$('#v93-target').value;localStorage.setItem('scholark_v93_target',code);const preferred=loadProgress()[code]?.level||'A1';$('#v93-level').value=preferred;syncHeroLanguage();updateScenarios();renderStats(code);loadCloudProgress(code)};
    $('#v93-level').onchange=()=>{syncHeroLanguage();updateScenarios()};
    $$('[data-v93-preset]').forEach(b=>b.onclick=()=>{const topic=$('#v93-topic');if(!topic)return;topic.value=b.dataset.v93Preset||'';topic.focus();topic.dispatchEvent(new Event('input',{bubbles:true}))});
    $('#v93-swap').onclick=()=>{const target=$('#v93-target'),supportSel=$('#v93-support'),a=target.value,b=supportSel.value;if([...target.options].some(o=>o.value===b)&&[...supportSel.options].some(o=>o.value===a)){target.value=b;supportSel.value=a;target.dispatchEvent(new Event('change',{bubbles:true}))}};
    $('#v93-build').onclick=buildLesson;$('#v93-library').onclick=openSavedLibrary;$('#v93-conv-start').onclick=beginConversation;const existingConversation=activeConversation();if(existingConversation){$('#v93-target').value=existingConversation.targetCode;$('#v93-support').value=existingConversation.supportCode;$('#v93-level').value=existingConversation.level}updateScenarios();if(existingConversation){const choices=CONVERSATION_SCENARIOS[existingConversation.level]||[],index=choices.indexOf(existingConversation.scenario);if(index>=0)$('#v93-scenario').value=String(index);else{$('#v93-topic').value=existingConversation.scenario;$('#v93-scenario').value='custom'}}renderConversation();syncHeroLanguage();const selectedCode=$('#v93-target').value;renderStats(selectedCode);loadCloudProgress(selectedCode);renderHistory();
    window.__SCHOLARK_I18N__?.apply?.(host);setTimeout(()=>window.__SCHOLARK_I18N__?.translateMissing?.(),60);
    window.dispatchEvent(new CustomEvent('scholark-tool-mounted',{detail:{tool:'language',source:'v93'}}));
  }

  async function call(payload){
    const request=window.__SCHOLARK_WORKSPACE_CORE__?.ai?.request;
    if(!request)throw new Error('SCHOLARK AI foundation is not ready yet.');
    return request('language_learning',payload,{timeoutMs:70000});
  }

  async function buildLesson(options={}){
    if(busy)return null;const target=$('#v93-target'),support=$('#v93-support'),levelSel=$('#v93-level'),goalSel=$('#v93-goal'),topicInput=$('#v93-topic');if(!target||!support||!levelSel||!goalSel||!topicInput)return null;
    const targetCode=target.value,supportCode=support.value,level=levelSel.value||'A1',goal=goalSel.value||'Conversation',topic=clean(topicInput.value)||'practical everyday conversation',btn=$('#v93-build'),st=$('#v93-status'),epoch=++buildEpoch;const owner=conversationOwner();if(targetCode===supportCode){if(st)st.textContent='Choose a different language for explanations.';return null}busy=true;if(btn)btn.disabled=true;if(st)st.textContent='Building a complete '+langName(targetCode)+' lesson at '+level+' level…';
    try{
      const prior=loadProgress()[targetCode]||{},attempts=Number(prior.attempts)||0,accuracy=attempts?Math.round((Number(prior.correct)||0)/attempts*100):null,recent=compactTopics(prior.recentTopics).slice(0,8),source=(options?.continuation===true||options?.remake===true)?options.source:null;
      const adaptive=accuracy==null?'This is the learner’s first measured practice.':accuracy<65?'Recent exercise accuracy is '+accuracy+'%. Reinforce weak points with guided examples, then test them again without hints.':accuracy>=85?'Recent exercise accuracy is '+accuracy+'%. Increase challenge, reduce scaffolding and require more independent production.':'Recent exercise accuracy is '+accuracy+'%. Keep the level steady while mixing recall and application.';
      const continuity=options?.remake===true?'This is a fresh remake of an earlier lesson. Keep the same learning goal and level, but change the scenario, examples, distractors and exercise wording so it is not a copy of the previous attempt.':source?'This is a direct continuation after “'+clean(source.result?.title||source.topic||'the previous lesson')+'”. The prior next-step recommendation was “'+clean(source.result?.nextStep||topic)+'”. Do not simply repeat the previous lesson; build on it, recycle a few important items through spaced recall, then introduce the next layer of skill.':'Build the lesson as a self-contained starting point for this topic.';
      const recentContext=recent.length?'Recent completed topics: '+recent.map(x=>clean(x.title||x.topic)).filter(Boolean).join(' | ')+'. Avoid unnecessary duplication and connect the new material to this history.':'';
      const reviewContext=Number.isFinite(Number(prior.lastReviewPercent))&&Number(prior.reviewsCompleted)>0?'Most recent review score: '+Number(prior.lastReviewPercent)+'%. '+(Number(prior.lastReviewPercent)<75?'Prioritize retrieval practice and the weaker material before adding too much new content.':'The learner retained the material well, so increase complexity slightly.'):'';
      const depth='Make this lesson substantive but quick to generate: aim for 6–10 useful vocabulary items or phrases, 2–3 clear grammar points where relevant, a realistic concise dialogue, and 8–10 varied exercises. Make the exercises meaningfully challenging for '+level+': use plausible distractors, reverse recall, sentence completion, translation and short production instead of obvious recognition-only questions. Recycle some older material from the supplied history when useful, but vary the wording and scenario. Avoid unnecessary repetition.';
      const data=await call({targetLanguage:langName(targetCode),targetLanguageCode:targetCode,nativeLanguage:langName(supportCode),supportLanguageCode:supportCode,language:langName(supportCode),proficiency:level,learningGoal:goal,prompt:'Teach this topic or situation: '+topic+'. Include practical phrases, pronunciation, grammar, a realistic dialogue and exercises. '+adaptive+' '+continuity+' '+recentContext+' '+reviewContext+' '+depth,level:localStorage.getItem('scholark_learning_level')||'student'});
      if(epoch!==buildEpoch||owner!==conversationOwner())return null;const result=data?.result;if(!result||!Array.isArray(result.exercises)||!result.exercises.length)throw new Error('SCHOLARK could not build a complete lesson. Please try again.');
      current={id:'lang-'+Date.now().toString(36),kind:'lesson',targetCode,supportCode,level,goal,topic,result,provider:data.provider||'',model:data.model||'',at:Date.now(),sequence:(Number(prior.lessons)||0)+1};saveHistory(current);renderLesson(current);renderHistory();localStorage.setItem('scholark_v93_target',targetCode);const p=loadProgress();p[targetCode]={...(p[targetCode]||{}),level,lastTopic:topic,updatedAt:Date.now()};saveProgress(p);renderStats(targetCode);pushCloudProgress(targetCode);if(st)st.textContent='Lesson ready. Work through it, mark it complete, then SCHOLARK will build the next step from your progress.';return current;
    }catch(e){if(st)st.textContent=clean(e?.message||e);return null}finally{busy=false;if(btn)btn.disabled=false}
  }

  function ai(s){return '<span class="v93-ai">'+esc(s||'')+'</span>'}
  function list(items){return (items||[]).map(x=>'<div class="v93-chip">'+ai(x)+'</div>').join('')}
  function renderLesson(row){
    if(row?.kind==='review'){renderReview(row);return}
    current=row;const r=row.result||{},out=$('#v93-results');if(!out)return;
    out.innerHTML='<section class="v93-section"><div class="v93-kicker">ADAPTIVE LESSON · '+esc(row.level||'A1')+'</div><h2>'+ai(r.title||'Language lesson')+'</h2><p>'+ai(r.overview||'')+'</p><div class="v93-objectives">'+list(r.objectives)+'</div></section>'+
      '<section class="v93-section"><h3>Vocabulary & phrases</h3><div class="v93-vocab">'+(r.vocabulary||[]).map((v,i)=>'<article class="v93-word"><strong class="v93-ai v93-target">'+esc(v.term||'')+'</strong><span class="v93-ai v93-native">'+esc(v.translation||'')+'</span><small class="v93-ai">Pronunciation: '+esc(v.pronunciation||'')+'</small><p><span class="v93-ai v93-target">'+esc(v.example||'')+'</span><br><span class="v93-ai v93-native">'+esc(v.exampleTranslation||'')+'</span></p><div class="v93-actions"><button class="v93-mini" data-v93-listen="'+i+'">Listen</button><button class="v93-mini alt" data-v93-practice="'+i+'">Practice speaking</button></div><div class="v93-pronounce" data-v93-feedback="'+i+'"></div></article>').join('')+'</div></section>'+
      '<section class="v93-section"><h3>Grammar made clear</h3><div class="v93-grammar">'+(r.grammar||[]).map(g=>'<article class="v93-grammar-card"><b>'+ai(g.point||'')+'</b><p>'+ai(g.explanation||'')+'</p><ul class="v93-examples">'+(g.examples||[]).map(x=>'<li>'+ai(x)+'</li>').join('')+'</ul></article>').join('')+'</div></section>'+
      '<section class="v93-section"><h3>Practice dialogue</h3><div class="v93-dialogue">'+(r.dialogue||[]).map((d,i)=>'<div class="v93-line"><b>'+ai(d.speaker||('Speaker '+(i+1)))+'</b><div><strong class="v93-ai v93-target">'+esc(d.target||'')+'</strong><span class="v93-ai v93-native">'+esc(d.native||'')+'</span></div><button class="v93-mini" data-v93-dialogue="'+i+'">Listen</button></div>').join('')+'</div></section>'+
      '<section class="v93-section"><h3>Exercises</h3><div>'+(r.exercises||[]).map((e,i)=>'<div class="v93-exercise"><b>'+String(i+1)+'. '+ai(e.prompt||'')+'</b>'+(e.choices?.length?'<div class="v93-choices">'+e.choices.map(x=>'<span class="v93-choice">'+ai(x)+'</span>').join('')+'</div>':'<div class="v93-short-answer"><label for="v93-short-'+i+'">Try your own answer first</label><textarea id="v93-short-'+i+'" dir="auto" rows="2" maxlength="1000" placeholder="Type your answer…">'+esc(row.shortAnswers?.[i]||'')+'</textarea></div>')+'<div class="v93-actions"><button class="v93-mini alt" data-v93-answer="'+i+'">Show answer</button></div><div class="v93-answer" data-v93-answer-box="'+i+'"><b>Answer:</b> '+ai(e.answer||'')+'<br><b>Why:</b> '+ai(e.explanation||'')+'</div></div>').join('')+'</div></section>'+
      '<section class="v93-section"><div class="v93-row"><div><h3>Culture tip</h3><p>'+ai(r.cultureTip||'')+'</p></div><div><h3>Next lesson</h3><p>'+ai(r.nextStep||'')+'</p></div></div><div class="v93-footer"><span class="v93-kicker">'+esc(row.provider||'AI')+' · '+esc(row.model||'')+'</span><div class="v93-footer-actions"><button class="v93-btn lime" id="v93-complete">Lesson complete</button><button class="v93-btn ghost" type="button" id="v93-conv-from-lesson">Practise this topic with AI</button><button class="v93-btn ghost" id="v93-next">Next lesson</button></div></div></section>';
    $$('[data-v93-listen]',out).forEach(b=>b.onclick=()=>speak((r.vocabulary||[])[+b.dataset.v93Listen]?.term||'',row.targetCode));
    $$('[data-v93-practice]',out).forEach(b=>b.onclick=()=>practice((r.vocabulary||[])[+b.dataset.v93Practice]?.term||'',row.targetCode,$('[data-v93-feedback="'+b.dataset.v93Practice+'"]',out)));
    $$('[data-v93-dialogue]',out).forEach(b=>b.onclick=()=>speak((r.dialogue||[])[+b.dataset.v93Dialogue]?.target||'',row.targetCode));
    $$('[id^="v93-short-"]',out).forEach(input=>input.oninput=()=>{row.shortAnswers=row.shortAnswers||{};row.shortAnswers[input.id.split('-').at(-1)]=input.value;saveHistory(row)});
    $$('[data-v93-answer]',out).forEach(b=>b.onclick=()=>{const box=$('[data-v93-answer-box="'+b.dataset.v93Answer+'"]',out),open=box.classList.toggle('open');b.textContent=open?'Hide answer':'Show answer';if(open&&$('[id="v93-short-'+b.dataset.v93Answer+'"]',out))b.textContent='Hide example answer'});
    const completeButton=$('#v93-complete',out),nextButton=$('#v93-next',out);
    if(completeButton){completeButton.onclick=complete;if(isCompleted(row)){completeButton.disabled=true;completeButton.textContent='✓ Lesson complete'}}
    if(nextButton)nextButton.onclick=nextLesson;const convButton=$('#v93-conv-from-lesson',out);if(convButton)convButton.onclick=()=>selectScenarioFromLesson(row);
    out.scrollIntoView({behavior:'smooth',block:'start'});window.__SCHOLARK_I18N__?.apply?.(out);
    window.dispatchEvent(new CustomEvent('scholark-language-lesson-rendered',{detail:{id:row.id,targetCode:row.targetCode,level:row.level}}));
  }

  function speak(text,code,rate=.9){
    if(!text||!('speechSynthesis'in window))return;const speechCode=speechLang(code);const voices=speechSynthesis.getVoices(),voice=voices.find(v=>(v.lang||'').toLowerCase()===String(speechCode||'').toLowerCase())||voices.find(v=>(v.lang||'').toLowerCase().startsWith(String(speechCode||'').slice(0,2).toLowerCase()));speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(text);u.lang=voice?.lang||speechCode||'en';u.rate=rate;if(voice)u.voice=voice;speechSynthesis.speak(u);
  }

  function similarity(a,b){
    a=clean(a).toLowerCase();b=clean(b).toLowerCase();if(!a||!b)return 0;const m=a.length,n=b.length,d=Array.from({length:m+1},()=>Array(n+1).fill(0));for(let i=0;i<=m;i++)d[i][0]=i;for(let j=0;j<=n;j++)d[0][j]=j;for(let i=1;i<=m;i++)for(let j=1;j<=n;j++)d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+(a[i-1]===b[j-1]?0:1));return Math.max(0,Math.round((1-d[m][n]/Math.max(m,n))*100))
  }
  function practice(expected,code,host){
    const SR=window.SpeechRecognition||window.webkitSpeechRecognition;if(!SR){if(host)host.textContent='Speech recognition is not supported in this browser. You can still use Listen and repeat aloud.';return}
    const rec=new SR();rec.lang=speechLang(code);rec.interimResults=false;rec.maxAlternatives=1;if(host)host.textContent='Listening… say: '+expected;
    rec.onresult=e=>{const heard=e.results?.[0]?.[0]?.transcript||'',score=similarity(expected,heard);if(host)host.textContent='Heard: “'+heard+'” · transcript match '+score+'% · This checks recognised words, not pronunciation.'};
    rec.onerror=()=>{if(host)host.textContent='Could not capture speech. Try again or use Listen first.'};try{rec.start()}catch{}
  }

  function writeHistory(rows){try{localStorage.setItem(HISTORY,JSON.stringify((rows||[]).slice(0,20)))}catch{}}
  function offerReview(source){
    const host=$('#v93-results');if(!host||!source||!reviewDue(source.targetCode))return;$('#v93-review-offer')?.remove();
    const box=document.createElement('section');box.id='v93-review-offer';box.className='v93-review-offer';box.innerHTML='<div><b>A quick review is ready.</b><p>SCHOLARK picked this moment from your progress. You can do it now or stop here and come back later.</p></div><div class="v93-review-offer-actions"><button type="button" class="v93-btn lime" id="v93-review-now">Review now</button><button type="button" class="v93-btn ghost" id="v93-review-later">Stop for now</button></div>';host.appendChild(box);
    $('#v93-review-now',box).onclick=()=>{const review=makeReview(source,Date.now());if(!review)return;current=review;saveHistory(review);renderReview(review)};
    $('#v93-review-later',box).onclick=()=>{box.remove();const st=$('#v93-status');if(st)st.textContent='Progress saved. Your review will still be waiting when you return.'};
    box.scrollIntoView({behavior:'smooth',block:'nearest'})
  }
  function rollbackSaved(row, syncCloud=true){
    if(!row?.targetCode)return;const p=loadProgress(),x=p[row.targetCode]||{};
    if(row.kind==='review'&&row.reviewResult){x.reviewsCompleted=Math.max(0,(Number(x.reviewsCompleted)||0)-1);x.reviews=compactReviews((x.reviews||[]).filter(r=>r?.id!==row.id));const latest=x.reviews?.[0]||null;x.lastReviewLessonCount=latest?Number(x.lastReviewLessonCount)||0:0;x.lastReviewScore=latest?Number(latest.grade)||0:0;x.lastReviewPercent=latest?Number(latest.percent)||0:0}
    if(row.kind!=='review'&&row.completedAt){x.lessons=Math.max(0,(Number(x.lessons)||0)-1);x.xp=Math.max(0,(Number(x.xp)||0)-100);x.recentTopics=compactTopics((x.recentTopics||[]).filter(r=>r?.id!==row.id));if(x.lastCompletedLesson===row.id)x.lastCompletedLesson=''}
    x.updatedAt=Date.now();p[row.targetCode]=x;saveProgress(p);renderStats(row.targetCode);if(syncCloud)pushCloudProgress(row.targetCode)
  }
  function removeSaved(row,confirmUser=true){
    if(!row)return false;if(confirmUser&&!confirm('Delete this saved '+(row.kind==='review'?'exam/review':'lesson')+'? Its saved progress for this item will also be removed.'))return false;
    rollbackSaved(row);writeHistory(lessonHistory().filter(x=>x.id!==row.id));if(current?.id===row.id){current=null;const out=$('#v93-results');if(out)out.innerHTML=''}renderHistory();return true
  }
  async function remakeSaved(row){
    if(!row)return;if(!confirm('Remake this '+(row.kind==='review'?'exam/review':'lesson')+'? If you continue, all saved progress for this attempt will be lost. The new version will use different questions/examples.'))return;
    const historyBefore=lessonHistory(),sources=historyBefore.filter(x=>row.sourceLessonIds?.includes?.(x.id)||x.targetCode===row.targetCode&&x.kind!=='review');removeSaved(row,false);document.querySelector('.v93-library-modal')?.remove();
    if(row.kind==='review'){const src=sources[0]||historyBefore.find(x=>x.targetCode===row.targetCode&&x.kind!=='review');if(!src)return;const review=makeReview(src,Date.now()+Math.floor(Math.random()*100000));if(review){current=review;saveHistory(review);renderReview(review);renderHistory()}return}
    const target=$('#v93-target'),support=$('#v93-support'),level=$('#v93-level'),goal=$('#v93-goal'),topic=$('#v93-topic');if(target)target.value=row.targetCode;if(support)support.value=row.supportCode;if(level)level.value=row.level||'A1';if(goal)goal.value=row.goal||'Conversation';if(topic)topic.value=row.topic||row.result?.title||'practical conversation';await buildLesson({remake:true,source:row})
  }
  function deleteAllSaved(){
    const items=lessonHistory();
    if(!items.length)return false;
    if(!confirm('Delete all '+items.length+' saved language lessons and exams? Their saved attempt progress will also be adjusted. This cannot be undone.'))return false;
    // Roll back each saved attempt, then persist a single empty library.
    const changedCodes=new Set();
    for(const item of items){rollbackSaved(item,false);if(item.targetCode)changedCodes.add(item.targetCode)}
    writeHistory([]);
    for(const code of changedCodes)pushCloudProgress(code);
    current=null;
    const out=$('#v93-results');if(out)out.innerHTML='';
    renderHistory();
    openSavedLibrary();
    return true;
  }
  function openSavedLibrary(){
    document.querySelector('.v93-library-modal')?.remove();const modal=document.createElement('div');modal.className='v93-library-modal';const rows=lessonHistory();
    modal.innerHTML='<div class="v93-library-card"><div class="v93-library-top"><div><div class="v93-kicker">LANGUAGE LIBRARY</div><h2>Saved lessons & exams</h2></div><div class="v93-library-top-actions"><button type="button" class="v93-mini danger" id="v93-library-delete-all">Delete all</button><button type="button" class="v93-mini" id="v93-library-close">Close</button></div></div><div class="v93-library-list">'+(rows.length?rows.map(x=>'<div class="v93-library-row" data-v93-library-row="'+esc(x.id)+'"><div><b>'+esc(x.kind==='review'?'Saved exam / review':langName(x.targetCode)+' lesson · '+(x.level||'A1'))+'</b><span>'+esc(x.kind==='review'?(x.result?.title||'Review checkpoint'):(x.topic||x.result?.title||'Language lesson'))+' · '+new Date(x.at||Date.now()).toLocaleDateString()+(x.reviewResult?' · '+Number(x.reviewResult.grade||0).toFixed(1)+'/10':'')+'</span></div><div class="v93-library-actions"><button type="button" data-v93-remake="'+esc(x.id)+'">Remake</button><button type="button" class="danger" data-v93-delete="'+esc(x.id)+'">Delete</button></div></div>').join(''):'<div class="v93-chip">No saved language lessons or exams yet.</div>')+'</div></div>';document.body.appendChild(modal);
    $('#v93-library-delete-all',modal).disabled=!rows.length;
    $('#v93-library-delete-all',modal).onclick=deleteAllSaved;
    $('#v93-library-close',modal).onclick=()=>modal.remove();modal.onclick=e=>{if(e.target===modal)modal.remove()};$$('[data-v93-delete]',modal).forEach(b=>b.onclick=()=>{const row=lessonHistory().find(x=>x.id===b.dataset.v93Delete);if(removeSaved(row,true))openSavedLibrary()});$$('[data-v93-remake]',modal).forEach(b=>b.onclick=()=>remakeSaved(lessonHistory().find(x=>x.id===b.dataset.v93Remake)));window.__SCHOLARK_I18N__?.apply?.(modal)
  }

  function renderHistory(){
    const host=$('#v93-history');if(!host)return;const h=lessonHistory();host.innerHTML=h.length?h.map((x,i)=>{const review=x.kind==='review',score=x.reviewResult?(' · '+Number(x.reviewResult.grade||0).toFixed(1)+'/10'):'';return '<button type="button" data-v93-old="'+i+'"><b>'+esc(review?'Review checkpoint':langName(x.targetCode)+' · '+(x.level||'A1'))+'</b><span>'+esc(review?('Spaced repetition'+score):(x.topic||x.result?.title||'Language lesson'))+' · '+new Date(x.at||Date.now()).toLocaleDateString()+'</span></button>'}).join(''):'<div class="v93-chip">Your generated lessons and reviews will appear here.</div>';
    $$('[data-v93-old]',host).forEach(b=>b.onclick=()=>renderLesson(h[+b.dataset.v93Old]));window.__SCHOLARK_I18N__?.apply?.(host);
  }

  addEventListener('scholark:language-choice',e=>{
    if(!current)return;const p=loadProgress(),code=current.targetCode,x=p[code]||{level:current.level||'A1'};x.attempts=(Number(x.attempts)||0)+1;if(e.detail?.correct)x.correct=(Number(x.correct)||0)+1;else{x.incorrect=(Number(x.incorrect)||0)+1;x.lastWeakTopic=current.topic||x.lastWeakTopic||''}p[code]=x;saveProgress(p);renderStats(code);pushCloudProgress(code);
  });
  const closeLibraryIfLeaving=()=>{
    if(String(location.hash||'').toLowerCase().split(/[?&]/)[0]==='#language')return;
    clearMic();try{window.speechSynthesis?.cancel()}catch{}
    document.querySelectorAll('.v93-library-modal').forEach(node=>node.remove());
  };
  addEventListener('scholark-workspace-change',event=>{
    if(event?.detail?.to!=='language')closeLibraryIfLeaving();
  });
  addEventListener('hashchange',closeLibraryIfLeaving);
  addEventListener('scholark:auth-changed',()=>{activeConversation();if(String(location.hash||'').toLowerCase()==='#language')renderConversation()});
  addEventListener('hashchange',()=>{if(location.hash.toLowerCase()==='#language')setTimeout(()=>open(false),40)});
  setTimeout(()=>{if(location.hash.toLowerCase()==='#language')open(false)},260);
  function selftest(){
    const rows=langs(),codes=rows.map(x=>x[0]),adaptiveReview=REVIEW_MIN_GAP>=2&&REVIEW_MAX_GAP>REVIEW_MIN_GAP,ok=rows.length===74&&new Set(codes).size===74&&codes.includes('zh')&&!codes.includes('cmn')&&!codes.includes('srn')&&adaptiveReview&&REVIEW_QUESTIONS>=10;
    return {ok,count:rows.length,unique:new Set(codes).size,noSranan:!codes.includes('srn'),reviewGap:[REVIEW_MIN_GAP,REVIEW_MAX_GAP],reviewQuestions:REVIEW_QUESTIONS,adaptiveReview};
  }
  window.__SCHOLARK_V93_LANGUAGE__={open:()=>open(false),refresh:()=>open(true),buildLesson,nextLesson,completeLesson:complete,reviewDue,finishReview,openSavedLibrary,getCurrent:()=>current,selftest,supportedCount:()=>langs().length,conversationScenarioCount:()=>Object.values(CONVERSATION_SCENARIOS).reduce((n,rows)=>n+rows.length,0)};
})();