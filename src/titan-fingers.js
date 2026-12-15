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

export function titanGrip(e,impact=0){
 const m=e.titanMove;
 if(e.dying)return .55;
 if(m?.kind==='titan-boulder'){
  if(m.t<m.windup){
   const f=m.t/Math.max(.01,m.windup);
   return .82-.78*(ease(.02,.27,f)-ease(.31,.63,f));
  }
  return .10+.73*ease(m.release,m.duration,m.t);
 }
 return Math.min(1,.76+.24*Math.max(e.attackBlend||0,impact,m?1:0));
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
  const dig=ease(0,.37,f)-ease(.35,.72,f);
  const lift=ease(.30,.70,f)-ease(.77,1.02,f);
  pose('torso',{rx:.52*dig-.26*lift+.47*swing,dy:-.14*dig},approach);
  for(const [side,sign] of [['L',1],['R',-1]]){
   pose('arm_'+side,{rx:-.95*dig-2.05*lift-1.61*swing,rz:sign*(-.19-.19*lift-.45*swing)},approach);
   pose('forearm_'+side,{rx:-.12-.32*lift},approach);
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
