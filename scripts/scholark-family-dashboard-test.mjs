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
  addEventListener(){}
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
