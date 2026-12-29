// Lazy account-settings component. Never self-mounts, requests data, attaches a
// global listener, or touches browser storage. Production must inject a verified
// same-origin API only after the rollout flag and entitlement checks are ready.
import { renderFamilyLearningPanel } from './scholark-family-learning-panel.mjs';
const LABELS = Object.freeze({family:'SCHOLAVERUM Family',family_plus:'SCHOLAVERUM Family+'});
const KIND_LABELS = Object.freeze({note:'Note',goal:'Goal',calendar:'Calendar',challenge:'Challenge',project:'Project',document:'Document'});
const abortError = error => error?.name==='AbortError';
export function mountFamilyDashboard(container,{api,enabled=false,confirm=()=>false}={}) {
  if(enabled!==true)return {unmount(){},refresh:async()=>{}};
  if(!container?.ownerDocument||typeof api?.status!=='function')throw new TypeError('Family dashboard requires a container and authenticated API');
  const doc=container.ownerDocument,controller=new AbortController();
  let version=0,busy=false,closed=false,renderController=new AbortController(),readController=null;
  const el=(tag,text,attrs={})=>{const node=doc.createElement(tag);if(text!==undefined)node.textContent=String(text);for(const [key,value] of Object.entries(attrs))node.setAttribute(key,String(value));return node;};
  const region=el('section',undefined,{'aria-label':'SCHOLAVERUM Family'});
  const status=el('p','Loading family plan…',{role:'status','aria-live':'polite'});
  const body=el('div');region.append(status,body);container.append(region);
  function button(label,action){const b=el('button',label,{type:'button'});b.addEventListener('click',action,{signal:renderController.signal});return b;}
  function field(label,type='text',maxLength=120){const labelNode=el('label',label),input=el('input',undefined,{type,maxlength:maxLength,required:''});labelNode.append(input);return [labelNode,input];}
  async function command(action,payload={}){
    if(closed||busy||typeof api.command!=='function')return;
    busy=true;body.setAttribute('aria-busy','true');status.textContent='Saving…';
    try{await api.command(action,payload,{signal:controller.signal});if(!closed)await refresh();}
    catch(error){if(!closed&&!abortError(error))status.textContent='Could not complete that request. Please try again.';}
    finally{busy=false;if(!closed)body.removeAttribute('aria-busy');}
  }
  async function checkout(plan,accepted){
    if(closed||busy||typeof api.checkout!=='function'||accepted!==true)return;
    busy=true;body.setAttribute('aria-busy','true');status.textContent='Opening sandbox checkout…';
    try{
      await api.checkout(plan,accepted,{signal:controller.signal});
      if(!closed){await refresh();}
    }catch(error){if(!closed&&!abortError(error))status.textContent='Test checkout unavailable or pending verification. No subscription was activated by this screen.';}
    finally{busy=false;if(!closed)body.removeAttribute('aria-busy');}
  }
  function renderPurchase(p){
    if(!p||typeof api.checkout!=='function')return;
    const area=el('section',undefined,{'aria-label':'Sandbox subscription'});
    area.append(el('h3','Family subscription — sandbox test'));
    const messages={available:'Select a test plan. No real payment is collected.',resume:'A test checkout was created. Resume only the same plan or refresh after payment.',pending:'Checkout is awaiting reconciliation. A second purchase is blocked.',setup_ready:'Payment verified by the server. Set up your family below.',active:'Your verified sandbox subscription is active.',review:'Subscription requires review. Do not start another payment.',unavailable:'A new family purchase is unavailable for this account.',member:'Your manager handles the subscription.'};
    area.append(el('p',messages[p.phase]??'Payment status unavailable.'));
    if(p.plan&&LABELS[p.plan])area.append(el('p',LABELS[p.plan]));
    if(p.periodEnd)area.append(el('p','Verified paid period ends: '+p.periodEnd));
    if(p.phase==='available'||(p.phase==='resume'&&LABELS[p.plan])){
      const form=el('form'),planLabel=el('label','Choose a monthly test plan'),plan=el('select');
      for(const type of (p.phase==='resume'?[p.plan]:['family','family_plus']))plan.append(el('option',LABELS[type]+(type==='family'?' — $39.99 USD':' — $54.99 USD'),{value:type}));
      planLabel.append(plan);
      const label=el('label','I accept the household requirement for up to five accounts.'),agree=el('input',undefined,{type:'checkbox',required:''});label.prepend(agree);
      form.append(planLabel,label,el('button',p.phase==='resume'?'Resume test checkout':'Open test checkout',{type:'submit'}));
      form.addEventListener('submit',event=>{event.preventDefault();if(form.reportValidity()&&agree.checked)void checkout(plan.value,agree.checked);},{signal:renderController.signal});
      area.append(form);
    }
    area.append(button('Check payment status',()=>refresh()));body.append(area);
  }
  function render(data){
    renderController.abort();renderController=new AbortController();body.replaceChildren();
    if(!data||!['owner','member'].includes(data.role)){
      status.textContent='No active family membership found.';
      renderPurchase(data?.purchase);
      const form=el('form'),[label,token]=field('Private invitation code','password',128),agreementLabel=el('label','I confirm that I belong to this household.'),agreement=el('input',undefined,{type:'checkbox',required:''});agreementLabel.prepend(agreement);form.append(label,agreementLabel,el('button','Accept invitation',{type:'submit'}));
      token.setAttribute('autocomplete','one-time-code');
      token.setAttribute('autocapitalize','none');
      token.setAttribute('spellcheck','false');
      form.addEventListener('submit',event=>{event.preventDefault();if(busy||!form.reportValidity())return;const code=token.value.trim();
        if(!/^[A-Za-z0-9_-]{43}$/.test(code)){status.textContent='Paste the full 43-character invitation code.';token.focus();return;}
        token.value='';void command('accept_invite',{token:code,householdAccepted:agreement.checked});},{signal:renderController.signal});body.append(form);
      if(data?.purchase&&data.purchase.phase!=='setup_ready')return;
      const create=el('form'),createLabel=el('label','I accept the household requirement and already have a verified Family subscription.'),createConsent=el('input',undefined,{type:'checkbox',required:''});createLabel.prepend(createConsent);create.append(createLabel,el('button','Set up purchased family plan',{type:'submit'}));create.addEventListener('submit',event=>{event.preventDefault();if(create.reportValidity())void command('create_family',{householdAccepted:createConsent.checked});},{signal:renderController.signal});body.append(create);return;
    }
    status.textContent=data.active?'Family membership active.':'Family membership inactive. Your personal account is unchanged.';
    body.append(el('h2',LABELS[data.plan]??'SCHOLAVERUM Family'),el('p',`${data.occupiedSeats} of ${data.maxSeats} seats in use`),el('p',data.role==='owner'?'Family Manager':'Family member'));
    if(Number.isInteger(data.ownSeat))body.append(el('p',`Your seat is ${data.ownSeat}.`));
    if(data.role==='owner')renderPurchase(data.purchase);
    if(data.active){if(Number.isFinite(data.individualCredits))body.append(el('p',`Individual monthly credit allowance: ${data.individualCredits}`));if(data.plan==='family_plus'&&Number.isFinite(data.sharedPoolCap))body.append(el('p',`Your shared credit cap: ${data.sharedPoolCap}`));}
    if(data.active&&data.credits){
      const credits=el('section');credits.append(el('h3','Family credits'),el('p',`Your remaining individual credits: ${data.credits.individualRemaining} of ${data.credits.individualLimit}`),el('p',`Your available shared credits: ${data.credits.ownSharedRemaining}`));
      if(data.role==='owner'&&data.plan==='family_plus'&&Array.isArray(data.credits.allocations)){
        credits.append(el('p',`Family pool remaining: ${data.credits.sharedPoolRemaining} of ${data.credits.sharedPoolLimit}`));
        for(const allocation of data.credits.allocations){const form=el('form'),label=el('label',`Seat ${allocation.seat} shared credit cap`),input=el('input',undefined,{type:'number',min:0,max:data.credits.sharedPoolLimit,step:1,required:''});input.value=allocation.cap;label.append(input);form.append(label,el('button','Save cap',{type:'submit'}));form.addEventListener('submit',event=>{event.preventDefault();if(form.reportValidity())void command('set_shared_cap',{memberId:allocation.userId,cap:Number(input.value)});},{signal:renderController.signal});credits.append(form);}
      }
      body.append(credits);
    }
    if(data.role==='owner'){
      const people=el('section');people.append(el('h3','Members'));
      const pendingCount=(data.pendingInvites??[]).length;
      people.append(el('p',Math.max(0,data.maxSeats-data.occupiedSeats)+' unoccupied seats · '+pendingCount+' pending invitations'));
      people.append(el('p','Private chats, lessons and files stay with each member. Only share material you want others to see in Family Space.'));
      if(data.occupiedSeats>=data.maxSeats)people.append(el('p','All seats are occupied. Check membership and replacement limits before removing anyone.'));
      const seats=data.memberSeats??[];
      const rosterReady=seats.length===data.occupiedSeats-1&&seats.every(m=>Number.isInteger(m.seat)&&m.seat>1&&m.seat<=data.maxSeats&&data.memberIds?.includes(m.userId))
        &&new Set(seats.map(m=>m.userId)).size===seats.length&&new Set(seats.map(m=>m.seat)).size===seats.length;
      if(!rosterReady){
        people.append(el('p','We could not verify the seat numbers. Refresh before removing a member.'),button('Refresh seats',()=>refresh()));
      }else for(const {userId,seat} of seats){
        const row=el('div'),signal=renderController.signal;
        const remove=button(`Remove member from seat ${seat}`,async()=>{
          if(await confirm(`Remove the member in seat ${seat}? Their private account will remain.`)&&!signal.aborted)
            await command('remove_member',{memberId:userId});
        });
        row.append(remove);people.append(row);
      }
      const openSeats=Math.max(0,data.maxSeats-data.occupiedSeats);
      if(data.active&&openSeats>0&&pendingCount>=openSeats)
        people.append(el('p','There are already invitations for the open seats. Wait for a reply or revoke an invitation first.'),button('Refresh invitations',()=>refresh()));
      else if(data.active&&openSeats>0&&data.replacementsRemaining<=0&&data.initialSeatsRemaining<=0)
        people.append(el('p','The replacement limit has been reached for the last 30 days.'));
      else if(data.active&&openSeats>pendingCount&&(data.replacementsRemaining>0||data.initialSeatsRemaining>0)){
        const form=el('form'),[label,input]=field('Invite by verified email','email',254),submit=el('button','Send secure invite',{type:'submit'});form.append(label,submit);
        form.addEventListener('submit',event=>{event.preventDefault();if(!form.reportValidity())return;void command('invite_member',{email:input.value.trim()});},{signal:renderController.signal});people.append(form);
      }
      for(const invite of data.pendingInvites??[]){const row=el('div');row.append(el('span',`Pending invitation · expires ${invite.expiresAt}`),button('Revoke',async()=>{if(await confirm('Revoke this pending invitation? Its link will stop working.'))await command('revoke_invite',{inviteId:invite.id})}));people.append(row);}
      people.append(el('p',`Remaining membership replacements: ${data.replacementsRemaining}`));body.append(people);
    }else body.append(button('Leave family',async()=>{if(await confirm('Leave this family? Your personal account and private work will remain.'))await command('leave_family');}));
    if(!data.active)return;
    const analytics=el('section');analytics.append(el('h3','Privacy'),el('p','Your personal chats, documents, grades and study history are not shared with your family.'),button(data.ownAnalyticsConsent?'Withdraw activity-summary consent':'Opt in to aggregate activity summaries',()=>command('analytics_consent',{enabled:!data.ownAnalyticsConsent})));body.append(analytics);
    const space=el('section');space.append(el('h3','Family Space'),el('p','Share only content you choose to copy into this space.'));
    for(const item of data.space??[]){const article=el('article');article.append(el('h4',item.title),el('p',KIND_LABELS[item.kind]??'Shared item'),el('p',item.body));if(item.dueAt)article.append(el('p',`Date: ${item.dueAt}`));if(data.role==='owner'||item.canDelete===true)article.append(button('Delete shared copy',async()=>{if(await confirm('Delete this shared copy?'))await command('delete_space_item',{itemId:item.id});}));space.append(article);}
    const form=el('form'),typeLabel=el('label','Share type'),kind=el('select');const kinds=data.plan==='family_plus'?Object.keys(KIND_LABELS):['note','goal','calendar','challenge'];for(const type of kinds)kind.append(el('option',KIND_LABELS[type],{value:type}));typeLabel.append(kind);
    const [titleLabel,title]=field('Title','text',120);const contentLabel=el('label','Shared text'),content=el('textarea',undefined,{required:'',maxlength:data.plan==='family_plus'?5000:2000,rows:4});contentLabel.append(content);const consentLabel=el('label','I want to share this separate copy with my family.'),consent=el('input',undefined,{type:'checkbox',required:''});consentLabel.prepend(consent);
    const dateLabel=el('label','Calendar date'),date=el('input',undefined,{type:'datetime-local'});dateLabel.append(date);dateLabel.hidden=true;kind.addEventListener('change',()=>{dateLabel.hidden=kind.value!=='calendar';},{signal:renderController.signal});
    form.append(typeLabel,titleLabel,contentLabel,dateLabel,consentLabel,el('button','Share with family',{type:'submit'}));form.addEventListener('submit',event=>{event.preventDefault();if(!form.reportValidity())return;const dueAt=kind.value==='calendar'&&date.value?new Date(date.value).toISOString():null;void command('add_space_item',{kind:kind.value,title:title.value,body:content.value,confirmedShare:consent.checked,dueAt});},{signal:renderController.signal});space.append(form);body.append(space);
    if(data.learning)renderFamilyLearningPanel(body,{learning:data.learning,familyAi:data.familyAi,plan:data.plan,command,confirm,signal:renderController.signal});
  }
  async function refresh(){
    if(closed)return;const current=++version;readController?.abort();readController=new AbortController();renderController.abort();body.replaceChildren();status.textContent='Loading family plan…';
    try{const data=await api.status({signal:readController.signal});if(!closed&&current===version)render(data);}
    catch(error){if(!closed&&current===version&&!abortError(error)){renderController.abort();body.replaceChildren();status.textContent='Family settings are temporarily unavailable. Your individual account is unaffected.';}}
  }
  void refresh();
  return {refresh,unmount(){closed=true;version++;controller.abort();readController?.abort();renderController.abort();region.remove();}};
}
