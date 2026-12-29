// Draft server-only account boundary. No web route or database connection is created
// by importing this module. Supply verified Auth identity, existing CSRF/origin and
// rate-limit checks, a private SQL connection, and a private invite delivery service.
import { createHash } from 'node:crypto';
import { createFamilyInvite } from './scholark-family-policy.mjs';
import { normalizeLearningEntry,projectFamilyLearning,buildFamilyAiContext } from './scholark-family-learning.mjs';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TOKEN=/^[A-Za-z0-9_-]{43}$/;
const EMAIL=/^[^\s@]+@[^\s@]+$/;
const isId=x=>typeof x==='string'&&UUID.test(x);
const isEmail=x=>typeof x==='string'&&x.length<=254&&EMAIL.test(x);
const reply=(http,body)=>({http,body});
const bad=(http,code)=>reply(http,{ok:false,code});
const SQL=Object.freeze({
  read_dashboard:'SELECT scholaverum_family.read_dashboard($1::uuid) AS result',
  create_group:'SELECT scholaverum_family.create_group($1::uuid,$2::boolean,$3::boolean) AS result',
  issue_invite:'SELECT scholaverum_family.issue_invite($1::uuid,$2::uuid,$3::text,$4::text) AS result',
  revoke_invite:'SELECT scholaverum_family.revoke_invite($1::uuid,$2::uuid,$3::uuid) AS result',
  accept_invite:'SELECT scholaverum_family.accept_invite($1::uuid,$2::text,$3::text,$4::boolean) AS result',
  remove_member:'SELECT scholaverum_family.remove_member($1::uuid,$2::uuid,$3::uuid) AS result',
  add_space_item:'SELECT scholaverum_family.add_space_item($1::uuid,$2::uuid,$3::text,$4::text,$5::text,$6::timestamptz,$7::boolean) AS result',
  delete_space_item:'SELECT scholaverum_family.delete_space_item($1::uuid,$2::uuid,$3::uuid) AS result',
  read_credit_summary:'SELECT scholaverum_family.read_credit_summary($1::uuid) AS result',
  set_shared_cap:'SELECT scholaverum_family.set_shared_cap($1::uuid,$2::uuid,$3::uuid,$4::integer) AS result',
  read_learning:'SELECT scholaverum_family.read_learning($1::uuid) AS result',
  create_learning_entry:'SELECT scholaverum_family.create_learning_entry($1::uuid,$2::uuid,$3::text,$4::text,$5::text,$6::jsonb,$7::timestamptz,$8::int,$9::boolean,$10::boolean) AS result',
  edit_learning_entry:'SELECT scholaverum_family.edit_learning_entry($1::uuid,$2::uuid,$3::uuid,$4::int,$5::text,$6::text) AS result',
  delete_learning_entry:'SELECT scholaverum_family.delete_learning_entry($1::uuid,$2::uuid,$3::uuid) AS result',
  set_learning_progress:'SELECT scholaverum_family.set_learning_progress($1::uuid,$2::uuid,$3::uuid,$4::int,$5::boolean) AS result',
  set_learning_reminder:'SELECT scholaverum_family.set_learning_reminder($1::uuid,$2::uuid,$3::uuid,$4::timestamptz,$5::boolean) AS result',
  claim_ai_turn:'SELECT scholaverum_family.claim_ai_turn($1::uuid,$2::uuid,$3::uuid,$4::text,$5::text,$6::uuid[],$7::int[],$8::boolean) AS result',
  finish_ai_turn:'SELECT scholaverum_family.finish_ai_turn($1::uuid,$2::uuid,$3::uuid,$4::text,$5::boolean) AS result',
  read_ai_turns:'SELECT scholaverum_family.read_ai_turns($1::uuid) AS result',
  delete_ai_turn:'SELECT scholaverum_family.delete_ai_turn($1::uuid,$2::uuid,$3::uuid) AS result',
  set_analytics_consent:'SELECT scholaverum_family.set_analytics_consent($1::uuid,$2::uuid,$3::boolean) AS result'
});
export function createFamilyPgAdapter(query){
  if(typeof query!=='function')throw new TypeError('private parameterized query function required');
  return Object.freeze({async call(name,args){if(!Object.hasOwn(SQL,name)||!Array.isArray(args))throw new TypeError('unknown family database command');const result=await query(SQL[name],args);if(!Array.isArray(result?.rows)||result.rows.length!==1||!Object.hasOwn(result.rows[0],'result'))throw new Error('FAMILY_DB_RESULT_INVALID');return result.rows[0].result;}});
}
const ERRORS=new Map([['FAMILY_ACCESS_REQUIRED',403],['FAMILY_OWNER_REQUIRED',403],['FAMILY_CREATION_NOT_ALLOWED',403],['FAMILY_REMOVE_NOT_ALLOWED',403],['FAMILY_SHARE_NOT_ALLOWED',403],['FAMILY_INVITE_NOT_ACCEPTED',400],['INVALID_FAMILY_INVITE',400],['FAMILY_FULL',409],['FAMILY_ALREADY_MEMBER',409],['FAMILY_REPLACEMENT_LIMIT',409],['FAMILY_INVITE_LIMIT',429],['FAMILY_SPACE_FULL',409],['FAMILY_BUDGET_INVALID',400],['FAMILY_POOL_LIMIT',409],['FAMILY_PERIOD_RECONCILIATION_REQUIRED',409],['FAMILY_LEARNING_INVALID',400],['FAMILY_LEARNING_FULL',409],['FAMILY_LEARNING_EDIT_DENIED',403],['FAMILY_LEARNING_CONFLICT',409],['FAMILY_AI_INVALID',400],['FAMILY_AI_CONFLICT',409],['FAMILY_AI_LIMIT',429]]);
const ACTIONS=new Set(['create_family','invite_member','accept_invite','revoke_invite','remove_member','leave_family','add_space_item','delete_space_item','analytics_consent','set_shared_cap','create_learning_entry','edit_learning_entry','delete_learning_entry','set_learning_progress','set_learning_reminder','ask_family_ai','delete_ai_turn']);
function publicDashboard(value){
  if(!value||!['owner','member'].includes(value.role))return null;
  const {role,active,plan,occupiedSeats,maxSeats,ownAnalyticsConsent}=value;
  const safe={role,active,plan,occupiedSeats,maxSeats,ownAnalyticsConsent,space:Array.isArray(value.space)?value.space.map(({id,kind,title,body,dueAt,createdAt,canDelete})=>({id,kind,title,body,dueAt,createdAt,canDelete})):[]};
  const validSeat=seat=>Number.isInteger(seat)&&seat>=2&&seat<=5;
  if(role==='owner'?value.ownSeat===1:validSeat(value.ownSeat))safe.ownSeat=value.ownSeat;
  if(role==='owner'){
    safe.memberIds=Array.isArray(value.memberIds)?value.memberIds.filter(isId):[];
    const members=Array.isArray(value.memberSeats)?value.memberSeats:[];
    safe.memberSeats=members.filter(m=>validSeat(m?.seat)&&safe.memberIds.includes(m.userId))
      .map(({userId,seat})=>({userId,seat}));
    safe.initialSeatsRemaining=value.initialSeatsRemaining;
    safe.replacementsRemaining=value.replacementsRemaining;
    safe.pendingInvites=Array.isArray(value.pendingInvites)?value.pendingInvites.map(({id,expiresAt})=>({id,expiresAt})):[];
  }
  return safe;
}
export function createFamilyAccountApi({enabled=false,creditManagementEnabled=false,learningEnabled=false,familyAiEnabled=false,runVerifiedSharedAi,authenticate,allowOrigin,rateLimit,purchaseEligible,deliverInvite,db}={}){
  if(enabled!==true)return async()=>bad(404,'FAMILY_NOT_AVAILABLE');
  if([authenticate,allowOrigin,rateLimit,purchaseEligible,deliverInvite,db?.call].some(fn=>typeof fn!=='function'))throw new TypeError('family security dependencies required');
  if(familyAiEnabled===true&&(learningEnabled!==true||typeof runVerifiedSharedAi!=='function'))throw new TypeError('verified shared AI execution and learning modules required');
  return async function handle(request){
    const method=request?.method;
    if(!['GET','POST'].includes(method))return bad(405,'METHOD_NOT_ALLOWED');
    try{
      if(method==='POST'&&await allowOrigin(request)!==true)return bad(403,'CROSS_ORIGIN_BLOCKED');
      const actor=await authenticate(request);
      if(!isId(actor?.id))return bad(401,'AUTH_REQUIRED');
      if(await rateLimit({actorId:actor.id,method})!==true)return bad(429,'RATE_LIMITED');
      if(method==='GET'){
        const dashboard=publicDashboard(await db.call('read_dashboard',[actor.id]));
        if(creditManagementEnabled===true&&dashboard?.active===true){
          const summary=await db.call('read_credit_summary',[actor.id]);
          if(summary){const {individualLimit,individualRemaining,ownSharedCap,ownSharedRemaining,periodEnd}=summary;dashboard.credits={individualLimit,individualRemaining,ownSharedCap,ownSharedRemaining,periodEnd};
            if(dashboard.role==='owner'&&dashboard.plan==='family_plus'){dashboard.credits.sharedPoolLimit=summary.sharedPoolLimit;dashboard.credits.sharedPoolRemaining=summary.sharedPoolRemaining;dashboard.credits.allocations=Array.isArray(summary.allocations)?summary.allocations.map(({userId,seat,cap})=>({userId,seat,cap})):[];}
          }
        }
        if(learningEnabled===true&&dashboard?.active===true){
          dashboard.learning=projectFamilyLearning(await db.call('read_learning',[actor.id]),dashboard.plan);
          if(familyAiEnabled===true){const turns=await db.call('read_ai_turns',[actor.id]);dashboard.familyAi={enabled:true,turns:Array.isArray(turns)?turns.filter(t=>isId(t.id)&&(t.mode==='assistant'||(t.mode==='coach'&&dashboard.plan==='family_plus'))).slice(0,60).map(({id,mode,question,answer,createdAt,canDelete})=>({id,mode,question,answer,createdAt,canDelete})):[]};}
        }
        return reply(200,{ok:true,dashboard});
      }
      const action=request.body?.action,p=request.body?.payload;
      if(!ACTIONS.has(action)||!p||typeof p!=='object'||Array.isArray(p))return bad(400,'INVALID_FAMILY_COMMAND');
      // Never accept actor, family ID, entitlement, prices, role or verified email
      // from request payload: resolve identity and current membership on the server.
      if(action==='create_family'){
        if(actor.emailVerified!==true||!isEmail(actor.email)||p.householdAccepted!==true||await purchaseEligible(actor)!==true)return bad(403,'FAMILY_CREATION_NOT_ALLOWED');
        await db.call('create_group',[actor.id,true,true]);
        return reply(200,{ok:true});
      }
      if(action==='accept_invite'){
        if(actor.emailVerified!==true||!isEmail(actor.email)||typeof p.token!=='string'||!TOKEN.test(p.token)||p.householdAccepted!==true)return bad(400,'FAMILY_INVITE_NOT_ACCEPTED');
        const digest=createHash('sha256').update(p.token,'utf8').digest('hex');
        await db.call('accept_invite',[actor.id,actor.email,digest,true]);
        return reply(200,{ok:true});
      }
      const dashboard=await db.call('read_dashboard',[actor.id]);
      if(!isId(dashboard?.groupId))return bad(403,'FAMILY_ACCESS_REQUIRED');
      const group=dashboard.groupId;
      if(['create_learning_entry','edit_learning_entry','delete_learning_entry','set_learning_progress','set_learning_reminder','ask_family_ai','delete_ai_turn'].includes(action)){
        if(learningEnabled!==true)return bad(404,'FAMILY_NOT_AVAILABLE');
        if(action==='create_learning_entry'){
          const entry=normalizeLearningEntry(p,dashboard.plan);if(!entry||dashboard.active!==true)return bad(400,'FAMILY_LEARNING_INVALID');
          await db.call('create_learning_entry',[actor.id,group,entry.kind,entry.title,entry.body,JSON.stringify(entry.detail),entry.dueAt,entry.target,entry.collaborative,true]);
        }else if(action==='edit_learning_entry'){
          if(!isId(p.entryId)||!Number.isSafeInteger(p.revision)||p.revision<1||typeof p.title!=='string'||p.title.length>120||typeof p.body!=='string'||p.body.length>5000)return bad(400,'INVALID_FAMILY_COMMAND');
          await db.call('edit_learning_entry',[actor.id,group,p.entryId,p.revision,p.title,p.body]);
        }else if(action==='delete_learning_entry'){
          if(!isId(p.entryId)||!await db.call('delete_learning_entry',[actor.id,group,p.entryId]))return bad(404,'FAMILY_ITEM_NOT_FOUND');
        }else if(action==='set_learning_progress'){
          if(!isId(p.entryId)||!Number.isSafeInteger(p.amount)||p.amount<0||p.amount>1000||(p.amount>0&&p.confirmedShare!==true))return bad(400,'INVALID_FAMILY_COMMAND');
          await db.call('set_learning_progress',[actor.id,group,p.entryId,p.amount,p.confirmedShare===true]);
        }else if(action==='set_learning_reminder'){
          if(!isId(p.entryId)||typeof p.enabled!=='boolean'||(p.enabled&&(typeof p.remindAt!=='string'||p.remindAt.length>40||!Number.isFinite(Date.parse(p.remindAt)))))return bad(400,'INVALID_FAMILY_COMMAND');
          await db.call('set_learning_reminder',[actor.id,group,p.entryId,p.enabled?p.remindAt:null,p.enabled]);
        }else if(action==='delete_ai_turn'){
          if(familyAiEnabled!==true)return bad(404,'FAMILY_NOT_AVAILABLE');
          if(!isId(p.turnId)||!await db.call('delete_ai_turn',[actor.id,group,p.turnId]))return bad(404,'FAMILY_ITEM_NOT_FOUND');
        }else if(action==='ask_family_ai'){
          if(familyAiEnabled!==true||dashboard.active!==true)return bad(404,'FAMILY_NOT_AVAILABLE');
          if(!isId(p.clientRequestId))return bad(400,'FAMILY_AI_INVALID');
          const context=buildFamilyAiContext({...p,learning:await db.call('read_learning',[actor.id]),plan:dashboard.plan});if(!context)return bad(400,'FAMILY_AI_INVALID');
          const claim=await db.call('claim_ai_turn',[actor.id,group,p.clientRequestId,context.mode,context.question,p.entryIds,context.entryRevisions,true]);
          if(!isId(claim?.id))return bad(503,'FAMILY_TEMPORARILY_UNAVAILABLE');
          if(claim.claimed!==true)return reply(claim.status==='pending'?202:200,{ok:true,status:claim.status});
          try{
            // The injected execution must honor the authoritative credit reserve/charge,
            // deadline, idempotency key, and refund on failure. No personal context.
            const answer=await runVerifiedSharedAi({requestId:claim.id,actorId:actor.id,groupId:group,context});
            if(typeof answer!=='string'||!answer.trim()||answer.length>6000)throw new Error('invalid shared answer');
            await db.call('finish_ai_turn',[actor.id,group,claim.id,answer,true]);
          }catch{try{await db.call('finish_ai_turn',[actor.id,group,claim.id,null,false]);}catch{}return bad(503,'FAMILY_AI_UNAVAILABLE');}
        }
        return reply(200,{ok:true});
      }
      if(action==='invite_member'){
        if(dashboard.role!=='owner'||dashboard.active!==true||actor.emailVerified!==true||!isEmail(actor.email)||!isEmail(p.email))return bad(403,'FAMILY_OWNER_REQUIRED');
        if(p.email.toLowerCase()===actor.email.toLowerCase())return bad(400,'INVALID_FAMILY_INVITE');
        const {token,record}=createFamilyInvite({recipientEmail:p.email});
        const inviteId=await db.call('issue_invite',[actor.id,group,record.digest,record.recipientEmail]);
        try{if(await deliverInvite({recipientEmail:record.recipientEmail,token,expiresAt:record.expiresAt})!==true)throw new Error('delivery failed');}
        catch{try{await db.call('revoke_invite',[actor.id,group,inviteId]);}catch{/* Token remains undisclosed by API and expires automatically. */}return bad(503,'FAMILY_INVITATION_DELIVERY_FAILED');}
        return reply(200,{ok:true}); // never return raw token, email or digest
      }
      if(action==='revoke_invite'){
        if(!isId(p.inviteId))return bad(400,'INVALID_FAMILY_COMMAND');
        await db.call('revoke_invite',[actor.id,group,p.inviteId]);
      }else if(action==='remove_member'||action==='leave_family'){
        const member=action==='leave_family'?actor.id:p.memberId;
        if(!isId(member)||!await db.call('remove_member',[actor.id,group,member]))return bad(404,'FAMILY_MEMBER_NOT_FOUND');
      }else if(action==='add_space_item'){
        if(!['note','goal','calendar','challenge','document','project'].includes(p.kind)||typeof p.title!=='string'||p.title.length>120||typeof p.body!=='string'||p.body.length>5000||p.confirmedShare!==true)return bad(400,'INVALID_FAMILY_COMMAND');
        const due=p.dueAt??null;if(due!==null&&(typeof due!=='string'||due.length>40||!Number.isFinite(Date.parse(due))))return bad(400,'INVALID_FAMILY_COMMAND');
        await db.call('add_space_item',[actor.id,group,p.kind,p.title,p.body,due,true]);
      }else if(action==='delete_space_item'){
        if(!isId(p.itemId)||!await db.call('delete_space_item',[actor.id,group,p.itemId]))return bad(404,'FAMILY_ITEM_NOT_FOUND');
      }else if(action==='set_shared_cap'){
        if(creditManagementEnabled!==true)return bad(404,'FAMILY_NOT_AVAILABLE');
        if(dashboard.role!=='owner'||dashboard.plan!=='family_plus')return bad(403,'FAMILY_OWNER_REQUIRED');
        if(!isId(p.memberId)||!Number.isSafeInteger(p.cap)||p.cap<0||p.cap>5000)return bad(400,'INVALID_FAMILY_COMMAND');
        await db.call('set_shared_cap',[actor.id,group,p.memberId,p.cap]);
      }else if(action==='analytics_consent'){
        if(typeof p.enabled!=='boolean')return bad(400,'INVALID_FAMILY_COMMAND');
        await db.call('set_analytics_consent',[actor.id,group,p.enabled]);
      }
      return reply(200,{ok:true});
    }catch(error){
      // Never expose SQL, parameters, raw invitation token or provider error details.
      const code=error?.message;
      if(ERRORS.has(code))return bad(ERRORS.get(code),code);
      if(error?.code==='23505')return bad(409,'FAMILY_CONFLICT');
      return bad(503,'FAMILY_TEMPORARILY_UNAVAILABLE');
    }
  };
}
