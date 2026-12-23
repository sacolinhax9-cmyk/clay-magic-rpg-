import {legClothBakes} from './hero-leg-cloth-bake.mjs?v=vale-vivo2';
const SCALE=.000125;
const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
function sampleFrame(clip,phase,alpha,dx,dz){
 const v=phase*clip.frames.length,a=Math.floor(v),f=v-a;
 for(const [i,q] of [[a,1-f],[(a+1)%clip.frames.length,f]]){
  if(q<=0)continue;
  let frame=clip.cache[i];
  if(!frame){frame=clip.cache[i]=new Int16Array(bytes(clip.frames[i]).buffer);}
  const gain=q*alpha*SCALE;
  for(let k=0;k<frame.length;k+=3){const id=frame[k];dx[id]+=frame[k+1]*gain;dz[id]+=frame[k+2]*gain;}
 }
}
function strengthAt(c,phase){
 if(!c)return 0;
 const x=phase*c.strength.length,i=Math.floor(x),t=x-i;
 return c.strength[i]+(c.strength[(i+1)%c.strength.length]-c.strength[i])*t;
}
export function createBakedLegCloth(hero,indices,bind){
 const src=legClothBakes[hero];
 if(!src||src.count*3!==bind.length||src.indices!==indices.length)return null;
 const uid=new Uint16Array(bytes(src.fabric).buffer), len=uid.length;
 const clips=Object.fromEntries(Object.entries(src.clips).map(([k,c])=>[k,{...c,cache:[]}]));
 const basisX=new Float32Array(len),basisZ=new Float32Array(len),
  deltaX=new Float32Array(len),deltaZ=new Float32Array(len),slots=new Int32Array(src.count).fill(-1);
 const adj=Array.from({length:len},()=>[]);
 for(let i=0;i<len;i++){
  const v=uid[i],j=v*3,a=Math.min(1,Math.max(0,(.49-bind[j+1])/.32)),f=a*a*(3-2*a);
  basisX[i]=f*Math.tanh(bind[j]*17);basisZ[i]=f*Math.tanh((bind[j+2]-.01)*18);slots[v]=i;
 }
 for(let k=0;k<indices.length;k+=3)for(let u=0;u<3;u++){
  const i=slots[indices[k+u]];if(i>=0)adj[i].push(k);
 }
 return function cloth(positions,normals,key,phase,direction=null,from=null,directionFade=1,weight=1){
  const cur=clips[key==='run'&&direction?direction:key];
  if(!cur||!Number.isFinite(phase)||weight<=0)return;
  phase=((phase%1)+1)%1;
  const prev=key==='run'&&from?clips[from]:null, f=prev?Math.max(0,Math.min(1,directionFade)):1;
  const mixA=strengthAt(cur,phase)*f,mixB=strengthAt(prev,phase)*(1-f);
  const x=cur.x*mixA+(prev?.x??0)*mixB,z=cur.z*mixA+(prev?.z??0)*mixB;
  deltaX.fill(0);deltaZ.fill(0);sampleFrame(cur,phase,f,deltaX,deltaZ);
  if(prev&&f<1)sampleFrame(prev,phase,1-f,deltaX,deltaZ);
  for(let i=0;i<len;i++){
   const j=uid[i]*3, dx=(basisX[i]*x+deltaX[i])*weight,dz=(basisZ[i]*z+deltaZ[i])*weight;
   positions[j]+=dx;positions[j+2]+=dz;deltaX[i]=dx;deltaZ[i]=dz;
  }
  if(!normals)return;
  // Preserve normals outside the deformed lower fabric. Only re-evaluate
  // incident faces for nontrivial shifts, never the boots or accessories.
  for(let i=0;i<len;i++){
   const shift=Math.abs(deltaX[i])+Math.abs(deltaZ[i]);
   if(shift<.002)continue;
   let x=0,y=0,z=0;const j=uid[i]*3;
   for(const k of adj[i]){
    const a=indices[k]*3,b=indices[k+1]*3,c=indices[k+2]*3;
    const u=positions[b]-positions[a],v=positions[b+1]-positions[a+1],w=positions[b+2]-positions[a+2],
      s=positions[c]-positions[a],t=positions[c+1]-positions[a+1],q=positions[c+2]-positions[a+2];
    x+=v*q-w*t;y+=w*s-u*q;z+=u*t-v*s;
   }
   const r=Math.hypot(x,y,z);if(r<1e-8)continue;
   const blend=Math.min(1,shift*75);
   x=normals[j]+(x/r-normals[j])*blend;
   y=normals[j+1]+(y/r-normals[j+1])*blend;
   z=normals[j+2]+(z/r-normals[j+2])*blend;
   const len=Math.hypot(x,y,z)||1;
   normals[j]=x/len;normals[j+1]=y/len;normals[j+2]=z/len;
  }
 };
}
export function applyBakedLegCloth(cloth,authored,player,positions,normals,weight=1){
 const sample=authored?.clothPose,key=sample?.key;
 if(!cloth||(key!=='walk'&&key!=='run'))return;
 const cycle=authored.clips.get(key)?.duration;
 if(!cycle||!Number.isFinite(sample.time))return;
 const gait=player.rpgGait;
 // Never change the original forward/back run's approved mesh silhouette.
 if(key==='run'&&!['left','right'].includes(gait?.direction))return;
 cloth(positions,normals,key,sample.time/cycle,gait?.direction,gait?.fromDirection,Math.min(1,(gait?.directionAge??.09)/.09),weight);
}
