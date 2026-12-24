import fs from 'node:fs';
import crypto from 'node:crypto';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {resolve} from 'node:path';
globalThis.self=globalThis;
globalThis.createImageBitmap=async()=>({width:1,height:1,close(){}});
globalThis.ProgressEvent??=class{constructor(type,o){this.type=type;Object.assign(this,o)}};
// Regenerate from the accepted lab's dist folder using Three.js 0.170.0.
// Usage: node tools/vale-doom-release/bake-boss-hit-v6.mjs /path/to/lab/dist [output]
if(!process.argv[2])throw Error('Supply the accepted V6 lab dist folder');
const path=resolve(process.argv[2])+'/';
const raw=fs.readFileSync(path+'treino-colosso/colosso-reacoes.glb');
const d=JSON.parse(fs.readFileSync(path+'treino-v8/combo-data.json'));
const lab=fs.readFileSync(path+'treino-v8-colosso-v6/arena.js');
const gl=await new GLTFLoader().parseAsync(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength),'');
const rig=gl.scene.getObjectByName('Rig_Colosso'), bones=[];
rig.traverse(o=>{if(o.isBone)bones.push(o)});
const mixer=new T.AnimationMixer(gl.scene),act=mixer.clipAction(gl.animations[0]);
act.setLoop(T.LoopOnce,1);act.clampWhenFinished=true;act.play();
const smooth=x=>{x=T.MathUtils.clamp(x,0,1);return x*x*(3-2*x)};
const V=()=>new T.Vector3(), Q=()=>new T.Quaternion(), E=()=>new T.Euler();
const sample=seconds=>{act.reset().play();mixer.setTime(seconds);act.paused=true;rig.position.set(0,.001,0);gl.scene.updateMatrixWorld(true)};
const capture=()=>bones.map(o=>[o.position.clone(),o.quaternion.clone()]);
sample(0);const idle=capture(), idleWorld=new Map(bones.map(o=>[o.name.replace('Colosso_',''),[o.getWorldPosition(V()),o.getWorldQuaternion(Q())]]));
sample(104/24);const stagger=capture();sample(0);
const basis=Q().setFromAxisAngle(new T.Vector3(0,1,0),Math.PI/2), invBasis=basis.clone().invert();
const canonical=q=>basis.clone().multiply(q).multiply(invBasis);
const named=new Map(bones.map(o=>[o.name.replace('Colosso_',''),o]));
const delta=n=>canonical(named.get(n).getWorldQuaternion(Q()).multiply(idleWorld.get(n)[1].clone().invert())).normalize();
const groups=['torso','head','arm_L','arm_R','forearm_L','forearm_R','leg_L','leg_R','shin_L','shin_R'];
const controls={torso:'Spine1',head:'Head',arm_L:'RightArm',arm_R:'LeftArm',forearm_L:'RightForeArm',forearm_R:'LeftForeArm',leg_L:'RightUpLeg',leg_R:'LeftUpLeg',shin_L:'RightLeg',shin_R:'LeftLeg'};
const parent={head:'torso',arm_L:'torso',arm_R:'torso',forearm_L:'arm_L',forearm_R:'arm_R',shin_L:'leg_L',shin_R:'leg_R'};
const h=new T.Box3().setFromObject(rig).getSize(V()).y; // world-model height at original source guard
const max={};
function captureRow(){
 gl.scene.updateMatrixWorld(true);
 const transforms=Object.fromEntries(groups.map(g=>[g,delta(controls[g])]));
 const row=[];
 for(const g of groups){
  const q=parent[g]?transforms[parent[g]].clone().invert().multiply(transforms[g]):transforms[g];
  const e=E().setFromQuaternion(q,'YXZ');
  row.push(...[e.x,e.y,e.z].map(x=>+x.toFixed(5)));
  max[g]=Math.max(max[g]||0, Math.hypot(e.x,e.y,e.z));
 }
 // Relative pelvis displacement is source-measured in canonical height units.
 const off=named.get('Hips').getWorldPosition(V()).sub(idleWorld.get('Hips')[0]).applyQuaternion(basis).divideScalar(h);
 row.push(...off.toArray().map(x=>+x.toFixed(5)));
 return row;
}
const frames=[...new Set(d.events.map(e=>e.frame))], tails=[9,10,13,12,11,14,8,11,17], strengths=[1.38,1.48,1.60,1.52,1.50,1.65,1.42,1.52,1.72], rate=120,dt=1/rate;
const clips=[];
for(let clip=0;clip<10;clip++){
 const i=clip===9?4:clip, frame=frames[i],heavy=clip===9, strength=heavy?2.05:strengths[i];
 let clock=(frame-1)/24, age=0,end=(Math.min(frame+tails[i],frames[i+1]?frames[i+1]-1:218)-1)/24, rows=[];
 // Source V6 target before reactionFrom blend (.055 s): runtime will crossfade
 // from the currently-visible delta, including during buffered ordinary hits.
 const doPose=()=>{
  sample(clock);const tail=smooth((end-clock)*24/3.5);
  for(let j=0;j<bones.length;j++){
   const o=bones[j],name=o.name.replace('Colosso_',''),rest=idle[j];
   const isUpper=/^(Spine|Neck|Head|LeftShoulder|RightShoulder|LeftArm|RightArm|LeftForeArm|RightForeArm|LeftHand$|RightHand$)/.test(name);
   if(isUpper&&!/End/.test(name)){const q=o.quaternion.clone();o.quaternion.copy(rest[1]).slerp(q,strength).normalize();}
   o.position.lerp(rest[0],1-tail);o.quaternion.slerp(rest[1],1-tail);
  }
  const side=d.events.find(e=>e.frame===frame)?.hand==='left'?-1:1;
  const clamp=x=>T.MathUtils.clamp(x,0,1);
  const headWave=Math.sin(Math.PI*clamp(age/.24))*tail,trunkWave=Math.sin(Math.PI*clamp((age-.025)/.33))*tail;
  for(const o of bones){const n=o.name.replace('Colosso_','');
   if(n==='Head')o.rotateZ(side*.105*headWave*(heavy?1.55:1));
   if(n==='Spine1')o.rotateZ(side*.065*trunkWave*(heavy?1.7:1));
   if(n==='LeftShoulder'||n==='RightShoulder')o.rotateY(side*.055*trunkWave);
  }
  rows.push(captureRow());
 };
 doPose();while(clock<end){age+=dt;clock=Math.min(end,clock+dt*(age<.13?1.20:.91));doPose()}
 rows[rows.length-1]=new Array(groups.length*3+3).fill(0);
 clips.push({index:clip,frame,heavy,duration:+age.toFixed(6),rows});
}
const staggerRows=[];
for(let i=0;i<=30;i++){sample(0);for(let j=0;j<bones.length;j++){bones[j].position.lerp(stagger[j][0],i/30*.55);bones[j].quaternion.slerp(stagger[j][1],i/30*.55);}staggerRows.push(captureRow());}
const output={version:'v6',source:'treino-colosso/colosso-reacoes.glb / treino-v8-colosso-v6/arena.js',sourceSha256:crypto.createHash('sha256').update(raw).digest('hex'),labSha256:crypto.createHash('sha256').update(lab).digest('hex'),rate,height:h,groups,clips,staggerRows};
fs.writeFileSync(resolve(process.argv[3]||'vale-doom/src/boss-hit-v6-data.mjs'),'// Baked from the accepted V6 interactive lab; not the rejected reference replica. Source rotation deltas, sampled at '+rate+' Hz.\nexport const BOSS_HIT_V6_DATA='+JSON.stringify(output)+';\n');
console.log('samples',clips.map(c=>[c.frame,c.duration,c.rows.length]),'max',max,'height',h);
