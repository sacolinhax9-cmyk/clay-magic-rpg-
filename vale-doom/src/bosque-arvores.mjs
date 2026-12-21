import {clayCrown,clayWood} from './bosque-massinha.mjs?v=campo-permanente1';
import {vertex} from './gl.js?v=campo-permanente1';
import {createRng} from './math.js';
const {sin,cos}=Math,TAU=2*Math.PI;
const mul=(a,k)=>a.map(v=>v*k),mix=(a,b,k)=>a.map((v,i)=>v+(b[i]-v)*k);
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const leafColors=[
 [[.110,.405,.270],[.30,.58,.315],[.52,.65,.25]],
 [[.172,.405,.192],[.37,.59,.248],[.67,.67,.266]],
 [[.088,.342,.330],[.22,.505,.44],[.46,.643,.42]],
];
export function clayWoodlandTree(data,x,z,L,w,id,H,detail=0,seed=0){
 const m={tri(a,b,c,A,B,C,_wa,_wb,_wc,n1,n2,n3){
  const normal=n=>n??[0,1,0];
  vertex(data,a,normal(n1),A,[-2,0]);
  vertex(data,b,normal(n2),B,[-2,0]);
  vertex(data,c,normal(n3),C,[-2,0]);
 }};
 const {rand:roll}=createRng((Math.imul(Math.round(x*317),1664525)^Math.imul(Math.round(z*211),1013904223)^Math.imul(id+1,73471)^seed)>>>0);
 const rand=(a,b)=>a+(b-a)*roll();
 const y=H(x,z),type=id%3,far=detail===2?false:detail===1?true:2;
 const co=[[.49,.274,.160],[.52,.322,.204],[.45,.248,.169]][type];
 const dx=rand(-1.55,1.55),dz=rand(-.99,.99),turn=rand(0,TAU);
 const C=h=>[x+dx*(h*h+.16*sin(h*8)),y+h*L,z+dz*h*h+w*.34*sin(h*8)];
 const stem=type===1?[[0,1.55],[.048,1.20],[.21,.94],[.36,.74],[.50,.55],[.65,.37],[.79,.16],[.89,.025]]:
 [[0,1.65],[.05,1.26],[.21,1],[.36,.74],[.53,.57],[.71,.37],[.87,.17],[.99,.025]];
 clayWood(m,stem.map(([h,r])=>[C(h),w*r]),co,far?7:12,turn,.008,!far);
 for(let j=0;j<(far?4:6);j++){
  const a=turn+j*2.399, reach=w*rand(1.9,3.65);
  const fx=x+cos(a)*reach,fz=z+sin(a)*reach, kx=x+cos(a)*reach*.60,kz=z+sin(a)*reach*.60;
  clayWood(m,[[[x,y+w*.60,z],w*.44],[[kx,H(kx,kz)+w*.16,kz],w*.21],[[fx,H(fx,fz)-.028,fz],.008]],mul(co,.82),far?5:8,turn+j);
 }
 // Distinct branching habits: tall and narrow, open umbrella, and leaning oval.
 // The individual secondary branches land inside coherent foliage masses.
 const colors=leafColors[type], number=far===2?4:far?5:type===1?7:6;
 for(let k=0;k<number;k++){
  const ang=turn+k*2.399+rand(-.25,.25), i=k/(number-1), top=k===number-1;
  const bottom=type===1?.56:type===2?.48:.51;
  const h=bottom+i*(.91-bottom)+rand(-.016,.017);
  const stemC=C(h-(type===1?.132:.129));
  const spread=top?L*.033:L*(type===1?.260:type===2?.185:.142)*rand(.78,1.16)*(1-.47*i);
  const end=add3(C(h),[cos(ang)*spread,L*rand(-.022,.036),sin(ang)*spread]);
  const elbow=add3(mix(stemC,end,.61),[cos(ang-.9)*spread*.19,-L*(type===2?.035:.020),sin(ang-.9)*spread*.19]);
  const bw=w*(.50-.23*i)*rand(.88,1.12);
  clayWood(m,[[stemC,bw],[elbow,bw*.63],[end,.016]],co,far?5:8,ang,.008);
  const sx=L*rand(.079,.115)*(type===1?1.38:type===2?1.13:1.0)*(top?1.12:1);
  const sy=sx*(type===0?1.07:type===2?.79:.65), sz=sx*rand(.74,.95);
  const glow=clamp(.43+i*.38+(-cos(ang)+sin(ang))*.17,0,1);
  const body=mix(mix(colors[0],colors[1],glow),colors[2],glow*.33);
  const lumps=[];
  for(let q=0;q<(far?4:6);q++){
   const a=ang+q*2.399+rand(-.22,.22), r=rand(.49,.70), d=rand(.48,.85);
   lumps.push([cos(a)*d,rand(-.57,.68),sin(a)*d,r*rand(.73,1.08),r*rand(.79,1.15),r*rand(.81,1.14)]);
  }
  // The thin branches under individual pads form a visible fork before
  // disappearing into the olive/teal clay crown.
  if(!far)for(let q=0;q<2;q++){
   const a=ang+(q===0?-1.0:1.25);
   const Q=add3(end,[cos(a)*sx*.54,-sy*.12,sin(a)*sz*.54]);
   clayWood(m,[[elbow,bw*.48],[mix(elbow,Q,.58),bw*.29],[Q,.010]],mul(co,.98),6,a,.010);
  }
  clayCrown(m,add3(end,[0,sy*.39,0]),[sx,sy,sz],lumps,body,ang,turn+k*1.87,.021,far);
 }

}
const add3=(a,b)=>a.map((v,i)=>v+b[i]);
