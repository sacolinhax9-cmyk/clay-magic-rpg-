import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildExplorationLayout,createExplorationProgress,makeValeExpeditions,JOURNAL_KEY} from '../vale-doom/src/vale-exploration-v4.mjs';
import {valeGrade,valeReserved,valeSetpieceReserved,VALE_AREAS} from '../vale-doom/src/vale-layout.js';
import {valeCoast,sectorAt} from '../vale-doom/src/vale-sectors.mjs';
import {loadValeWorld} from '../vale-doom/src/vale-game-world.js';
const base=new URL('../vale-doom/',import.meta.url);
const savedFetch=globalThis.fetch,savedImage=globalThis.Image;
globalThis.fetch=async x=>{try{return new Response(readFileSync(x instanceof URL?x:new URL(x,base)));}catch{return new Response('missing',{status:404});}};
globalThis.Image=class {set src(url){queueMicrotask(()=>this.onload?.());}};
const gl={createTexture(){return {};},bindTexture(){},texImage2D(){},texParameteri(){},deleteBuffer(){}};
const renderer={gl,mesh(data,indices){return {count:indices?.length??data.p.length/3};},draw(){}};
const world=await loadValeWorld(renderer,()=>{},{stream:true,noGrass:true});
globalThis.fetch=savedFetch;globalThis.Image=savedImage;
const obstacles=world.obstacles;
assert.ok(obstacles.length>100);
const L=buildExplorationLayout({obstacles});
assert.equal(L.routes.length,4);assert.equal(L.sites.length,16);
assert.deepEqual(buildExplorationLayout({obstacles}),L);
for(const r of L.routes)for(const p of r.sites){
 assert.equal(sectorAt(p.x,p.z),r.sector);
 assert.equal(valeCoast(p.x,p.z),true);assert.equal(valeReserved(p.x,p.z),false);assert.equal(valeSetpieceReserved(p.x,p.z),false);
 assert.equal(valeGrade(p.x,p.z),p.y);
 assert.equal(world.collide(p.x,p.z,.55,p.y),null);
 assert.ok(obstacles.every(([x,z,d])=>!Number.isFinite(d)||d<=0||Math.hypot(x-p.x,z-p.z)>=d+1.7));
 assert.ok(Object.entries(VALE_AREAS).every(([k,a])=>k==='core'||Math.hypot(a.x-p.x,a.z-p.z)>=a.r+7));
}
for(const a of L.sites)for(const b of L.sites)if(a!==b)assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>=10);
const saveState={quest:{}},progression={state:saveState,saveProtected:false,save(){},awards:[],
 awardXP(n){this.awards.push(n);return {gained:n};}};
const notices=[];
const E=makeValeExpeditions({renderer,world,progression,notice:s=>notices.push(s),document:null});
assert.equal(E.layout.routes.length,4);
assert.equal(E.interact({x:0,y:200,z:0}),false);
for(const r of L.routes){
 const [marker,...nodes]=r.sites;
 assert.equal(E.interact({...marker,y:marker.y+20}),false);
 assert.equal(E.interact(nodes[0]),false); // Stone cannot be sampled before reading its route marker.
 assert.ok(E.interact(marker));
 if(r.kind==='sequence'){
  const wrong=(r.order[0]+1)%3;
  assert.ok(E.interact(nodes[wrong]));assert.equal(E.stage(r.id).steps.length,0);
 }else if(r.kind==='pulse'){
  assert.ok(E.interact(nodes[0]));
  for(let t=0;t<301;t++)E.tick(.25);
  assert.equal(E.stage(r.id).started,false);
  assert.ok(E.interact(marker));
 }
 for(const i of r.order??[2,0,1])assert.ok(E.interact(nodes[i]));
 assert.equal(E.stage(r.id).steps.length,3);
 assert.deepEqual(E.target(nodes[0],r.id),marker);
 assert.ok(E.interact(marker));
 assert.equal(E.stage(r.id).claimed,true);
 assert.equal(E.interact(marker),false);
 E.draw(marker,1);
}
assert.deepEqual(progression.awards,[55,80,105,125]);assert.equal(E.report().completed,4);
const re=makeValeExpeditions({renderer,world,progression,document:null});
assert.equal(re.report().completed,4);assert.equal(re.interact(L.routes[0].sites[0]),false);
const safe=buildExplorationLayout({reserved:()=>true});assert.equal(safe.sites.length,0);
const fresh=createExplorationProgress(L,{read:()=>({raizes:{started:true,steps:[2,1,2]}})});
assert.deepEqual(fresh.stage('raizes').steps,[]);
const resumedTimer=createExplorationProgress(L,{read:()=>({brasas:{started:true,steps:[0,1]}})});
assert.equal(resumedTimer.stage('brasas').started,false);assert.deepEqual(resumedTimer.stage('brasas').steps,[]);
re.reset();assert.equal(re.report().completed,0);assert.equal(Object.keys(saveState.quest[JOURNAL_KEY]).length,4);

// Stub just the standard DOM methods used by the caderno. This checks the
// mounted button -> modal -> route selection -> live bearing flow, not pixels.
class El {
 constructor(tag){this.tag=tag;this.children=[];this.attrs={};this.handlers={};this.open=false;}
 setAttribute(k,v){this.attrs[k]=v;if(k==='id')this.id=v;}
 append(...nodes){this.children.push(...nodes);}
 after(node){this.next=node;}
 replaceChildren(...nodes){this.children=nodes;}
 addEventListener(k,fn){this.handlers[k]=fn;}
 remove(){this.removed=true;}
 focus(){this.focused=true;}
 showModal(){this.open=true;}
 close(){this.open=false;this.handlers.close?.();}
}
const map=new El('button'), doc={body:new El('body'),head:new El('head'),createElement:t=>new El(t),getElementById:id=>id==='open-explorer-map'?map:null};
let blocked=true,opened=0;
const graphical=makeValeExpeditions({renderer,world,progression,document:doc,blocked:()=>blocked,onOpen:()=>opened++});
assert.ok(map.next);assert.equal(map.next.attrs.class,'tool-btn');
map.next.onclick();assert.equal(graphical.journalOpen,false);
blocked=false;map.next.onclick();assert.equal(graphical.journalOpen,true);assert.equal(opened,1);
const html=doc.body.children[0];assert.equal(html.attrs.id,'cm-expedition-journal');
const card=html.children[0].children[3].children[2];card.children[3].onclick();
assert.equal(graphical.journalOpen,false);assert.equal(graphical.report().pinned,'brasas');
graphical.hud(L.routes[2].sites[0]);assert.ok(map.next.children[1].textContent.includes(' m'));
graphical.destroy();assert.equal(map.next.removed,true);
console.log(JSON.stringify({routes:L.routes.map(r=>({id:r.id,sites:r.sites.map(p=>[p.x,p.y,p.z])})),obstacles:obstacles.length,awards:progression.awards,notices:notices.length},null,2));
