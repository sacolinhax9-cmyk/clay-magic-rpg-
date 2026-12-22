import {dualStaffData as CLIP} from './bastao-duplo-data.mjs';
export {CLIP as dualStaffClip};

// For Clay Magic createRig(...).animate(array<16-matrix>) ONLY.
// Existing imported models and their staff sockets/weights are untouched.
export function sampleDualStaff(seconds,{mirror=false}={}){
 const f=Math.min(CLIP.quats.length-1,Math.max(0,(Number.isFinite(seconds)?seconds:0)*CLIP.fps));
 const i=Math.floor(f), a=CLIP.quats[i], b=CLIP.quats[Math.min(i+1,CLIP.quats.length-1)], u=f-i;
 const rotations={};
 for(let j=0,k=0;j<CLIP.names.length;j++,k+=4){
  let name=CLIP.names[j];
  const dot=a[k]*b[k]+a[k+1]*b[k+1]+a[k+2]*b[k+2]+a[k+3]*b[k+3];
  const v=u*(dot<0?-1:1), w0=1-u;
  let x=a[k]*w0+b[k]*v,y=a[k+1]*w0+b[k+1]*v,z=a[k+2]*w0+b[k+2]*v,w=a[k+3]*w0+b[k+3]*v;
  const len=Math.hypot(x,y,z,w)||1;x/=len;y/=len;z/=len;w/=len;
  // Reflect across sagittal X=0. An axial vector maps as det(M) M, hence (x,-y,-z).
  if(mirror){
   y=-y;z=-z;
   if(name.startsWith('Left'))name='Right'+name.slice(4);
   else if(name.startsWith('Right'))name='Left'+name.slice(5);
  }
  rotations[name]=[
  1-2*(y*y+z*z),2*(x*y+z*w),2*(x*z-y*w),0,
  2*(x*y-z*w),1-2*(x*x+z*z),2*(y*z+x*w),0,
  2*(x*z+y*w),2*(y*z-x*w),1-2*(x*x+y*y),0,
  0,0,0,1];
 }
 return rotations;
}
