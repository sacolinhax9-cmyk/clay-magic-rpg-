import {clamp,cross,dot,matTRS,norm,sub} from './math.js';
const add=(a,b)=>a.map((x,i)=>x+b[i]);
const scale=(v,k)=>v.map(x=>x*k);
const len=v=>Math.hypot(...v);

function attach(m,from,to){
 for(let r=0;r<3;r++)m[12+r]=to[r]-m[r]*from[0]-m[4+r]*from[1]-m[8+r]*from[2];
 return m;
}

// A rigid rotation taking one segment direction to the other.
function aim(from,to){
 const u=norm(from),v=norm(to),d=clamp(dot(u,v),-1,1);
 let [x,y,z]=cross(u,v), w=1+d;
 if(w<1e-6){[x,y,z]=norm(cross(u,Math.abs(u[0])<.7?[1,0,0]:[0,1,0]));w=0;}
 const q=Math.hypot(x,y,z,w)||1;x/=q;y/=q;z/=q;w/=q;
 return new Float32Array([
  1-2*(y*y+z*z),2*(x*y+z*w),2*(x*z-y*w),0,
  2*(x*y-z*w),1-2*(x*x+z*z),2*(y*z+x*w),0,
  2*(x*z+y*w),2*(y*z-x*w),1-2*(x*x+y*y),0,
  0,0,0,1
 ]);
}

export function cogumelaStep(hip, knee, ankle, foot) {
 const l1=len(sub(knee,hip)),l2=len(sub(ankle,knee));
 // The imported T-pose puts one boot in front of the other. Both boots
 // must stride around the same local center when moving, not those offsets.
 const target=[ankle[0]+foot.lateral*.115,ankle[1]+.027+Math.max(0,foot.lift)*.47,
  .014+clamp(foot.forward*.152,-.097,.097)];
 const offset=sub(target,hip),dir=norm(offset),d=clamp(len(offset),Math.abs(l1-l2)+.0001,l1+l2-.0002);
 const forward=[0,0,1], bend=norm(sub(forward,scale(dir,dot(forward,dir))));
 const along=(l1*l1-l2*l2+d*d)/(2*d);
 const newKnee=add(hip,add(scale(dir,along),scale(bend,Math.sqrt(Math.max(0,l1*l1-along*along)))));
 const newAnkle=add(hip,scale(dir,d));
 const thigh=attach(aim(sub(knee,hip),sub(newKnee,hip)),hip,hip);
 const shin=attach(aim(sub(ankle,knee),sub(newAnkle,newKnee)),knee,newKnee);
 const boot=attach(matTRS(0,0,0,foot.toe*.55),ankle,newAnkle);
 return {thigh,shin,boot,knee:newKnee,ankle:newAnkle};
}

export function applyCogumelaSteps(palette,rig,feet,blend){
 if(blend<=0)return palette;
 for(const side of ['Left','Right']){
  const [hip,knee,ankle,toes,tip]=['UpLeg','Leg','Foot','ToeBase','Toe_End'].map(k=>rig.bones[side+k]);
  const foot=side==='Left'?feet.left:feet.right;
  if(!rig.pivots[hip]||!rig.pivots[knee]||!rig.pivots[ankle])continue;
  const solve=cogumelaStep(rig.pivots[hip],rig.pivots[knee],rig.pivots[ankle],foot);
  for(const [id,m] of [[hip,solve.thigh],[knee,solve.shin],[ankle,solve.boot],[toes,solve.boot],[tip,solve.boot]]){
   if(id===undefined||!palette[id])continue;
   palette[id]=blend>=1?m:Float32Array.from(palette[id],(v,i)=>v+(m[i]-v)*blend);
  }
 }
 return palette;
}
