import {clamp} from './math.js';

export function locomotionKey(p,action,preview){
  if(action&&action!=='portrait')return null;
  if(p.pivot||p.motionRecoil>.04)return null;
  if(preview?.motion&&preview.motion!=='jump')return ({idle:'look_around',walk:'walk',run:'run',jump:'jump'})[preview.motion]??null;
  if(p.gaitAir)return 'jump';
  if(p.land>0&&p.landAge<.22)return 'land';
  if(!(p.moving>.045))return 'look_around';
  return p.gaitRun>.52||p.ninja?.clip==='run'?'run':'walk';
}

export function motionTime(p,key,t,preview){
  if(preview&&preview.motion!=='jump')return preview.elapsed??t;
  // Match takeoff and contact to the Vale's existing 6.35 m/s ballistic jump.
  if(key==='jump')return .055+.89*clamp((6.35-(p.vy??0))/12.7,0,1);
  if(key==='land')return .945+.454*clamp(p.landAge/.22,0,1);
  return t;
}

// Only Cogumela 5 has these exact vertex indices. Apply sparse cloth
// displacements in bind space before the regular CPU skinning pass.
export function mantle(raw,base){
  const {gltf,readView,readAccessor}=raw;
  const shapes=gltf.meshes[0].primitives[0].targets.map(({POSITION})=>{
    const {indices,values,count}=gltf.accessors[POSITION].sparse;
    const ix=readView(indices.bufferView),xyz=readView(values.bufferView);
    return {indices:new Uint16Array(ix.buffer,ix.byteOffset,count),
      values:new Float32Array(xyz.buffer,xyz.byteOffset,count*3)};
  });
  const tracks={};
  for(const a of gltf.animations){
    const c=a.channels.find(c=>c.target.path==='weights');
    if(!c)continue;
    const s=a.samplers[c.sampler];
    tracks[a.name==='run_loop'?'run':a.name]={times:readAccessor(s.input).data,values:readAccessor(s.output).data};
  }
  const result=base.slice(),previous=base.slice();
  let state;
  return (key,time,fade,strength=1)=>{
    if(state!==key){previous.set(result);state=key}
    result.set(base);
    const track=tracks[key];
    if(track){
      const {times,values}=track,t=time%times.at(-1);
      let i=1;while(i<times.length-1&&times[i]<t)i++;
      const u=(t-times[i-1])/(times[i]-times[i-1]);
      const count=shapes.length;
      for(let s=0;s<count;s++){
        const weight=strength*(values[(i-1)*count+s]*(1-u)+values[i*count+s]*u);
        if(Math.abs(weight)<.00001)continue;
        const {indices,values:d}=shapes[s];
        for(let j=0;j<indices.length;j++){
          const k=indices[j]*3;
          result[k]+=weight*d[j*3];result[k+1]+=weight*d[j*3+1];result[k+2]+=weight*d[j*3+2];
        }
      }
    }
    if(fade<1)for(let i=0;i<result.length;i++)result[i]=previous[i]+(result[i]-previous[i])*fade;
    return result;
  };
}
