import {add,sub,mul,turn,quat,qmul,seed,ease,clamp,norm,TAU,len,terraY,mix} from './gravity.mjs?v=foco108';

const radius=5.7, TIP_AXIS=norm([-.45,.29,-.83]);

// A continuous release with lateral momentum first; gravity steepens the arc.
export function flightOffset(u){
 const h=1+.35*u;
 return [4.8*u*u/h,-u*u*(3.72+.57*u),-u*u*(1.28+.24*u)];
}
export function flightVelocity(u){
 const h=1+.35*u;
 return [4.8*u*(2+.35*u)/(h*h),-u*(7.44+1.71*u),-u*(2.56+.72*u)];
}
export function flightFraming(from,body,hit,progress){
 const catchUp=ease(0,.56,progress), landing=ease(.50,1,progress);
 const follow=[body[0]*.74,body[1]+1.30,body[2]*.74];
 return from.map((v,i)=>mix(mix(v,follow[i],catchUp),i===1?hit[1]+4.4:hit[i],landing));
}
export function rimAt(a,heading){
 const f=heading===undefined?0:Math.cos(a-heading);
 return radius*(1+.061*Math.sin(a*3+.2)+.027*Math.cos(a*7)+.23*f*f+.16*f);
}
export function rimY(a,heading){
 const f=heading===undefined?0:Math.cos(a-heading);
 return .40+.11*Math.sin(a*5+.8)+.07*Math.cos(a*3)+.28*Math.max(0,f)**3;
}
export function craterY(x,z,point,depth=1,heading){
 const dx=x-point[0],dz=z-point[2],a=Math.atan2(dz,dx),u=Math.hypot(dx,dz)/rimAt(a,heading);
 return terraY(x,z)+depth*bowlAt(u,a,heading);
}
export function bowlAt(u,a,heading){
 const f=heading===undefined?0:Math.max(0,Math.cos(a-heading));
 const gouge=.56*f**6*ease(.12,.43,u)*(1-ease(.62,1,u));
 return -2.12*(1-ease(.22,.97,u))-gouge+rimY(a,heading)*ease(.67,1,u)*(1-ease(1,1.28,u));
}
// A single downward jolt, then a short rebound that settles the framing.
export function cameraKick(age,reduced=false){
 if(reduced||age<0||age>=.46)return [0,0];
 const envelope=Math.exp(-12*age)*(1-ease(.24,.46,age));
 return [.011*envelope*Math.cos(age*50),.038*envelope*Math.cos(age*29)];
}
// Sweep the rendered rock vertices against the intact arena, not a sphere or a timed cue.
export function createDrop(s,meshes){
 const {center,rot,omega}=s,rate=len(omega);
 const nodes=s.locked.map(o=>({o,pts:meshes[o.i].pts.map(v=>add(o.local,turn(o.localPose,v)))}));
 const position=u=>add(center,flightOffset(u));
 const tip=u=>quat(TIP_AXIS,.57*u*u);
 function rotation(u){return qmul(tip(u),rate?qmul(quat(omega,rate*u),rot):rot);}
 function spin(u){return add(turn(tip(u),omega),mul(TIP_AXIS,1.14*u));}
 function clearance(u){
  const c=position(u),q=rotation(u);
  let y=Infinity,point;
  for(const node of nodes)for(const v of node.pts){
   const p=add(c,turn(q,v)), h=p[1]-terraY(p[0],p[2]);
   if(h<y){y=h;point=p;}
  }
  return {y,point};
 }
 // Before this conservative bound no vertex can reach the ground. Sweep
 // just the final fraction of the trajectory to preserve first-contact ordering.
 const extent=Math.max(...nodes.flatMap(({pts})=>pts.map(len)));
 let a=0;
 while(a<4&&position(a+.02)[1]-extent>1.1)a+=.02;
 let b=a+.01;
 while(clearance(b).y>0 && b<4){a=b;b+=.01;}
 if(clearance(b).y>0)throw Error('A queda precisa alcançar o terreno');
 for(let i=0;i<22;i++){
  const m=(a+b)*.5;if(clearance(m).y<=0)b=m;else a=m;
 }
 const contact=clearance(b).point;
 const hit=[contact[0],terraY(contact[0],contact[2]),contact[2]];
 function sample(t,includeProps=true){
  const u=clamp(t,0,b),c=position(u),q=rotation(u);
  return {center:c,rot:q,omega:spin(u),velocity:flightVelocity(u),props:includeProps?nodes.map(({o})=>({...o,p:add(c,turn(q,o.local)),pose:qmul(q,o.localPose)})):null};
 }
 return {duration:b,hit,sample,clearance};
}

export function createImpact(drop) {
 const {hit,duration}=drop,frame=drop.sample(duration);
 const heading=Math.atan2(frame.velocity[2],frame.velocity[0]);
 const chips=frame.props.map((o,i)=>{
  const d=sub(o.p,hit),angle=Math.atan2(d[2],d[0])+(seed(i+52)-.5)*.43;
  const power=8+9*seed(i+898),v=[Math.cos(angle)*power+frame.velocity[0]*.16,5+8*seed(i+319)+d[1]*.7,Math.sin(angle)*power+frame.velocity[2]*.16];
  return {...o,p:[...o.p],v,w:norm([seed(i+892)-.5,.43,seed(i+543)-.5]),spin:1.1+3.3*seed(i+89),rest:false};
 });
 function step(dt){
  for(const o of chips){
   if(o.rest)continue;
   o.v=mul(add(o.v,[0,-20*dt,0]),Math.exp(-dt*.34));o.p=add(o.p,mul(o.v,dt));
   o.pose=qmul(quat(o.w,o.spin*dt),o.pose);
   const floor=craterY(o.p[0],o.p[2],hit,1,heading)+.58*o.radius;
   if(o.p[1]<=floor&&o.v[1]<0){
    o.p[1]=floor;o.v=[o.v[0]*.61,-o.v[1]*.33,o.v[2]*.61];o.spin*=.62;
    if(len(o.v)<1.3){o.rest=true;o.v=[0,0,0];}
   }
  }
 }
 return {hit,heading,chips,step};
}

export const makeRockMeshes=props=>props.map(o=>{
 const thin=o.kind==='wood'?.50:o.kind==='pillar'?.69:.88, wide=o.kind==='wood'?1.35:1;
 const height=o.kind==='pillar'?1.49:o.kind==='wood'?.58:1;
 const n=o.kind==='pillar'?5:6, pts=[],faces=[];
 for(let j=0;j<3;j++)for(let i=0;i<n;i++){
  const a=i/n*TAU+j*.09, r=[.67,1,.68][j]*(.85+.26*seed(i*17+o.i*29+j*38));
  pts.push([o.radius*r*Math.cos(a)*wide,o.radius*height*([-.62,-.09,.65][j]+.18*(seed(i+o.i*6+j*11)-.5)),o.radius*r*Math.sin(a)*thin]);
 }
 for(let j=0;j<2;j++)for(let i=0;i<n;i++){
  const a=j*n+i,b=j*n+(i+1)%n,c=b+n,d=a+n;
  faces.push([a,b,d],[b,c,d]);
 }
 for(let j=1;j<n-1;j++)faces.push([0,j+1,j],[2*n,2*n+j,2*n+j+1]);
 return {pts,faces};
});
