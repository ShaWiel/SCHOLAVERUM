// Lazy, scoped learning view. No network, timer, storage, or private content import.
import { LEARNING_KINDS,learningKindAllowed } from './scholark-family-learning.mjs';
const OPTIONS={library:['summary','flashcards','worksheet','notes'],schedule:['exam','assignment','study','event'],budget:['tuition','books','travel','equipment','fees','other'],workspace:['document','presentation','project','research'],unit:['sessions','minutes','tasks','lessons']};
export function renderFamilyLearningPanel(container,{learning,familyAi,plan,command,confirm,signal}={}){
  if(!learning||!container?.ownerDocument)return;
  const doc=container.ownerDocument;
  const el=(tag,value,attrs={})=>{const n=doc.createElement(tag);if(value!==undefined)n.textContent=String(value);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));return n;};
  const on=(n,event,fn)=>n.addEventListener(event,fn,{signal});
  const button=(label,fn)=>{const b=el('button',label,{type:'button'});on(b,'click',fn);return b;};
  const input=(label,type='text',attrs={})=>{const l=el('label',label),i=el('input',undefined,{type,...attrs});l.append(i);return [l,i];};
  const select=(label,values)=>{const l=el('label',label),i=el('select');for(const v of values)i.append(el('option',v,{value:v}));l.append(i);return [l,i];};
  const textarea=(label,max=5000)=>{const l=el('label',label),i=el('textarea',undefined,{maxlength:max,rows:4});l.append(i);return [l,i];};
  const check=(label)=>{const l=el('label',label),i=el('input',undefined,{type:'checkbox'});l.prepend(i);return [l,i];};
  const section=el('section',undefined,{'aria-label':'Family learning tools'});section.append(el('h2','Family learning'));
  const report=learning.sharedReport??{};section.append(el('p',`Shared activity: ${report.sharedItems7Days??0} new items this week · ${report.completedGoals??0} of ${report.activeGoals??0} shared goals completed.`));
  if(plan==='family_plus')section.append(el('p',`Shared items in the last 30 days: ${report.sharedItems30Days??0}. This report excludes private study activity.`));
  const kinds=Object.keys(LEARNING_KINDS).filter(k=>learningKindAllowed(k,plan));
  const entries=(learning.entries??[]).filter(e=>kinds.includes(e.kind));
  for(const kind of kinds){
    const group=el('details'),items=entries.filter(e=>e.kind===kind);group.append(el('summary',`${LEARNING_KINDS[kind]} (${items.length})`));
    if(kind==='career')group.append(el('p','Compare self-entered study and career options. Verify qualifications, salaries and costs using official sources; shared notes are not verified research.'));
    if(kind==='budget')for(const total of learning.budgetTotals??[])group.append(el('p',`${total.currency} ${total.amount} planned · no currency conversion`));
    if(kind==='schedule')items.sort((a,b)=>Date.parse(a.dueAt)-Date.parse(b.dueAt));
    for(const e of items){
      const card=el('article');card.append(el('h3',e.title),el('p',e.body));
      const d=e.detail??{};for(const [key,value] of Object.entries(d))card.append(el('p',`${key}: ${value}`));
      if(e.dueAt)card.append(el('p',`Scheduled: ${e.dueAt}`));
      if(Number.isInteger(e.target)&&e.target>0){
        const progress=el('progress',undefined,{max:e.target,value:e.groupProgress??0,'aria-label':'Shared goal progress'});card.append(progress,el('p',`${e.groupProgress??0}/${e.target} ${d.unit??'tasks'}${e.groupProgress>=e.target?' · Goal achieved!':''}`));
        const form=el('form'),[l,i]=input('Your voluntary shared contribution','number',{min:0,max:e.target,step:1,required:''}),[cl,c]=check('Share this contribution with the family total');i.value=e.ownProgress??0;form.append(l,cl,el('button','Update progress',{type:'submit'}));on(form,'submit',event=>{event.preventDefault();if(!form.reportValidity()||(Number(i.value)>0&&!c.checked))return;void command('set_learning_progress',{entryId:e.id,amount:Number(i.value),confirmedShare:c.checked});});card.append(form);
      }
      if(kind==='schedule'){
        if(e.ownReminderAt)card.append(el('p',`Your reminder: ${e.ownReminderAt}`),button('Disable my reminder',()=>command('set_learning_reminder',{entryId:e.id,enabled:false})));
        const form=el('form'),[label,date]=input('Opt-in reminder time','datetime-local',{required:''});form.append(label,el('button','Save reminder preference',{type:'submit'}));on(form,'submit',event=>{event.preventDefault();if(!form.reportValidity()||!date.value)return;void command('set_learning_reminder',{entryId:e.id,remindAt:new Date(date.value).toISOString(),enabled:true});});card.append(form);
      }
      if(e.canEdit){const edit=el('details');edit.append(el('summary','Edit shared copy'));const form=el('form'),[tl,t]=input('Title','text',{maxlength:120,required:''}),[bl,b]=textarea('Shared text',plan==='family_plus'?5000:2000);t.value=e.title;b.value=e.body;form.append(tl,bl,el('button','Save edit',{type:'submit'}));on(form,'submit',event=>{event.preventDefault();if(form.reportValidity())void command('edit_learning_entry',{entryId:e.id,revision:e.revision,title:t.value,body:b.value});});edit.append(form);card.append(edit);}
      if(e.canDelete)card.append(button('Remove shared copy',async()=>{if(await confirm('Remove this shared item? Your original personal material is unaffected.'))await command('delete_learning_entry',{entryId:e.id});}));group.append(card);
    }
    const form=el('form'),[tl,t]=input('Title','text',{maxlength:120,required:''}),[bl,b]=textarea(kind==='career'?'Education route, useful subjects and verified-source notes':'Shared content',plan==='family_plus'?5000:2000),[cl,c]=check('I intentionally share this separate copy with my family');form.append(tl,bl);const fields={};
    const addInput=(key,label,type='text',attrs={})=>{const [l,i]=input(label,type,attrs);fields[key]=i;form.append(l);};
    const addSelect=(key,label,opts)=>{const [l,i]=select(label,opts);fields[key]=i;form.append(l);};
    if(kind==='library')addSelect('resourceType','Resource type',OPTIONS.library);
    if(kind==='schedule'){addSelect('category','Schedule category',OPTIONS.schedule);addInput('dueAt','Date and time','datetime-local',{required:''});}
    if(['goal','challenge','language'].includes(kind)){addSelect('unit','Progress unit',OPTIONS.unit);addInput('target','Shared target','number',{min:1,max:1000,step:1,required:''});}
    if(kind==='career'){addInput('mainBranch','Main branch','text',{maxlength:100,required:''});addInput('subBranch','Sub-branch / occupation','text',{maxlength:100,required:''});addInput('country','Study or work country','text',{maxlength:80,required:''});addInput('source','Source reference (optional)','text',{maxlength:500});}
    if(kind==='budget'){addSelect('category','Cost category',OPTIONS.budget);addInput('currency','ISO currency (e.g. USD, SRD)','text',{maxlength:3,required:''});addInput('amount','Planned amount','text',{maxlength:13,required:'',inputmode:'decimal'});}
    if(kind==='language')addInput('language','Language','text',{maxlength:60,required:''});
    let collab;if(kind==='workspace'){addSelect('documentType','Workspace type',OPTIONS.workspace);const [l,i]=check('Allow active family members to edit this shared copy');collab=i;form.append(l);}
    form.append(cl,el('button',`Add to ${LEARNING_KINDS[kind]}`,{type:'submit'}));on(form,'submit',event=>{event.preventDefault();if(!form.reportValidity()||!c.checked)return;const detail={};for(const [key,node] of Object.entries(fields))if(!['dueAt','target'].includes(key)&&node.value)detail[key]=key==='currency'?node.value.toUpperCase():node.value;void command('create_learning_entry',{kind,title:t.value,body:b.value,detail,dueAt:fields.dueAt?.value?new Date(fields.dueAt.value).toISOString():null,target:fields.target?Number(fields.target.value):null,collaborative:collab?.checked===true,confirmedShare:true});});group.append(form);section.append(group);
  }
  if(familyAi?.enabled===true){
    const group=el('details');group.append(el('summary','Family AI Assistant'),el('p','Messages and responses in this shared chat are visible to active family members. No personal ARKI or AI Tutor history is included.'));
    for(const turn of familyAi.turns??[]){const row=el('article');row.append(el('h3',turn.mode==='coach'?'Family Learning Coach':'Family AI Assistant'),el('p',turn.question),el('p',turn.answer));if(turn.canDelete)row.append(button('Remove shared exchange',()=>command('delete_ai_turn',{turnId:turn.id})));group.append(row);}
    const form=el('form'),[ql,q]=textarea('Shared question',1500),[ml,mode]=select('Assistant mode',plan==='family_plus'?['assistant','coach']:['assistant']),[cl,c]=check('Share this question and response with my family');form.append(ql,ml);const choices=[];for(const item of entries){const [l,i]=check(`Include shared item: ${item.title}`);choices.push({id:item.id,input:i});form.append(l);}
    form.append(cl,el('button','Ask Family AI',{type:'submit'}));let key=null,requestId=null;on(form,'submit',event=>{event.preventDefault();if(!form.reportValidity()||!c.checked||!q.value.trim())return;const entryIds=choices.filter(x=>x.input.checked).map(x=>x.id);if(entryIds.length>6)return;const nextKey=JSON.stringify([q.value,mode.value,entryIds]);if(key!==nextKey){key=nextKey;requestId=globalThis.crypto?.randomUUID?.();}if(!requestId)return;void command('ask_family_ai',{clientRequestId:requestId,question:q.value,mode:mode.value,entryIds,confirmedShare:true});});group.append(form);section.append(group);
  }
  container.append(section);
}
