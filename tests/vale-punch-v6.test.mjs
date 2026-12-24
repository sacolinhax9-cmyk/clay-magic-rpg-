import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {parseGLB} from '../vale-doom/src/glb.js';
import {heroRigData,loadNewHero} from '../vale-doom/src/herois-rig.mjs';
import {loadCogumela} from '../vale-doom/src/cogumela.js';
import {makeEnergySampler} from '../vale-doom/src/energia-rig.js';
import {PUNCH_V6,samplePunchV6,punchV6Frame,punchV6Pose,PUNCH_V6_CHARGE_START,PUNCH_V6_CHARGE_FULL} from '../vale-doom/src/hero-punch-v6.mjs';
import {previewPunchV6} from '../vale-doom/src/stage.js';
import {PUNCH_COGUMELA_PATCH,punchCogumelaWeights} from '../vale-doom/src/hero-punch-v6-cloth.mjs';
import {mat,mul} from '../vale-doom/src/math.js';
const expected=[.36,.39,.62,.64,.57,.78,.41,.48,.88,.64];
test('V6 approved sequence, exact impact times and no video-replica moves',()=>{
 assert.equal(PUNCH_V6.length,10);assert.deepEqual(PUNCH_V6.map(a=>a.duration),expected);
 assert.deepEqual(PUNCH_V6.map(a=>a.contact),[.52,.39,.51,.50,.50,.52,.50,.44,.48,.18]);
 assert.deepEqual(PUNCH_V6.map(a=>a.contacts.map(x=>x.frame)),[[10],[20],[45],[74],[102],[131],[157],[170],[198,198],[10]]);
 assert.equal(PUNCH_V6_CHARGE_START,.24);assert.equal(PUNCH_V6_CHARGE_FULL,1);
 assert.deepEqual(PUNCH_V6.map(a=>a.name),['Jab de entrada','Cruzado','Ascensão','Gancho orbital','Golpe de base','Martelo aéreo','Rasteiro','Reverso','Eclipse gêmeo','Punho carregado']);
 for(let i=0;i<10;i++){
 const a=PUNCH_V6[i];const q=punchV6Frame(i,a.contact);
 assert.equal(Object.keys(q).length,66);assert.ok(Object.values(q).every(q=>Number.isFinite(q[3])&&Math.abs(Math.hypot(...q)-1)<1e-9));
 }
});
test('All four exact shipped rigs retarget the V6 pose matrices while retaining their bind pivots',async()=>{
 const before=globalThis.fetch;
 globalThis.fetch=async(url)=>{const u=new URL(url);u.search='';return new Response(await readFile(u));};
 try{
 for(const file of ['locomocao/cogumela-v11.glb','mago-4-0-jogavel.glb','maga-4-0-jogavel.glb','nexus-4-0-jogavel.glb']){
   const a=await parseGLB(new URL('../vale-doom/assets/'+file,import.meta.url));
   const {rig,authored}=heroRigData(a);
   const point=(p,name)=>mul(p[rig.bones[name]],mat(...rig.pivots[rig.bones[name]])).slice(12,15);
   for(let i=0;i<10;i++){
    const first=samplePunchV6(rig,i,0),hit=samplePunchV6(rig,i,PUNCH_V6[i].contact);
    assert.ok(hit.every(m=>m.every(Number.isFinite)),file+': '+i);
    const h=PUNCH_V6[i].contacts[0].hand==='left'?'LeftHandMiddle1':'RightHandMiddle1';
    const a=point(first,h),b=point(hit,h);assert.ok(Math.hypot(...b.map((v,j)=>v-a[j]))>.025,file+' movement '+i);
    // Every direct skeletal segment retains its bind length through retargeting.
    for(const [x,y] of [['LeftArm','LeftForeArm'],['RightArm','RightForeArm'],['RightForeArm','RightHand'],['LeftUpLeg','LeftLeg'],['RightUpLeg','RightLeg']]){
      const k=rig.pivots[rig.bones[x]],l=rig.pivots[rig.bones[y]],d=Math.hypot(...k.map((v,i)=>v-l[i]));
      const px=point(hit,x),py=point(hit,y);assert.ok(Math.abs(Math.hypot(...px.map((v,i)=>v-py[i]))-d)<2e-6);
    }
   }
   const charge=samplePunchV6(rig,9,1,{charging:true});assert.ok(charge.every(m=>m.every(Number.isFinite)));
   const p={moving:1,gaitRun:1,phase:1,importedGaitPhase:1,punchV6:{index:0,progress:.52,charging:false,power:0}};
   const move=punchV6Pose(rig,authored,p,0);assert.ok(move.gait);
   // Fully moving legs preserve the exact selected native run.
   for(const name of ['Hips','LeftUpLeg','RightLeg','RightFoot'])assert.deepEqual(move.palette[rig.bones[name]],move.gait[rig.bones[name]]);
 }
 }finally{globalThis.fetch=before;}
});
test('V6 repaired Cogumela skin rows copied only to combat buffer',()=>{
 const j=new Uint16Array(19180*4),w=new Float32Array(j.length);const copy=punchCogumelaWeights(j,w);
 assert.equal(PUNCH_COGUMELA_PATCH.length,768);assert.ok(copy);assert.ok(w.every(v=>v===0));assert.ok(j.every(v=>v===0));
 for(const [i] of PUNCH_COGUMELA_PATCH)assert.ok(Math.abs(copy.weights.slice(i*4,i*4+4).reduce((a,b)=>a+b,0)-1)<.005);
});
test('preview sequence plays same 9 attacks with no staff and no charged finale',()=>{
 let duration=0;
 for(const clip of PUNCH_V6.slice(0,9)){const p=previewPunchV6(duration+clip.duration*.4);assert.equal(p.index,clip.index);assert.ok(Math.abs(p.progress-.4)<1e-9);duration+=clip.duration;}
 assert.equal(previewPunchV6(duration+.2),null);
});
test('old Energy rig can play fallback punches rather than drawing its energy lance',async()=>{
 const meta=JSON.parse(await readFile(new URL('../vale-doom/assets/energia-rig.json',import.meta.url),'utf8'));
 const b=await readFile(new URL('../vale-doom/assets/energia-rig.bin',import.meta.url));
 const sampler=makeEnergySampler(meta,b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));
 const result=sampler.pose(null,0,{punchV6:{index:0,progress:.52}});assert.ok(result.palms.every(m=>m.every(Number.isFinite)));
 assert.ok(sampler.pp.every(Number.isFinite));
});
test('Actual four hero render paths animate punches, not weapon meshes, with finite charging-hand anchors',async()=>{
 const fetchBefore=globalThis.fetch,bitmapBefore=globalThis.createImageBitmap,ImageBefore=globalThis.Image;
 let staffDraws=0,draws=0;
 globalThis.fetch=async(url)=>{
  let u;try{u=new URL(url);}catch{u=new URL(url,new URL('../vale-doom/index.html',import.meta.url));}u.search='';return new Response(await readFile(u));
 };
 globalThis.createImageBitmap=async()=>({width:512,height:512,close(){}});
 globalThis.Image=class{constructor(){this.width=512;this.height=512;}async decode(){}};
 const gl=new Proxy({createTexture:()=>({})},{get:(t,key)=>t[key]??(()=>{})});
 const renderer={gl,U:{uTex:0},mesh:()=>({p:{},n:{}}),draw(){draws++;},importedStaff:{draw(){staffDraws++;return true;}}};
 const p={x:3,y:0,z:2,rot:1.2,moving:0,gaitRun:0,phase:0,hitFlash:0};
 try{
   for(const hero of ['mage','energia','nexus','cogumela']){
    const model=hero==='cogumela'?await loadCogumela(renderer):await loadNewHero(renderer,hero);
    let time=0;
    for(let i=0;i<10;i++){
      renderer.punchHandWorld=null;
      const c=PUNCH_V6[i];const args={...p,punchV6:{index:i,progress:c.contact,charging:false,power:0}};
      model.draw(args,time+=.1,'melee',c.contact);
      assert.ok(renderer.punchHandWorld?.every(Number.isFinite),hero+' '+i);
      assert.ok(Math.hypot(renderer.punchHandWorld[0]-p.x,renderer.punchHandWorld[2]-p.z)<2);
    }
    renderer.punchHandWorld=null;model.draw({...p,punchV6:{index:9,progress:0,charging:true,power:1}},time+.1,'melee',0);
    assert.ok(renderer.punchHandWorld?.every(Number.isFinite));
    model.draw(p,time+.3,null,0);
   }
   assert.equal(staffDraws,0);assert.ok(draws>=48);
 }finally{globalThis.fetch=fetchBefore;globalThis.createImageBitmap=bitmapBefore;globalThis.Image=ImageBefore;}
});
