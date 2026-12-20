import {TAU,clamp,smooth,IMPACT,END} from './geometry.mjs';
export const OPEN=2.56, INTRO=2.81, SKIP=1.86, OFFSET=INTRO-SKIP;
export const BLAST_AT=IMPACT+OFFSET;
const PRE_RATE=SKIP/INTRO, TIME_AT_OPEN=OPEN*PRE_RATE;
export const SCENE_STEP=(IMPACT-TIME_AT_OPEN)/(BLAST_AT-OPEN);
export const SEQUENCE_END=BLAST_AT+(END-IMPACT)/SCENE_STEP;
const mix=(a,b,u)=>a+(b-a)*u;
const pulse=(a,b,c,x)=>smooth(a,b,x)*(1-smooth(b,c,x));
export function sequence(clock){
 // The introduction is its own shot. Once the black hole opens, physics,
 // the ribbons and all main gestures stay on one affine scene clock.
 const t=clock<OPEN?PRE_RATE*clock:clock===BLAST_AT?IMPACT:IMPACT+(clock-BLAST_AT)*SCENE_STEP;
 const lift=smooth(.16,2.26,clock), night=clock<OPEN?0:.72+.28*smooth(OPEN,OPEN+.095,clock);
 const age=clock-BLAST_AT, squeeze=smooth(-1.60,-.18,age), close=smooth(-.064,0,age);
 const star=(clock<OPEN?1:0)*smooth(.03,.20,clock);
 const open=clock<OPEN?0:.42+.58*smooth(OPEN,OPEN+.115,clock);
 const overshoot=pulse(OPEN+.066,OPEN+.176,OPEN+.55,clock);
 const impulse=pulse(OPEN-.018,OPEN+.098,OPEN+.54,clock);
 return {t,intro:clock<INTRO,lift,night,impulse,age,star,open,overshoot,squeeze,
  scale:open*(1+.36*overshoot)*(1-.963*squeeze)*(1-close),
  line:pulse(-.145,-.088,.018,age), radius:1-.975*squeeze,
  skyRed:night*(1-.39*smooth(.72,3.7,age)),height:mix(1.82,7.05,lift),
  stage:clock<.20?'Conjuração':clock<OPEN-.20?'Estrela subindo':clock<OPEN?'Corte branco':'Abertura do DOOM'};
}
export function cameraBeat(q,enabled){
 if(!enabled)return {yaw:0,pitch:0,roll:0,dolly:0};
 const inHit=q.impulse, out=q.age>0?(1-Math.exp(-q.age*52))*Math.exp(-q.age*4.3):0;
 const recoil=smooth(.19,.64,q.age)*(1-smooth(.70,1.54,q.age));
 return {yaw:inHit*.066+Math.sin(q.age*48)*out*.062,
  pitch:-inHit*.105+out*.072, roll:-inHit*.18+out*.105,
  dolly:inHit*3.8-out*2.8+recoil*2.45};
}
// Stretch along the horizon vector, thin across it. Starts only when
// real world-space distance to the singularity is less than 7 units.
export function tidal(x,y,z,t){
 const d=Math.hypot(x,y-7.05,z), u=(1-smooth(.42,7.0,d))*smooth(1.73,2.12,t);
 return {u,pull:u*u*.69,stretch:1+u*4.9,thin:1-.86*u,alpha:1};
}
export function scattering(id,age,x=0,y=7.05,z=0,size=1){
 const a=(id*.61803398875%1)*TAU, weight=.86+((id*17)%13)/27;
 const speed=(11+((id*23)%31)*.53)*weight/Math.sqrt(Math.max(.48,size));
 const vy=1.9+(id*7%19)*.38, gravity=14.6;
 const flight=(vy+Math.sqrt(vy*vy+2*gravity*Math.max(0,y-.08)))/gravity;
 const air=clamp(age,0,flight), settle=Math.max(0,age-flight);
 const travel=speed*(air+.34*(1-Math.exp(-settle*2.8)));
 return {x:x+Math.cos(a)*travel,y:Math.max(.08,y+vy*air-.5*gravity*air*air),z:z+Math.sin(a)*travel,
   flight,travel,spin:air*(2.6+(id%9)*.39)+.42*(1-Math.exp(-settle*3)),
   alpha:smooth(0,.055,age)};
}
