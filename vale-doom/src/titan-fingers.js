// The three long fingers and opposed thumb are measured on the sculpt itself.
// Two pivots per digit leave the stone gauntlet/forearm rigid.
const DIGITS=[
 ['little', [.302,.385,.109],[.271,.389,.154], -.48,-.27],
 ['middle', [.348,.371,.134],[.352,.375,.194], -.54,-.28],
 ['index',  [.431,.412,.132],[.429,.414,.196], -.54,-.25],
 ['thumb',  [.452,.476,.115],[.435,.500,.174],  .39, .25],
];
const sides=[[-1,6,'L'],[1,7,'R']];
export const titanFingerRig=sides.flatMap(([sign,parent,side], hand)=>DIGITS.flatMap(([name,base,tip,flex,tipFlex],digit)=>{
 const i=8+hand*8+digit*2;
 const pivot=([x,y,z])=>[sign*x,y,z];
 return [[side+'_'+name,parent,pivot(base),flex],[side+'_'+name+'_tip',i,pivot(tip),tipFlex]];
}));

function ease(a,b,x){
 const t=Math.max(0,Math.min(1,(x-a)/(b-a)));
 return t*t*(3-2*t);
}

export function titanFingerWeights(x,y,z,group) {
 if((group!==2&&group!==3)||y<.33||y>.60||z<.102)return null;
 const px=Math.abs(x), hand=group-2, forearm=group+4;
 // Anatomical lane strengths fade to zero at the palm. Blend the nearest
 // neighboring lane only around knuckles; the free tips stay on their own bone.
 const bands=[
  (1-ease(.298,.336,px))*(1-ease(.401,.451,y)),
  ease(.27,.327,px)*(1-ease(.369,.415,px))*(1-ease(.400,.455,y)),
  ease(.355,.416,px)*(1-ease(.445,.478,y)),
  ease(.460,.489,y)*ease(.360,.397,px),
 ];
 const gain=ease(.104,.171,z)*ease(.331,.358,y)*(1-ease(.543,.602,y));
 if(gain<.00001)return null;
 const ranked=bands.map((v,i)=>[v,i]).sort((a,b)=>b[0]-a[0]);
 const [[primary,d],[secondary,d2]]=ranked;
 if(primary+secondary<.00001)return null;
 const total=gain*Math.min(1,primary+secondary);
 const root=8+hand*8+d*2, alternate=8+hand*8+d2*2;
 const distal=ease(DIGITS[d][2][2]-.020,DIGITS[d][2][2]+.031,z);
 const wAlt=total*(secondary/(primary+secondary));
 // Thumb knuckle overlaps the smooth elbow gradient. Keep that arm/forearm
 // interpolation in the palm-side weights rather than flipping to the
 // forearm matrix just where a digit's influence reaches zero.
 if(d===3 || y>=.50){
  const elbow=1-ease(.515,.620,y);
  const primaryWeight=total-wAlt;
  return {joints:[group,forearm,root,root+1],weights:[
    (1-primaryWeight)*(1-elbow),(1-primaryWeight)*elbow,
    primaryWeight*(1-distal),primaryWeight*distal,
  ]};
 }
 const wPrimary=total-wAlt;
 return {
  joints:[forearm,root,root+1,alternate],
  weights:[1-total,wPrimary*(1-distal),wPrimary*distal,wAlt],
 };
}

export const TITAN_HEIGHT=1.12;

// All values below use normalized time from preparation to release. Keep
// both hands and the held chunk on this same clock.
export const TITAN_BOULDER_KEYS=Object.freeze({
 grasp:.36, closed:.45, lifted:.78, release:1,
});
const BOULDER_POSES=[
 // p, torso(rx,dy,dz), right arm(rx,ry,rz), right forearm(rx,ry,rz)
 [.36,[.97,-.339,.072],[-1.307,.073,-.428],[.147,.077,.071]],
 [.45,[.97,-.339,.072],[-1.307,.073,-.428],[.147,.077,.071]],
 [.53,[.78,-.235,.073],[-1.342,.102,-.494],[.239,.148,-.009]],
 [.65,[.18,-.065,.025],[-1.625,.135,-.636],[.68,.523,.442]],
 [.78,[-.35,.012,0],[-1.728,-.007,-.36],[.127,.058,.068]],
 [.85,[-.35,.012,0],[-1.728,-.007,-.36],[.127,.058,.068]],
 [1,[.30,-.012,.039],[-1.97,-.067,-.392],[.738,.331,.446]],
 [1.13,[.48,-.088,.052],[-1.596,.046,-.337],[.651,.128,.213]],
];
function boulderJointPose(f){
 for(let i=1;i<BOULDER_POSES.length;i++){
  const a=BOULDER_POSES[i-1],b=BOULDER_POSES[i];
  if(f<=b[0]){
   // Smooth each weight shift while moving the actual hand socket with them.
   const t=ease(a[0],b[0],f);
   return a.slice(1).map((values,j)=>values.map((v,k)=>v+(b[j+1][k]-v)*t));
  }
 }
 return BOULDER_POSES[BOULDER_POSES.length-1].slice(1);
}

export function titanGrip(e,impact=0){
 const m=e.titanMove;
 if(e.dying)return .75;
 if(m?.kind==='titan-boulder'){
  const f=m.t/Math.max(.01,m.windup);
  const reach=ease(.12,.31,f)-ease(TITAN_BOULDER_KEYS.grasp,TITAN_BOULDER_KEYS.closed,f);
  const release=ease(.925,1.018,f)-ease(1.045,1.22,f);
  return 1.10-1.10*Math.max(reach,release);
 }
 return 1.10+.045*Math.max(e.attackBlend||0,impact,m?1:0);
}

// Four poses use the same telegraph clock as enemy AI. Attack rig motion is
// blended back to the original gait during recovery, not switched on/off.
export function titanSkillPose(poses,e){
 const m=e.titanMove;
 if(!m||e.dying||!Number.isFinite(m.windup)||m.windup<=0)return poses;
 const t=m.t, w=m.windup, r=m.release??w+.2, d=m.duration??r+.45;
 const blend=(a,b,f)=>Object.fromEntries([...new Set([...Object.keys(a||{}),...Object.keys(b||{})])].map(k=>[k,(a?.[k]??0)*(1-f)+(b?.[k]??0)*f]));
 const out={...poses};
 const recover=1-ease(r,d,t);
 const pose=(key,q,f)=>{out[key]=blend(poses[key],q,f*recover);};
 const f=t/w;
 const approach=ease(0,.35,f);
 const swing=ease(.67,1.04,f);
 if(m.kind==='titan-boulder'){
  const [torso,arm,forearm]=boulderJointPose(f);
  // Lower the upper body while shifting the legs back around planted soles.
  // End the follow-through promptly instead of holding the last throw pose
  // throughout the flight.
  const strength=ease(0,.36,f)*(1-ease(1.13,1.49,f));
  const crouch=ease(.03,.35,f)*(1-ease(.46,.71,f));
  pose('torso',{rx:torso[0],dy:torso[1]-crouch*(e.hopY||0)/(e.scale||1)/TITAN_HEIGHT,dz:torso[2]},strength);
  pose('head',{rx:-.45*torso[0]},strength);
  for(const [side,sign] of [['L',-1],['R',1]]){
   pose('arm_'+side,{rx:arm[0],ry:sign*arm[1],rz:sign*arm[2]},strength);
   pose('forearm_'+side,{rx:forearm[0],ry:sign*forearm[1],rz:sign*forearm[2]},strength);
   const rx=-.075*crouch;
   // Compensate for rotation about hip so the global ground contact stays put.
   pose('leg_'+side,{rx,dy:.009*crouch-.45*(1-Math.cos(rx))+.032*Math.sin(rx),
    dz:.45*Math.sin(rx)+.032*(1-Math.cos(rx))},strength);
  }
 }else if(m.kind==='titan-sweep'){
  const sweep=ease(w-.22,r,t);
  const coil=1-2*sweep;
  pose('torso',{rx:.13,ry:-.66*coil,dy:-.055},approach);
  pose('arm_R',{rx:-.78,ry:.58*coil,rz:-1.02},approach);
  pose('arm_L',{rx:.36,rz:.28},approach);
 }else if(m.kind==='titan-fissure'){
  const hit=ease(w-.19,w,t);
  pose('torso',{rx:-.25+.94*hit,dy:-.18*hit},approach);
  pose('arm_R',{rx:-2.05+.60*hit,rz:-.10},approach);
  pose('arm_L',{rx:-.40-.64*hit,rz:.28},approach);
 }else if(m.kind==='titan-charge'){
  pose('torso',{rx:.18+.42*swing,dy:-.06},approach);
  pose('arm_R',{rx:-.84-.47*swing,rz:-.30},approach);
  pose('arm_L',{rx:-.84-.47*swing,rz:.30},approach);
 }
 return out;
}
