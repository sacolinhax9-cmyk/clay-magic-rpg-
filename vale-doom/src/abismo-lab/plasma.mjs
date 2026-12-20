import {TAU,turn,norm,add,mul,sub,cross,dot,ease,seed,clamp} from './gravity.mjs?v=foco108';
import {WIND} from './airflow.mjs?v=cauda';
const basis=wind=>{const u=norm(cross(wind,[0,1,0]));return [u,norm(cross(wind,u))];};
export function plasmaState(age){
 return {density:ease(.015,.87,age),pulse:ease(0,.07,age)*(1-ease(.15,.62,age))};
}
// Upstream gas forms a detached bow; downstream gas expands into a wake.
export function shockPoint(c,r,z,a,t,omega,wind=WIND){
 const [U,V]=basis(wind);
 const rad=Math.sin(z*(Math.PI*.49))*r*(1.025+.082*z);
 const nose=r*(-1.29+1.19*z*z);
 const ripple=1+.022*z*Math.sin(a*6-t*7.4)+.016*z*Math.cos(a*11+t*4.1);
 const spin=cross(omega,add(mul(U,Math.cos(a)),mul(V,Math.sin(a))));
 return add(c,add(mul(wind,nose),add(mul(U,rad*ripple*Math.cos(a)),add(mul(V,rad*ripple*Math.sin(a)),mul(spin,z*z*r*.047)))));
}
// A thin, translucent shear surface joins the detached bow to the first metres
// of its wake. Sections have an actual depth and remain closed from every view.
export function wakeSheathPoint(c,r,u,a,t,omega,wind=WIND){
 const [U,V]=basis(wind);
 const start=shockPoint(c,r,1,a,t,omega,wind);
 const radial=add(mul(U,Math.cos(a)),mul(V,Math.sin(a)));
 const pinching=.29*Math.sin(u*Math.PI*.86), spread=.17*u*u;
 const folds=.043*u*Math.sin(4*a-5.2*u+t*4.8)+.028*u*Math.cos(7*a+6*u-t*3.1);
 const drift=mul(cross(omega,radial),r*.21*(1-Math.exp(-2.5*u)));
 return add(start,add(mul(wind,r*(.68*u+2.12*u*u)),add(mul(radial,r*(spread+folds-pinching)),drift)));
}
export function gasParcel(c,r,a,life,t,omega,wind=WIND){
 const [U,V]=basis(wind);
 if(life<=.34)return shockPoint(c,r,Math.sqrt(Math.max(0,life/.34)),a,t-life,omega,wind);
 const q=(life-.34)/.66;
 const back=shockPoint(c,r,1,a,t-life,omega,wind);
 const radial=add(mul(U,Math.cos(a)),mul(V,Math.sin(a)));
 const drag=mul(cross(omega,radial),q*.68);
 return add(back,add(mul(wind,r*(.32*q+2.12*q*q)),add(mul(radial,r*(.10*q+.078*Math.sin(q*6+t*3+a*3)*q)),add(drag,[0,.49*q*q,0]))));
}
// Let foreground parcels wrap a still-readable silhouette in end-on views.
export function wakeCoreTransmission(p,core,r,footprint,alignment){
 const near=core[2]-p[2];
 if(near<=0||core[2]<2||r<=0)return 1;
 const screenR=core[3]*r;
 const distance=Math.hypot(p[0]-core[0],p[1]-core[1])/Math.max(.01,screenR);
 const edge=clamp(footprint/Math.max(.01,screenR)*.30,0,.32);
 return 1-.37*ease(.67,.98,alignment)*ease(.06*r,.92*r,near)*
   (1-ease(.38+edge,.91+edge,distance));
}
export const gasFragment=`
precision mediump float;
uniform float uTime;
uniform vec2 size;
float hash(vec2 p){p=fract(p*vec2(.1031,.11369));p+=dot(p,p.yx+19.19);return fract((p.x+p.y)*p.x);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);}
void main(){
 vec2 st=gl_FragCoord.xy/size;
 float slot=floor(st.x*6.);vec2 q=vec2(fract(st.x*6.)*2.-1.,2.*st.y-1.);
 float t=uTime*.8+slot*.53;
 // Negative y is downstream in Canvas after the atlas is drawn in the direction of travel.
 float fraction=clamp((1.-q.y)*.5,0.,1.);
 float roll=(n2(vec2(q.y*4.1+t*.52,slot*6.4))-.5)*.34;
 vec2 f=vec2(q.x-roll,q.y);
 float flow=n2(f*vec2(4.6,2.2)+vec2(slot*5.,-t*1.7))*.60+
            n2(f*vec2(12.2,6.8)+vec2(slot*3.-t*.22,t*3.))*.27+
            n2(f*vec2(22.1,10.7)+vec2(t*.13,-t*2.))*.13;
 float edge=max(0.,1.-dot(f*vec2(1.02,.99),f*vec2(1.02,.99)));
 float envelope=smoothstep(.02,.40,edge);
 float layer=envelope*(.40+.60*smoothstep(.17,.77,flow+edge*.31));
 float warm=smoothstep(.36,.86,edge*.63+flow*.45);
 vec3 amber=mix(vec3(1.,.49,.28),vec3(1.,.94,.79),warm);
 vec3 trace=mix(vec3(.42,.37,.62),vec3(.78,.73,.93),smoothstep(.34,.88,edge*.57+flow*.55));
 gl_FragColor=vec4(mix(amber,trace,step(2.5,slot)),layer*(.21+.21*edge)*(.88+.12*fraction));
}
`;

// A gas packet only reads the body's rotation at birth. After release it lives in world space.
export function createGasWake(){
 let records=[],carry=0,seq=0;
 return {
  reset(){ records=[]; carry=seq=0; },
  get records(){return records;},
  step(s,r,dt,amount){
   const wind=s.wind??WIND,[U,V]=basis(wind);
   records=records.filter(p=>s.t-p.born<p.life);
   carry+=dt*92*amount;
   const n=Math.floor(carry);carry-=n;
   // Bound the simulation independently of the render rate.
   for(let j=0;j<n&&records.length<235;j++){
    const i=seq++,layer=i%3,phi=i*2.399963, per=Math.sqrt(1-(layer===0?.31:layer===1?.58:.76)**2);
    const f=layer===0?.31:layer===1?.58:.76;
    let shell=turn(s.rot,[(per*Math.cos(phi)),f,per*Math.sin(phi)]);
    const forward=dot(shell,wind);
    const tangent=norm(sub(shell,mul(wind,forward)));
    // Feed the wake from the shoulder of the bow, not from a point behind the rock.
    const az=Math.atan2(dot(tangent,V),dot(tangent,U));
    const front=.51+layer*.12+seed(i+71)*.095;
    const start=shockPoint(s.center,r,front,az,s.t,s.omega,wind);
    const spin=mul(cross(s.omega,mul(shell,r)),.54);
    const h=s.flightHeat??0;
    const w=2.18+seed(i+67)*.44+(layer===2?.18:0)-.40*h;
    records.push({i,layer,born:s.t,life:w,r,start,spin,tangent,wind,roll:cross(wind,tangent),speed:r*(3.43+.66*seed(i+732)+(layer===0?.55:0)+.37*h),phase:seed(i+14)*TAU});
   }
  }
 };
}
export function loftGas(p,age){
 const f=clamp(age/p.life),drag=(1-Math.exp(-3.4*age))/3.4;
 const travelled=p.speed*(age-.115*(1-Math.exp(-7.2*age)));
 // A compressed shear layer narrows behind the shoulders first, then gradually fans out.
 const pinch=-p.r*(p.layer===0?.40:p.layer===1?.27:.18)*ease(.09,.77,age)*(1-.54*ease(1.3,2.5,age));
 const vortex=p.r*(.095+.33*f)*ease(0,.42,f);
 const angle=p.phase+age*(p.layer===0?3.2:p.layer===1?4.3:5.6);
 const roll=vortex*Math.sin(angle);
 const breadth=pinch+vortex*(.45+.57*Math.cos(angle))+.55*p.r*f*f;
 return add(p.start,add(mul(p.wind??WIND,travelled),add(mul(p.spin,drag),add(mul(p.tangent,breadth),add(mul(p.roll,roll),[0,p.r*.24*f*f,0])))));
}
