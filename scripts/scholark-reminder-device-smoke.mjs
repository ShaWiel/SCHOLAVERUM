import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {stripTypeScriptTypes} from 'node:module';
import vm from 'node:vm';

const raw=readFileSync('supabase/functions/scholark-notify/index.ts','utf8');
const block=raw.slice(raw.indexOf('const CLAIM_MS='),raw.indexOf('async function dispatchCustom('));
let clock=Date.parse('2026-12-21T12:00:00Z');
class FakeDate extends Date { constructor(...args){super(...(args.length?args:[clock]))} static now(){return clock} }
const devices=['phone','laptop'].map(id=>({id,endpoint:'https://push.example/'+id,p256dh:'p',auth:'a',user_id:'uid',enabled:true}));
const logs=[],sends=[];
let next=0,failPhone=true;
function query(table){
  const rows=table==='push_subscriptions'?devices:logs;
  let filters=[],op='read',body,limit=Infinity;
  const q={select(){return q},eq(key,value){filters.push(r=>r[key]===value);return q},order(){return q},limit(n){limit=n;return q},insert(v){op='insert';body=v;return q},update(v){op='update';body=v;return q},
    maybeSingle(){return Promise.resolve(run(true))},then(resolve,reject){return Promise.resolve(run(false)).then(resolve,reject)}};
  function run(single){
    let found=rows.filter(r=>filters.every(f=>f(r))).slice(0,limit);
    if(op==='insert'){if(rows.some(r=>r.user_id===body.user_id&&r.subscription_id===body.subscription_id&&r.dedupe_key===body.dedupe_key))return {data:null,error:{code:'23505'}};const record={...body,id:'log-'+(++next)};rows.push(record);found=[record]}
    if(op==='update')found.forEach(r=>Object.assign(r,body));
    return {data:single?(found[0]?{...found[0]}:null):found.map(r=>({...r})),error:null}
  }
  return q
}
const sandbox={Date:FakeDate,Map,sb:{from:query},SITE:'https://example.com',webpush:{async sendNotification(sub,payload,options){sends.push({endpoint:sub.endpoint,options});if(sub.endpoint.endsWith('phone')&&failPhone)throw {statusCode:503}}}};
const push=vm.runInNewContext(stripTypeScriptTypes(block)+'\npushUser',sandbox);
const cfg={vapid_public:'pub',vapid_private:'priv'},payload={kind:'custom',ttl:86400};
let out=await push('uid','reminder1',payload,cfg);
assert.equal(out.sent,1);assert.equal(out.pending,1);assert.equal(out.accepted,1);assert.equal(sends.length,2);
assert.equal(sends[0].options.TTL,86400);
assert.equal(logs.find(r=>r.subscription_id==='phone').status,'failed');
failPhone=false;clock+=60000;
out=await push('uid','reminder1',payload,cfg);
assert.equal(out.sent,0);assert.equal(sends.length,2,'retry cooldown prevents immediate repeat');
clock+=60000;
out=await push('uid','reminder1',payload,cfg);
assert.equal(out.sent,1);assert.equal(out.accepted,2);assert.equal(out.pending,0);
assert.equal(sends.length,3);assert.match(sends.at(-1).endpoint,/phone$/);assert.equal(logs.length,2);
out=await push('uid','reminder1',payload,cfg);assert.equal(out.sent,0);assert.equal(out.accepted,2);assert.equal(sends.length,3);
await Promise.all([push('uid','overlap',payload,cfg),push('uid','overlap',payload,cfg)]);
assert.equal(sends.length,5,'only one push per device under overlapping dispatches');
out=await push('uid','test:receipt',payload,cfg,devices[0].endpoint);
assert.equal(out.sent,1);assert.equal(sends.at(-1).options.TTL,300);
sandbox.webpush.sendNotification=async()=>{throw {statusCode:410}};
out=await push('uid','expired',payload,cfg,devices[0].endpoint);
assert.equal(out.pending,0);assert.equal(devices[0].enabled,false);

// Browser permission and iPadOS (desktop UA) decisions.
const client=readFileSync('scholark-v121-notifications.js','utf8');
const iosSrc=client.slice(client.indexOf('  const isIOS='),client.indexOf('  const timezone='));
const navigator={userAgent:'Mozilla Macintosh',platform:'MacIntel',maxTouchPoints:5};
const platform=vm.runInNewContext(iosSrc+'\n({isIOS,standalone})',{navigator,window:{matchMedia:()=>({matches:false})}});
assert.equal(platform.isIOS(),true);assert.equal(platform.standalone(),false);
navigator.maxTouchPoints=0;assert.equal(platform.isIOS(),false);
const ensureSrc=client.slice(client.indexOf('  async function ensureReminderDelivery()'),client.indexOf('  async function linkDevice()'));
const Notification={permission:'default'};let linked=false;
const ensure=vm.runInNewContext(ensureSrc+'\nensureReminderDelivery',{Notification,isIOS:()=>false,standalone:()=>false,supported:()=>true,currentDeviceReady:async()=>linked});
assert.equal((await ensure()).linked,false);linked=true;assert.equal((await ensure()).linked,true);
Notification.permission='denied';assert.equal((await ensure()).linked,false);
// A push acknowledgement must match the actual test tag, not an unrelated notification.
const ackSrc=client.slice(client.indexOf('  function waitForPushAck('),client.indexOf('  async function localDisplayProbe()'));
let handler=null;
const serviceWorker={addEventListener(_,fn){handler=fn},removeEventListener(){handler=null}};
const wait=vm.runInNewContext(ackSrc+'\nwaitForPushAck',{navigator:{serviceWorker},Date,setTimeout,clearTimeout,Map});
const ack=wait(Date.now(),1000);
handler({data:{type:'scholark-push-received',tag:'test:unrelated',displayOk:false,at:Date.now()}});
handler({data:{type:'scholark-push-received',tag:'test:correct',displayOk:true,at:Date.now()}});
assert.equal((await ack.match('test:correct')).displayOk,true);assert.equal(handler,null);
console.log('SCHOLAVERUM REMINDER DEVICE SMOKE: passed (multi-device retry, duplicate suppression, expired endpoint, targeted test, iPadOS, permissions, receipt matching)');
