import {samplePunchV6Rotations,punchV6Lift} from './hero-punch-v6.mjs';
import {createRig} from './cogumela.js?v=22';
import {castPosePacket,energyCastVisual,withCastPose} from './conjuracao.mjs?v=vale-vivo2-fix1';
import { mat, mul, clamp, smooth } from './math.js';
import { blank, triCols } from './gl.js?v=vale-vivo2-fix1';
import { loadNewHero } from './herois-rig.mjs?v=22';

const I=mat(), NEUTRAL_R=[0,0,0,1],ZERO=[0,0,0],ONE=[1,1,1];
const A=(f)=>new URL('../assets/energia-'+f+'?v=grimorio168',import.meta.url);
function trs(t,r,s){
  const [x,y,z,w]=r,[sx,sy,sz]=s,[tx,ty,tz]=t;
  return [(1-2*(y*y+z*z))*sx,2*(x*y+w*z)*sx,2*(x*z-w*y)*sx,0,
    2*(x*y-w*z)*sy,(1-2*(x*x+z*z))*sy,2*(y*z+w*x)*sy,0,
    2*(x*z+w*y)*sz,2*(y*z-w*x)*sz,(1-2*(x*x+y*y))*sz,0,tx,ty,tz,1];
}
function product(a,b){
  const [x,y,z,w]=a,[i,j,k,s]=b;
  return [w*i+x*s+y*k-z*j,w*j-x*k+y*s+z*i,w*k+x*j-y*i+z*s,w*s-x*i-y*j-z*k];
}
function axis(angle,x=0,y=0,z=1){
  const h=angle*.5,s=Math.sin(h);return [x*s,y*s,z*s,Math.cos(h)];
}
function mixValue(a,b,u,q=false){
  let sign=1;
  if(q&&(a[0]*b[0]+a[1]*b[1]+a[2]*b[2]+a[3]*b[3])<0)sign=-1;
  const v=Array.from(a,(n,i)=>n+(sign*b[i]-n)*u);
  if(q){const n=Math.hypot(...v)||1;for(let i=0;i<4;i++)v[i]/=n;}
  return v;
}
function channelAt(ch,t){
  let lo=0,hi=ch.times.length-1;
  if(t<=ch.times[0])hi=0;
  else if(t>=ch.times[hi])lo=hi;
  else while(hi-lo>1){const m=(lo+hi)>>1;if(ch.times[m]<=t)lo=m;else hi=m;}
  const {values,k}=ch;
  if(lo===hi)return values.subarray(lo*k,lo*k+k);
  const q=ch.path==='rotation',u=(t-ch.times[lo])/(ch.times[hi]-ch.times[lo]);
  return mixValue(values.subarray(lo*k,lo*k+k),values.subarray(hi*k,hi*k+k),u,q);
}
async function checked(url,read,signal){
  const res=await fetch(url,{signal});if(!res.ok)throw Error('Ativo da Maga de Energia não encontrado.');
  return res[read]();
}
export function makeEnergySampler(meta,bin){
  const F=([o,n])=>new Float32Array(bin,o,n),U=([o,n])=>new Uint16Array(bin,o,n),B=([o,n])=>new Uint8Array(bin,o,n);
  const {nodes}=meta,parents=nodes.map(()=>-1), bind=F(meta.bind);
  nodes.forEach((n,i)=>n.children?.forEach(j=>{parents[j]=i}));
  const clips=Object.fromEntries(Object.entries(meta.clips).map(([id,clip])=>[id,{duration:clip.duration,channels:clip.channels.map(([node,path,dates,values,k])=>({node,path,k,times:F(dates),values:F(values)}))}]));
  const m={p:F(meta.mesh.p),n:F(meta.mesh.n),uv:F(meta.mesh.uv),indices:U(meta.mesh.i),j:B(meta.mesh.j),w:F(meta.mesh.w)};
  const weapon=Object.fromEntries(Object.entries(meta.weapon).map(([k,v])=>[k,F(v)]));
  const pp=new Float32Array(m.p.length),nn=new Float32Array(m.n.length);
  const matrices=new Float32Array(meta.joints.length*16);
  const jointNames=Object.fromEntries(nodes.map((n,i)=>[n.name?.replace('mixamorig:',''),i]));
  const bodySwing=[
    ['LeftUpLeg',1,.63],['RightUpLeg',-1,.63],['LeftLeg',1,.66],['RightLeg',-1,.66],
    ['LeftArm',-1,.37],['RightArm',1,.37],['LeftForeArm',-1,.19],['RightForeArm',1,.19],
  ];
  const rest=nodes.map(n=>n.matrix??trs(n.translation??ZERO,n.rotation??NEUTRAL_R,n.scale??ONE));
  const punchRig=createRig({nodes,scenes:[{nodes:parents.map((par,i)=>par<0?i:-1).filter(i=>i>=0)}]}, {joints:meta.joints}, bind);
  const punchToWorld=mat(0,0,0,-Math.PI/2),worldToPunch=mat(0,0,0,Math.PI/2);
  function pose(clip,t,p={},previous=null,previousT=0,blend=1){
    const vals=[], prev=[];
    for(const ch of clips[clip]?.channels??[])(vals[ch.node]??={})[ch.path]=channelAt(ch,t);
    if(previous)for(const ch of clips[previous]?.channels??[])(prev[ch.node]??={})[ch.path]=channelAt(ch,previousT);
    const walk=clamp(p.moving??0,0,1),rate=p.gaitRun||0,phase=p.importedGaitPhase??p.phase??0;
    const legWeight=smooth(.04,.65,walk);
    if(clip&&legWeight>0){
      // Overlay locomotion only on the legs. Keep the Codex cast's torso, hands and weapon.
      const neutral=clips['Rajadas Arcanas'].channels;
      for(const [name,sign,amp] of bodySwing.slice(0,4)){
        const i=jointNames[name],n=nodes[i],v=vals[i]??={},w=Math.sin(phase)*sign;
        const knee=!name.endsWith('UpLeg');
        const ang=(knee?Math.max(0,w)*-.90:w)*amp*walk*(.82+rate*.42);
        const air=p.gaitAir?(knee?-.56:.18)*smooth(0,.15,p.gaitAirAge||0):0;
        const ch=neutral.find(k=>k.node===i&&k.path==='rotation'), bind=n.rotation??NEUTRAL_R;
        const gait=product(ch?channelAt(ch,0):bind,axis(ang+air));
        v.rotation=mixValue(v.rotation??bind,gait,legWeight,true);
        if(prev[i])prev[i].rotation=mixValue(prev[i].rotation??bind,gait,legWeight,true);
      }
    }
    if(!clip){
      // Relaxed frame used by the laboratory, not a T/A bind pose in gameplay.
      for(const ch of clips['Rajadas Arcanas'].channels)(vals[ch.node]??={})[ch.path]=channelAt(ch,0);
      for(const [name,sign,amp] of bodySwing){
        const idx=jointNames[name],n=nodes[idx],v=vals[idx]??={},w=Math.sin(phase)*sign;
        const knee=name.endsWith('Leg')&&!name.endsWith('UpLeg');
        const arm=name.includes('Arm');
        const angle=(knee?Math.max(0,w)*-.90:w)*amp*walk*(.82+rate*.42);
        const air=p.gaitAir?(knee?-.56:arm?-.35:.18)*smooth(0,.15,p.gaitAirAge||0):0;
        v.rotation=product(v.rotation??n.rotation??NEUTRAL_R,axis(angle+air));
      }
      const idx=jointNames.Hips,v=vals[idx]??={},base=v.translation??nodes[idx].translation;
      v.translation=[base[0],base[1]+.015*Math.abs(Math.cos(phase))*walk,base[2]];
    }
    const cache=[];
    const world=i=>cache[i]??=(()=>{
      const n=nodes[i],v=vals[i],pr=prev[i];
      let local=rest[i];
      if(v||pr){
        const key=(k,f)=>{const b=v?.[k]??n[k]??f;return (pr||previous)&&blend<1?mixValue(pr?.[k]??n[k]??f,b,blend,k==='rotation'):b;};
        local=trs(key('translation',ZERO),key('rotation',NEUTRAL_R),key('scale',ONE));
      }
      const parent=parents[i];return parent<0?local:mul(world(parent),local);
    })();
    meta.joints.forEach((i,j)=>matrices.set(mul(world(i),bind.subarray(j*16,j*16+16)),j*16));
    let punchPalette=null;
    if(p.punchV6){
      const v=p.punchV6,rot=samplePunchV6Rotations(v.index,v.charging?v.power:v.progress,{charging:v.charging});
      const mapped={};
      for(const [name,m] of Object.entries(rot))if(punchRig.bones[name]!==undefined)mapped[punchRig.bones[name]]=mul(worldToPunch,mul(m,punchToWorld));
      punchPalette=punchRig.animate(mapped).map(m=>mul(punchToWorld,m));
      for(const [name,i] of Object.entries(punchRig.bones)){
       if(walk>.12&&/^(Hips|(?:Left|Right)(?:UpLeg|Leg|Foot|Toe))/.test(name))continue;
       matrices.set(punchPalette[i],i*16);
      }
    }
    let floor=Infinity,top=-Infinity;
    for(let i=0,k=0;i<m.p.length;i+=3,k+=4){
      const x=m.p[i],y=m.p[i+1],z=m.p[i+2],nx=m.n[i],ny=m.n[i+1],nz=m.n[i+2];
      let X=0,Y=0,Z=0,NX=0,NY=0,NZ=0;
      for(let h=0;h<4;h++){
        const w=m.w[k+h];if(w===0)continue;
        const j=m.j[k+h]*16,M=matrices;
        X+=(M[j]*x+M[j+4]*y+M[j+8]*z+M[j+12])*w;
        Y+=(M[j+1]*x+M[j+5]*y+M[j+9]*z+M[j+13])*w;
        Z+=(M[j+2]*x+M[j+6]*y+M[j+10]*z+M[j+14])*w;
        NX+=(M[j]*nx+M[j+4]*ny+M[j+8]*nz)*w;
        NY+=(M[j+1]*nx+M[j+5]*ny+M[j+9]*nz)*w;
        NZ+=(M[j+2]*nx+M[j+6]*ny+M[j+10]*nz)*w;
      }
      pp[i]=X;pp[i+1]=Y;pp[i+2]=Z;
      nn[i]=NX;nn[i+1]=NY;nn[i+2]=NZ;
      floor=Math.min(floor,Y);top=Math.max(top,Y);
    }
    const weaponMatrix=world(meta.weaponNode);
    const palms=['RightHandMiddle1','LeftHandMiddle1'].map(name=>{
      if(punchPalette){const i=punchRig.bones[name]??punchRig.bones[name.replace('Middle1','')];if(i!==undefined)return mul(punchPalette[i],mat(...punchRig.pivots[i]));}
      return world(jointNames[name]??jointNames[name.replace('Middle1','')]);
    });
    return {floor,top,weaponMatrix,palms,hip:world(jointNames.Hips),toe:world(jointNames.LeftToeBase),foot:world(jointNames.LeftFoot)};
  }
  const pelvisToForward=mat(0,0,0,-Math.PI/2), back=mat(0,0,0,Math.PI/2);
  const jointIndex=Object.fromEntries(meta.joints.map((i,j)=>[i,j]));
  const names=meta.joints.map(i=>nodes[i].name?.split(':').at(-1));
  const inverse=m=>[m[0],m[4],m[8],0,m[1],m[5],m[9],0,m[2],m[6],m[10],0,0,0,0,1];
  function relativeRotations(){
    const out={};
    for(let j=0;j<meta.joints.length;j++){
      const id=meta.joints[j],parent=jointIndex[parents[id]];
      const m=Array.from(matrices.subarray(j*16,j*16+16));
      m[12]=m[13]=m[14]=0;
      const delta=parent===undefined?m:mul(inverse(matrices.subarray(parent*16,parent*16+16)),m);
      out[names[j]]=parent===undefined?mul(delta,back):mul(pelvisToForward,mul(delta,back));
    }
    return out;
  }
  return {pose,mesh:m,weapon,pp,nn,clips,relativeRotations};
}
export async function loadEnergyRig(renderer,{signal}={}){
  const {gl}=renderer;
  const [meta,bin,replacement]=await Promise.all([
    checked(A('rig.json'),'json',signal),checked(A('rig.bin'),'arrayBuffer',signal),
    loadNewHero(renderer,'energia').catch(error=>{console.warn('Maga atualizada indisponível; usando a anterior.',error);return null;})
  ]);
  const {pose,mesh,weapon,pp,nn,clips,relativeRotations}=makeEnergySampler(meta,bin);
  const rest=pose(null,0),scale=1.72/(rest.top-rest.floor);
  const w=renderer.mesh({...weapon,uv:new Float32Array(weapon.p.length/3*2)});
  let gpu,texture;
  if(!replacement){
    const img=await checked(A('atlas.webp'),'blob',signal).then(b=>createImageBitmap(b));
    gpu=renderer.mesh({p:pp,n:nn,uv:mesh.uv,c:new Float32Array(pp.length).fill(1)},mesh.indices);
  for(const [b,v] of [[gpu.p,pp],[gpu.n,nn]]){gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,v,gl.DYNAMIC_DRAW);}
    texture=gl.createTexture();
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  img.close();
  }
  // The lab's lance ribbon follows the real animated weapon, not the player origin.
  const trailGpu=renderer.mesh(blank()), history=[];
  const ident=mat(), trailDark=[.06,.21,.56], trailBright=[.37,.89,1];
  let prevStep=-1,prevSample=-1,lastHands=null,lastOccluder=null;
  function drawRibbon(weaponWorld,act){
    if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    const blade=f=>[weaponWorld[12]+weaponWorld[0]*f,weaponWorld[13]+weaponWorld[1]*f,weaponWorld[14]+weaponWorld[2]*f];
    if(act.step!==prevStep||act.sample<prevSample){history.length=0;prevStep=act.step;}
    if(act.sample!==prevSample||!history.length)history.unshift({inner:blade(.18),tip:blade(1),t:act.sample});
    prevSample=act.sample;
    while(history.length>18||history.at(-1)&&act.sample-history.at(-1).t>.28)history.pop();
    if(history.length<2)return;
    const v=blank(),normal=[0,1,0],weight=smooth(0,.20,act.sample);
    for(let n=1;n<history.length;n++){
      const a=history[n-1],b=history[n];
      const bright=h=>trailBright.map(c=>c*(1-clamp((act.sample-h.t)/.28,0,1))**1.6);
      const dark=h=>trailDark.map(c=>c*(1-clamp((act.sample-h.t)/.28,0,1))**2);
      triCols(v,a.tip,a.inner,b.inner,bright(a),dark(a),dark(b),normal,normal,normal);
      triCols(v,a.tip,b.inner,b.tip,bright(a),dark(b),bright(b),normal,normal,normal);
    }
    const enabled=gl.isEnabled(gl.BLEND),depth=gl.getParameter(gl.DEPTH_WRITEMASK);
    const src=gl.getParameter(gl.BLEND_SRC_RGB),dst=gl.getParameter(gl.BLEND_DST_RGB),srcA=gl.getParameter(gl.BLEND_SRC_ALPHA),dstA=gl.getParameter(gl.BLEND_DST_ALPHA);
    gl.enable(gl.BLEND);gl.depthMask(false);gl.blendFunc(gl.SRC_ALPHA,gl.ONE);
    try{
      for(const key of ['p','n','c','uv']){gl.bindBuffer(gl.ARRAY_BUFFER,trailGpu[key]);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(v[key]),gl.DYNAMIC_DRAW);}
      trailGpu.count=v.p.length/3;
      renderer.draw(trailGpu,ident,{alpha:weight*.73,glow:1.22});
    }finally{gl.depthMask(depth);gl.blendFuncSeparate(src,dst,srcA,dstA);if(!enabled)gl.disable(gl.BLEND);}
  }
  function draw(player,act,time=0,portrait=false){
    const punching=!!player.punchV6&&!(player.evadeProgress>0);
    const clip=punching?null:(act?.clip);
    let wm;
    if(replacement&&player.evadeProgress>0&&!portrait){
      lastOccluder=replacement.draw(player,time,'dash',player.evadeProgress,{portrait});lastHands=null;
    }else if(replacement&&punching){
      lastOccluder=replacement.draw(player,time,'melee',player.punchV6.progress,{portrait});lastHands=null;
    }else if(replacement&&!clip){
      lastOccluder=replacement.draw(player,time,null,0,{portrait});
      lastHands=null;
    }else{
      const {floor,weaponMatrix,palms}=pose(clip,act?.sample??0,player,punching?null:act?.previous,act?.previousT,act?.blend);
      const model=mat(player.x,player.y-(clip?rest.floor:floor)*scale+(punching?punchV6Lift(player)*scale:0),player.z,player.rot,scale);
      lastOccluder={model,positions:pp,indices:mesh.indices,base:[player.x,player.y,player.z]};
      if(punching&&!portrait){const hand=mul(model,palms[0]);renderer.punchHandWorld=[hand[12],hand[13],hand[14]];}
      lastHands=!punching&&act?.field?{
        base:[player.x,player.y,player.z],
        points:palms.map(p=>{const a=mul(model,p);return [a[12],a[13],a[14]];})
      }:null;
      if(replacement){
        const casting=portrait?null:castPosePacket(energyCastVisual(act));
        lastOccluder=replacement.draw(withCastPose(player,casting),time,clip,0,{portrait,rotations:relativeRotations()});
        const hands=['RightHandMiddle1','LeftHandMiddle1'].map(lastOccluder.bone);
        if(lastHands)lastHands.points=hands.map(a=>[a[12],a[13],a[14]]);
        if(act?.id==='energyLance'){
          // Keep the lab's lance orientation and trail. Move them with the
          // new hand, preserving the original offset from the grip.
          wm=mul(model,weaponMatrix);
          const grip=mul(model,palms[0]),dst=hands[0];
          for(let i=12;i<15;i++)wm[i]+=dst[i]-grip[i];
        }
      }else{
        for(const [b,v] of [[gpu.p,pp],[gpu.n,nn]]){gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferSubData(gl.ARRAY_BUFFER,0,v);}
        gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);
        renderer.draw(gpu,model,{textured:1,tint:[1,.35,.28],tintAmt:player.hitFlash>0?.62:0,glow:player.invuln>.15?.25:0});
        wm=mul(model,weaponMatrix);
      }
    }
    if(!punching&&act?.id==='energyLance'&&wm){
      renderer.draw(w,wm,{glow:.96});
      drawRibbon(wm,act);
    }else if(history.length){history.length=0;prevStep=prevSample=-1;}
  }
  return {draw,clips,scale,version:replacement?.version??'anterior',get hands(){return lastHands;},get occluder(){return lastOccluder;}};
}
