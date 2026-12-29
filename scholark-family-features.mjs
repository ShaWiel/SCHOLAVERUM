// Draft domain commands. Not loaded by Docker, the homepage, or the runtime.
// All inputs here are server-derived; authenticated routes MUST use a transactional
// database adapter, validate the current identity, rate-limit, and check entitlement.
import { randomUUID } from 'node:crypto';
import { FAMILY_MAX_ACCOUNTS, familySeatCount, familyRole, hasFamilyAccess, familySubscriptionActive, canAcceptFamilyInvite } from './scholark-family-policy.mjs';

export const FAMILY_REPLACEMENTS_PER_WINDOW = 2;
export const FAMILY_REPLACEMENT_WINDOW_MS = 30 * 24 * 60 * 60 * 1000;
// Proposed caps, not a live offer. Cost review is still required before minting credits.
export const FAMILY_CATALOG = Object.freeze({
  family: Object.freeze({ monthlyPriceCents: 3999, individualCredits: 750, sharedCredits: 0, spaceItems: 30, spaceTextLimit: 2000, expandedAnalytics: false, collaborativeProjects: false }),
  family_plus: Object.freeze({ monthlyPriceCents: 5499, individualCredits: 1250, sharedCredits: 500, spaceItems: 100, spaceTextLimit: 5000, expandedAnalytics: true, collaborativeProjects: true })
});
export const FAMILY_INDIVIDUAL_FEATURES = Object.freeze(['arki','ai_tutor','study_ahead','workspace','files_notes','language_learning','focus_sessions','schools_near_me','planner','mastery']);
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const validId = id => typeof id === 'string' && uuid.test(id);
const sameId = (a,b) => validId(a) && validId(b) && a.toLowerCase() === b.toLowerCase();
const reject = code => Object.assign(new Error(code), { code });
const safeInt = (n,max=Number.MAX_SAFE_INTEGER) => Number.isSafeInteger(n) && n>=0 && n<=max;
const plan = sub => Object.hasOwn(FAMILY_CATALOG, sub?.plan) ? FAMILY_CATALOG[sub.plan] : null;
const active = (state, sub, actorId, now) => { if (!hasFamilyAccess(state?.group,sub,actorId,now) || !plan(sub)) throw reject('FAMILY_ACCESS_REQUIRED'); };
const owner = (state, actorId) => { if(familyRole(state?.group,actorId)!=='owner') throw reject('FAMILY_OWNER_REQUIRED'); };
const dateMs = value => typeof value === 'string' ? Date.parse(value) : NaN;
const cleanText = (x,max) => {
  if(typeof x!=='string' || x.length>max || !x.trim() || /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(x)) throw reject('INVALID_FAMILY_TEXT');
  return x.trim();
};

// No personal chat/file/progress data, birthdates, locations or raw emails in a group.
// State is aggregate-only and persisted atomically together with the membership index.
export function createFamilyState({ ownerId, groupId, verifiedSubscription, householdAccepted, ownerEligibleForPurchase, now=Date.now() }) {
  const group={ id:groupId,ownerId,memberIds:[] };
  if(householdAccepted!==true || ownerEligibleForPurchase!==true || !familySubscriptionActive(group,verifiedSubscription,now)) throw reject('FAMILY_CREATION_NOT_ALLOWED');
  return { group, initialSeatsUsed:0, replacements:[], space:[], poolCaps:{}, analyticsOptIns:[], preferences:[] };
}

export function replacementAllowance(state,now=Date.now()) {
  if(!safeInt(state?.initialSeatsUsed,FAMILY_MAX_ACCOUNTS-1) || !Array.isArray(state.replacements) || state.initialSeatsUsed < (familySeatCount(state.group) ?? FAMILY_MAX_ACCOUNTS)-1 || !Number.isFinite(now)) throw reject('FAMILY_STATE_INVALID');
  const recent=[];
  for(const stamp of state.replacements){const n=dateMs(stamp);if(!Number.isFinite(n) || n>now)throw reject('FAMILY_STATE_INVALID');if(n>now-FAMILY_REPLACEMENT_WINDOW_MS)recent.push(stamp);}
  return { initialSeatsRemaining:FAMILY_MAX_ACCOUNTS-1-state.initialSeatsUsed, replacementsRemaining:Math.max(0,FAMILY_REPLACEMENTS_PER_WINDOW-recent.length), recent };
}

// A persistence adapter must pass a freshly locked, authoritative membership lookup.
// Do not pass false from request data. Return updated invite and group for ONE commit.
export function acceptFamilySeat({state,verifiedSubscription,invite,token,verifiedUser,existingGroupId,householdAccepted,now=Date.now()}) {
  if(householdAccepted!==true || existingGroupId!==null || !canAcceptFamilyInvite({group:state?.group,verifiedSubscription,invite,token,verifiedUser,now})) throw reject('FAMILY_INVITE_NOT_ACCEPTED');
  const limits=replacementAllowance(state,now);
  if(!limits.initialSeatsRemaining && !limits.replacementsRemaining)throw reject('FAMILY_REPLACEMENT_LIMIT');
  const next=structuredClone(state);
  next.group.memberIds.push(verifiedUser.id.toLowerCase());
  next.replacements=limits.recent;
  if(limits.initialSeatsRemaining)next.initialSeatsUsed++;else next.replacements.push(new Date(now).toISOString());
  return {state:next,invite:{...invite,consumedAt:new Date(now).toISOString()}};
}

// Never block voluntary departure or a safety-related removal because of seat limits,
// subscription expiration or credits. The independent account is untouched.
export function removeFamilySeat({state,actorId,memberId}) {
  const target=familyRole(state?.group,memberId),role=familyRole(state?.group,actorId);
  if(target!=='member' || !(role==='owner' || (role==='member' && sameId(actorId,memberId))))throw reject('FAMILY_REMOVE_NOT_ALLOWED');
  const next=structuredClone(state);
  next.group.memberIds=next.group.memberIds.filter(id=>!sameId(id,memberId));
  delete next.poolCaps[memberId.toLowerCase()];
  next.analyticsOptIns=next.analyticsOptIns.filter(id=>!sameId(id,memberId));
  next.preferences=next.preferences.filter(row=>!sameId(row.dependentId,memberId) && !sameId(row.guardianId,memberId));
  // Shared items are explicit family copies. Remove the departed user's copies by default.
  next.space=next.space.filter(item=>!sameId(item.authorId,memberId));
  return next;
}

// A share creates a separate, plain-text family copy. No source file IDs or links to
// private resources are accepted. The frontend must obtain explicit confirmation.
const BASIC_KINDS=new Set(['note','goal','calendar','challenge']);
export function addFamilySpaceItem({state,verifiedSubscription,actorId,input,now=Date.now()}) {
  active(state,verifiedSubscription,actorId,now);
  const tier=plan(verifiedSubscription);
  const kind=input?.kind;
  if(input?.confirmedShare!==true || !(BASIC_KINDS.has(kind)||(tier.collaborativeProjects&&['project','document'].includes(kind))))throw reject('FAMILY_SHARE_NOT_ALLOWED');
  if(!Array.isArray(state.space)||state.space.length>=tier.spaceItems)throw reject('FAMILY_SPACE_FULL');
  const title=cleanText(input.title,120),body=cleanText(input.body,tier.spaceTextLimit);
  const dueAt=input.dueAt==null?null:input.dueAt;
  if(dueAt!==null&&(kind!=='calendar'||!Number.isFinite(dateMs(dueAt))||dueAt.length>40))throw reject('INVALID_FAMILY_DATE');
  const item={id:randomUUID(),authorId:actorId.toLowerCase(),kind,title,body,dueAt,createdAt:new Date(now).toISOString()};
  return {...state,space:[...state.space,item]};
}

export function deleteFamilySpaceItem({state,actorId,itemId}) {
  const role=familyRole(state?.group,actorId),item=state?.space?.find(x=>x.id===itemId);
  if(!role||!item||!(role==='owner'||sameId(item.authorId,actorId)))throw reject('FAMILY_SPACE_DELETE_NOT_ALLOWED');
  return {...state,space:state.space.filter(x=>x.id!==itemId)};
}

// Owner sets budget ceilings, not transfers/mints. A separate atomic billing ledger
// must charge actual verified feature costs, respecting both pool and seat ceilings.
export function setFamilyCreditCaps({state,verifiedSubscription,actorId,caps,now=Date.now()}) {
  active(state,verifiedSubscription,actorId,now);owner(state,actorId);
  const cap=plan(verifiedSubscription).sharedCredits;
  if(cap===0||!caps||Array.isArray(caps)||typeof caps!=='object'||Object.keys(caps).length>FAMILY_MAX_ACCOUNTS)throw reject('FAMILY_POOL_NOT_AVAILABLE');
  const clean={};let total=0;
  for(const [id,n] of Object.entries(caps)){
    if(!familyRole(state.group,id)||!safeInt(n,cap)||Object.hasOwn(clean,id.toLowerCase()))throw reject('INVALID_FAMILY_POOL_CAP');
    total+=n;clean[id.toLowerCase()]=n;
  }
  if(total>cap)throw reject('FAMILY_POOL_CAP_EXCEEDED');
  return {...state,poolCaps:clean};
}

// Member-controlled analytics opt-in. No private progress is stored here.
export function setFamilyAnalyticsConsent({state,verifiedSubscription,actorId,enabled,now=Date.now()}) {
  if(typeof enabled!=='boolean'||!familyRole(state?.group,actorId))throw reject('FAMILY_ACCESS_REQUIRED');
  // Withdrawal works even if payment lapses.
  if(enabled)active(state,verifiedSubscription,actorId,now);
  const next=state.analyticsOptIns.filter(id=>!sameId(id,actorId));if(enabled)next.push(actorId.toLowerCase());
  return {...state,analyticsOptIns:next};
}

// Only a verified, separately authorized guardian link can configure limitations.
// A family manager is not automatically a guardian; private-chat monitoring is absent.
export function setFamilyStudyControls({state,verifiedSubscription,actorId,dependentId,guardianLink,settings,now=Date.now()}) {
  active(state,verifiedSubscription,actorId,now);
  if(familyRole(state.group,dependentId)!=='member'||sameId(actorId,dependentId)||guardianLink?.verified!==true||guardianLink?.active!==true||!sameId(guardianLink.guardianId,actorId)||!sameId(guardianLink.dependentId,dependentId))throw reject('GUARDIAN_AUTHORIZATION_REQUIRED');
  const {dailyStudyMinutes,restrictedFeatures}=settings??{};
  const allowed=['arki','workspace','language_learning','study_ahead'];
  if(!safeInt(dailyStudyMinutes,1440)||dailyStudyMinutes<15||!Array.isArray(restrictedFeatures)||restrictedFeatures.length>allowed.length||!restrictedFeatures.every(x=>allowed.includes(x))||new Set(restrictedFeatures).size!==restrictedFeatures.length)throw reject('INVALID_STUDY_CONTROLS');
  const next=state.preferences.filter(x=>!(sameId(x.dependentId,dependentId)&&sameId(x.guardianId,actorId)));
  next.push({guardianId:actorId.toLowerCase(),dependentId:dependentId.toLowerCase(),dailyStudyMinutes,restrictedFeatures:[...restrictedFeatures]});
  return {...state,preferences:next};
}

// Return only scope-specific fields. No invitation digests, email, private chat/file
// data, billing IDs, individual member usage or raw preferences of other people.
export function familyDashboard({state,verifiedSubscription,actorId,now=Date.now()}) {
  const role=familyRole(state?.group,actorId);
  if(!role)throw reject('FAMILY_ACCESS_REQUIRED');
  const live=familySubscriptionActive(state.group,verifiedSubscription,now),tier=live?plan(verifiedSubscription):null;
  const data={role,active:live,plan:live?verifiedSubscription.plan:null,occupiedSeats:familySeatCount(state.group),maxSeats:FAMILY_MAX_ACCOUNTS,ownAnalyticsConsent:state.analyticsOptIns.some(id=>sameId(id,actorId)),individualCredits:tier?.individualCredits??0,sharedPoolCap:tier?.sharedCredits?Math.min(tier.sharedCredits,state.poolCaps[actorId.toLowerCase()]??0):0,features:live?[...FAMILY_INDIVIDUAL_FEATURES]:[],space:live?state.space.map(({id,authorId,kind,title,body,dueAt,createdAt})=>({id,authorId,kind,title,body,dueAt,createdAt,canDelete:role==='owner'||sameId(authorId,actorId)})):[]};
  if(role==='owner'){
    data.memberIds=[...state.group.memberIds];
    const limits=replacementAllowance(state,now);data.replacementsRemaining=limits.replacementsRemaining;data.initialSeatsRemaining=limits.initialSeatsRemaining;
    data.poolAllocations=tier?.sharedCredits?Object.fromEntries(Object.entries(state.poolCaps).filter(([id,n])=>familyRole(state.group,id)&&safeInt(n,tier.sharedCredits))):{};
  }
  return data;
}
