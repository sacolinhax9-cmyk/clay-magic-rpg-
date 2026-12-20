import {TAU,IMPACT,clamp,smooth} from './geometry.mjs?v=tempestade70';
const pulse=(a,b,c,t)=>smooth(a,b,t)*(1-smooth(b,c,t));
const fract=x=>x-Math.floor(x);
export function stormState(t){
 const age=t-IMPACT;
 const pull=smooth(.48,7.36,t)*(1-smooth(10.35,IMPACT,t));
 const gust=pull*(.66+.34*Math.pow(.5+.5*Math.sin(t*8.1),2));
 const kick=pulse(IMPACT,IMPACT+.073,IMPACT+.74,t);
 const dust=smooth(IMPACT+.03,IMPACT+.63,t)*(1-smooth(IMPACT+1.65,IMPACT+3.65,t));
 const ruin=smooth(3.0,10.56,t);
 return {age,pull,gust,kick,dust,ruin,drain:smooth(3.65,9.9,t)};
}
// Footprint of the shock as it travels across the floor; objects react only
// after the front has reached their world position.
export function shockAtGround(distance,age){
 const t=age-Math.max(0,distance)/22;
 return smooth(-.024,.074,t)*(1-smooth(.13,.57,t))*(1-smooth(29,61,distance));
}
export function cinematic(t,enabled){
 if(!enabled)return {yaw:0,pitch:0,roll:0,dolly:0};
 const e=stormState(t), quiet=1-.86*pulse(10.24,10.57,IMPACT,t);
 const tremor=(.008*e.pull+.021*e.gust+.058*e.kick)*quiet;
 const hit=(e.age>0?1-Math.exp(-e.age*40):0)*Math.exp(-Math.max(0,e.age)*4);
 const ramp=pulse(.40,8.83,IMPACT+.32,t);
 return {yaw:Math.sin(t*26.3)*tremor+Math.sin(t*53.1+.4)*tremor*.21,
  pitch:-ramp*.066+Math.sin(t*35.7+1)*tremor*.56+hit*.084,
  roll:Math.sin(t*31.1)*tremor*.70+Math.sin(t*4.2)*e.gust*.012-hit*.074,
  dolly:-ramp*2.05+hit*.30};
}
export function windPoint(i,t,tail,e){
 const phase=fract((t*.401)*(.66+(i%7)*.083)+i*.618033);
 const u=phase-tail*.22, q=clamp(u);
 const inbound=q*q, start=11+(i%9)*2.05;
 const radius=.8+(start-.8)*(1-inbound), direction=i*2.399+inbound*3.31+t*.23;
 const y=.12+((i%8===0)?2.48:.56)*(1-inbound)+6.92*inbound;
 return [Math.cos(direction)*radius,y,Math.sin(direction)*radius,
  smooth(0,.12,u)*(1-smooth(.87,.99,u))*e.gust];
}
export function fracture(i,t,v){
 const a=i/12*TAU, reach=2.2+(19+i%5*3.6)*smooth(2.07+(i%4)*.49,9.55,t);
 const d=.76+v*reach, direction=a+Math.sin(v*8.6+i)*.082+Math.sin(v*23.5+i*2.1)*.028;
 return [Math.cos(direction)*d,.041,Math.sin(direction)*d];
}
