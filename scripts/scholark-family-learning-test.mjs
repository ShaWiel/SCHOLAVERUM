import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeLearningEntry,projectFamilyLearning,buildFamilyAiContext,learningKindAllowed } from '../scholark-family-learning.mjs';
import { createFamilyAccountApi } from '../scholark-family-account-api.mjs';
import { renderFamilyLearningPanel } from '../scholark-family-learning-panel.mjs';
const id=n=>`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
const entry={id:id(3),kind:'library',title:'<script>alert(1)</script>',body:'Shared study notes',detail:{resourceType:'summary'},revision:1,canDelete:true,canEdit:true};
const payload={kind:'library',title:'Notes',body:'Shared only',detail:{resourceType:'summary'},confirmedShare:true};
const data={entries:[entry],sharedReport:{sharedItems7Days:1,sharedItems30Days:1,activeGoals:0,completedGoals:0},budgetTotals:[]};
const post=(action,payload)=>({method:'POST',body:{action,payload}});
function api(overrides={}){const calls=[];const db={async call(name,args){calls.push({name,args});if(name==='read_dashboard')return {groupId:id(9),role:'member',active:true,plan:'family_plus',occupiedSeats:2,maxSeats:5,space:[]};if(name==='read_learning')return data;if(name==='read_ai_turns')return [{id:id(4),mode:'assistant',question:'A question',answer:'Answer',privateChat:'never'}];if(name==='claim_ai_turn')return {id:id(5),claimed:true,status:'pending'};return true;}};const handle=createFamilyAccountApi({enabled:true,learningEnabled:true,authenticate:async()=>({id:id(1)}),allowOrigin:async()=>true,rateLimit:async()=>true,purchaseEligible:async()=>true,deliverInvite:async()=>true,db,...overrides});return {calls,handle};}
test('validates tier, explicit share, kind fields, bounds and no hidden private references',()=>{
  assert.equal(normalizeLearningEntry(payload,'family').detail.resourceType,'summary');
  assert.equal(normalizeLearningEntry({...payload,confirmedShare:false},'family'),null);
  assert.equal(normalizeLearningEntry({...payload,detail:{resourceType:'summary',privateFileId:'secret'}},'family'),null);
  assert.equal(normalizeLearningEntry({...payload,kind:'budget',detail:{category:'tuition',amount:'10.25',currency:'USD'}},'family'),null);
  assert.ok(normalizeLearningEntry({...payload,kind:'budget',detail:{category:'tuition',amount:'10.25',currency:'USD'}},'family_plus'));
  assert.equal(normalizeLearningEntry({...payload,kind:'budget',detail:{category:'tuition',amount:'-10',currency:'USD'}},'family_plus'),null);
  assert.equal(normalizeLearningEntry({...payload,kind:'career',detail:{mainBranch:'Aviation',subBranch:'Cabin crew',country:'Suriname'}},'family').detail.subBranch,'Cabin crew');
  assert.equal(normalizeLearningEntry({...payload,kind:'goal',detail:{unit:'sessions'},target:0},'family'),null);
  assert.ok(normalizeLearningEntry({...payload,kind:'language',target:10,detail:{language:'Dutch',unit:'lessons'}},'family_plus'));
  assert.equal(normalizeLearningEntry({...payload,kind:'workspace',detail:{documentType:'project'},collaborative:true},'family'),null);
  assert.equal(learningKindAllowed('workspace','family_plus'),true);
});
test('projection suppresses Plus after downgrade, strips private fields and keeps currencies separate',()=>{
  const d={...data,privateProfile:'never',entries:[{...entry,privateMemory:'secret',otherMembersProgress:[1]},{...entry,id:id(4),kind:'budget',detail:{category:'tuition',currency:'USD',amount:'10'}}],budgetTotals:[{currency:'USD',amount:'10'},{currency:'SRD',amount:'200'},{currency:'USD',amount:'-3'}]};
  const basic=projectFamilyLearning(d,'family');assert.equal(basic.entries.length,1);assert.equal(basic.budgetTotals.length,0);assert.equal('privateProfile' in basic,false);assert.equal('privateMemory' in basic.entries[0],false);assert.equal('otherMembersProgress' in basic.entries[0],false);
  assert.deepEqual(projectFamilyLearning(d,'family_plus').budgetTotals,[{currency:'USD',amount:'10'},{currency:'SRD',amount:'200'}]);
});
test('AI uses selected verified shared entries only, explicit consent, revisions and tier',()=>{
  const ask={mode:'assistant',question:'Explain the note',entryIds:[id(3)],confirmedShare:true,learning:{...data,privateChat:'secret'},plan:'family'};
  const context=buildFamilyAiContext(ask);assert.equal(context.sharedContext.length,1);assert.deepEqual(context.entryRevisions,[1]);assert.equal(JSON.stringify(context).includes('secret'),false);assert.match(context.system,/Do not infer private information/);
  assert.equal(buildFamilyAiContext({...ask,entryIds:[id(99)]}),null);assert.equal(buildFamilyAiContext({...ask,confirmedShare:false}),null);assert.equal(buildFamilyAiContext({...ask,mode:'coach'}),null);assert.ok(buildFamilyAiContext({...ask,plan:'family_plus',mode:'coach'}));
});
test('new learning and AI routes disabled independently, never read personal data',async()=>{
  const {handle,calls}=api({learningEnabled:false});assert.equal((await handle(post('create_learning_entry',payload))).http,404);await handle({method:'GET'});assert.equal(calls.some(x=>x.name==='read_learning'),false);
  const basic=api();assert.equal((await basic.handle(post('ask_family_ai',{clientRequestId:id(2)}))).http,404);assert.equal(basic.calls.some(x=>x.name==='claim_ai_turn'),false);
  assert.throws(()=>api({familyAiEnabled:true}));
});
test('account API binds current group and validates creation, contribution and reminders',async()=>{
  const {handle,calls}=api();assert.equal((await handle(post('create_learning_entry',{...payload,actorId:id(99),groupId:id(99)}))).http,200);assert.deepEqual(calls.at(-1).args.slice(0,3),[id(1),id(9),'library']);
  assert.equal((await handle(post('set_learning_progress',{entryId:id(3),amount:1,confirmedShare:false}))).http,400);
  assert.equal((await handle(post('set_learning_progress',{entryId:id(3),amount:0}))).http,200);
  assert.equal((await handle(post('set_learning_reminder',{entryId:id(3),enabled:false}))).http,200);assert.equal(calls.at(-1).args[3],null);
  assert.equal((await handle({method:'GET'})).body.dashboard.learning.entries[0].id,id(3));
});
test('verified AI adapter must receive server claim ID, shared context only; no charge route',async()=>{
  let run;const {handle,calls}=api({familyAiEnabled:true,runVerifiedSharedAi:async args=>{run=args;return 'Synthetic answer';}});
  const r=await handle(post('ask_family_ai',{clientRequestId:id(8),mode:'assistant',question:'Guide me',entryIds:[id(3)],confirmedShare:true,privateMemory:'secret'}));assert.equal(r.http,200);assert.equal(run.requestId,id(5));assert.equal(run.actorId,id(1));assert.equal(run.groupId,id(9));assert.equal(JSON.stringify(run).includes('secret'),false);assert.deepEqual(calls.find(x=>x.name==='claim_ai_turn').args[6],[1]);assert.deepEqual(calls.at(-1).args,[id(1),id(9),id(5),'Synthetic answer',true]);
  const view=await handle({method:'GET'});assert.equal('privateChat' in view.body.dashboard.familyAi.turns[0],false);
  const noCredit=await handle(post('charge_credit',{cost:0}));assert.equal(noCredit.http,400);
});
test('pending duplicate or failed verified provider does not leak response or execute twice',async()=>{
  let executions=0;const {handle}=api({familyAiEnabled:true,runVerifiedSharedAi:async()=>{executions++;return 'not expected';},db:{async call(name){if(name==='read_dashboard')return {groupId:id(9),role:'member',active:true,plan:'family'};if(name==='read_learning')return data;return {id:id(5),claimed:false,status:'pending'};}}});const r=await handle(post('ask_family_ai',{clientRequestId:id(8),mode:'assistant',question:'Guide me',entryIds:[],confirmedShare:true}));assert.equal(r.http,202);assert.equal(executions,0);
  const fail=api({familyAiEnabled:true,runVerifiedSharedAi:async()=>{throw Error('private provider detail');}});const result=await fail.handle(post('ask_family_ai',{clientRequestId:id(8),mode:'assistant',question:'Guide me',entryIds:[],confirmedShare:true}));assert.equal(result.http,503);assert.equal(JSON.stringify(result).includes('private provider detail'),false);assert.equal(fail.calls.at(-1).args[4],false);
});
test('panel mounts scoped tools only; shared markup remains literal text',()=>{
  class Node{constructor(doc,tag){this.ownerDocument=doc;this.tag=tag;this.children=[];this.textContent='';}setAttribute(){}append(...n){this.children.push(...n);}prepend(n){this.children.unshift(n);}addEventListener(){}}
  const doc={createElement:tag=>new Node(doc,tag)},root=doc.createElement('main'),signal=new AbortController().signal;renderFamilyLearningPanel(root,{learning:projectFamilyLearning(data,'family'),plan:'family',command:()=>{},confirm:()=>false,signal});
  const flatten=n=>[n,...n.children.flatMap(flatten)];const nodes=flatten(root);assert.ok(nodes.some(n=>n.textContent.includes('Family Library')));assert.ok(nodes.some(n=>n.textContent===entry.title));assert.ok(!nodes.some(n=>n.tag==='script'));assert.ok(!nodes.some(n=>n.textContent.includes('Education Budget Planner')));
});
