import {TRAVEL} from './novas.mjs?v=21';
// Monotonic cubic. Stop at extrema, keep the tangent through a moving sample.
const tangent=(a,b)=>a*b<=0?0:2*a*b/(a+b);
export function cubic(a,b,c,d,u){
 const s=c-b;
 return b+u*u*(3-2*u)*s+u*(1-u)*((1-u)*tangent(b-a,s)-u*tangent(s,d-c));
}
export function travelAt(kind,phase,p){
 const rows=TRAVEL[kind];
 if(!rows)return null;
 const v=16*(Math.max(0,Math.min(1,p))+({windup:0,active:1,recovery:2})[phase]);
 const j=Math.min(47,Math.floor(v)),a=rows[Math.max(0,j-1)],d=rows[Math.min(48,j+2)];
 return rows[j].map((b,k)=>cubic(a[k],b,rows[j+1][k],d[k],v-j));
}
