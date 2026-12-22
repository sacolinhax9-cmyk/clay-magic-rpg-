import { clamp, identity, mix, mul } from './math.js';

export function cogumelaClipFor(player, action, preview) {
  if ((action && action !== 'portrait') || player.gaitAir ||
      (player.land > 0 && player.landAge < .18) || player.pivot ||
      player.motionRecoil > .04) return null;
  if (preview?.motion) {
    return {idle:'look_around', walk:'walk', run:'run'}[preview.motion] ?? null;
  }
  if ((player.moving ?? 0) < .045) return 'look_around';
  return player.ninja?.clip === 'run' || (player.gaitRun ?? 0) > .52 ? 'run' : 'walk';
}

function localMatrix(t, q, s) {
  const [x,y,z,w] = q;
  return new Float32Array([
    (1-2*(y*y+z*z))*s[0], 2*(x*y+z*w)*s[0], 2*(x*z-y*w)*s[0], 0,
    2*(x*y-z*w)*s[1], (1-2*(x*x+z*z))*s[1], 2*(y*z+x*w)*s[1], 0,
    2*(x*z+y*w)*s[2], 2*(y*z-x*w)*s[2], (1-2*(x*x+y*y))*s[2], 0,
    t[0], t[1], t[2], 1
  ]);
}

function evaluateTrack({times, values, size, rotation, step}, t) {
  let lo=0, hi=times.length-1;
  while (hi-lo>1) {
    const mid=(lo+hi)>>1;
    if(times[mid]<=t)lo=mid;else hi=mid;
  }
  const a=values.subarray(lo*size,lo*size+size), b=values.subarray(hi*size,hi*size+size);
  if (lo===hi || t<=times[lo]) return a;
  if (t>=times[hi]) return b;
  if (step) return a;
  const u=clamp((t-times[lo])/(times[hi]-times[lo]),0,1);
  if (!rotation) return a.map((v,i)=>mix(v,b[i],u));
  const dot=a.reduce((n,v,i)=>n+v*b[i],0), sign=dot<0?-1:1;
  let A=1-u, B=u;
  if (Math.abs(dot)<.9995) {
    const angle=Math.acos(clamp(Math.abs(dot),0,1)), denom=Math.sin(angle);
    A=Math.sin((1-u)*angle)/denom; B=Math.sin(u*angle)/denom;
  }
  const q=a.map((v,i)=>v*A+b[i]*B*sign), length=Math.hypot(...q)||1;
  return q.map(v=>v/length);
}

export function createCogumelaClips(gltf, skin, readAccessor) {
  const nodes=gltf.nodes, chain=[], world=Array(nodes.length);
  const visit=(index,parent=-1)=>{
    const node=nodes[index];chain.push([index,parent,node]);
    for (const child of node.children??[]) visit(child,index);
  };
  for(const id of gltf.scenes[gltf.scene??0].nodes)visit(id);
  const ibm=readAccessor(skin.inverseBindMatrices).data;
  const inverse=skin.joints.map((_,i)=>ibm.subarray(i*16,i*16+16));
  const hips=nodes.findIndex(n=>n.name?.split(':').at(-1)==='Hips');
  const clips=new Map();
  for(const clip of gltf.animations??[]){
    const tracks=new Map();
    let duration=0;
    for(const {sampler,target:{node,path}} of clip.channels){
      if (!['translation','rotation','scale'].includes(path))continue;
      const s=clip.samplers[sampler], times=readAccessor(s.input).data, data=readAccessor(s.output);
      if (s.interpolation==='CUBICSPLINE')throw new Error('Interpolação inesperada no GLB da Cogumela');
      duration=Math.max(duration,times.at(-1));
      if(!tracks.has(node))tracks.set(node,{});
      tracks.get(node)[path]={times,values:data.data,size:data.num,rotation:path==='rotation',step:s.interpolation==='STEP'};
    }
    if(duration>0)clips.set(clip.name,{tracks,duration});
  }

  return {
    clips,
    sample(name,seconds){
      const {tracks,duration}=clips.get(name), time=((seconds%duration)+duration)%duration;
      for(const [id,parent,node] of chain){
        const source=tracks.get(id);
        let t=source?.translation?evaluateTrack(source.translation,time):node.translation??[0,0,0];
        const q=source?.rotation?evaluateTrack(source.rotation,time):node.rotation??[0,0,0,1];
        const scale=source?.scale?evaluateTrack(source.scale,time):node.scale??[1,1,1];
        if (id===hips && source?.translation && name!=='look_around') {
          // Keep cadence, vertical motion and sway, but discard net planar travel.
          // The existing player controller still owns position and collisions.
          const begin=evaluateTrack(source.translation,0), end=evaluateTrack(source.translation,duration);
          const phase=time/duration, bind=node.translation;
          t=[t[0]-mix(begin[0],end[0],phase)+bind[0],t[1],
             t[2]-mix(begin[2],end[2],phase)+bind[2]];
        }
        // The physics controller already moves the root through the air.
        if(id===hips && name==='jump' && source?.translation)
          t=[t[0],Math.min(t[1],node.translation[1]),t[2]];
        world[id]=mul(parent<0?identity:world[parent],node.matrix??localMatrix(t,q,scale));
      }
      return skin.joints.map((id,i)=>mul(world[id],inverse[i]));
    }
  };
}
