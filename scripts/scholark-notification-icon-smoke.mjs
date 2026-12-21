import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import vm from 'node:vm';
import {inflateSync} from 'node:zlib';

const files = [
  ['scholaverum-notification-icon-192.png', 192, 'palette'],
  ['scholaverum-notification-icon-192-v2.png', 192, 'rgba'],
  ['scholaverum-notification-icon-512-safe.png', 512, 'rgba'],
  ['scholaverum-notification-icon-512-maskable.png', 512, 'rgb'],
  ['scholaverum-notification-badge-96-v2.png', 96, 'palette'],
  ['scholaverum-notification-badge-96.png', 96, 'palette']
];
const signature = Buffer.from('89504e470d0a1a0a', 'hex');
const source = readFileSync('scholark-sw.js', 'utf8');
const client = readFileSync('scholark-v121-notifications.js', 'utf8');
const docker = readFileSync('Dockerfile', 'utf8');
const release='20261221-r314-device-reminder-reliability';
const badge='/scholaverum-notification-badge-96-v2.png', icon='/scholaverum-notification-icon-192-v2.png';
assert.ok(source.includes("SW_RELEASE='"+release+"'"));
assert.ok(client.includes("SW_VERSION='"+release+"'"));
const loader=readFileSync('scholark-runtime-loader.js','utf8');
assert.ok(loader.includes("const VERSION = '"+release+"'"));
assert.match(loader,/const ASSET_VERSION = \(\) => VERSION;/);
assert.ok(docker.includes('scholark-runtime-loader.js?v='+release));
const origin = String(process.argv[2] || '').replace(new RegExp('/$'), '');
for (const [name, size, format] of files) {
  const bytes = readFileSync(name);
  assert.ok(bytes.subarray(0, 8).equals(signature), name + ' must be a real PNG');
  assert.equal(bytes.toString('ascii', 12, 16), 'IHDR', name + ' must have an IHDR chunk');
  assert.equal(bytes.readUInt32BE(16), size, name + ' incorrect width');
  assert.equal(bytes.readUInt32BE(20), size, name + ' incorrect height');
  assert.ok(bytes.length > 200 && bytes.length < (size===512?160000:35000), name + ' unexpected size');
  if(format==='palette'){
    assert.ok(bytes.includes(Buffer.from('tRNS')), name + ' must preserve transparent notification padding');
  }else{
    assert.equal(bytes[24],8,name+' must have 8-bit channels');
    assert.equal(bytes[25],format==='rgba'?6:2,name+' incorrect color type');
    assert.equal(bytes[28],0,name+' must be non-interlaced');
  }
  // Legacy paths remain available, while new pushes always select the exact versioned assets.
  if('/'+name===badge||'/'+name===icon){
    assert.ok(source.includes("'/" + name + "'"), 'Push SW missing ' + name);
    assert.ok(client.includes("'/" + name + "'"), 'Local probe missing ' + name);
  }else{
    assert.ok(!source.includes("'/" + name + "'"), 'Push must use the versioned notification assets');
    assert.ok(!client.includes("'/" + name + "'"), 'Local probe must use the versioned notification assets');
  }
  assert.ok(docker.includes('COPY ' + name + ' /app/' + name), 'Production Docker image missing ' + name);
  if (origin) {
    const res = await fetch(origin + '/' + name, {headers:{'cache-control':'no-cache'}});
    assert.equal(res.status, 200, name + ' HTTP ' + res.status);
    assert.ok(String(res.headers.get('content-type')).toLowerCase().includes('image/png'), name + ' must be served as image/png');
    const deployed = Buffer.from(await res.arrayBuffer());
    assert.equal(createHash('sha256').update(deployed).digest('hex'), createHash('sha256').update(bytes).digest('hex'), 'Runtime asset bytes differ: ' + name);
  }
}
// Decode indexed PNG scanlines, including PNG filters, to validate the actual visible mask.
const mask=readFileSync(badge.slice(1));
assert.equal(mask[24],8,'Badge needs an 8-bit alpha palette');
assert.equal(mask[25],3,'Badge needs an indexed palette');
assert.equal(mask[28],0,'Badge must be non-interlaced');
let palette,alpha;const parts=[];
for(let offset=8;offset+12<=mask.length;){
  const len=mask.readUInt32BE(offset),type=mask.toString('ascii',offset+4,offset+8);
  assert.ok(offset+12+len<=mask.length,'Malformed PNG chunk');
  const data=mask.subarray(offset+8,offset+8+len);
  if(type==='PLTE')palette=data;
  if(type==='tRNS')alpha=data;
  if(type==='IDAT')parts.push(data);
  offset+=12+len;
  if(type==='IEND')break;
}
assert.ok(palette&&alpha&&parts.length,'Missing badge PNG data');
const decoded=inflateSync(Buffer.concat(parts)),w=96,h=96;
assert.equal(decoded.length,(w+1)*h);
let prev=Buffer.alloc(w),minX=w,minY=h,maxX=-1,maxY=-1,maxAlpha=0,visible=0;
function paeth(a,b,c){
  const p=a+b-c,pa=Math.abs(p-a),pb=Math.abs(p-b),pc=Math.abs(p-c);
  return pa<=pb&&pa<=pc?a:pb<=pc?b:c;
}
for(let y=0;y<h;y++){
  const filter=decoded[y*(w+1)],row=Buffer.alloc(w);
  assert.ok(filter<=4,'Invalid PNG filter');
  for(let x=0;x<w;x++){
    const a=x?row[x-1]:0,b=prev[x],c=x?prev[x-1]:0;
    const predictor=[0,a,b,Math.floor((a+b)/2),paeth(a,b,c)][filter];
    const index=row[x]=(decoded[y*(w+1)+1+x]+predictor)&255;
    assert.ok(index*3+2<palette.length,'Invalid PNG palette index');
    const opacity=alpha[index]??255;
    if(!opacity)continue;
    assert.deepEqual([...palette.subarray(index*3,index*3+3)],[255,255,255],'Badge must be a white monochrome mask');
    minX=Math.min(minX,x);minY=Math.min(minY,y);maxX=Math.max(maxX,x);maxY=Math.max(maxY,y);
    maxAlpha=Math.max(maxAlpha,opacity);visible++;
  }
  prev=row;
}
assert.deepEqual([minX,minY,maxX,maxY],[16,6,78,89],'Badge silhouette must fill a centered 63x84 area with clear padding');
assert.equal(maxAlpha,255,'Badge needs fully opaque detail');
assert.ok(visible>w*h*.25&&visible<w*h*.75,'Badge must have both visible detail and transparent background');
// The full official orbital artwork must fit even inside Android's 80% circular safe zone.
// A separate opaque maskable icon avoids the OS cropping the former square manifest icon.
const installIcons=[
  {src:icon,sizes:'192x192',type:'image/png',purpose:'any'},
  {src:'/scholaverum-notification-icon-512-safe.png',sizes:'512x512',type:'image/png',purpose:'any'},
  {src:'/scholaverum-notification-icon-512-maskable.png',sizes:'512x512',type:'image/png',purpose:'maskable'}
];
const manifest=JSON.parse(readFileSync('scholark.webmanifest','utf8'));
assert.deepEqual(manifest.icons,installIcons);
if(origin){
  const res=await fetch(origin+'/scholark.webmanifest',{headers:{'cache-control':'no-cache'}});
  assert.equal(res.status,200);
  assert.deepEqual((await res.json()).icons,installIcons,'runtime install icons must match the source');
}
for (const {src,purpose,sizes} of installIcons) {
  const bytes=readFileSync(src.slice(1)),side=Number(sizes.split('x')[0]),channels=purpose==='maskable'?3:4;
  const idat=[];
  for(let offset=8;offset+12<=bytes.length;){
    const len=bytes.readUInt32BE(offset),type=bytes.toString('ascii',offset+4,offset+8);
    assert.ok(offset+12+len<=bytes.length,src+' malformed PNG chunk');
    if(type==='IDAT')idat.push(bytes.subarray(offset+8,offset+8+len));
    offset+=len+12;
    if(type==='IEND')break;
  }
  assert.ok(idat.length,src+' image data missing');
  const stride=side*channels,scan=inflateSync(Buffer.concat(idat));
  assert.equal(scan.length,(stride+1)*side,src+' malformed scanlines');
  let prev=Buffer.alloc(stride),visible=0,colors=0,left=side,right=-1,top=side,bottom=-1;
  for(let y=0;y<side;y++){
    const row=Buffer.alloc(stride),filter=scan[y*(stride+1)];
    assert.ok(filter<=4,src+' invalid PNG filter');
    for(let i=0;i<stride;i++){
      const a=i>=channels?row[i-channels]:0,b=prev[i],c=i>=channels?prev[i-channels]:0;
      const predictor=[0,a,b,Math.floor((a+b)/2),paeth(a,b,c)][filter];
      row[i]=(scan[y*(stride+1)+i+1]+predictor)&255;
    }
    for(let x=0;x<side;x++){
      const i=x*channels,r=row[i],g=row[i+1],b=row[i+2];
      const artwork=channels===4?row[i+3]>0:r!==23||g!==25||b!==31;
      if(!artwork)continue;
      assert.ok(Math.hypot(x-(side-1)/2,y-(side-1)/2)<=side*.4,src+' visible artwork outside circular safe zone');
      visible++;
      if(Math.max(r,g,b)-Math.min(r,g,b)>50)colors++;
      left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);
    }
    prev=row;
  }
  assert.ok(visible>side*side*.10&&visible<side*side*.45,src+' unexpected artwork coverage');
  assert.ok(colors>side*side*.05,src+' colored logo detail missing');
  assert.ok(right-left>side*.60&&right-left<side*.76&&bottom-top>side*.45&&bottom-top<side*.58,src+' logo must retain both orbital rings and padding');
}
// Exercise real service-worker event handlers with mocked browser APIs.
const handlers={},shown=[],opened=[],steps=[];
const originUrl='https://scholaverum.example';
const worker={
  location:{origin:originUrl},
  addEventListener:(name,fn)=>{handlers[name]=fn},
  registration:{showNotification:async(title,options)=>{shown.push({title,options})}},
  clients:{matchAll:async()=>[],openWindow:async url=>{opened.push(url)}}
};
vm.runInNewContext(source,{self:worker,URL,Date});
async function dispatch(name,event){
  let task;
  handlers[name]({...event,waitUntil:p=>{task=p}});
  await task;
}
await dispatch('push',{data:{json:()=>null}});
assert.equal(shown[0].title,'SCHOLAVERUM');
assert.equal(shown[0].options.badge,badge);
assert.equal(shown[0].options.icon,icon);
await dispatch('push',{data:{json:()=>({title:'Homework',tag:'task-1',url:'https://external.example/',badge:'https://external.example/badge.png',icon:'https://external.example/icon.png'})}});
assert.equal(shown[1].options.tag,'task-1');
assert.equal(shown[1].options.badge,badge);
assert.equal(shown[1].options.icon,icon);
assert.equal(shown[1].options.data.url,originUrl+'/#dashboard');
const target=originUrl+'/#assignments';
worker.clients.matchAll=async()=>[{url:originUrl+'/#dashboard',navigate:async url=>{steps.push('navigate:'+url);return {focus:async()=>steps.push('focus')}}}];
await dispatch('notificationclick',{notification:{data:{url:target},close:()=>steps.push('close')}});
assert.deepEqual(steps,['close','navigate:'+target,'focus']);
worker.clients.matchAll=async()=>[{url:target,focus:async()=>{throw Error('focus failed')},navigate:async()=>{throw Error('navigation failed')}}];
await dispatch('notificationclick',{notification:{data:{url:target},close:()=>{}}});
assert.equal(opened.at(-1),target);

// Exercise the local display probe with a permitted device and a denied device.
const probeStart=client.indexOf('  async function localDisplayProbe(){'),probeEnd=client.indexOf('  async function ensureReminderDelivery(){',probeStart);
assert.ok(probeStart>=0&&probeEnd>probeStart);
const localShown=[],permission={permission:'granted'};
const probe=vm.runInNewContext(client.slice(probeStart,probeEnd)+'\nlocalDisplayProbe',{
  supported:()=>true,Notification:permission,Date,
  sw:async()=>({showNotification:async(title,options)=>localShown.push({title,options})})
});
assert.equal(await probe(),true);
assert.equal(localShown[0].options.badge,badge);
assert.equal(localShown[0].options.icon,icon);
permission.permission='denied';
assert.equal(await probe(),false);
assert.equal(localShown.length,1);

// Verify assignment sync against delivered, pending and absent remote reminders.
const syncStart=client.indexOf('  async function syncAssignments(){'),syncEnd=client.indexOf('  function fmt(',syncStart);
assert.ok(syncStart>=0&&syncEnd>syncStart);
const date='2099-01-01',writes=[];
const records=[
  {id:'delivered',dedupe_key:'local-assignment:sent:'+date,status:'sent'},
  {id:'pending',dedupe_key:'local-assignment:active:'+date,status:'pending'},
  {id:'other-device',dedupe_key:'local-assignment:remote:'+date,status:'pending'},
  {id:'done',dedupe_key:'local-assignment:done:'+date,status:'pending'}
];
const assignments=[{id:'sent',dueDate:date},{id:'active',dueDate:date},{id:'new',dueDate:date},{id:'done',dueDate:date,status:'complete'},{id:'expired',dueDate:'2000-01-01'}];
let owner='user-a',readOk=true;
const cloudMock={currentSession:()=>({user:{id:owner}}),request:async(path,opts)=>{
  if(opts){writes.push({path,body:JSON.parse(opts.body)});return {ok:true}}
  return {ok:readOk,json:async()=>records};
}};
const context={uid:'user-a',c:cloudMock};
const sync=vm.runInNewContext(client.slice(syncStart,syncEnd)+'\nsyncAssignments',{
  ctx:async()=>context,load:async()=>({x:context,pref:{task_lead_minutes:60}}),
  localAssignments:()=>assignments,clean:(x,n)=>String(x??'').slice(0,n),syncTimer:0,clearTimeout:()=>{},Date,encodeURIComponent
});
await sync();
assert.equal(writes.length,3);
assert.ok(writes.some(w=>w.path.includes('id=eq.pending')&&w.path.includes('status=eq.pending')&&!('status' in w.body)));
assert.ok(writes.some(w=>w.body.dedupe_key==='local-assignment:new:'+date&&w.body.status==='pending'));
assert.ok(writes.some(w=>w.path.includes('id=eq.done')&&w.body.status==='cancelled'));
assert.ok(!writes.some(w=>w.path.includes('other-device')||w.path.includes('delivered')||w.body.dedupe_key?.includes('expired')));
writes.length=0;readOk=false;await sync();assert.equal(writes.length,0);
readOk=true;owner='user-b';await sync();assert.equal(writes.length,0);
// Read controls remain account-scoped and cannot mutate another user's local history.
const inboxStart=client.indexOf('  const inboxReadKey='),inboxEnd=client.indexOf('  async function load(){',inboxStart);
assert.ok(inboxStart>=0&&inboxEnd>inboxStart);
const store=new Map();let inboxOwner='user-a';
const inbox=vm.runInNewContext(client.slice(inboxStart,inboxEnd)+'\n({inboxRead,markInboxRead})',{
  cloud:()=>({currentSession:()=>({user:{id:inboxOwner}})}),
  localStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)}
});
assert.ok(inbox.markInboxRead('user-a',['reminder-1']));
assert.ok(inbox.inboxRead('user-a').has('reminder-1'));
inboxOwner='user-b';
assert.equal(inbox.inboxRead('user-b').size,0);
assert.equal(inbox.markInboxRead('user-a',['reminder-2']),false);
assert.ok(!inbox.inboxRead('user-a').has('reminder-2'));
assert.ok(inbox.markInboxRead('user-b',Array.from({length:600},(_,i)=>'r'+i)));
assert.equal(inbox.inboxRead('user-b').size,500);
// Read updates must be sent only for the signed-in account and already-sent rows.
const syncReadStart=client.indexOf('  async function syncInboxRead('),syncReadEnd=client.indexOf('  async function load(){',syncReadStart);
assert.ok(syncReadStart>=0&&syncReadEnd>syncReadStart);
let readOwner='user-a';const readWrites=[];
const syncRead=vm.runInNewContext(client.slice(syncReadStart,syncReadEnd)+'\nsyncInboxRead',{
  cloud:()=>({currentSession:()=>({user:{id:readOwner}}),request:async(path,opts)=>{readWrites.push({path,opts});return {ok:true}}}),Date,encodeURIComponent
});
const reminderId='12345678-1234-1234-1234-123456789abc';
assert.equal(await syncRead('user-a',[reminderId,reminderId,'bad']),true);
assert.equal(readWrites.length,1);
assert.ok(readWrites[0].path.includes('user_id=eq.user-a&status=eq.sent&read_at=is.null'));
assert.ok(readWrites[0].path.endsWith('id=in.('+reminderId+')'));
assert.ok(JSON.parse(readWrites[0].opts.body).read_at);
readOwner='user-b';assert.equal(await syncRead('user-a',[reminderId]),false);assert.equal(readWrites.length,1);
console.log('SCHOLAVERUM NOTIFICATION ICON SMOKE', JSON.stringify({ok:true,items:files.map(([name,size])=>({name,size})),runtime:!!origin}));

