import {clamp,smooth,IMPACT} from './geometry.mjs?v=tempestade70';

// Differential rotation: objects are deformed point-by-point, not spun as sprites.
export function twistState(t){
 const load=smooth(.88,8.42,t);
 const release=1-smooth(IMPACT+.035,IMPACT+1.85,t);
 return {amount:load*release, grip:smooth(4.15,10.55,t)*release};
}
export function warpedPoint(x,y,z,s){
 if(s.amount===0 || (x===0 && z===0))return [x,y,z];
 const r=Math.sqrt(x*x+z*z);
 const influence=1-smooth(8,74,r);
 const inner=1/(1+r*.069);
 const high=clamp(y/7.05);
 const angle=s.amount*influence*(2.45*inner+1.32*high);
 const radius=1-s.grip*influence*(.27+.24*inner);
 const c=Math.cos(angle)*radius, sin=Math.sin(angle)*radius;
 const lift=s.grip*influence*3.15*(r/(r+2.8))*inner*(1-high);
 return [c*x-sin*z,y+lift,sin*x+c*z];
}
export function distortedProjection(project,s){
 return s.amount>.0001?(x,y,z)=>project(...warpedPoint(x,y,z,s)):project;
}
