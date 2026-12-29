(() => {
  if (window.__SCHOLARK_V107_GENERAL_AI__) return;
  window.__SCHOLARK_V107_GENERAL_AI__ = true;

  const $=(s,r=document)=>r.querySelector(s);
  const $$=(s,r=document)=>[...r.querySelectorAll(s)];
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const KEY='scholark_v107_general_ai_chats',ACTIVE='scholark_v107_general_ai_active',DRAFT_KEY='scholark_v107_general_ai_drafts';
  const uid=()=>Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,8);
  let current=null,busy=false,viewOwner='';
  const SLOW_REPLY='Our systems are still thinking a bit about this request';

  // A shared browser can contain multiple SCHOLAVERUM accounts. Never load
  // another profile's ARKI chats or drafts through device-wide storage keys.
  // Unattributed legacy chats remain untouched, not assigned to a new user.
  function ownerId(){
    try{
      const cloud=window.__SCHOLARK_V72_CLOUD__?.currentSession?.()?.user?.id;
      const saved=JSON.parse(localStorage.getItem('scholark_supabase_session_v2')||'null')?.user?.id;
      const id=String(cloud||saved||'guest');
      return /^[a-zA-Z0-9-]{8,128}$/.test(id)?id:'guest';
    }catch{return 'guest'}
  }
  const ownedKey=(base,owner=ownerId())=>base+':account:'+owner;
  const read=(owner=ownerId())=>{try{const x=JSON.parse(localStorage.getItem(ownedKey(KEY,owner))||'[]');return Array.isArray(x)?x:[]}catch{return[]}};
  const write=(a,owner=ownerId())=>{try{localStorage.setItem(ownedKey(KEY,owner),JSON.stringify((a||[]).slice(0,24).map(x=>({...x,messages:(x.messages||[]).slice(-60)}))))}catch{}};
  const activeId=(owner=ownerId())=>localStorage.getItem(ownedKey(ACTIVE,owner))||'';
  function draftMap(owner=ownerId()){try{const x=JSON.parse(sessionStorage.getItem(ownedKey(DRAFT_KEY,owner))||'{}');return x&&typeof x==='object'?x:{}}catch{return{}}}
  function readDraft(id,owner=ownerId()){const x=draftMap(owner);return String(x?.[id]||'')}
  function writeDraft(id,value,owner=ownerId()){if(!id)return;try{const x=draftMap(owner),v=String(value||'');if(v)x[id]=v;else delete x[id];sessionStorage.setItem(ownedKey(DRAFT_KEY,owner),JSON.stringify(x))}catch{}}
  // Touch devices use the explicit Ask button: native keyboard Enter remains a
  // newline. IME confirmation (including Safari's keyCode 229) is never a send.
  const touchComposer=()=>window.matchMedia?.('(pointer: coarse)').matches===true;
  function shouldSendKey(e){
    if(e.key!=='Enter'||e.shiftKey||e.isComposing||e.keyCode===229||e.repeat||e.currentTarget?.dataset.editing==='1')return false;
    return !touchComposer()||e.ctrlKey||e.metaKey;
  }
  function focusComposer(el){if(el&&!touchComposer())try{el.focus({preventScroll:true})}catch{}}
  function syncDraftInput(){const q=$('#v107-q');if(!q||!current?.id)return;const owner=viewOwner||ownerId();q.value=readDraft(current.id,owner);q.oninput=()=>writeDraft(current.id,q.value,owner)}
  const setActive=(id,owner=ownerId())=>{if(id)localStorage.setItem(ownedKey(ACTIVE,owner),id);else localStorage.removeItem(ownedKey(ACTIVE,owner))};
  function createChat(owner=ownerId()){const row={id:'ai-'+uid(),title:'New chat',createdAt:new Date().toISOString(),updatedAt:new Date().toISOString(),messages:[]},a=read(owner);a.unshift(row);write(a,owner);setActive(row.id,owner);return row}
  function getCurrent(owner=ownerId()){const a=read(owner),id=activeId(owner);return a.find(x=>x.id===id)||a[0]||createChat(owner)}
  function update(id,fn,owner=ownerId()){const a=read(owner),x=a.find(z=>z.id===id);if(!x)return null;fn(x);x.updatedAt=new Date().toISOString();a.sort((p,q)=>String(q.updatedAt).localeCompare(String(p.updatedAt)));write(a,owner);return x}
  function outputLanguage(){const code=localStorage.getItem('scholark_ui_language')||'nl';return window.__SCHOLARK_I18N__?.languageName?.(code)||window.__SCHOLARK_I18N__?.nativeName?.(code)||code}
  // Explicit, user-edited memory only; no automatic extraction from chats.
  const MEMORY_KEY='scholark_v107_personal_memory';
  function personalMemory(owner=ownerId()){
    if(owner==='guest')return '';
    try{return String(localStorage.getItem(ownedKey(MEMORY_KEY,owner))||'').slice(0,2000)}catch{return ''}
  }
  function savePersonalMemory(value,owner=ownerId()){
    if(owner==='guest'||owner!==ownerId())return false;
    try{const key=ownedKey(MEMORY_KEY,owner),v=String(value||'').trim().slice(0,2000);if(v)localStorage.setItem(key,v);else localStorage.removeItem(key);return true}catch{return false}
  }
  async function cloudMemory(owner, value){
    const c=window.__SCHOLARK_V72_CLOUD__;
    if(owner==='guest'||owner!==ownerId()||c?.currentSession?.()?.user?.id!==owner)throw Error('Sign in to synchronize memory.');
    const path='/rest/v1/arki_personal_memory';
    const r=value===undefined
      ?await c.request(path+'?select=memory_text&user_id=eq.'+encodeURIComponent(owner)+'&limit=1')
      :await c.request(path+'?on_conflict=user_id',{method:'POST',headers:{Prefer:'resolution=merge-duplicates,return=representation'},body:JSON.stringify({user_id:owner,memory_text:String(value).trim().slice(0,2000),updated_at:new Date().toISOString()})});
    if(!r.ok||owner!==ownerId()||c.currentSession?.()?.user?.id!==owner)throw Error('Memory synchronization failed or account changed.');
    const rows=await r.json();
    if(!Array.isArray(rows)||(value!==undefined&&!rows.length))throw Error('Memory synchronization could not be verified.');
    return rows.length?String(rows[0].memory_text||'').slice(0,2000):null;
  }
  let activeVoice=null;
  function stopVoice(){
    const voice=activeVoice;activeVoice=null;
    try{voice?.abort()}catch{}
    try{window.speechSynthesis?.cancel()}catch{}
  }
  function voiceInput(){
    const q=$('#v107-q'),st=$('#v107-state'),Recognition=window.SpeechRecognition||window.webkitSpeechRecognition;
    if(!q||busy)return;
    if(activeVoice){stopVoice();if(st)st.textContent='Voice input stopped';return}
    if(!Recognition){if(st)st.textContent='Voice input is not supported in this browser.';return}
    if(!window.confirm('Start voice input? Your browser may send audio to its speech recognition service. ARKI receives only the editable transcript when you send it.'))return;
    const owner=ownerId(),chatId=current?.id,voice=new Recognition();
    activeVoice=voice;voice.lang=(localStorage.getItem('scholark_ui_language')||'nl').replace('_','-');voice.interimResults=false;voice.continuous=false;
    voice.onresult=e=>{if(activeVoice!==voice||owner!==ownerId()||current?.id!==chatId||!q.isConnected)return;const transcript=Array.from(e.results).map(r=>r[0]?.transcript||'').join(' ').trim();if(transcript){q.value=[q.value.trim(),transcript].filter(Boolean).join(' ');q.dispatchEvent(new Event('input',{bubbles:true}));q.focus()}};
    voice.onerror=()=>{if(activeVoice===voice&&st?.isConnected)st.textContent='Voice input unavailable. You can still type your question.'};
    voice.onend=()=>{if(activeVoice===voice){activeVoice=null;if(st?.isConnected&&st.textContent==='Listening…')st.textContent='Review the transcript before sending.'}};
    try{voice.start();if(st)st.textContent='Listening…'}catch{stopVoice();if(st)st.textContent='Could not start voice input.'}
  }
  function readAloud(){
    const st=$('#v107-state'),reply=lastAssistant()?.content;
    if(!reply||!window.speechSynthesis||!window.SpeechSynthesisUtterance){if(st)st.textContent='No reply or speech playback available.';return}
    if(window.speechSynthesis.speaking){window.speechSynthesis.cancel();return}
    const u=new SpeechSynthesisUtterance(String(reply).slice(0,8000));u.lang=localStorage.getItem('scholark_ui_language')||'nl';window.speechSynthesis.speak(u);
  }
  async function configureMemory(){
    const owner=ownerId(),st=$('#v107-state');
    if(owner==='guest'){if(st)st.textContent='Sign in to save personal preferences.';return}
    try{
      const saved=await cloudMemory(owner);
      if(owner!==ownerId()||!st?.isConnected)return;
      const value=window.prompt('Optional personal memory (max 2000 characters). Saved in your SCHOLAVERUM account across devices; sent to ARKI only when enabled. Do not enter passwords, identifiers or sensitive information. Empty text clears memory on all devices.',saved===null?personalMemory(owner):saved);
      if(value===null)return;
      const synced=await cloudMemory(owner,value);
      if(owner!==ownerId())return;
      savePersonalMemory('',owner);
      const toggle=$('#v107-memory-use');if(toggle)toggle.checked=!!synced;
      if(st.isConnected)st.textContent=synced?'Personal memory synchronized.':'Personal memory cleared.';
    }catch(e){if(st?.isConnected)st.textContent=String(e.message||e)}
  }
  function workspaceContextPayload(){
    if(!$('#v107-context')?.checked)return '';
    try{
      const value=window.__SCHOLARK_WORKSPACE_CORE__?.context?.();
      if(!value||typeof value!=='object')return '';
      return JSON.stringify(value);
    }catch(e){
      console.warn('[SCHOLARK] Workspace context unavailable; ARKI continuing without it'+(window.__SCHOLARK_TEST_MODE__?' · '+String(e?.message||e):''));
      return ''
    }
  }
  // Render answers like readable conversation rather than printing raw Markdown.
  // Escape untrusted AI text FIRST; the only HTML we add is controlled markup.
  function rich(s){
    const text=String(s??'').replace(/\r\n?/g,'\n');
    const inline=value=>esc(value).replace(/`([^`\n]+)`/g,'<code>$1</code>').replace(/\*\*([^*\n]+)\*\*/g,'<strong>$1</strong>').replace(/\*([^*\n]+)\*/g,'<em>$1</em>');
    return text.split(/(```[\s\S]*?```)/g).map(part=>{
      if(part.startsWith('```')&&part.endsWith('```')){
        const code=part.slice(3,-3).replace(/^[a-z0-9_+#.-]+\n/i,'');
        return '<pre><code>'+esc(code)+'</code></pre>';
      }
      return part.split(/\n{2,}/).map(block=>{
        const lines=block.trim().split('\n');
        if(!block.trim())return'';
        if(lines.every(line=>/^\s*[-*] /.test(line)))return '<ul>'+lines.map(line=>'<li>'+inline(line.replace(/^\s*[-*] /,''))+'</li>').join('')+'</ul>';
        if(lines.every(line=>/^\s*\d+[.)] /.test(line)))return '<ol>'+lines.map(line=>'<li>'+inline(line.replace(/^\s*\d+[.)] /,''))+'</li>').join('')+'</ol>';
        if(lines.length===1&&/^#{1,3}\s+/.test(lines[0]))return '<p class="v107-answer-heading"><strong>'+inline(lines[0].replace(/^#{1,3}\s+/,''))+'</strong></p>';
        return '<p>'+lines.map(inline).join('<br>')+'</p>';
      }).join('');
    }).join('');
  }
  function attachmentTags(items=[]){return Array.isArray(items)&&items.length?'<div class="v120-msg-attachments">'+items.slice(0,10).map(x=>'<span class="v120-msg-attachment">'+(x.kind==='image'?'▧':'⌕')+' '+esc(x.name||'attachment')+'</span>').join('')+'</div>':''}
  function extractHtmlArtifact(source){
    const parts=String(source??'').split('```');
    for(let i=1;i<parts.length;i+=2){
      let block=String(parts[i]||''),m=block.match(/^\s*([a-z0-9_+#.-]+)\s*\n/i),lang=String(m?.[1]||'').toLowerCase();
      if(m)block=block.slice(m[0].length);
      const labeled=lang==='html'||lang==='htm',documentLike=/<!doctype\s+html|<html\b|<body\b/i.test(block);
      if((labeled||(!lang&&documentLike))&&/<[a-z][\s\S]*>/i.test(block))return block.trim().slice(0,250000)
    }
    return ''
  }
  function previewDocument(source){
    const csp="<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data: blob:; font-src data:; media-src data: blob:; connect-src 'none'; object-src 'none'; frame-src 'none'; child-src 'none'; base-uri 'none'; form-action 'none'\">",meta='<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">';
    let html=String(source||'').replace(/\u0000/g,'').slice(0,250000);
    if(/<head\b[^>]*>/i.test(html))return html.replace(/<head\b[^>]*>/i,m=>m+csp+meta);
    if(/<html\b[^>]*>/i.test(html))return html.replace(/<html\b[^>]*>/i,m=>m+'<head>'+csp+meta+'</head>');
    return '<!doctype html><html><head>'+csp+meta+'</head><body>'+html+'</body></html>'
  }
  function htmlPreviewAction(message,index){return extractHtmlArtifact(message?.content)?'<div class="v107-html-action"><button type="button" data-v107-html-open="'+index+'">↗ Open website in chat</button><span>Runs safely inside SCHOLAVERUM · no external browser needed</span></div>':''}
  function bindHtmlPreviews(box){
    $$('[data-v107-html-open]',box).forEach(button=>button.onclick=()=>{
      const index=Number(button.dataset.v107HtmlOpen),msg=current?.messages?.[index],source=extractHtmlArtifact(msg?.content),node=button.closest('.v107-msg');if(!source||!node)return;
      const old=$('.v107-html-panel',node);if(old){old.remove();button.textContent='↗ Open website in chat';return}
      const panel=document.createElement('div');panel.className='v107-html-panel';panel.innerHTML='<div class="v107-html-toolbar"><b>Website preview inside SCHOLAVERUM</b><div><button type="button" class="v107-html-reset">Reset</button><button type="button" class="v107-html-close">Close</button></div></div><iframe class="v107-html-frame" title="ARKI website preview"></iframe>';
      const frame=$('.v107-html-frame',panel);frame.setAttribute('sandbox','allow-scripts allow-forms allow-modals');frame.referrerPolicy='no-referrer';frame.srcdoc=previewDocument(source);node.appendChild(panel);button.textContent='Close website preview';
      $('.v107-html-reset',panel).onclick=()=>{frame.srcdoc=previewDocument(source)};
      $('.v107-html-close',panel).onclick=()=>{panel.remove();button.textContent='↗ Open website in chat'}
    })
  }
  function notifyThreadRendered(){try{window.dispatchEvent(new CustomEvent('scholark:arki-rendered',{detail:{chatId:current?.id||'',messages:(current?.messages||[]).length}}))}catch{}}

  const style=document.createElement('style');style.id='scholark-v107-style';style.textContent=`
    #v107-ai{max-width:1450px;margin:0 auto;padding:32px;font-family:Inter,system-ui,sans-serif;color:#17191f}.v107-head{display:flex;justify-content:space-between;gap:18px;align-items:flex-start;margin-bottom:18px}.v107-kicker{font:900 8px Inter;letter-spacing:.14em;color:#6d5dfc;margin-bottom:8px}.v107-head h1{font:950 clamp(38px,5vw,60px)/.95 Inter;margin:0;letter-spacing:-.05em}.v107-head p{font:600 11px/1.55 Inter;color:#706c77;max-width:760px}.v107-pill{background:#17191f;color:#c9ff6a;border-radius:999px;padding:9px 12px;font:900 8px Inter;white-space:nowrap}.v107-layout{display:grid;grid-template-columns:250px minmax(0,1fr);gap:12px;min-height:calc(100vh - 165px)}.v107-history,.v107-main{background:#fff;border:1px solid rgba(23,25,31,.09);border-radius:22px;box-shadow:0 16px 48px rgba(31,27,63,.045)}.v107-history{padding:13px;overflow:auto;max-height:calc(100vh - 175px)}.v107-history-head{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:9px}.v107-history-head b{font:950 8px Inter;letter-spacing:.12em;color:#6d5dfc}.v107-new{border:0;background:#17191f;color:#c9ff6a;border-radius:9px;padding:7px 9px;font:900 7px Inter;cursor:pointer}.v107-row{position:relative;border-radius:11px;padding:10px 58px 10px 10px;margin:4px 0;background:#f7f6f3;cursor:pointer}.v107-row.active{background:#ebe8ff}.v107-row b{display:block;font:850 8px/1.35 Inter;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.v107-row small{font:700 6.8px Inter;color:#8c8792}.v107-rename,.v107-del{position:absolute;top:6px;border:0;background:transparent;color:#777;cursor:pointer;font:950 12px Inter}.v107-rename{right:29px;font-size:10px}.v107-del{right:6px}.v107-main{display:flex;flex-direction:column;min-height:620px;overflow:hidden}.v107-thread{flex:1;overflow:auto;padding:18px;display:grid;align-content:start;gap:11px;scroll-behavior:smooth}.v107-welcome{margin:auto;max-width:730px;text-align:center;padding:28px}.v107-welcome h2{font:950 36px/1 Inter;margin:0 0 9px;letter-spacing:-.04em}.v107-welcome p{font:650 10px/1.55 Inter;color:#777}.v107-prompts{display:flex;gap:7px;flex-wrap:wrap;justify-content:center;margin-top:16px}.v107-prompt{border:1px solid rgba(23,25,31,.1);background:#f8f7f4;border-radius:999px;padding:8px 10px;font:800 8px Inter;cursor:pointer}.v107-msg{max-width:min(840px,88%);padding:13px 15px;border-radius:17px;font:650 10.5px/1.58 Inter;overflow-wrap:anywhere}.v107-msg.user{justify-self:end;background:#17191f;color:#fff;border-bottom-right-radius:6px}.v107-msg.assistant{justify-self:start;background:#f1efff;color:#352f48;border-bottom-left-radius:6px}.v107-msg pre{white-space:pre;overflow:auto;background:#151821;color:#f2f1f5;border-radius:11px;padding:11px;margin:9px 0;font:600 9px/1.5 ui-monospace,SFMono-Regular,Consolas,monospace}.v107-meta{margin-top:7px;font:700 6.8px Inter;color:#8d8796}.v107-msg.user .v107-meta{color:#aaa6b2}.v107-copy{border:0;background:transparent;color:#6d5dfc;padding:0;margin-left:7px;font:850 7px Inter;cursor:pointer}.v107-follow{display:flex;gap:6px;flex-wrap:wrap;margin-top:9px}.v107-follow button{border:1px solid rgba(23,25,31,.1);background:#fff;border-radius:999px;padding:6px 8px;font:800 7px Inter;cursor:pointer}.v107-compose{border-top:1px solid rgba(23,25,31,.08);padding:12px;background:#fff}.v107-compose textarea{width:100%;box-sizing:border-box;min-height:92px;max-height:230px;resize:vertical;border:1px solid rgba(23,25,31,.13);background:#fafafa;border-radius:15px;padding:13px;font:650 11px/1.5 Inter;outline:0}.v107-composebar{display:flex;align-items:center;gap:9px;margin-top:8px;flex-wrap:wrap}.v107-personal-tools{display:flex;align-items:center;flex-wrap:wrap;gap:6px;margin-top:8px}.v107-personal-tools button,.v107-personal-tools a{font:700 10px/1.3 Inter,system-ui,sans-serif;border:1px solid #e4e1ec;background:#f7f6fb;color:#3e345d;border-radius:10px;padding:8px 10px;text-decoration:none;cursor:pointer}.v107-personal-tools button:focus-visible,.v107-personal-tools a:focus-visible{outline:2px solid #6d5dfc;outline-offset:2px}.v107-composebar label{display:flex;align-items:center;gap:6px;font:800 7.5px Inter;color:#6e6875}.v107-send{margin-left:auto;border:0;border-radius:13px;background:#17191f;color:#fff;padding:12px 15px;font:900 9px Inter;cursor:pointer}.v107-send span{color:#c9ff6a}.v107-state{font:750 7px Inter;color:#807a87}.v107-thinking{display:inline-flex;gap:4px}.v107-thinking i{width:5px;height:5px;background:#6d5dfc;border-radius:50%;animation:v107think .9s ease-in-out infinite}.v107-thinking i:nth-child(2){animation-delay:.15s}.v107-thinking i:nth-child(3){animation-delay:.3s}.v107-html-action{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:10px}.v107-html-action button{border:0;background:#17191f;color:#c9ff6a;border-radius:10px;padding:8px 10px;font:900 7.5px Inter;cursor:pointer}.v107-html-action span{font:750 6.8px Inter;color:#817a8a}.v107-html-panel{margin-top:10px;border:1px solid rgba(23,25,31,.12);border-radius:14px;overflow:hidden;background:#fff;min-width:min(760px,76vw)}.v107-html-toolbar{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 10px;background:#f7f6f3;border-bottom:1px solid rgba(23,25,31,.09)}.v107-html-toolbar b{font:900 7.5px Inter}.v107-html-toolbar button{border:0;background:#e9e6f7;color:#51486b;border-radius:8px;padding:6px 8px;margin-left:5px;font:850 6.8px Inter;cursor:pointer}.v107-html-frame{display:block;width:100%;height:520px;border:0;background:#fff}.v107-msg:has(.v107-html-panel){max-width:min(980px,96%)}@keyframes v107think{0%,100%{opacity:.25;transform:translateY(0)}50%{opacity:1;transform:translateY(-3px)}}@media(max-width:850px){#v107-ai{padding:26px 14px}.v107-layout{grid-template-columns:1fr}.v107-history{max-height:170px}.v107-main{min-height:560px}.v107-head{display:block}.v107-pill{display:inline-block;margin-top:10px}}@media(max-width:620px){.v107-msg{max-width:94%}}`;
  style.textContent += '.v107-msg.assistant{font:500 13px/1.66 Inter,system-ui,sans-serif}.v107-msg.assistant p{margin:0 0 10px}.v107-msg.assistant p:last-child{margin-bottom:0}.v107-msg.assistant ul,.v107-msg.assistant ol{margin:6px 0 11px;padding-left:20px}.v107-msg.assistant li{margin:4px 0}.v107-msg.assistant code:not(pre code){padding:1px 4px;background:rgba(23,25,31,.08);border-radius:4px;font:600 12px ui-monospace,Consolas,monospace}.v107-answer-heading{font-weight:800;margin-top:8px!important}';
  style.textContent += '.v107-progress{display:block;margin:9px 0 0;font:650 10px/1.45 Inter,system-ui;color:#5d566b;max-width:600px}.v107-thinking{display:inline-flex;align-items:center;gap:5px}';
  document.head.appendChild(style);

  function host(){const main=$('#v51-main');if(!main)return null;main.style.removeProperty('display');$$('.v51-page',main).forEach(p=>{p.classList.remove('active');p.style.removeProperty('display')});let page=$('[data-v51-page="fallback"]',main);if(!page){page=document.createElement('section');page.className='v51-page';page.dataset.v51Page='fallback';main.appendChild(page)}page.classList.add('active');page.style.display='block';page.style.padding='0';let h=$('#v51-fallback',page);if(!h){h=document.createElement('div');h.id='v51-fallback';page.appendChild(h)}return h}
  function renameChat(id){
    const row=read().find(x=>x.id===id);if(!row)return false;
    const raw=prompt('Rename ARKI chat',row.title||'New chat');if(raw==null)return false;
    const title=String(raw).replace(/\s+/g,' ').replace(/[<>]/g,'').trim().slice(0,80);if(!title)return false;
    const updated=update(id,x=>{x.title=title});if(!updated)return false;
    if(current?.id===id)current=updated;drawHistory();return true
  }
  function importedLegacyRefs(owner=ownerId()){
    try{const v=JSON.parse(localStorage.getItem(ownedKey(KEY+':legacy-imported',owner))||'[]');return Array.isArray(v)?v:[]}catch{return[]}
  }
  function availableLegacyRows(owner=ownerId()){
    try{
      const legacy=JSON.parse(localStorage.getItem(KEY)||'[]'),imported=new Set(importedLegacyRefs(owner));
      return Array.isArray(legacy)?legacy.map((chat,index)=>({chat,ref:index+':'+String(chat?.id||'')})).filter(({chat,ref})=>Array.isArray(chat?.messages)&&!imported.has(ref)):[];
    }catch{return[]}
  }
  function legacyChatsAvailable(owner=ownerId()){return availableLegacyRows(owner).length>0}
  function restoreLegacyChats(){
    const owner=ownerId();if(!legacyChatsAvailable(owner))return false;
    // Old device-wide data has no verifiable account owner. Ask explicitly;
    // never overwrite existing chats, delete the source or silently claim it.
    if(!confirm('These older chats were saved on this device without an account identifier. They might belong to another person who used this browser. Only import them if they are yours. Continue?'))return false;
    if(owner!==ownerId())return false;
    try{
      const existing=read(owner),room=Math.max(0,24-existing.length);
      if(!room){alert('Your chat list is full. Your previous device chats remain safely stored here. Free a chat slot before restoring more.');return false}
      const picked=availableLegacyRows(owner).slice(0,room),rows=picked.map(({chat})=>({
        ...chat,id:'ai-'+uid(),title:String(chat.title||'Recovered chat').slice(0,80),
        messages:chat.messages.slice(-60),updatedAt:new Date().toISOString()
      }));
      if(!rows.length)return false;
      write([...rows,...existing],owner);
      localStorage.setItem(ownedKey(KEY+':legacy-imported',owner),JSON.stringify([...importedLegacyRefs(owner),...picked.map(x=>x.ref)]));
      setActive(rows[0].id,owner);viewOwner=owner;current=getCurrent(owner);
      drawHistory();drawThread();syncDraftInput();return true;
    }catch{return false}
  }
  function drawHistory(){const recover=$('#v107-restore');if(recover)recover.hidden=!legacyChatsAvailable(viewOwner||ownerId());const box=$('#v107-history-list');if(!box||!current)return;const a=read();box.innerHTML=a.map(x=>'<div class="v107-row '+(x.id===current.id?'active':'')+'" data-v107-chat="'+esc(x.id)+'"><b>'+esc(x.title||'New chat')+'</b><small>'+esc(new Date(x.updatedAt||x.createdAt||Date.now()).toLocaleDateString())+'</small><button class="v107-rename" data-v107-rename="'+esc(x.id)+'" aria-label="Rename chat" title="Rename chat">✎</button><button class="v107-del" data-v107-del="'+esc(x.id)+'" aria-label="Delete chat">×</button></div>').join('');$$('[data-v107-chat]',box).forEach(row=>row.onclick=e=>{if(e.target.closest('[data-v107-del],[data-v107-rename]'))return;const x=read().find(z=>z.id===row.dataset.v107Chat);if(!x)return;current=x;setActive(x.id);drawHistory();drawThread();syncDraftInput();$('#v107-q')?.focus()});$$('[data-v107-rename]',box).forEach(b=>b.onclick=e=>{e.stopPropagation();renameChat(b.dataset.v107Rename)});$$('[data-v107-del]',box).forEach(b=>b.onclick=e=>{e.stopPropagation();let a=read().filter(x=>x.id!==b.dataset.v107Del);write(a);if(current.id===b.dataset.v107Del){current=a[0]||createChat();setActive(current.id)}drawHistory();drawThread();syncDraftInput()})}
  function drawThread(){const box=$('#v107-thread');if(!box||!current)return;const msgs=current.messages||[];if(!msgs.length){const q=['Build an interactive HTML lesson I can preview here','Debug my code and show a tested fix','Analyze information and explain the findings','Draft a professional document','Help me make a difficult personal decision','Explain a school problem with every step, rules and a memory aid'];box.innerHTML='<div class="v107-welcome"><h2>Ask me anything.</h2><p>ARKI can help with general knowledge, writing, coding, ideas, planning, explanations, maths, science, languages and more.</p><div class="v107-prompts">'+q.map(x=>'<button class="v107-prompt">'+esc(x)+'</button>').join('')+'</div></div>';$$('.v107-prompt',box).forEach(b=>b.onclick=()=>{const i=$('#v107-q');i.value=b.textContent;i.focus()});notifyThreadRendered();return}box.innerHTML=msgs.map((m,i)=>'<div class="v107-msg '+(m.role==='user'?'user':'assistant')+'" data-v107-message-index="'+i+'"><div>'+(m.role==='assistant'?rich(m.content):esc(m.content).replace(/\n/g,'<br>'))+'</div>'+(m.role==='user'?attachmentTags(m.attachments||[]):'')+(m.role==='assistant'?htmlPreviewAction(m,i):'')+'<div class="v107-meta">'+esc(new Date(m.createdAt||Date.now()).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}))+'</div>'+(m.role==='assistant'&&Array.isArray(m.followUps)&&m.followUps.length?'<div class="v107-follow">'+m.followUps.slice(0,4).map(x=>'<button data-v107-follow="'+esc(x)+'">'+esc(x)+'</button>').join('')+'</div>':'')+'</div>').join('');$$('[data-v107-follow]',box).forEach(b=>b.onclick=()=>{const i=$('#v107-q');i.value=b.dataset.v107Follow||b.textContent;i.focus()});bindHtmlPreviews(box);box.scrollTop=box.scrollHeight;notifyThreadRendered()}
  // Release session-check timers immediately when the result settles.
  // Avoid orphaned timeouts after successful ARKI and account-switch requests.
  const withTimeout=(promise,ms,label='request')=>new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>{const e=new Error(label+' timed out');e.code='CLIENT_TIMEOUT';reject(e)},ms);
    Promise.resolve(promise).then(
      value=>{clearTimeout(timer);resolve(value)},
      error=>{clearTimeout(timer);reject(error)}
    );
  });
  async function resolvedSession(force=false){
    if(window.__SCHOLARK_TEST_MODE__)return null;
    const cloud=window.__SCHOLARK_V72_CLOUD__;
    try{
      if(force&&cloud?.refreshSession)return await withTimeout(cloud.refreshSession(),18000,'Session refresh');
      if(cloud?.session)return await withTimeout(cloud.session(),18000,'Session check');
      return null;
    }catch{return null}
  }
  async function arkiFetch(payload,requestId,session,timeoutMs){
    const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),timeoutMs);
    try{
      const headers={'content-type':'application/json','x-scholark-request-id':requestId};
      if(session?.access_token)headers.authorization='Bearer '+session.access_token;
      const response=await fetch('/api/learning/generate',{method:'POST',headers,body:JSON.stringify(payload),signal:ctrl.signal});
      const data=await response.json().catch(()=>({}));
      return{response,data};
    }finally{clearTimeout(timer)}
  }
  async function send(){
    const input=$('#v107-q'),button=$('#v107-send'),state=$('#v107-state'),attachmentApi=window.__SCHOLARK_CHAT_ATTACHMENTS__,attachments=attachmentApi?.get?.('arki')||[],attachmentMeta=attachmentApi?.meta?.('arki')||[],typedPrompt=input?.value.trim()||'';
    if(attachmentApi?.busy?.('arki')){if(state)state.textContent='Wait for the attachment to finish preparing…';return}
    if(!typedPrompt&&!attachments.length)return input?.focus();
    const webSearch=!!$('#v107-web-search')?.checked;
    if(webSearch&&(!typedPrompt||!window.confirm('Send only your current typed question to Brave Search? Do not include personal or confidential information. Chat history, memory and attachments are not sent to the search service.'))){if(state)state.textContent='Web search cancelled; your draft is unchanged.';return}
    stopVoice();
    const prompt=typedPrompt||'Analyze the attached material. Explain what you can see or read and answer in a useful way.';
    if(busy){if(state)state.textContent='ARKI is already working on your previous message…';return}
    busy=true;
    if(button)button.disabled=true;if(input)input.disabled=true;
    if(state)state.textContent='Preparing ARKI…';
    const test=!!window.__SCHOLARK_TEST_MODE__;
    let session=null,waitTimers=[],responseChatId='',responseOwner=ownerId();
    try{
      session=test?null:await resolvedSession(false);
      // Never send a prompt typed by one profile under another profile's refreshed session.
      if(ownerId()!==responseOwner||(!test&&session?.access_token&&session?.user?.id!==responseOwner)){if(state)state.textContent='Account changed. Send this message again from the current profile.';return}
      if(!test&&!session?.access_token){
        const recoverable=window.__SCHOLARK_V72_CLOUD__?.sessionRefreshState?.()==='temporary';
        if(state)state.textContent=recoverable?'Could not refresh session right now. Check your connection and retry.':'Sign in to use ARKI.';
        if(!recoverable)window.__SCHOLARK_V72_CLOUD__?.openAuth?.('signin');
        return
      }

      // Credits are enforced authoritatively on /api/learning/generate. Do not
      // block the Ask button on client-side wallet/billing lookups; those can
      // be slow or temporarily unavailable and previously made ARKI appear dead.
      // Refresh the HUD opportunistically after the server responds instead.
      if(viewOwner!==responseOwner||!read(responseOwner).some(chat=>chat.id===current?.id)){viewOwner=responseOwner;current=getCurrent(responseOwner);drawHistory();drawThread();syncDraftInput()}
      const history=(current?.messages||[]).slice(-30).map(x=>({role:x.role,content:x.content}));
      const visiblePrompt=typedPrompt||'Attached material';
      responseChatId=current.id;
      current=update(responseChatId,x=>{if(!x.messages.length)x.title=(typedPrompt||attachmentMeta[0]?.name||'Attached material').slice(0,64);x.messages.push({role:'user',content:visiblePrompt,attachments:attachmentMeta,createdAt:new Date().toISOString()})},responseOwner)||current;
      if(input)input.value='';writeDraft(current.id,'',responseOwner);drawHistory();drawThread();
      const thread=$('#v107-thread');
      if(thread){
        const thinking=document.createElement('div');thinking.className='v107-msg assistant';thinking.id='v107-thinking';thinking.innerHTML='<span class="v107-thinking"><i></i><i></i><i></i></span>';thread.appendChild(thinking)
      }
      if(state)state.textContent='ARKI is thinking…';
      const stages=[[18000,SLOW_REPLY],[50000,SLOW_REPLY+' · Checking the details carefully…'],[100000,SLOW_REPLY+' · This is a complex request; please keep this chat open.'],[150000,SLOW_REPLY+' · We are waiting for the best available response.']];
      for(const [delay,message] of stages)waitTimers.push(setTimeout(()=>{
        if(!busy)return;
        const live=$('#v107-thinking'),status=$('#v107-state');
        if(!live)return;
        const note=live.querySelector('.v107-progress')||document.createElement('span');
        note.className='v107-progress';note.setAttribute('role','status');note.textContent=message;
        if(!note.parentNode)live.appendChild(note);
        if(status)status.textContent=message;
      },delay));
      const requestId=(globalThis.crypto?.randomUUID?.()||('sch-ai-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,12))).replace(/[^a-zA-Z0-9._:-]/g,'');
      const deep=!!$('#v107-deep')?.checked;
      const useMemory=!!$('#v107-memory-use')?.checked;
      const memory=useMemory&&!test?await cloudMemory(responseOwner):'';
      if(ownerId()!==responseOwner)throw Error('Account changed. Please send again.');
      const payload={mode:'general_ai',astraEffort:localStorage.getItem('scholaverum_effort')||'auto',educationTrack:localStorage.getItem('scholark_education_track')||'',prompt,history,attachments,deep,language:outputLanguage(),level:localStorage.getItem('scholark_learning_level')||'student',context:workspaceContextPayload(),webSearch,personalMemory:memory||''};
      const timeoutMs=deep?210000:190000;
      let attempt=await arkiFetch(payload,requestId,session,timeoutMs);

      if(!test&&attempt.response.status===401){
        const fresh=await resolvedSession(true);
        if(fresh?.access_token&&fresh.user?.id===responseOwner&&ownerId()===responseOwner){
          session=fresh;
          if(state)state.textContent='Session refreshed · ARKI is retrying…';
          attempt=await arkiFetch(payload,requestId,session,timeoutMs)
        }else if(window.__SCHOLARK_V72_CLOUD__?.sessionRefreshState?.()==='temporary'){
          const e=new Error('Your session could not be refreshed because the connection is temporarily unavailable. Try again; your sign-in is still saved.');e.code='SESSION_REFRESH_TEMPORARY';throw e;
        }
      }

      const r=attempt.response,d=attempt.data;
      if(!r.ok||!d?.ok){
        const e=new Error(d?.error||'ARKI is temporarily unavailable');e.code=d?.code||('HTTP_'+r.status);e.quota=d?.quota||null;e.retryAfter=Math.max(0,Number(r.headers.get('retry-after'))||0);window.__SCHOLARK_CHAT_QUOTA__?.apply?.(e.quota,e.code,e.retryAfter);throw e
      }
      const answer=String(d.result?.answer||'').trim();if(!answer)throw new Error('ARKI returned an empty answer');
      const completed=update(responseChatId,x=>x.messages.push({role:'assistant',content:answer,createdAt:new Date().toISOString(),followUps:Array.isArray(d.result?.suggestedFollowUps)?d.result.suggestedFollowUps.slice(0,4):[]}),responseOwner);if(viewOwner===responseOwner&&current?.id===responseChatId)current=completed||current;
      if(ownerId()===responseOwner){attachmentApi?.clear?.('arki');window.__SCHOLARK_CHAT_QUOTA__?.apply?.(d?.usage?.quota||null,'',0)}
      if(state)state.textContent='Ready';
      window.__SCHOLARK_CREDITS__?.load?.();
      if(ownerId()===responseOwner)window.__SCHOLARK_WORKSPACE_CORE__?.record?.('ai','answered',{chatId:responseChatId,context:!!$('#v107-context')?.checked})
    }catch(e){
      const timed=e?.name==='AbortError'||e?.code==='CLIENT_TIMEOUT',limited=['FREE_DAILY_CHAT_LIMIT','FREE_DAILY_ATTACHMENT_LIMIT','USER_RATE_LIMITED','RATE_LIMITED','BURST_RATE_LIMITED','CLIENT_CONCURRENCY_LIMIT'].includes(String(e?.code||'').toUpperCase());
      const msg=timed?'ARKI reached the maximum processing time. Your message is saved; you can retry without losing your question.':String(e?.message||e);if(window.__SCHOLARK_TEST_MODE__)console.error('[SCHOLARK] ARKI client failure',e?.stack||e);
      if(limited)window.__SCHOLARK_CHAT_QUOTA__?.apply?.(e?.quota||null,e?.code||'',e?.retryAfter||0);
      else if(responseChatId){const failed=update(responseChatId,x=>x.messages.push({role:'assistant',content:'I could not complete that request right now. '+msg,createdAt:new Date().toISOString(),model:'ARKI',followUps:[prompt.slice(0,1600)]}),responseOwner);if(viewOwner===responseOwner&&current?.id===responseChatId)current=failed||current;}
      if(state)state.textContent=limited?'Free / rate limit reached':(timed?'Request timed out — you can retry':'Request failed — you can retry')
    }finally{
      for(const timer of waitTimers)clearTimeout(timer);
      busy=false;
      const liveButton=$('#v107-send'),liveInput=$('#v107-q');
      if(liveButton)liveButton.disabled=false;if(liveInput){liveInput.disabled=false;if(viewOwner===responseOwner&&current?.id===responseChatId)focusComposer(liveInput)}
      $('#v107-thinking')?.remove();drawHistory();drawThread();window.__SCHOLARK_CHAT_QUOTA__?.sync?.();window.__SCHOLARK_CHAT_QUOTA__?.refresh?.(false);window.__SCHOLARK_I18N__?.apply?.($('#v107-ai'))
    }
  }
  function open(){const h=host();if(!h)return;stopVoice();viewOwner=ownerId();current=getCurrent(viewOwner);h.innerHTML='<div id="v107-ai"><div class="v107-head"><div><div class="v107-kicker">SCHOLARK WORKSPACE</div><h1>ARKI</h1><p>A general-purpose AI you can ask about almost anything — with optional context from your SCHOLARK workspace.</p></div></div><div class="v107-layout"><aside class="v107-history"><div class="v107-history-head"><b>CHAT HISTORY</b><button class="v107-new" id="v107-new">+ New</button></div><button type="button" class="v107-new" id="v107-restore" hidden style="width:100%;margin-bottom:9px">Restore previous device chats</button><div id="v107-history-list"></div></aside><section class="v107-main"><div class="v107-thread" id="v107-thread"></div><div class="v107-compose"><textarea id="v107-q" placeholder="Ask ARKI anything…"></textarea><div class="v107-composebar"><label><input id="v107-deep" type="checkbox"> Deep answer</label><label><input id="v107-context" type="checkbox" checked> Use workspace context</label><span class="v107-state" id="v107-state">'+(touchComposer()?'Use Ask to send · Enter for a new line':'Enter to send · Shift + Enter for new line')+'</span><button class="v107-send" id="v107-send">Ask <span>ARKI</span></button></div><div class="v107-personal-tools"><label><input id="v107-memory-use" type="checkbox"> Use personal memory</label><label><input id="v107-web-search" type="checkbox"> Web search</label><button type="button" id="v107-memory-edit">Edit memory</button><button type="button" id="v107-voice">Voice input / stop</button><button type="button" id="v107-read">Read reply / stop</button><a href="/#reminders">Set a reminder</a></div></div></section></div></div>';$('#v107-new').onclick=()=>{stopVoice();viewOwner=ownerId();current=createChat(viewOwner);drawHistory();drawThread();syncDraftInput();$('#v107-q')?.focus()};$('#v107-send').onclick=e=>{e.preventDefault();send()};$('#v107-restore').onclick=restoreLegacyChats;$('#v107-memory-edit').onclick=configureMemory;$('#v107-voice').onclick=voiceInput;$('#v107-read').onclick=readAloud;syncDraftInput();$('#v107-q').addEventListener('keydown',e=>{if(!shouldSendKey(e))return;e.preventDefault();send()});drawHistory();drawThread();focusComposer($('#v107-q'));window.__SCHOLARK_I18N__?.apply?.($('#v107-ai'))}

  function editUserMessage(index,text){
    const next=String(text||'').trim();if(!next||busy)return false;current=current||getCurrent();const msg=current?.messages?.[index];if(!msg||msg.role!=='user')return false;
    current=update(current.id,x=>{x.messages=(x.messages||[]).slice(0,index)})||current;drawHistory();drawThread();
    const q=$('#v107-q');if(!q)return false;q.dataset.editing='';q.value=next;writeDraft(current.id,next);q.focus();setTimeout(send,0);return true
  }
  function lastAssistant(){const chat=current||getCurrent(),m=[...(chat?.messages||[])].reverse().find(x=>x.role==='assistant');return m||null}
  function prefill(prompt,opt={}){
    const text=String(prompt||'').trim();if(!text)return false;
    if(opt.newChat){current=createChat()}else current=current||getCurrent();
    open();setTimeout(()=>{const q=$('#v107-q');if(q){q.value=text;writeDraft(current?.id,text);q.dispatchEvent(new Event('input',{bubbles:true}));q.focus()}},25);return true;
  }
  addEventListener('scholark:auth-changed',()=>{
    const next=ownerId();if(viewOwner===next)return;stopVoice();const toggle=$('#v107-memory-use');if(toggle)toggle.checked=false;const web=$('#v107-web-search');if(web)web.checked=false;viewOwner=next;current=getCurrent(next);
    if($('#v107-ai')){drawHistory();drawThread();syncDraftInput()}
  });
  addEventListener('hashchange',()=>stopVoice());
  document.addEventListener('click',e=>{const b=e.target?.closest?.('#v107-send');if(!b||b.onclick)return;e.preventDefault();send()});
  window.__SCHOLARK_V107_GENERAL_AI__={open,newChat:()=>{current=createChat();open()},renameChat,prefill,getCurrent:()=>current||getCurrent(),lastAssistant,editUserMessage,send,version:'20261011-r255'};
})();