import {sampleBlenderCombat,sampleBlenderLocomotion} from '../../chefes/src/blender-combat-runtime.mjs?v=21';
/**
 * Visual-only, deterministic Clay Magic enemy choreography.
 * Combat clock comes from gameplay; no renderer-side mutation, damage, range,
 * projectile or travel changes. All angles are local to the model, radians;
 * translations are fractions of authored model height. Every stage is sampled
 * from its own clock, so frame rate and animation blending do not control hits.
 */
const TAU=Math.PI*2;
const sat=x=>Math.max(0,Math.min(1,Number(x)||0));
const s=(a,b,x)=>{let t=sat((x-a)/(b-a));return t*t*(3-2*t);};
const lerp=(a,b,t)=>a+(b-a)*t;
const P=(dx=0,dy=0,dz=0,rx=0,ry=0,rz=0,sx=1,sy=1,sz=1)=>({dx,dy,dz,rx,ry,rz,sx,sy,sz});
const L=(rx=0,ry=0,rz=0,dx=0,dy=0,dz=0)=>P(dx,dy,dz,rx,ry,rz);
const B=(dy=0,rx=0,ry=0,rz=0,dx=0,dz=0,sx=1,sy=1,sz=1)=>P(dx,dy,dz,rx,ry,rz,sx,sy,sz);
const all=['torso','head','arm_L','arm_R','leg_L','leg_R','extra','wing_L','wing_R','hand_L2','hand_R2'];
const parts=(torso,head,l,r,ll,rr,extra,wingL,wingR,handL,handR)=>{
 const o={};[torso,head,l,r,ll,rr,extra,wingL,wingR,handL,handR].forEach((p,i)=>{if(p)o[all[i]]=p});return o;
};
const pose0=()=>Object.fromEntries(all.map(k=>[k,P()]));
function blend(a,b,t){
 const o={};for(const k of all){const x=a[k]||P(),y=b[k]||P(),p={};for(const prop of Object.keys(x))p[prop]=lerp(x[prop],y[prop],t);o[k]=p;}return o;
}
function mirror(o){
 let q={};for(const k of all){
  const opposite=k.endsWith('_L')?k.slice(0,-2)+'_R':k.endsWith('_R')?k.slice(0,-2)+'_L':k==='hand_L2'?'hand_R2':k==='hand_R2'?'hand_L2':k;
  const p=o[opposite]||P();q[k]={...p,dx:-p.dx,ry:-p.ry,rz:-p.rz};
 }return q;
}
// Each mesh has its own locomotion, body proportions and a handcrafted
// signature. "guard", "strike" and "follow" contain whole-body poses, not
// repeated procedural attacks with different speed/color only.
const cfg=(gait,guard,strike,follow,style)=>({gait,guard,strike,follow,style});
export const ENEMY_MOTION_PROFILES=Object.freeze({
 errante:cfg({step:.48,roll:.048,pitch:.10,arm:.48,bob:.024,mass:1.1},
  parts(B(-.075,-.24,-.15,-.045,-.035,-.035),L(.16,.12,.035),L(-1.58,.07,-.18),L(-1.43,-.08,.17),L(-.16,0,-.05,-.025,0,.035),L(.18,0,.05,.025,0,-.035)),
  parts(B(-.04,.39,.19,.045,.025,.05),L(-.14,-.10,-.035),L(.72,-.18,.10,0,-.015,.07),L(.79,.12,-.13,0,-.02,.06),L(.17,0,-.03,-.02,0,.035),L(-.21,0,.03,.02,0,-.04)),
  parts(B(-.065,.24,.10,.025,0,.025),L(-.08),L(.43,-.06,.12),L(.40,.06,-.12),L(.13),L(-.10)), 'crush'),
 magoRachado:cfg({step:.25,roll:.025,pitch:.03,arm:.12,bob:.014,mass:.7,cast:true},
  parts(B(-.02,-.14,-.23,.06,-.01,-.02),L(-.13,.18,-.08),L(-.62,-.40,.32),L(-1.34,.35,-.20),L(-.09),L(.12),B(.045,.10,.3,.18)),
  parts(B(.018,.19,.26,-.04,.025,.018),L(.04,-.14,.03),L(-.48,.28,.38),L(-.78,-.42,-.28,0,0,.055),L(.12),L(-.14),P(0,.055,.05,.08,.58,.12,1.17,1.17,1.17)),
  parts(B(-.025,.11,.12,-.04),L(.11),L(-.13,.14,.13),L(-.18,-.15,-.15),L(.08),L(-.08),B(.025,.04,.28,.1)), 'ritual'),
 magoTreino:cfg({step:.26,roll:.018,pitch:.02,arm:.14,bob:.012,mass:.55,cast:true},
  parts(B(.012,-.16,0,0),L(-.15),L(-.85,-.08,.27),L(-.85,.08,-.27),L(-.05),L(-.05),B(.06,0,.08,0)),
  parts(B(.025,.16,0,0),L(.06),L(-.55,.14,.48),L(-.55,-.14,-.48),L(.08),L(.08),P(0,.045,.05,0,.22,0,1.13,1.13,1.13)),
  parts(B(-.018,.085),L(.06),L(-.25,0,.16),L(-.25,0,-.16),L(.04),L(.04)), 'seal'),
 ourico:cfg({step:.34,roll:.04,pitch:.02,arm:.34,bob:.018,mass:.9,quadruped:true},
  parts(B(-.045,-.25,0,.025,0,-.026,1.04,.91,1.05),L(.31,0,.02),L(.25),L(.25),L(.23),L(.23),P()),
  parts(B(.025,.25,0,0,0,.02,1.01,.99,1.01),L(.08),L(-.20),L(-.20),L(-.2),L(-.2),P()),
  parts(B(-.048,.16,0,.02,0,0,1.08,.9,1.08),L(-.03),L(.08),L(.08),L(.10),L(.10)), 'roll'),
 xama:cfg({step:.28,roll:.042,pitch:.035,arm:.17,bob:.018,mass:.65,cast:true},
  parts(B(-.035,-.24,-.08,-.04),L(-.1,.12,.08),L(-.73,.20,.38),L(-1.03,-.16,-.31),L(-.10),L(.08),B(.03,.1,.15)),
  parts(B(.035,.16,.13,.045),L(.04,-.08,-.09),L(-.65,-.3,.82),L(-.55,.24,-.76),L(.09),L(-.08),P(0,.055,0,.14,.28,.15,1.15,1.15,1.15)),
  parts(B(-.014,.07,.04,.03),L(-.02),L(-.42,-.17,.31),L(-.30,.17,-.28),L(.05),L(-.04)), 'spore'),
 porcelana:cfg({step:.40,roll:.023,pitch:.04,arm:.29,bob:.012,mass:.88},
  parts(B(-.035,-.16,-.37,-.06,-.035,-.025),L(.06,.20,.04),L(-.59,-.30,.32),L(-.44,-.48,-.42),L(-.14,0,-.04,0,0,.045),L(.18)),
  parts(B(.012,.17,.52,.055,.028,.04),L(-.13,-.24,-.04),L(-.25,.23,.52),L(-.46,.58,-.39,0,0,.06),L(.12),L(-.14)),
  parts(B(-.016,.07,.32,.02),L(-.05,-.12),L(-.14,.20,.28),L(-.23,.24,-.31),L(.05),L(-.05)), 'slice'),
 gargula:cfg({step:.13,roll:.055,pitch:.09,arm:.24,bob:.048,mass:.74,float:true,wing:true},
  parts(B(.055,-.39,-.12,.08),L(.22,.09,-.07),L(-.54,.19,.22),L(-.54,-.19,-.22),L(-.35),L(-.35),B(.025,.10,.03),L(-.33,-.52,.76),L(-.33,.52,-.76)),
  parts(B(-.07,.58,.14,-.05,0,.06),L(-.16,-.08,.05),L(.42,-.11,.40),L(.42,.11,-.4),L(.28),L(.28),B(.02,.20,.31),L(.43,.24,.04),L(.43,-.24,-.04)),
  parts(B(.015,.23,.055,.03),L(-.08),L(.15,0,.23),L(.15,0,-.23),L(.12),L(.12),P(),L(-.07,-.21,.30),L(-.07,.21,-.30)), 'dive'),
 fundido:cfg({step:.37,roll:.065,pitch:.16,arm:.26,bob:.026,mass:1.25},
  parts(B(-.081,-.20,-.40,-.055,-.028,-.04,1.02,.97,1.02),L(.08,.16,.03),L(-.91,.12,.19),L(-.85,-.42,-.23),L(-.21,0,0,-.025,0,.055),L(.18,0,0,.022,0,-.035)),
  parts(B(-.035,.38,.43,.06,.035,.035),L(-.18,-.13,-.04),L(.28,.18,.30),L(.61,.36,-.24,0,-.025,.075),L(.17),L(-.21)),
  parts(B(-.095,.19,.22,.03,0,.01,1.03,.94,1.03),L(-.09),L(.12,.04,.18),L(.32,.18,-.16),L(.08),L(-.1)), 'forge'),
 brasa:cfg({step:0,roll:.045,pitch:.08,arm:.17,bob:.05,mass:.4,float:true,flame:true},
  parts(B(-.045,-.25,0,-.03,0,-.01,1.00,.92,1.00),L(-.15),L(-.58,.25,-.10),L(-.58,-.25,.10),L(),L(),P(0,.04,0,0,.07,.03,1.17,1.16,1.17)),
  parts(B(.055,.29,0,.02,0,.02,1.06,1.01,1.06),L(.13),L(-.77,-.35,.78),L(-.77,.35,-.78),L(),L(),P(0,.055,0,.06,.32,.08,1.27,1.20,1.27)),
  parts(B(-.014,.10,0,.035),L(.03),L(-.3,-.1,.31),L(-.3,.1,-.31),L(),L(),P(0,.025,0,.03,.15,.07,1.07,1.08,1.07)), 'flare'),
 sombra:cfg({step:.21,roll:.035,pitch:.04,arm:.12,bob:.039,mass:.6,float:true},
  parts(B(-.015,-.18,-.31,.07,-.03,-.015,.98,1.04,.98),L(-.1,.20,-.04),L(-1.05,.21,.25),L(-.44,-.15,-.04),L(-.06),L(.08),B(.04,.10,.32,.1)),
  parts(B(.04,.31,.38,-.05,.035,.045),L(-.12,-.21,.03),L(-.26,-.24,.32),L(-.92,.32,-.44),L(.09),L(-.1),P(0,.04,0,.18,.69,.1,1.15,1.15,1.15)),
  parts(B(-.026,.09,.15,-.04),L(.055,-.13),L(-.31,-.10,.18),L(-.46,.16,-.26),L(.04),L(-.04),B(.03,.10,.20,.08)), 'echo'),
 matriarca:cfg({step:.15,roll:.032,pitch:.025,arm:.12,bob:.037,mass:1.0,float:true},
  parts(B(-.035,-.18,-.10,.035,0,0,1.04,.94,1.04),P(0,.025,0,-.10,.05,.02,1.06,1.03,1.06),L(-.76,.24,.44),L(-.76,-.24,-.44),L(),L(),B(.03,.12,.13)),
  parts(B(.055,.18,.12,-.025,0,.015,1.06,1.03,1.06),P(0,.045,0,.17,-.07,-.02,1.09,1.04,1.09),L(-.4,-.33,.88),L(-.4,.33,-.88),L(),L(),P(0,.06,0,.10,.4,.14,1.16,1.13,1.16)),
  parts(B(-.018,.12,.05,-.015),P(0,.018,0,.08,-.03,0,1.03,1,1.03),L(-.28,-.15,.39),L(-.28,.15,-.39),L(),L(),B(.03,.08,.2)), 'bloom'),
 escriba:cfg({step:.23,roll:.018,pitch:.03,arm:.12,bob:.019,mass:.8,cast:true},
  parts(B(-.022,-.16,-.22,-.035,-.022,-.01),L(-.08,.15,.035),L(-1.03,.31,.24),L(-.67,-.37,-.18),L(-.09),L(.11),B(.035,0,.30,.11)),
  parts(B(.036,.16,.29,.04,.026,.035),L(.055,-.23,-.035),L(-.78,-.37,.63),L(-.42,.44,-.42),L(.13),L(-.12),P(0,.03,0,.13,.52,.08,1.12,1.12,1.12)),
  parts(B(-.028,.085,.10,.02),L(-.035,-.08),L(-.44,-.14,.26),L(-.23,.16,-.18),L(.07),L(-.06),B(.03,.08,.19,.06)), 'script'),
 imperatriz:cfg({step:0,roll:.018,pitch:.015,arm:.12,bob:.03,mass:.85,float:true},
  parts(B(.035,-.13,0,.025),L(-.16,0,-.04),L(-1.02,.18,.35),L(-1.02,-.18,-.35),L(),L(),P(0,.055,0,.08,.26,.11,1.12,1.1,1.12)),
  parts(B(.055,.12,0,-.015),L(.105,0,.03),L(-.61,-.23,.64),L(-.61,.23,-.64),L(),L(),P(0,.06,0,.10,.78,.12,1.2,1.1,1.2)),
  parts(B(.012,.045,0,.015),L(-.03),L(-.28,-.10,.27),L(-.28,.10,-.27),L(),L(),P(0,.035,0,.06,.35,.08,1.10,1.05,1.10)), 'crown'),
 artesao:cfg({step:0,roll:.027,pitch:.02,arm:.12,bob:.032,mass:.9,float:true,hands:true},
  parts(B(-.01,-.15,-.13,.06),L(-.08,.12,-.06),L(-.28,.38,-.18,-.035,.055,-.03),L(-.28,-.38,.18,.035,.055,-.03),L(),L(),B(.025,.06,.22),null,null,L(.27,-.22,.15,.05,-.025,.01),L(.27,.22,-.15,-.05,-.025,.01)),
  parts(B(.05,.19,.12,-.06,0,.018),L(.05,-.12,.06),L(.52,-.22,.28,-.025,.025,.12),L(.52,.22,-.28,.025,.025,.12),L(),L(),B(.04,.08,.43),null,null,L(-.32,.23,-.2,-.07,-.005,.09),L(-.32,-.23,.2,.07,-.005,.09)),
  parts(B(-.026,.086,.055,.035),L(-.025),L(.23,.07,.15,-.015,.02,.04),L(.23,-.07,-.15,.015,.02,.04),L(),L(),B(.02,.05,.22),null,null,L(-.13,-.06,-.1,.012,0,.025),L(-.13,.06,.1,-.012,0,.025)), 'mold'),
 colosso:cfg({step:.34,roll:.045,pitch:.115,arm:.30,bob:.023,mass:1.42},
  parts(B(-.087,-.32,-.065,-.045,0,-.045,1.025,.96,1.025),L(.18,.06,.03),L(-1.43,.04,.16),L(-1.60,-.04,-.16),L(-.14,0,-.035,-.025,0,.026),L(.15,0,.035,.025,0,-.025)),
  parts(B(-.07,.45,.12,.04,.025,.045,1.04,.94,1.04),L(-.21,-.07,-.03),L(.82,-.11,.32,0,-.04,.02),L(.68,.11,-.31,0,-.04,.035),L(.15),L(-.15)),
  parts(B(-.09,.21,.08,.02,0,0,1.02,.94,1.02),L(-.09),L(.36,-.07,.23),L(.31,.07,-.23),L(.07),L(-.07)), 'seismic'),
 fornalha:cfg({step:.29,roll:.044,pitch:.08,arm:.28,bob:.02,mass:1.37},
  parts(B(-.065,-.32,.10,.045,0,-.035,1.06,.91,1.06),L(.13,-.08,-.04),L(-1.24,.15,.31),L(-1.45,-.15,-.31),L(-.17),L(.15),B(.01,-.06,.1)),
  parts(B(.02,.42,-.13,-.04,0,.045,1.045,1.02,1.045),L(-.19,.08,.03),L(.55,-.25,.73),L(.55,.25,-.73),L(.18),L(-.17),P(0,.06,.02,.06,.38,.1,1.23,1.15,1.23)),
  parts(B(-.058,.19,-.07,-.022,0,.01,1.05,.94,1.05),L(-.09),L(.26,-.13,.36),L(.26,.13,-.36),L(.08),L(-.08),P(0,.03,0,.03,.17,.05,1.12,1.08,1.12)), 'furnace'),
 golem:cfg({step:.35,roll:.032,pitch:.085,arm:.30,bob:.023,mass:1.25},
  parts(B(-.080,-.28,0,0,0,-.035),L(.14),L(-1.52,.04,.15),L(-1.52,-.04,-.15),L(-.14),L(.14),B(-.02,-.21)),
  parts(B(-.062,.44,0,0,0,.045,1.06,.96,1.06),L(-.17),L(.78,-.12,.21),L(.78,.12,-.21),L(.14),L(-.14),B(-.03,.23)),
  parts(B(-.082,.19),L(-.07),L(.34,0,.16),L(.34,0,-.16),L(.07),L(-.07)), 'golem'),
 titan:cfg({step:.31,roll:.029,pitch:.065,arm:.30,bob:.018,mass:1.6},pose0(),pose0(),pose0(),'titan')
});
export function motionKey(e){
 if(e.farmGolem)return 'titan';
 if((e.meshKey==='golem'&&e.biomeBoss)||e.meshKey==='colosso')return 'colosso';
 return ENEMY_MOTION_PROFILES[e.meshKey]?e.meshKey:e.kind==='training'?'magoTreino':e.kind==='rachado'?'magoRachado':e.isBoss?'golem':e.kind==='errante'?'errante':null;
}
export function combatClock(e){
 if(e.dying||e.stun>0||e.gravityHeld||e.doomHeld||e.darkBladePin||e.allyTime>0)return {phase:'idle',p:0,move:'',combo:0};
 const combo=Math.max(0,Math.min(3,Number(e.comboStep)||0));
 if(e.combatPhase==='idle')return {phase:'idle',p:0,move:'',combo};
 // Small-caster release is an instantaneous AI event, but must occupy a
 // readable visual pose. Repartition existing recovery, never delay damage.
 if(e.combatPhase==='recovery'&&e.combatMove==='cast'&&e.recoveryDuration>0&&e.familyRecovery>=0){
  const duration=e.recoveryDuration,elapsed=duration-e.familyRecovery,hold=Math.min(.16,duration*.26);
  return {phase:elapsed<hold?'active':'recovery',p:elapsed<hold?sat(elapsed/hold):sat((elapsed-hold)/(duration-hold)),move:'cast',combo};
 }
 if(e.combatPhase==='recovery'&&e.combatMove==='training-dodge'&&Number.isFinite(e.attackCD)){
  const elapsed=Math.max(0,1.36-e.attackCD);return elapsed>=.72?{phase:'idle',p:0,move:'',combo}:{phase:elapsed<.14?'active':'recovery',p:elapsed<.14?sat(elapsed/.14):sat((elapsed-.14)/.58),move:'training-dodge',combo};
 }
 if(['windup','active','recovery'].includes(e.combatPhase))return {phase:e.combatPhase,p:sat(e.combatProgress),move:String(e.combatMove||''),combo};
 if(e.familyCast){const c=e.familyCast,first=c.marks?.[0]?.at??c.family?.wind??.7,end=c.marks?.at(-1)?.at??first;
  return {phase:c.t<first?'windup':c.t<=end?'active':'recovery',p:c.t<first?sat(c.t/first):c.t<=end?sat((c.t-first)/Math.max(.12,end-first)):sat((c.t-end)/Math.max(.1,c.end-end)),move:'family:'+String(c.family?.id||''),combo};}
 if(e.aiState==='windup'||e.aiState==='training-windup')return {phase:'windup',p:sat(e.attackBlend),move:e.isBoss?'slam':e.kind==='errante'?'lunge':'cast',combo};
 if(e.aiState==='lunge')return {phase:'active',p:sat(1-(e.aiTimer||0)/(e.lungeDuration||.34)),move:'lunge',combo};
 if(e.strikeBlend>.03)return {phase:'recovery',p:1-sat(e.strikeBlend),move:'',combo};
 return {phase:'idle',p:0,move:'',combo};
}
function idlePose(profile,e,time){
 const g=profile.gait, mv=e.stun>0||e.darkBladePin||e.gravityHeld||e.doomHeld?0:sat(e.moving);
 const phase=Number(e.phase)||0, t=(Number(time)||0), id=Number(e.id)||0;
 const a=Math.sin(phase), z=Math.cos(phase);
 const soft=Math.sin(t*(2.65/g.mass)+id*.39), soft2=Math.sin(t*1.55+id*.57);
 const float=g.float?g.bob*(.4+.6*Math.sin(t*2.3+id)):0;
 const walking=g.float&&!g.step?0:mv;
 const p=pose0();
 p.torso=B(float+g.bob*.4*(1-mv)*soft + g.bob*walking*(Math.abs(a)-.5),
          g.pitch*mv + (!mv?.017*soft:0), .035*a*walking, g.roll*z*walking+.012*soft2);
 p.head=L(-p.torso.rx*.28,-p.torso.ry*.4,-p.torso.rz*.5);
 p.arm_L=L(g.arm*a*walking+(g.cast?-.19:.03)+.025*soft, .018*soft2, .11+(g.cast?.05:0));
 p.arm_R=L(-g.arm*a*walking+(g.cast?-.22:.03)-.025*soft, -.018*soft2,-.11-(g.cast?.05:0));
 if(g.step>0){p.leg_L=L(-g.step*a*walking,0,-.015*walking,0,Math.max(0,-z)*.035*walking,0);
  p.leg_R=L(g.step*a*walking,0,.015*walking,0,Math.max(0,z)*.035*walking,0);}
 if(g.quadruped){p.arm_L={...p.leg_R};p.arm_R={...p.leg_L};}
 if(g.wing){const flap=.25*Math.sin(t*5.2+id);
  p.wing_L=L(-.07,-.24+flap*.6,.28+flap);p.wing_R=L(-.07,.24-flap*.6,-.28-flap);}
 if(g.flame){p.extra=P(0,.02*soft,0,.06*soft2,0,.045*soft,1+.05*soft,1+.08*soft2,1+.05*soft);}
 if(g.hands){const wave=.05*Math.sin(t*1.8+id),w2=.035*Math.sin(t*2.3+id+1.1);
  p.arm_L=L(-.08,.05,.08,-.012,wave,.01);p.arm_R=L(-.08,-.05,-.08,.012,-wave,.01);
  p.hand_L2=L(.08,-.08,-.04,.015,-w2,.005);p.hand_R2=L(.08,.08,.04,-.015,w2,.005);}
 // Stunned / pinned remains rooted and readable; no residual attack.
 if(e.darkBladePin||e.gravityHeld||e.doomHeld)return pose0();
 if(e.stun>0){const h=.13*s(0,.22,e.stun);p.torso.rx+=h;p.head.rz+=h*.8*Math.sin(t*8);p.arm_L.rx+=h;p.arm_R.rx+=h;}
 return p;
}
function attackKeys(profile,key,clock,e,time){
 let guard=profile.guard, strike=profile.strike, follow=profile.follow;
 const move=clock.move, combo=clock.combo;
 if(combo%2===1){guard=mirror(guard);strike=mirror(strike);follow=mirror(follow);}
 else {guard=blend(guard,guard,0);strike=blend(strike,strike,0);follow=blend(follow,follow,0);}
 const family=move.startsWith('family:');
 // Explicit move silhouettes for boss kits. Preserve each boss's signature
 // shoulder/head/ornament posture, then shape the response around skill type.
 if(move==='volley'){
  guard.torso.ry*=.40; guard.torso.rx-=.09;guard.torso.dy+=.026;
  strike.torso.rx*=.48;strike.torso.dy+=.03;strike.arm_L.rz+=.32;strike.arm_R.rz-=.32;
  strike.arm_L.rx-=.20;strike.arm_R.rx-=.20;strike.extra.sy*=1.07;
 } else if(move==='eruption'){
  guard.torso.dy-=.045;guard.torso.rx+=.08;guard.arm_L.rx-=.2;guard.arm_R.rx-=.2;
  strike.torso.dy+=.025;strike.torso.rx+=.12;strike.arm_L.rx+=.14;strike.arm_R.rx+=.14;strike.extra.sy*=1.1;
 } else if(move==='slam' && !profile.gait.float){
  guard.arm_L.rx=Math.min(guard.arm_L.rx,-1.32);guard.arm_R.rx=Math.min(guard.arm_R.rx,-1.32);
  guard.torso.rx=Math.min(guard.torso.rx,-.22);guard.torso.dy-=.035;
  strike.torso.rx=Math.max(strike.torso.rx,.42);strike.torso.dy-=.035;
  strike.arm_L.rx=Math.max(strike.arm_L.rx,.55);strike.arm_R.rx=Math.max(strike.arm_R.rx,.55);
 } else if(move==='lunge' && key!=='ourico'){
  guard.torso.dz-=.035;strike.torso.dz+=.022;strike.torso.rx+=.07;
 } else if(family){
  // Rituals have a more open silhouette; each sequential activation is
  // articulated at mark cadence in active below.
  guard.head.rx-=.065;guard.arm_L.rz+=.17;guard.arm_R.rz-=.17;
  strike.arm_L.rz+=.15;strike.arm_R.rz-=.15;strike.extra.sy*=1.07;
 }
 if(combo>=2){guard.torso.dy-=.018;strike.torso.rx+=.09;strike.head.rx-=.04;strike.arm_L.dz+=.02;strike.arm_R.dz+=.02;}
 if(key==='artesao'&&family){guard.hand_L2.dx+=.035;guard.hand_R2.dx-=.035;strike.hand_L2.dz+=.04;strike.hand_R2.dz+=.04;}
 if(key==='imperatriz'&&move==='slam'){guard.extra.sy*=1.03;strike.extra.ry+=.25;}
 return {guard,strike,follow};
}
function sampledAttack(idle,keys,clock,e,profile){
 const p=clock.p, phase=clock.phase,move=clock.move,{guard,strike,follow}=keys;
 if(phase==='windup'){
   // Ease, hang in the high-contrast warning silhouette, then accelerate.
   // End just before contact; the first active frame is continuous with it.
   if(p<.71)return blend(idle,guard,s(0,.71,p));
   if(p<.84)return blend(guard,guard,0);
   return blend(guard,strike,s(.84,1,p));
 }
 if(phase==='active'){
  if(move==='lunge'){
   const hitP=s(0,.25,p);
   const travel=blend(guard,strike,hitP);
   // Avoid a snap at active entry: anticipation already ended at strike.
   return blend(strike,travel,.24*Math.sin(Math.PI*p));
  }
  if(move==='eruption'||move.startsWith('family:')){
   // Visible spell pulses follow authoritative active time. No extra hits.
   const marks=e.familyCast?.marks?.length??(move==='eruption'?3:3);
   const count=Math.max(1,Math.min(6,marks));
   let pulse=Math.sin(Math.PI*count*p)**2;
   const cast=e.familyCast;
   if(move.startsWith('family:')&&Number.isFinite(cast?.t)&&cast.marks?.length){
    pulse=0;
    for(const mark of cast.marks){
     const age=cast.t-mark.at;
     pulse=Math.max(pulse,s(0,.065,age)*(1-s(.065,.19,age)));
    }
    pulse*=s(0,.06,p)*(1-s(.88,1,p));
   }
   const open=blend(strike,follow,.48*p);
   open.head.rx-=.07*pulse;
   open.arm_L.rz+=.12*pulse;open.arm_R.rz-=.12*pulse;
   open.extra.sx*=1+.07*pulse;open.extra.sy*=1+.08*pulse;open.extra.sz*=1+.07*pulse;
   if(profile.gait.hands){
    open.hand_L2.dz+=.045*pulse;open.hand_R2.dz+=.045*pulse;
    open.arm_L.dy+=.024*pulse;open.arm_R.dy+=.024*pulse;
   }
   return open;
  }
  return blend(strike,follow,.66*s(.24,1,p));
 }
 if(phase==='recovery'){
   const start=move==='lunge'?strike:blend(strike,follow,move==='eruption'||move.startsWith('family:')?.48:.66);
   // Recovery posture: inertia settles into a low readable opening,
   // then ease back to locomotion without idle reset in the same frame.
   return p<.38?blend(start,follow,s(0,.38,p)):blend(follow,idle,s(.38,1,p));
 }
 return idle;
}
export function choreographEnemy(e,time){
 const key=motionKey(e),profile=ENEMY_MOTION_PROFILES[key];
 if(!profile)return null;
 // Titan's geometry-contacted boulder grip and fist-to-ground poses are
 // authored against exact sockets. Do not overwrite the dedicated timeline.
 if(key==='titan'&&(e.titanMove||e.farmSlamRemaining!=null||e.farmSlamImpact>0||e.aiState==='windup'||e.aiState==='lunge'))return null;
 const idle=idlePose(profile,e,time), clock=combatClock(e);
 const limbFollowers=q=>{
  const bend=arm=>L(-Math.max(0,-arm.rx)*(key==='errante'||key==='fundido'?.16:.26),arm.ry*.08,arm.rz*.07);
  q.forearm_L=bend(q.arm_L);q.forearm_R=bend(q.arm_R);
  q.shin_L=L(Math.max(0,-q.leg_L.rx)*.24);q.shin_R=L(Math.max(0,-q.leg_R.rx)*.24);
 };
 if(!profile.gait.quadruped)limbFollowers(idle);
 const authoredGait=sampleBlenderLocomotion(key,e,time,idle),idleFinal=authoredGait??idle;
 const authored=sampleBlenderCombat(key,clock,e,idleFinal);
 let q=authored??(clock.phase==='idle'?idleFinal:sampledAttack(idleFinal,attackKeys(profile,key,clock,e,time),clock,e,profile));
 if(key==='ourico'&&clock.phase==='active'&&clock.move==='lunge'){
  // One complete visually rolling body rotation during the committed charge,
  // not frame-dependent absolute time. Head and paws cannot detach.
  q.rollAngle=TAU*s(0,1,clock.p);
 }
 if(key==='ourico'&&clock.phase==='recovery'&&clock.move==='lunge')q.rollAngle=TAU;
 if(key==='imperatriz'){
  // Stable orbit: use local clock with slow continuous idle spin.
  q.extra.ry+=((Number(time)||0)*.65)%(TAU);
  q.extra.rx+=.05*Math.sin((Number(time)||0)*1.4);
 }
 if(!authored?.fromV3&&!profile.gait.hands&&!profile.gait.float&&!profile.gait.quadruped){
  const armLimit={errante:.64,colosso:.82,golem:.92,fornalha:.84,fundido:.73,magoRachado:.79,magoTreino:.92,xama:1.04,escriba:.92,porcelana:1.02}[key]??1.18;
  for(const k of ['arm_L','arm_R'])q[k].rx=Math.max(-armLimit,Math.min(armLimit,q[k].rx));
 }
 if(key==='artesao')q.explicitFourHands=true;
 if(profile.gait.wing)q.explicitWings=true;
 const hurt=e.hitFlash>0?s(0,.15,e.hitFlash):0;
 if(hurt&&!e.gravityHeld&&!e.darkBladePin){q.torso.rx-=.09*hurt;q.head.rx-=.12*hurt;q.arm_L.rx+=.10*hurt;q.arm_R.rx+=.10*hurt;}
 if(!profile.gait.quadruped&&!authored&&!authoredGait){
  // Elbow/knee follow exact native named joint weights when present. Other
  // nonhuman skeleton groups ignore these controls, retaining their anatomy.
  const handBend=(arm)=>L(-Math.max(0,-arm.rx)*(key==='errante'||key==='fundido'?.16:.26),arm.ry*.08,arm.rz*.07);
  q.forearm_L=handBend(q.arm_L);q.forearm_R=handBend(q.arm_R);
  q.shin_L=L(Math.max(0,-q.leg_L.rx)*.24);q.shin_R=L(Math.max(0,-q.leg_R.rx)*.24);
 }
 q.fromBlenderGait=!!authoredGait&&clock.phase==='idle';q.hierarchical=true;q.motionKey=key;
 return q;
}
