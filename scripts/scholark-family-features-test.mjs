import test from 'node:test';
import assert from 'node:assert/strict';
import { createFamilyInvite } from '../scholark-family-policy.mjs';
import { FAMILY_CATALOG, FAMILY_REPLACEMENT_WINDOW_MS, createFamilyState, replacementAllowance, acceptFamilySeat, removeFamilySeat, addFamilySpaceItem, deleteFamilySpaceItem, setFamilyCreditCaps, setFamilyAnalyticsConsent, setFamilyStudyControls, familyDashboard } from '../scholark-family-features.mjs';
const id=n=>`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
const now=Date.parse('2026-12-17T00:00:00Z');
const sub=(plan='family')=>({userId:id(1),plan,provider:'paddle',status:'active',periodEnd:new Date(now+90*86400000).toISOString()});
const create=(plan='family')=>createFamilyState({ownerId:id(1),groupId:id(99),verifiedSubscription:sub(plan),householdAccepted:true,ownerEligibleForPurchase:true,now});
const inviteArgs=(state,n,ts=now,plan='family')=>{const email=`member${n}@example.test`;const {token,record}=createFamilyInvite({recipientEmail:email,now:ts});return {state,verifiedSubscription:sub(plan),invite:{...record,groupId:state.group.id,ownerId:state.group.ownerId},token,verifiedUser:{id:id(n),email,emailVerified:true},existingGroupId:null,householdAccepted:true,now:ts}};
const join=(state,n,ts=now,plan='family')=>acceptFamilySeat(inviteArgs(state,n,ts,plan)).state;
const leave=(state,n)=>removeFamilySeat({state,actorId:id(n),memberId:id(n)});
const auth=(state,actor=1,plan='family')=>({state,verifiedSubscription:sub(plan),actorId:id(actor),now});

test('catalog distinguishes subscription tiers; household agreement and purchase eligibility required',()=>{
  assert.equal(FAMILY_CATALOG.family.monthlyPriceCents,3999);assert.equal(FAMILY_CATALOG.family_plus.monthlyPriceCents,5499);
  assert.equal(FAMILY_CATALOG.family.sharedCredits,0);assert.ok(FAMILY_CATALOG.family_plus.individualCredits>FAMILY_CATALOG.family.individualCredits);
  for(const patch of [{householdAccepted:false},{ownerEligibleForPurchase:false},{verifiedSubscription:{...sub(),status:'past_due'}}])assert.throws(()=>createFamilyState({ownerId:id(1),groupId:id(99),verifiedSubscription:sub(),householdAccepted:true,ownerEligibleForPurchase:true,now,...patch}),/FAMILY_CREATION_NOT_ALLOWED/);
});
test('first four admitted seats, two switches per rolling 30 days; voluntary leave and removal never blocked',()=>{
  let s=create();for(let n=2;n<=5;n++)s=join(s,n);
  assert.equal(s.group.memberIds.length,4);assert.equal(s.initialSeatsUsed,4);assert.throws(()=>join(s,6),/FAMILY_INVITE_NOT_ACCEPTED/);
  s=leave(s,2);s=join(s,6);s=leave(s,3);s=join(s,7);s=leave(s,4);
  assert.equal(replacementAllowance(s,now).replacementsRemaining,0);assert.throws(()=>join(s,8),/FAMILY_REPLACEMENT_LIMIT/);
  assert.throws(()=>join(s,8,now+FAMILY_REPLACEMENT_WINDOW_MS-1),/FAMILY_REPLACEMENT_LIMIT/);
  s=join(s,8,now+FAMILY_REPLACEMENT_WINDOW_MS);assert.equal(s.replacements.length,1);
  assert.throws(()=>removeFamilySeat({state:s,actorId:id(6),memberId:id(5)}),/FAMILY_REMOVE_NOT_ALLOWED/);
  s=removeFamilySeat({state:s,actorId:id(1),memberId:id(5)});assert.equal(s.group.memberIds.includes(id(5)),false);
});
test('invites reject cross-group membership, missing household consent and consumed tokens',()=>{
  const s=create(),a=inviteArgs(s,2);assert.throws(()=>acceptFamilySeat({...a,existingGroupId:id(98)}),/FAMILY_INVITE_NOT_ACCEPTED/);assert.throws(()=>acceptFamilySeat({...a,existingGroupId:undefined}),/FAMILY_INVITE_NOT_ACCEPTED/);assert.throws(()=>acceptFamilySeat({...a,householdAccepted:false}),/FAMILY_INVITE_NOT_ACCEPTED/);
  const accepted=acceptFamilySeat(a);assert.ok(accepted.invite.consumedAt);assert.throws(()=>acceptFamilySeat({...a,invite:accepted.invite}),/FAMILY_INVITE_NOT_ACCEPTED/);assert.equal(s.group.memberIds.length,0);
});
test('dashboard isolation, explicit family sharing, safe plain-text copies and plan-specific limits',()=>{
  let s=join(create(),2);const a=auth(s,2);assert.throws(()=>addFamilySpaceItem({...a,input:{kind:'note',title:'Private',body:'private'}}),/FAMILY_SHARE_NOT_ALLOWED/);
  assert.throws(()=>addFamilySpaceItem({...a,input:{kind:'document',title:'Doc',body:'Text',confirmedShare:true}}),/FAMILY_SHARE_NOT_ALLOWED/);
  s=addFamilySpaceItem({...a,input:{kind:'calendar',title:'Exam',body:'Shared exam preparation',confirmedShare:true,dueAt:'2027-01-01T00:00:00Z',privateFileId:'never copy'}});
  s=addFamilySpaceItem({...auth(s,2),input:{kind:'challenge',title:'Study together',body:'Practice questions',confirmedShare:true}});
  const self=familyDashboard(auth(s,2)),manager=familyDashboard(auth(s,1));assert.equal(self.space.length,2);assert.equal(manager.memberIds.length,1);assert.equal(Object.hasOwn(self,'memberIds'),false);assert.equal(Object.hasOwn(self.space[0],'privateFileId'),false);assert.equal(Object.hasOwn(manager,'preferences'),false);assert.throws(()=>familyDashboard(auth(s,3)),/FAMILY_ACCESS_REQUIRED/);
  assert.throws(()=>deleteFamilySpaceItem({state:s,actorId:id(3),itemId:s.space[0].id}),/FAMILY_SPACE_DELETE_NOT_ALLOWED/);
  const canceled=familyDashboard({...auth(s,2),verifiedSubscription:{...sub(),status:'canceled'}});assert.deepEqual(canceled.space,[]);assert.equal(canceled.individualCredits,0);
  s=leave(s,2);assert.equal(s.space.length,0);assert.throws(()=>familyDashboard(auth(s,2)),/FAMILY_ACCESS_REQUIRED/);
});
test('Family+ document sharing and bounded credit caps; never transfers personal credits',()=>{
  let s=join(create('family_plus'),2,now,'family_plus');s=addFamilySpaceItem({...auth(s,2,'family_plus'),input:{kind:'document',title:'Shared document',body:'Only shared copy',confirmedShare:true}});
  assert.throws(()=>setFamilyCreditCaps({...auth(s,2,'family_plus'),caps:{[id(2)]:100}}),/FAMILY_OWNER_REQUIRED/);
  assert.throws(()=>setFamilyCreditCaps({...auth(s,1,'family_plus'),caps:{[id(2)]:501}}),/INVALID_FAMILY_POOL_CAP/);
  assert.throws(()=>setFamilyCreditCaps({...auth(s,1,'family_plus'),caps:{[id(1)]:300,[id(2)]:201}}),/FAMILY_POOL_CAP_EXCEEDED/);
  assert.throws(()=>setFamilyCreditCaps({...auth(s,1,'family_plus'),caps:{[id(3)]:100}}),/INVALID_FAMILY_POOL_CAP/);
  assert.throws(()=>setFamilyCreditCaps({...auth(s,1),caps:{[id(2)]:50}}),/FAMILY_POOL_NOT_AVAILABLE/);
  s=setFamilyCreditCaps({...auth(s,1,'family_plus'),caps:{[id(1)]:300,[id(2)]:200}});
  const self=familyDashboard(auth(s,2,'family_plus'));assert.equal(self.sharedPoolCap,200);assert.equal(self.individualCredits,1250);assert.equal(Object.hasOwn(self,'poolAllocations'),false);
  s=leave(s,2);assert.equal(Object.hasOwn(s.poolCaps,id(2)),false);
});
test('analytics requires each member consent; withdrawal works after expiration',()=>{
  let s=join(create(),2);s=setFamilyAnalyticsConsent({...auth(s,2),enabled:true});assert.equal(familyDashboard(auth(s,2)).ownAnalyticsConsent,true);assert.equal(familyDashboard(auth(s,1)).ownAnalyticsConsent,false);
  s=setFamilyAnalyticsConsent({...auth(s,2),verifiedSubscription:{...sub(),status:'canceled'},enabled:false});assert.equal(s.analyticsOptIns.length,0);
  assert.throws(()=>setFamilyAnalyticsConsent({...auth(s,3),enabled:true}),/FAMILY_ACCESS_REQUIRED/);
});
test('family manager does not automatically obtain guardian authority; protected settings do not expose chats',()=>{
  let s=join(create(),2);const settings={dailyStudyMinutes:120,restrictedFeatures:['workspace'],readChats:true};
  const a={...auth(s,1),dependentId:id(2),settings};assert.throws(()=>setFamilyStudyControls(a),/GUARDIAN_AUTHORIZATION_REQUIRED/);
  const guardianLink={verified:true,active:true,guardianId:id(1),dependentId:id(2)};assert.throws(()=>setFamilyStudyControls({...a,guardianLink:{...guardianLink,active:false}}),/GUARDIAN_AUTHORIZATION_REQUIRED/);
  assert.throws(()=>setFamilyStudyControls({...a,guardianLink,settings:{...settings,restrictedFeatures:['everything']}}),/INVALID_STUDY_CONTROLS/);
  s=setFamilyStudyControls({...a,guardianLink});assert.equal(s.preferences.length,1);assert.equal(Object.hasOwn(s.preferences[0],'readChats'),false);assert.equal(Object.hasOwn(familyDashboard(auth(s,1)),'preferences'),false);
  s=leave(s,2);assert.equal(s.preferences.length,0);
});
