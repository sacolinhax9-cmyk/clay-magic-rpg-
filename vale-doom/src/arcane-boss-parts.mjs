// Special boss controls for Tripo's non-humanoid meshes. Call after prepareTripoSkin.
// Keeps all faces/UVs intact. The four independent floating hands are exact
// welded components, not arbitrary anatomical bones guessed from the generated rig.
const sm=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
function componentGroups(b) {
 const count=b.pos.length/3, roots=new Int32Array(count), lookup=new Map();
 for(let i=0;i<count;i++)roots[i]=i;
 const root=n=>{while(roots[n]!==n){roots[n]=roots[roots[n]];n=roots[n];}return n;};
 const join=(a,z)=>{a=root(a);z=root(z);if(a!==z)roots[z]=a;};
 for(let i=0;i<count;i++){
  const k=[0,1,2].map(d=>Math.round(b.pos[i*3+d]*1e5)).join(',');
  if(lookup.has(k))join(i,lookup.get(k));else lookup.set(k,i);
 }
 const faces=b.idx||Array.from({length:count},(_,i)=>i);
 for(let i=0;i<faces.length;i+=3){join(faces[i],faces[i+1]);join(faces[i],faces[i+2]);}
 const groups=new Map();
 for(let i=0;i<count;i++){const k=root(i);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(i);}
 return [...groups.values()].map(ids=>{
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],mean=[0,0,0];
  for(const i of ids)for(let d=0;d<3;d++){const v=b.pos[i*3+d];min[d]=Math.min(min[d],v);max[d]=Math.max(max[d],v);mean[d]+=v/ids.length;}
  return {ids,min,max,mean,center:min.map((v,d)=>(v+max[d])*.5)};
 }).sort((a,b)=>b.ids.length-a.ids.length);
}
function writeWeight(b,i,pairs,used) {
 let rows=pairs.filter(p=>p[1]>1e-6).sort((a,z)=>z[1]-a[1]).slice(0,4);
 const sum=rows.reduce((s,p)=>s+p[1],0)||1;
 if(!rows.length)rows=[[0,1]];
 let q=[],n=0;for(let k=0;k<rows.length;k++){const w=k===rows.length-1?255-n:Math.min(255-n,Math.round(255*rows[k][1]/sum));q.push(w);n+=w;used[rows[k][0]]+=w/255;}
 while(rows.length<4){rows.push([0,0]);q.push(0);}
 b.color.set([rows[0][0]+32*rows[1][0]+1024*rows[2][0]+32768*rows[3][0],q[0]+256*q[1],q[2]],i*3);
}
export function remapArcaneBossSkin(src,cfg={}) {
 const key=cfg.arcaneBoss;
 if(!['artesao','imperatriz'].includes(key))return src;
 if(src.batches.length!==1)throw Error('Boss arcano: esperado um primitivo Tripo');
 const b=src.batches[0], components=componentGroups(b);
 const groups=src.groups.slice(),pivots=src.pivots.map(p=>p.slice()),used=groups.map(()=>0);
 let reports=[];
 if(key==='artesao'){
  groups[7]='hand_L2';groups[8]='hand_R2';
  pivots[0]=[0,.48,0];pivots[1]=[0,.74,0];pivots[6]=[0,.94,0];
  const hands=components.filter(c=>Math.abs(c.center[0])>.25 && c.min[1]>.05 && c.max[1]-c.min[1]>.20);
  if(hands.length!==4)throw Error('Artesão: esperadas quatro mãos separadas; encontradas '+hands.length);
  for(const c of components) {
   const hand=hands.includes(c), g=hand?(c.center[1]>.5?(c.center[0]<0?2:3):(c.center[0]<0?7:8)):null;
   if(g!=null){pivots[g]=c.center;reports.push({part:groups[g],vertices:c.ids.length,pivot:c.center});}
   for(const i of c.ids){
    if(g!=null){writeWeight(b,i,[[g,1]],used);continue;}
    const y=b.pos[i*3+1];
    if(c.ids.length<200 && y>.87){writeWeight(b,i,[[6,1]],used);continue;}
    const head=sm(.60,.78,y);
    writeWeight(b,i,[[0,1-head],[1,head]],used);
   }
  }
 } else {
  // All isolated crystals remain solid and orbit using the preexisting Extra
  // spell pose. Main dress stays joined, while head and arm blends are gentle.
  pivots[0]=[0,.47,0];pivots[1]=[0,.72,0];pivots[2]=[-.12,.61,.025];pivots[3]=[.12,.61,.025];pivots[6]=[0,.57,-.06];
  for(let ci=0;ci<components.length;ci++) {
   const c=components[ci];
   if(ci>0){reports.push({part:'extra',vertices:c.ids.length,pivot:c.center});for(const i of c.ids)writeWeight(b,i,[[6,1]],used);continue;}
   for(const i of c.ids){
    const [x,y,z]=b.pos.subarray(i*3,i*3+3);
    const head=sm(.68,.8,y), arm=sm(.095,.23,Math.abs(x))*sm(.30,.42,y)*(1-sm(.63,.73,y))*sm(-.08,.09,z)*(1-head);
    const wing=sm(.10,.24,Math.abs(x))*sm(.34,.48,y)*(1-sm(.72,.85,y))*(1-sm(-.14,-.05,z))*(1-head)*(1-arm);
    const right=x<0?2:3;
    writeWeight(b,i,[[0,Math.max(0,1-head-arm-wing)],[1,head],[right,arm],[6,wing]],used);
   }
  }
 }
 if(used[0]<1 || used[1]<1 || used[2]<1 || used[3]<1 || (key==='artesao'&&(used[7]<1||used[8]<1)))throw Error('Boss arcano: pesos inválidos');
 return {...src,groups,pivots,used,arcaneComponents:reports};
}
export function arcaneBossPoses(rig,poses,e,time) {
 if(rig.profile?.arcaneBoss!=='artesao'||poses.explicitFourHands)return poses;
 const lower=(base,side)=>{
  const p=base||{},atk=e.attackBlend||0,strike=e.strikeBlend||0,phase=time*3.2+side*Math.PI;
  return {...p,dx:-(p.dx||0)*.65,dy:(p.dy||0)+.035*Math.cos(phase)-.045*atk,dz:(p.dz||0)*.82+.05*strike,
    rx:(p.rx||0)*.82+.15*Math.sin(phase),ry:-(p.ry||0)*.61,rz:(p.rz||0)*.74};
 };
 return {...poses,hand_L2:lower(poses.arm_L,1),hand_R2:lower(poses.arm_R,-1)};
}
