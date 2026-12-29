import test from 'node:test';
import assert from 'node:assert/strict';
import { mountFamilyDashboard } from '../scholark-family-dashboard.mjs';
// Minimal DOM fixture, not a browser or accessibility certification. The component
// writes text nodes only, has no global DOM dependency, and can be safely unmounted.
class Node {
  constructor(doc,tag){this.ownerDocument=doc;this.tag=tag;this.children=[];this.attributes={};this.textContent='';this.parent=null;}
  setAttribute(k,v){this.attributes[k]=v;}
  removeAttribute(k){delete this.attributes[k];}
  append(...items){for(const item of items){item.parent=this;this.children.push(item);}}
  prepend(item){item.parent=this;this.children.unshift(item);}
  replaceChildren(...items){this.children=[];this.append(...items);}
  addEventListener(type,listener,{signal}={}){this[type]=(...args)=>{if(!signal?.aborted)return listener(...args);};}
  reportValidity(){return true;}
  focus(){this.focused=true;}
  remove(){if(this.parent)this.parent.children=this.parent.children.filter(n=>n!==this);}
}
const doc={createElement:tag=>new Node(doc,tag)};
const tick=()=>new Promise(resolve=>setImmediate(resolve));
const data={role:'member',active:true,plan:'family',occupiedSeats:2,maxSeats:5,individualCredits:750,ownAnalyticsConsent:false,space:[{id:'a',title:'<script>alert(1)</script>',body:'<img src=x onerror=alert(1)>',kind:'note',canDelete:true}]};
const flatten=node=>[node,...node.children.flatMap(flatten)];
test('disabled Family module performs no fetch or DOM mutation',async()=>{
  const root=doc.createElement('main');let calls=0;const view=mountFamilyDashboard(root,{api:{status(){calls++;}},enabled:false});await view.refresh();view.unmount();assert.equal(calls,0);assert.equal(root.children.length,0);
});
test('lazy dashboard renders literal shared text and cleans up on unmount',async()=>{
  const root=doc.createElement('main');let signal;const view=mountFamilyDashboard(root,{enabled:true,api:{async status(args){signal=args.signal;return data;}}});await tick();const nodes=flatten(root);assert.ok(nodes.some(n=>n.textContent==='<script>alert(1)</script>'));assert.ok(nodes.some(n=>n.textContent==='<img src=x onerror=alert(1)>'));assert.equal(nodes.some(n=>['script','img'].includes(n.tag)),false);view.unmount();assert.equal(root.children.length,0);assert.ok(signal.aborted);
});
test('refresh discards old rows and ignores in-flight response after account teardown',async()=>{
  const root=doc.createElement('main');const pending=[];const view=mountFamilyDashboard(root,{enabled:true,api:{status({signal}){return new Promise(resolve=>pending.push({signal,resolve}));}}});const second=view.refresh();assert.equal(pending[0].signal.aborted,true);pending[1].resolve({...data,space:[]});await second;pending[0].resolve(data);await tick();assert.equal(flatten(root).some(n=>n.textContent==='<script>alert(1)</script>'),false);const third=view.refresh();view.unmount();pending[2].resolve(data);await third;assert.equal(root.children.length,0);assert.ok(pending[2].signal.aborted);
});
const owner={...data,role:'owner',ownSeat:1,memberIds:['member4'],memberSeats:[{seat:4,userId:'member4'}],initialSeatsRemaining:3,replacementsRemaining:2};
test('vacant seats do not relabel removal actions, old confirmations cannot remove a new member',async()=>{
  const root=doc.createElement('main'),sent=[],prompts=[];let current=owner,resolve;
  const view=mountFamilyDashboard(root,{enabled:true,api:{async status(){return current;},async command(...args){sent.push(args);}},
    confirm:async text=>{prompts.push(text);return new Promise(r=>{resolve=r;});}});
  await tick();
  const remove=()=>flatten(root).find(n=>n.textContent==='Remove member from seat 4');
  const first=remove().click();
  assert.match(prompts[0],/seat 4/);
  await view.refresh();resolve(true);await first;assert.equal(sent.length,0);
  const second=remove().click();resolve(true);await second;
  assert.deepEqual(sent[0].slice(0,2),['remove_member',{memberId:'member4'}]);
  current={...owner,memberSeats:[]};await view.refresh();assert.equal(remove(),undefined);
  assert.ok(flatten(root).some(n=>n.textContent==='Refresh seats'));view.unmount();
});
test('manager gets an actionable message when invitations already cover all vacancies',async()=>{
  const root=doc.createElement('main');let pendingInvites=[{id:1},{id:2},{id:3}];
  const view=mountFamilyDashboard(root,{enabled:true,api:{async status(){return {...owner,pendingInvites};}}});
  await tick();
  const has=text=>flatten(root).some(n=>n.textContent===text);
  assert.ok(has('Refresh invitations'));assert.equal(has('Send secure invite'),false);
  pendingInvites=[];await view.refresh();assert.ok(has('Send secure invite'));view.unmount();
});
test('pasted invite codes ignore surrounding whitespace and incomplete codes stay local',async()=>{
  const root=doc.createElement('main'),sent=[];
  const view=mountFamilyDashboard(root,{enabled:true,api:{async status(){return null;},async command(...args){sent.push(args);}}});
  await tick();
  const form=flatten(root).find(n=>n.textContent==='Accept invitation').parent;
  const [input,consent]=flatten(form).filter(n=>n.tag==='input');
  const submit=()=>form.submit({preventDefault(){}});
  input.value='abc';consent.checked=true;submit();assert.equal(sent.length,0);assert.ok(input.focused);
  input.value='  '+'A'.repeat(43)+' ';submit();await tick();
  assert.deepEqual(sent[0].slice(0,2),['accept_invite',{token:'A'.repeat(43),householdAccepted:true}]);assert.equal(input.value,'');
  view.unmount();
});
