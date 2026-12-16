// Contoured clay shells. Sections are [height, radius, pigment], bottom to top.
// The seam wraps by index. Normals follow both the scallops and the profile.
import { vertex } from './gl.js';
import { branch, ellipsoid } from './scenery.js';
import { color, cross, norm, sub, TAU } from './math.js';

function shell(b,x,y,z,r,h,sections,steps,lobes,depth,finish=1) {
  const phase = x*.35+z*.17;
  const rows = sections.map(([v,width,hex])=>{
    const paint = color(hex);
    return Array.from({length:steps},(_,j)=>{
      const t = TAU*j/steps;
      const flute = Math.sin(phase+t*lobes+v*.8);
      const wave = .58*flute+.42*Math.cos(t*3+phase+v);
      const radial = width*r*(1+wave*depth);
      const p = [x+radial*Math.cos(t)+.095*r*Math.sin(v*3),
        y+h*(v+.32*depth*width*Math.sin(3*t+phase)),
        z+radial*Math.sin(t)];
      return {p,c:paint.map(k=>k*(.96+.105*flute))};
    });
  });
  const uv=[finish,0];
  rows.forEach((row,i)=>row.forEach((pt,j)=>{
    const up=sub(rows[Math.min(i+1,rows.length-1)][j].p,rows[Math.max(0,i-1)][j].p);
    const along=sub(row[(j+1)%steps].p,row[(j+steps-1)%steps].p);
    pt.n=norm(cross(up,along));
  }));
  const emit = pt=>vertex(b,pt.p,pt.n,pt.c,uv);
  for(let i=1;i<rows.length;i++) for(let j=0;j<steps;j++){
    const k=(j+1)%steps;
    const a=rows[i-1][j],d=rows[i][j],e=rows[i][k],f=rows[i-1][k];
    emit(a);emit(d);emit(e);
    emit(a);emit(e);emit(f);
  }
  return rows;
}

export function bell(b,x,y,z,s,cap,glow) {
  shell(b,x+.12*s,y+2.7*s,z,2.36*s,2*s,[
    [0,.12,'714561'],[.02,.47,glow],[.11,.84,glow],[.24,.99,'f6bf89'],
    [.33,1,cap],[.54,.82,cap],[.73,.59,cap],[.93,.32,cap],[1,.001,'ffbe8e']
  ],24,8,.12,2);
  for(let j=0;j<8;j++){
    const a=TAU*j/8+x;
    const point=(r,h)=>[x+s*(.12+r*Math.cos(a)),y+s*h,z+s*r*Math.sin(a)];
    branch(b,point(.32,2.74),point(1.85,2.9),.12*s,.055*s,'ffdb9d',5);
    if(j%2) {
      // Moss hangs in uneven braids below the cap, behind the glowing pods.
      const bend=point(1.63,2.35+.16*Math.cos(a));
      const end=point(1.74,1.63+.46*Math.sin(a));
      branch(b,point(1.75,2.96),bend,.16*s,.115*s,'3f7958',5);
      branch(b,bend,end,.115*s,.018*s,'84b455',5);
      continue;
    }
    const end=point(1.82,2.22+.32*Math.cos(a));
    branch(b,point(1.8,2.98),end,.045*s,.025*s,'819c69',5);
    ellipsoid(b,...end,.13*s,.21*s,.13*s,glow,a,6,4);
  }
}

export function peak(b,x,y,z,r,h,hot=false) {
  const [base,mid,light,lip] = hot ? ['382636','653734','bd492c','ffad45'] :
    ['5576a2','91afd2','fff9e4','dbfaff'];
  const rows=shell(b,x,y,z,r,h,[
    [-.1,1,base],[.16,.87,mid],[.28,.72,base],[.32,.74,light],[.36,.69,mid],
    [.53,.54,mid],[.72,.46,light],[.83,.32,hot?base:light],
    [.96,hot ? .31:.13,hot?mid:lip],[1,hot ? .24:.03,lip]
  ],30,7,.25);
  // Follow existing triangle edges so the inlaid veins stay on the ridges.
  for(let start=1;start<30;start+=hot?5:10){
    let j=start;
    for(let i=1;i<rows.length;i++){
      const k=(j+(i%3===1?1:0))%30;
      const a=rows[i-1][j].p, end=rows[i][k].p;
      const pigment=hot ? (i%3?'ff5b23':'ffb436') : (i%3?'335195':'608bd0');
      branch(b,a,end,.018*r,.016*r,pigment,5);
      j=k;
    }
  }
  if(hot) {
    for(let j=0;j<5;j++){
      const t=TAU*j/5;
      ellipsoid(b,x+.23*r*Math.cos(t),y+h,z+.23*r*Math.sin(t),.09*r,.055*h,.08*r,'6d3933',t,8,4);
    }
  }
}

// A folded blade uses six triangles, with the central rib lifted above both edges.
const foliage = {
  swamp:['307964','8cdc7f',.9,.64], desert:['477664','bfcb79',.82,.42],
  porcelain:['6397b9','d4fffa',.54,.63], furnace:['812b42','ff9b49',.5,.4],
  abyss:['594190','f4a5ef',.8,.72],
};
export function tuft(b,x,y,z,k,id) {
  const [base,tip,width,height]=foliage[id];
  const lo=color(base),hi=color(tip);
  for(let j=0;j<5;j++){
    const t=x+z+j*2.4, c=Math.cos(t), s=Math.sin(t);
    const length=width*(.84+.22*Math.cos(x+j));
    const point=(u,v,w)=>[x+k*(length*u*c-w*s),y+k*v*height,z+k*(length*u*s+w*c)];
    const root=point(0,-.11,0),top=point(1,.44+.42*Math.sin(z+j),0);
    const rib=point(.48,.86,0);
    const n=norm([-c*.26,1,-s*.26]);
    for(const side of [-1,1]){
      const edge=point(.46,.57,side*.15);
      const end=point(.82,.57+.24*Math.sin(z+j),side*.082);
      const a=[root,edge,rib,end,top];
      for(const idx of side>0?[0,1,2,2,1,3,2,3,4]:[0,2,1,2,3,1,2,4,3]) vertex(b,a[idx],n,a[idx]===root||a[idx]===edge?lo:hi,[2,0]);
    }
  }
}

export function summitArch(b,x,y,z,s,yaw) {
  const pos=t=>[x+3.3*s*Math.cos(yaw)*Math.cos(t),y+s*(4.18+1.3*Math.sin(t)),z+3.3*s*Math.sin(yaw)*Math.cos(t)];
  for(let i=0;i<12;i++){
    const a=i*Math.PI/12, d=(i+1)*Math.PI/12;
    const keystone=i===5||i===6;
    branch(b,pos(a-.016),pos(d+.016),.38*s,.38*s,keystone?'edb856':i%2?'abc6ed':'edf6fd',8);
    if(i%3===1) {
      const [px,py,pz]=pos((a+d)/2);
      ellipsoid(b,px,py-.47*s,pz,.19*s,.44*s,.19*s,'6abfd6',yaw,7,5);
    }
  }
}

export function kilnCrown(b,x,y,z,s,accent) {
  shell(b,x,y,z,s,s,[[0,.86,'602e32'],[.12,1,'a5634d'],[.22,.97,accent],[.28,.86,'623f44'],
    [.56,.83,'804746'],[.63,.91,'d2955a'],[.72,.85,'63332e'],[.76,.54,'472333']],14,5,.09);
}

export function moldCuff(b,x,y,z,s) {
  shell(b,x,y,z,1.25*s,s,[[.18,1,'392955'],[.36,1.04,'e6ae55'],[.47,1,'513662'],
    [1.03,.93,'764690'],[1.1,1,'fcc867'],[1.27,.79,'594978']],16,5,.11);
  const facing=x<0?0:Math.PI;
  const sign=Math.cos(facing);
  ellipsoid(b,x+sign*1.22*s,y+.72*s,z,.19*s,.51*s,.4*s,'ffbd56',0,8,5);
  ellipsoid(b,x+sign*1.37*s,y+.72*s,z,.17*s,.39*s,.28*s,'ca7afd',0,8,5);
  for(let j=0;j<6;j++){
    const t=TAU*j/6;
    if(Math.abs(t-facing)<.01) continue;
    ellipsoid(b,x+1.19*s*Math.cos(t),y+.72*s,z+1.19*s*Math.sin(t),.16*s,.27*s,.16*s,
      j%2?'ffc858':'ba7ae4',t,6,4);
  }
}


// A turned ochre band around three suspended teeth, echoing the desert study.
export function sunHalo(b,x,y,z,s) {
  const center=y+6.54*s;
  shell(b,x,center,z,3*s,s,[
    [-.16,.93,'b96030'],[-.1,1,'ed9e39'],[.15,1,'ffd26a'],
    [.23,.95,'ffdf91'],[.14,.87,'ffc055'],[-.1,.87,'be623e'],[-.16,.93,'b96030']
  ],24,4,.035);
  for(let j=0;j<3;j++){
    const t=TAU*j/3+.43;
    const px=x+2.79*s*Math.cos(t), pz=z+2.79*s*Math.sin(t);
    branch(b,[px,center,pz],[px,center-1.42*s,pz],.17*s,.06*s,'d98031',6);
    ellipsoid(b,px,center-1.49*s,pz,.12*s,.23*s,.12*s,'ffd476',t,6,4);
  }
}
