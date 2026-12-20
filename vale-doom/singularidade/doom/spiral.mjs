import {TAU,clamp,smooth} from './geometry.mjs?v=cinema90';

const inclination=[.42,-.58,.86,-.66,.30,1.02];
const pal=['255,184,172','243,140,181','255,215,191'];
const mix=(a,b,u)=>a+(b-a)*u;
const lerp=(a,b,u)=>a.map((x,i)=>mix(x,b[i],u));

export function spiralSegments(P,t,q,reduced=false){
 const strength=q.open*(1-smooth(.15,.96,q.squeeze));
 if(strength<.012||q.age>=0)return [];
 const level=P(0,q.height,0)[2],runs=[],count=reduced?4:6;
 for(let i=0;i<count;i++){
  const tilt=inclination[i], si=Math.sin(tilt),co=Math.cos(tilt);
  const axis=i*1.09, S=Math.sin(axis), C=Math.cos(axis);
  const phase=i*TAU/count+i*.43+(reduced?0:t*(.68+i*.043));
  const steps=48;
  let current=null,previous=null;
  const push=(p,front)=>{
   if(!current||current.front!==front){current={front,i,alpha:strength,nodes:[]};runs.push(current);}
   current.nodes.push(p);
  };
  for(let j=0;j<=steps;j++){
   const u=j/steps, a=phase+u*(4.66+.14*i);
   const r=(10.2+i*.48-u*(7.25+i*.21))*(.80+.20*q.open)*(1-.74*q.squeeze);
   const lx=Math.cos(a)*r,lz=Math.sin(a)*r*co;
   const m=P(lx*C-lz*S,q.height+Math.sin(a)*r*si+1.30*(u-.42),lx*S+lz*C);
   const tip=Math.pow(Math.sin(Math.PI*u),1.35);
   const width=clamp(m[3]*(.035+(.49+.045*(i%4))*tip),.35,32);
   const node=[...m,width,u];
   if(m[2]<1.1){current=null;previous=null;continue;}
   const front=m[2]<level;
   if(previous&&(previous[2]<level)!==front){
    const b=lerp(previous,node,clamp((level-previous[2])/(m[2]-previous[2])));
    push(b,!front);push(b,front);
   }
   push(node,front);previous=node;
  }
 }
 return runs.filter(run=>run.nodes.length>1);
}

// Reuse the local normals for each feather step. Unlike Canvas blur the
// tessellated gradient never allocates a full-frame intermediate surface.
function normalMap(nodes){
 return nodes.map(([x,y,,,width],i)=>{
  const p=nodes[Math.max(0,i-2)],n=nodes[Math.min(nodes.length-1,i+2)];
  const dx=n[0]-p[0],dy=n[1]-p[1], mag=Math.hypot(dx,dy)||1;
  return [x,y,-dy*width/mag,dx*width/mag];
 });
}
function contour(g,basis,spread,offset){
 g.beginPath();
 for(let i=0;i<basis.length;i++){
  const [x,y,dx,dy]=basis[i], w=offset-spread;
  if(i)g.lineTo(x+dx*w,y+dy*w);else g.moveTo(x+dx*w,y+dy*w);
 }
 for(let i=basis.length-1;i>=0;i--){
  const [x,y,dx,dy]=basis[i], w=offset+spread;
  g.lineTo(x+dx*w,y+dy*w);
 }
 g.closePath();
}
export const feather=[[1.62,.030],[1.45,.054],[1.25,.065],[1.04,.080],[.82,.092],[.60,.080],[.35,.057]];
export function drawSpirals(g,items,front){
 g.save();
 for(const {nodes,i,alpha,front:near} of items){
  if(near!==front)continue;
  const a=nodes[0],b=nodes.at(-1),mid=nodes[Math.floor(nodes.length/2)];
  const tint=pal[i%3], basis=normalMap(nodes);
  // The world's depth is preserved at each boundary, including in Canvas-only mode.
  for(const [spread,opacity] of feather){
   const gain=alpha*opacity*(front?.78:.62);
   const endGain=u=>Math.pow(Math.max(0,Math.sin(u*Math.PI)),.86);
   if(Math.hypot(a[0]-b[0],a[1]-b[1])>1){
    const fill=g.createLinearGradient(a[0],a[1],b[0],b[1]);
    for(const [at,n] of [[0,a],[.5,mid],[1,b]])fill.addColorStop(at,'rgba('+tint+','+clamp(gain*endGain(n[5]))+')');
    g.fillStyle=fill;
   }else g.fillStyle='rgba('+tint+','+clamp(gain*endGain(mid[5]))+')';
   contour(g,basis,spread,spread<.65?-.055:0);g.fill();
  }
 }
 g.restore();
}
