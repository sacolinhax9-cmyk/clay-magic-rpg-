import {ellipsoid,discRing,crystal,tri} from './gl.js?v=vale-vivo2-fix1';
import {mat,matTRS,TAU,clamp} from './math.js';
const white=[1,1,1],dark=[.035,.014,.085],sat=x=>clamp(x,0,1);
function ribbon(b){
 const v=(i,h)=>{
  const t=i/42,a=3.85*t,w=.27*Math.sin(Math.PI*t)**.7*t;
  return [(1-w*h)*Math.sin(a),.31*(t-.5)+w*h*.74,(1-w*h)*Math.cos(a)];
 };
 for(let j=0;j<42;j++){
  tri(b,v(j,0),v(j+1,0),v(j,1),white);tri(b,v(j+1,0),v(j+1,1),v(j,1),white);
 }
}
export function skillEffects(e,m,mesh,renderer,H){
 const {t,wind,kind,events,skill:{color}}=m;
 const dt=t-wind,y=e.hopY||0;
 const draw=(g,M,c,a,glow=.46)=>{if(a<=.01)return;M[13]+=H(M[12],M[14]);renderer.draw(g,M,{tint:c,tintAmt:1,alpha:Math.min(1,a),glow})};
 const arc=mesh('ribbon',ribbon);
 const gem=mesh('gem',b=>crystal(b,0,0,0,1,white));
 const ball=mesh('sphere',b=>ellipsoid(b,0,0,0,1,1,1,white,0,12,8));
 const halo=mesh('halo',b=>discRing(b,.959,1,white,56));
 const ring=(x,h,z,r,a,tilt,p,c,fade)=>draw(halo,matTRS(x,h,z,tilt,a,p,r,r,r),c,fade);
 const energy=(x,h,z,r,fade)=>{
  draw(ball,mat(x,h,z,0,r,r,r),color,.42*fade);
  draw(ball,mat(x,h,z,0,r*.62),white,fade);
 };
 const swirl=(x,h,z,r,a,p,b,alpha)=>{
  draw(arc,matTRS(x,h,z,p,a,b,r,r,r),color,alpha);
  draw(arc,matTRS(x,h+.04,z,p,a-.09,b,r*.96,r*.8,r*.96),white,alpha*.76);
 };
 const ending=Math.max(...events.map(q=>q.at)),charge=sat(t/wind),fade=sat((ending+.3-t)/.32);
 if(!fade)return;
 // Caster motion and the ground marks share the same locked attack frame.
 if(['ram','scythe','quill','shuttle','snap','furnaceJet'].includes(kind)){
  const jet=kind==='furnaceJet',bite=kind==='snap',ink=kind==='quill';
  for(const [i,q] of events.entries()){
   const age=t-q.at,sign=i%2?-1:1;
   const u=sat((age+.23)/.45),power=Math.sin(Math.PI*u);
   if(power<.01)continue;
   const a=q.angle,s=Math.sin(a),c=Math.cos(a);
   if(jet){
    const l=q.half*(.38+.62*sat(2*u)),r=.55*power;
    const x=q.x+s*(l-q.half),z=q.z+c*(l-q.half);
    draw(ball,matTRS(x,1.07,z,.075,a,0,r,r,l),color,power);
    draw(ball,matTRS(x,1.07,z,.075,a,0,r*.48,r*.48,l*1.02),white,power);
    for(let j=0;j<4;j++){
     const d=((j*.25+2*u)%1)*2*l-q.half;
     ring(q.x+d*s,1-d*.075,q.z+d*c,r*1.37,a,1.57,0,color,power);
    }
   }else if(bite){
    const r=q.half?1.78:2.12*(1-u)+.36;
    swirl(q.x,1.18,q.z,r,a+sign*(u*3.6-.5),.73,sign*.64,power);
   }else{
    if(q.half){
     const d=(2*u-1)*q.half*(ink?sign:1);
     draw(gem,matTRS(q.x+s*d,1.42-.85*u,q.z+c*d,1.57,a,0,.18,power*.82,.17),white,power);
    }
    const sweep=kind==='scythe'?1.94:kind==='shuttle'?1.26:1.59;
    swirl(e.x,y+1.46,e.z,sweep+power,m.angle-2+sign*(u-.5)*4,ink?.86:.24,.41*sign,power);
   }
  }
 }
 if(['avalanche','hail','bloom','vault'].includes(kind)){
  const frost=kind==='hail',seed=kind==='bloom',vault=kind==='vault';
  for(const [i,q] of events.entries()){
   const age=t-q.at,u=sat(1+age/(vault?.68:.54));
   if(age>.1||!u)continue;
   const a=i*2.4+t*3,r=seed?1.85*(1-u):0;
   const x=q.x+r*Math.sin(a),z=q.z+r*Math.cos(a),h=.08+(vault?4.8:frost?5.1:3.76)*(1-u*u);
   if(seed){
    energy(x,h,z,.34,u*2);ring(x,h,z,.52,a,.76,.28,white,u);
   }else{
    const size=(vault?.73:frost?.26:.59)*sat(u*4);
    draw(gem,matTRS(x,h,z,frost?3.14:vault?0:u*4,a,frost?.08:vault?.1:2*u,size,frost?size*2:size,size),color,sat(u*4));
    ring(x,h+.5,z,size*1.15,a,.1,.14,white,u);
   }
  }
 }
 if(kind==='zenith'||kind==='wheel'){
  const sun=kind==='zenith',q=events[1],r=(.25+.83*charge)*fade;
  const h=sun?4.1:y+1.45,x=sun?q.x:e.x,z=sun?q.z:e.z;
  if(sun)draw(ball,mat(x,h,z,0,r),dark,charge*fade,.02);
  for(let i=0;i<3;i++)swirl(x,h,z,r*(1.14+.41*i),t*6+i*2,(sun?.31:1.23)+.21*i,.2,charge*fade);
  const pulse=sat(1-Math.abs(q.at-t)*5);
  if(pulse)draw(ball,mat(q.x,h*.5,q.z,0,.73*pulse,h*.67,.73*pulse),white,.85*pulse);
 }
 const magic=['eclipse','crown','collapse','orbit','waltz','pollen'].includes(kind);
 if(magic){
  const size=(1.25+.45*Math.cos(5*t))*charge;
  const alpha=charge*fade;
  for(let i=0;i<2;i++)swirl(e.x,y+1.7,e.z,1.07+size,t*6+i*Math.PI,i?.4:-.4,.13,alpha*.85);
 }
 if(kind==='eclipse'||kind==='collapse'){
  const r=(.15+sat((t-.2)/.68))*(kind==='collapse'?1.04:.84)*fade;
  const h=kind==='collapse'?1.9:2.3,{x,z}=m.target;
  draw(ball,mat(x,h,z,0,r),dark,charge,.02);
  for(let i=0;i<3;i++)ring(x,h,z,r*(1.17+i*.28),t*3+i*2,.7+i*.67,.3,i===0?white:color,charge*fade);
  for(let i=0;i<14;i++){
   const a=TAU*i/14+t*3.45,rr=r*(1.6+1.83*((i*.281+t*-.76+4)%1));
   energy(x+Math.sin(a)*rr,h+Math.sin(a*3)*rr*.4,z+Math.cos(a)*rr,.055+i%3*.027,charge*fade);
  }
 }
 if(kind==='crown'||kind==='pollen'||kind==='needles'){
  for(const [i,q] of events.entries()){
   const a=TAU*i/events.length+t*2.7,age=t-q.at;
   const u=sat(1+age/(kind==='pollen'?.63:.42)),v=u*u;
   const x=(e.x+Math.sin(a)*1.64)*(1-v)+q.x*v,z=(e.z+Math.cos(a)*1.64)*(1-v)+q.z*v;
   const h=(2.86+Math.cos(a*2)*.38)*(1-v)+Math.sin(u*Math.PI)*(kind==='pollen'?2.38:1.07)+.12;
   if(age>.11)continue;
   if(kind==='pollen'){
    energy(x,h,z,.26+.09*Math.sin(3*a),charge*1.8);
    ring(x,h,z,.4,a,.7,.34,white,charge);
   }else{
    draw(gem,matTRS(x,h,z,.42*(1-v),a,.28*(1-v),.15,.53,.15),color,charge*1.7);
    draw(gem,mat(x,h,z,0,.055,.68,.055),white,charge);
   }
  }
 }
 if(kind==='lance'||kind==='hook'||kind==='triple'){
  for(const [i,q] of events.entries()){
   const age=t-q.at,u=sat((age+.17)/.36),sign=i%2?-1:1;
   if(age<-.17||age>.19)continue;
   swirl(e.x,y+1.45,e.z,2.49,m.angle-2.51+sign*(u-.5)*4.3,kind==='hook'&&!i?1.1:.21,sign*.45,Math.sin(Math.PI*u));
   if(kind==='lance'){
    for(let k=0;k<8;k++){
     const a=TAU*k/8;
     draw(gem,matTRS(e.x+Math.cos(m.angle)*Math.sin(a)*.82,1.64+Math.cos(a)*.83,e.z-Math.sin(m.angle)*Math.sin(a)*.82,(i?1:-1)*1.57,m.angle,0,.048,.77+.75*(k%3),.04),k%2?color:white,.84*Math.sin(u*Math.PI));
    }
   }
  }
 }
 if(kind==='orbit'||kind==='waltz'){
  for(let i=0;i<8;i++){
   const a=i*TAU/8+t*6.5,r=1.2+2.28*sat((t-.44)/.4)*sat((ending-t)/.18);
   const x=e.x+Math.sin(a)*r,z=e.z+Math.cos(a)*r,h=1.25+Math.sin(2*a+t)*.57;
   energy(x,h,z,.153,charge*fade);
   if(i%2===0)swirl(e.x,h,e.z,r,a-3.85,0,.1,.82*charge*fade);
  }
 }
 if(kind==='fall'||kind==='maul'||kind==='triple'||kind==='hook'){
  if(dt<.1)for(let i=0;i<7;i++){
   const a=i*TAU/7,r=(1.7-charge*.62);
   draw(gem,matTRS(e.x+r*Math.sin(a),y+charge*.9,e.z+r*Math.cos(a),.68,a,.7,.14,.18,.14),color,charge);
  }
  const q=kind==='triple'?events.at(-1):events[0],age=t-q.at;
  if(age>=0&&age<.56){
   const u=age/.56;
   for(let i=0;i<19;i++){
    const a=TAU*i/19,r=(1+u*2.1)*(.8+.21*(i%3)),h=.16+4*u*(1-u)*(.57+.81*(i%4));
    draw(gem,matTRS(q.x+r*Math.sin(a),h,q.z+r*Math.cos(a),u*7,a,u*6,.14,.16+i%3*.05,.13),i%3?color:white,sat((1-u)*3),.14);
   }
   ring(q.x,.3,q.z,1+3.6*Math.sqrt(u),0,0,0,white,1-u);
  }
 }
}
