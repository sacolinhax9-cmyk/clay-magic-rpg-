import {blank,triCols} from './gl.js'
import {mat,color,smooth} from './math.js'
// Horizon only. As a site enters the playable foreground its silhouette
// sinks below grade. No obstacle, spawn, cut target or path is registered.
const pigment=['8e4949','b36048','db7951','f7a468','a35443','e98759','c46b50','fcbb7d'].map(color)
const profile=[[0,1.55],[.16,1.16],[.21,1.12],[.24,.85],[.38,.77],[.4,.82],[.51,.78],[.53,.69],[.66,.66],[.69,.76],[.78,.75],[.8,.63],[.91,.72],[.965,.69],[1,.54]]
function cliff(b,x,z,height,r,seed){
 const count=12
 let prev
 for(const [i,[t,w]] of profile.entries()){
  const ring=[]
  for(let j=0;j<count;j++){
   const a=j*2*Math.PI/count
   const bend=1+.105*Math.cos(3*a+seed)+.054*Math.sin(a*5+seed+i*.21)
   const p=[x+Math.cos(a)*w*r*bend+r*.28*t,height*(t+.009*Math.sin(2*a+seed+t)),z+Math.sin(a)*w*r*.82*bend]
   ring.push(p)
  }
  if(prev)for(let j=0;j<count;j++){
   const k=(j+1)%count,c=pigment[(i+seed)%8],e=c.map(v=>v*(i%3===0?.75:.94))
   triCols(b,prev[j],ring[j],prev[k],e,c,e)
   triCols(b,prev[k],ring[j],ring[k],e,c,c)
  }
  prev=ring
 }
 for(let j=1;j<count-1;j++)triCols(b,prev[0],prev[j+1],prev[j],pigment[7],pigment[7],pigment[7])
}
export function terracotta(renderer,H){
 let sites
 return (x,z,inCamera=()=>true)=>{
  const zone=1-smooth(39,76,Math.hypot(x-144,z+16))
  if(!renderer.artMode||zone<=0)return
  sites??=Array.from({length:15},(_,i)=>{
   const a=i*2*Math.PI/15+.07*Math.sin(5*i),r=55+12*Math.cos(2.7*i)
   const X=144+r*Math.cos(a),Z=-16+r*Math.sin(a)
   const b=blank(),h=16+5*Math.cos(i*2.3),w=4.8+1.3*Math.sin(3.5*i)
   b.scenery=true
   cliff(b,0,0,h,w,i)
   cliff(b,w*1.22,w*.41,h*.67,w*.64,i+3)
   if(i%2===0)cliff(b,-w*1.47,1,h*.43,w*.51,i+4)
   for(let k=0;k<b.uv.length;k+=2)b.uv[k]=-1
   return {X,Z,thin:i%3===1,Y:H(X,Z)-4,h,mesh:renderer.mesh(b)}
  })
  for(const {X,Z,Y,h,mesh,thin} of sites){
   if(renderer.artMode===1 && thin)continue
   const far=zone*smooth(27,49,Math.hypot(x-X,z-Z))
   if(far>.01&&inCamera([X-18,Y-5,Z-18,X+18,Y+h+3,Z+18]))renderer.draw(mesh,mat(X,Y-(1-far)*(h+12),Z))
  }
 }
}
