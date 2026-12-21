// Clip-space frustum extracted from the exact camera used to draw the frame.
// Scene contents remain in the simulation; only draws outside it are skipped.
export function createCameraCulling(vp){
 const planes=[];
 for(let axis=0;axis<3;axis++)for(const sign of [-1,1]){
   const p=[0,4,8,12].map(i=>vp[i+3]+sign*vp[i+axis]);
   const len=Math.hypot(p[0],p[1],p[2])||1;
   planes.push(p.map(a=>a/len));
 }
 return {
   box(x0,y0,z0,x1,y1,z1,pad=.25){
     for(const [a,b,c,d] of planes)
       if(a*(a<0?x0:x1)+b*(b<0?y0:y1)+c*(c<0?z0:z1)+d < -pad)return false;
     return true;
   },
   sphere(x,y,z,r){
     for(const [a,b,c,d] of planes)if(a*x+b*y+c*z+d < -r)return false;
     return true;
   }
 };
}
export function worldBounds(p){
 const b=[Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity];
 for(let i=0;i<p.length;i+=3)for(let k=0;k<3;k++){
   b[k]=Math.min(b[k],p[i+k]);
   b[k+3]=Math.max(b[k+3],p[i+k]);
 }
 return b;
}
