export const TAU=2*Math.PI, clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
export const smooth=(a,b,x)=>{const u=clamp((x-a)/(b-a));return u*u*(3-2*u)};
export function camera(w,h,yaw,pitch,distance,roll=0,rig=null){
 const side=rig?.side??0;
 const pos=[Math.sin(yaw)*distance+Math.cos(yaw)*side,4.1+Math.sin(pitch)*distance,Math.cos(yaw)*distance-Math.sin(yaw)*side];
 const frame=rig?.aimSide??0;
 const aim=[Math.cos(yaw)*frame,rig?.aimY??4.9,-Math.sin(yaw)*frame], norm=v=>{const l=Math.hypot(...v);return v.map(x=>x/l)};
 const f=norm(aim.map((v,i)=>v-pos[i])), r=norm([-f[2],0,f[0]]);
 const u=[r[1]*f[2]-r[2]*f[1],r[2]*f[0]-r[0]*f[2],r[0]*f[1]-r[1]*f[0]];
 const scale=Math.min(h*.84,w*.98)*(rig?.focal??1),dot=(v,s)=>v[0]*s[0]+v[1]*s[1]+v[2]*s[2];
 return (x,y,z)=>{const d=[x-pos[0],y-pos[1],z-pos[2]],dep=dot(d,f),s=scale/Math.max(.65,dep);
 const X=dot(d,r)*s,Y=-dot(d,u)*s,C=Math.cos(roll),S=Math.sin(roll);
 return [w*.5+X*C-Y*S,h*.47+X*S+Y*C,dep,s]};
}
export const IMPACT=10.82, END=14.6;
export function effect(t){
 const charge=smooth(.12,1.23,t), open=smooth(1.08,1.91,t);
 const crush=smooth(IMPACT-1.31,IMPACT-.01,t), snap=smooth(IMPACT-.075,IMPACT,t);
 const blast=smooth(IMPACT,IMPACT+.12,t)*(1-smooth(IMPACT+.12,IMPACT+.74,t));
 return {charge,open,crush,blast, age:Math.max(0,t-IMPACT),
  force:smooth(.28,2.23,t)*(1-smooth(IMPACT,IMPACT+1.02,t)),
  size:open*(1-.76*crush)*(1-snap)*(1+Math.sin(t*24)*.023*(1-crush)),
  fins:smooth(1.34,2.03,t)*(1-smooth(IMPACT-.76,IMPACT-.06,t)),
  stage:t<1.08?'Carga':t<2.05?'Abertura':t<5.30?'Sucção':t<IMPACT-1.31?'Ruptura em cadeia':t<IMPACT?'Colapso':t<IMPACT+1.09?'Onda de choque':t<END?'Poeira baixando':'Pronto'};
}
// The shock starts at each object's current pose, not at the centre of the flash.
export function launchDebris({x,y,z}, age, direction, speed, kick, floor=.12){
 const gravity=13.4, rise=Math.max(0,y-floor);
 const hit=(kick+Math.sqrt(kick*kick+2*gravity*rise))/gravity;
 const air=Math.min(Math.max(0,age),hit), settle=Math.max(0,age-hit);
 const travel=speed*(air+.254*(1-Math.exp(-air*8.9))+.21*(1-Math.exp(-settle*3.7)));
 const bounce=.29*Math.abs(kick-gravity*hit)*settle*Math.exp(-settle*8);
 return {x:x+Math.cos(direction)*travel,z:z+Math.sin(direction)*travel,
  y:Math.max(floor,y+kick*air-.5*gravity*air*air)+bounce,air,settle};
}
export function structure(v,t){
 const d=Math.hypot(v.x,v.z), a=Math.atan2(v.z,v.x);
 const near=d<=21, start=2.22+Math.min(4.6,d*.33)+(v.id%4)*.23;
 const sway=near?smooth(1.28,start,t)*(1-smooth(IMPACT-.52,IMPACT+.24,t))*.24*Math.sin(t*16+v.id*1.27):0;
 const peel=near?smooth(start,start+.86,t):0;
 const wall=near?smooth(start+.29,start+1.33,t):0;
 return {sway,peel,wall,a,start,near,collapse:near?smooth(start+1.02,start+2.57,t):0};
}
export function panel(v,i,t){
 const state=structure(v,t);
 const start=state.start+i*.11, age=t-start;
 const u=clamp(age/(IMPACT-start)), lift=smooth(0,.42,u), draw=smooth(.06,1,u);
 const a=state.a+i*.23+3.6*u*u+1.2*u;
 const r=Math.hypot(v.x,v.z)*(1-(.60+i*.058)*draw);
 const y=v.h+(7.08-v.h)*lift*(.62+.38*draw);
 const born=state.near?smooth(0,.23,age):0;
 if(t<=IMPACT)return {x:r*Math.cos(a),y,z:r*Math.sin(a),spin:u*9+i,alpha:born};
 const q=t-IMPACT, dir=a+Math.sin(v.id*1.71+i)*.58, speed=6.1+(i%3)*1.65;
 const p=launchDebris({x:r*Math.cos(a),y,z:r*Math.sin(a)},q,dir,speed,1.3+i*.58);
 return {...p,spin:u*9+i+p.air*(3+i*.23)+.35*(1-Math.exp(-p.settle*4)),alpha:born};
}
export function ribbon(i,t,v,edge=0,e=effect(t)){
 const winding=t*(.47+i*.031)+e.crush*(2.8+i*.08);
 const a=v*(3.0+i*.145)+i*1.61+winding, r=(3.5+i*.86)*(.52+v*.91)*(1-.77*e.crush+.79*e.blast);
 const x=Math.cos(a)*r,z=Math.sin(a)*r;
 const span=Math.pow(Math.sin(v*Math.PI),.65)*(.19+i*.055);
 return [x+edge*span*Math.cos(a),7.05+Math.sin(a*.97+i)*r*.48+z*.24+(v-.5)*1.12+edge*span*.8,z+edge*span*Math.sin(a)];
}
export function fragment(d,t){
 const age=t-d.delay,p=clamp(age/d.life),a=d.angle+3.75*p*p+1.1*p;
 const r=d.radius*(1-.97*p*p), y=d.y+(7.05-d.y)*smooth(0,1,p);
 return {x:Math.cos(a)*r,y,z:Math.sin(a)*r,p,alpha:smooth(0,.12,p)*(1-smooth(.92,1,p)),angle:a+age*d.spin};
}
