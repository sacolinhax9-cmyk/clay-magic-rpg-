import { matTRS, mix, smooth } from './math.js';
import { nexusMotion, waistShader, walkTorso } from './locomotion.js';
import { nexusComboPose } from './nexus-combo.js';
import { nexusCastPose, nexusRecoil, nexusSupportFoot } from './nexus-pose.js';

export function createOriginalNexus(renderer, assets, nexusInfo) {
 const { gl } = renderer;
 let nexusOriginal = null, nexusLoading = false, gameplayLOD=null;
 async function prepareLOD(){
  if(gameplayLOD)return true;
  try{
   const r=await fetch(new URL('../assets/nexus-doom-lod-v61.bin',import.meta.url));if(!r.ok)return false;
   const data=await r.arrayBuffer(),d=new DataView(data);
   if(d.getUint32(0,true)!==0x3136584e)return false;
   const vertices=d.getUint32(4,true),count=d.getUint32(8,true);
   if(!vertices||!count||count%3||data.byteLength!==12+32*vertices+4*count)return false;
   let offset=12;
   const upload=(n,target)=>{const b=gl.createBuffer();gl.bindBuffer(target,b);gl.bufferData(target,new Uint8Array(data,offset,n),gl.STATIC_DRAW);offset+=n;return b;};
   gameplayLOD={pos:upload(vertices*12,gl.ARRAY_BUFFER),norm:upload(vertices*12,gl.ARRAY_BUFFER),uv:upload(vertices*8,gl.ARRAY_BUFFER),index:upload(count*4,gl.ELEMENT_ARRAY_BUFFER),count};
   return true;
  }catch{return false;}
 }
 function shader(kind,code) {
  const sh=gl.createShader(kind);gl.shaderSource(sh,code);gl.compileShader(sh);
  if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS)){const msg=gl.getShaderInfoLog(sh);gl.deleteShader(sh);throw Error(msg);}
  return sh;
 }

async function loadOriginalNexus(blob, profile='original'){
 if(nexusLoading)return;nexusLoading=true;let resources=[],textures=[],program=null;
 try{
  const mobile = profile==='mobile';
  const textureSize=mobile?2048:4096;
  nexusInfo('Lendo modelo…');const header=new DataView(await blob.slice(0,20).arrayBuffer());if(header.getUint32(0,true)!==0x46546c67||header.getUint32(4,true)!==2||header.getUint32(8,true)!==blob.size)throw Error('GLB inválido');
  const length=header.getUint32(12,true),j=JSON.parse(new TextDecoder().decode(await blob.slice(20,20+length).arrayBuffer())),off=28+length,primitive=j.meshes[0].primitives[0];
  const indexAccessor=j.accessors[primitive.indices];
  const trustedShape=mobile
    ? indexAccessor.count>0&&indexAccessor.count<=1800000&&indexAccessor.count%3===0
    : indexAccessor.count===14661456;
  if(j.meshes.length!==1||j.meshes[0].primitives.length!==1||indexAccessor.componentType!==5125||!trustedShape)
    throw Error('A geometria incluída do Nexus não corresponde à edição.');
  if(!gl.getExtension('OES_element_index_uint'))throw Error('Este WebGL não aceita índices de 32 bits');
  if(gl.getParameter(gl.MAX_TEXTURE_SIZE)<textureSize)throw Error('A GPU não suporta texturas de '+textureSize+' px.');
  const derivatives=!!gl.getExtension('OES_standard_derivatives');
  const v=`attribute vec3 pos,norm;attribute vec2 uv;uniform mat4 vp,model;uniform vec4 feet,body,walkBody;uniform vec2 footSide,toes,cape;uniform vec3 staff,freeArm;varying highp vec3 world,n;varying highp vec2 st;
    ${waistShader}
    void main(){vec3 posed=pos;
    // Calibrated in the unrigged model's bind space. Its right boot crosses
    // the centre line and the staff, not a third leg, reaches the floor.
    float y=pos.y;
    float shaftX=.139+y*(.173+.083*y), shaftZ=.178-.114*y;
    float shaftProfile=max(abs(pos.x-shaftX)*20.,abs(pos.z-shaftZ)*18.);
    float shaft=1.-smoothstep(.79,1.28,shaftProfile);
    float finial=smoothstep(.222,.280,pos.x)*smoothstep(.58,.68,y)*smoothstep(-.044,.029,pos.z);
    float prop=max(shaft,finial);
    float bootSide=smoothstep(-.084,-.041,pos.x);
    float leftBoot=smoothstep(-.255,-.203,pos.x)*(1.-smoothstep(-.074,-.050,pos.x));
    float rightBoot=smoothstep(-.078,-.030,pos.x)*(1.-smoothstep(.107,.151,pos.x));
    float bootZone=max(leftBoot,rightBoot)*smoothstep(-.119,-.064,pos.z)*(1.-prop);
    float foot=bootZone*(1.-smoothstep(.077,.204,y));
    float shin=bootZone*smoothstep(.058,.154,y)*(1.-smoothstep(.204,.351,y));
    vec2 nextFoot=mix(feet.xy,feet.zw,bootSide);
    float toe=mix(toes.x,toes.y,bootSide)*foot;
    // Heel/toe pivots remain near the current support plane; the shin takes
    // a smaller, smoother share of the same foot drive under the robe.
    float toePivot=mix(-.041,.091,smoothstep(-.16,.16,toe));
    vec3 bootPivot=vec3(0.,.026,toePivot);
    posed=waistRotate(posed-bootPivot,vec3(toe,0.,0.))+bootPivot;
    posed.y=max(0.,posed.y);
    posed.zy+=nextFoot*foot+vec2(.22*nextFoot.x+.13*max(0.,nextFoot.y),.14*max(0.,nextFoot.y))*shin;
    posed.x+=mix(footSide.x,footSide.y,bootSide)*(foot+.19*shin);
    float hips=mix(smoothstep(.13,.56,y),.83,prop);
    vec3 upper=waistPose(posed,body,hips);
    vec3 pn=waistRotate(norm,body.xyz*hips+vec3(toe,0.,0.));
    if (abs(staff.x)+abs(staff.y)+abs(staff.z)>.001 && pos.x>.11) {
      float hold=max(prop,smoothstep(.15,.35,pos.x)*smoothstep(.14,.31,pos.y));
      vec3 hinge=waistPose(vec3(.226,.401,.132),body,.83);
      upper=waistRotate(upper-hinge,staff*hold)+hinge;
      pn=waistRotate(pn,staff*hold);
    }
    if (abs(freeArm.x)+abs(freeArm.z)>.001 && pos.x<-.14 && pos.y<.64) {
      float hold=smoothstep(.14,.34,-pos.x)*smoothstep(.20,.33,pos.y)*(1.-smoothstep(.52,.64,pos.y));
      vec3 hinge=waistPose(vec3(-.23,.43,.036),body,.75);
      upper=waistRotate(upper-hinge,freeArm*hold)+hinge;
      pn=waistRotate(pn,freeArm*hold);
    }
    if (abs(cape.x)+abs(cape.y)>.001 && pos.z<-.055 && pos.y<.63) {
      float hem=smoothstep(.055,.165,-pos.z)*(1.-smoothstep(.28,.63,pos.y))*smoothstep(.07,.20,pos.y)
        *(1.-smoothstep(.19,.32,abs(pos.x)))*(1.-prop);
      vec3 turn=vec3(cape.x,0.,cape.y)*hem;
      vec3 hinge=waistPose(vec3(0.,.52,-.09),body,.88);
      upper=waistRotate(upper-hinge,turn)+hinge;
      pn=waistRotate(pn,turn);
    }
    // Only the low rear garment yields when a heel sweeps back. The
    // calibrated bind-space mask excludes the boots and the staff.
    if (pos.z<-.074 && y<.40) {
      float rearStep=max(0.,-mix(feet.x,feet.z,bootSide));
      float drape=smoothstep(.074,.128,-pos.z)*(1.-smoothstep(.19,.40,y))*(1.-prop);
      float clearance=smoothstep(.043,.102,rearStep);
      float behind=-.080-rearStep;
      upper.z-=drape*clearance*min(.20,max(0.,upper.z-behind));
    }
    if (abs(walkBody.x)+abs(walkBody.y)+abs(walkBody.z)+abs(walkBody.w)>.0001) {
      // Use the undistorted mesh height: passing through a lifted stride
      // cannot bring a boot into the thorax mask. The outboard grip and
      // visible shaft follow the same pelvis rotation, not a second swing.
      float torso=smoothstep(.195,.49,pos.y)*(1.-smoothstep(.001,.025,foot));
      float motion=mix(torso,.92,prop);
      vec3 turn=walkBody.xyz*motion;
      vec3 hinge=vec3(0.,.32,0.);
      upper=waistRotate(upper-hinge,turn)+hinge+vec3(walkBody.w*motion,0.,0.);
      pn=waistRotate(pn,turn);
    }
    vec4 w=model*vec4(upper,1.);world=w.xyz;n=normalize(mat3(model)*pn);st=uv;gl_Position=vp*w;}`;
  const f=(derivatives?'#extension GL_OES_standard_derivatives : enable\n':'')+`precision highp float;varying highp vec3 world,n;varying highp vec2 st;uniform sampler2D baseMap,rmMap,normalMap;uniform vec3 eye;uniform float glow,doomNight;void main(){vec3 N=normalize(n);`+(derivatives?`vec3 q1=dFdx(world),q2=dFdy(world);vec2 s1=dFdx(st),s2=dFdy(st);float det=s1.x*s2.y-s1.y*s2.x;if(abs(det)>1.e-10){vec3 T=normalize((q1*s2.y-q2*s1.y)*sign(det));T=normalize(T-N*dot(N,T));vec3 B=normalize(cross(N,T))*sign(det);vec3 nm=texture2D(normalMap,st).xyz*2.-1.;N=normalize(mat3(T,B,N)*nm);}`:'')+`vec3 base=texture2D(baseMap,st).rgb;vec3 rm=texture2D(rmMap,st).rgb;float rough=clamp(rm.g,.08,1.),metal=rm.b;vec3 L=normalize(vec3(-.55,1.,.45)),V=normalize(eye-world),H=normalize(L+V);float diff=max(dot(N,L),0.),spec=pow(max(dot(N,H),0.),mix(100.,7.,rough));vec3 c=base*(.66+.46*diff)*(1.-metal*.12)+mix(vec3(.045),base,metal)*spec*(1.-rough*.65)+base*glow;float fog=smoothstep(22.,53.,distance(eye,world));c=mix(c,c*vec3(.68,.32,.47)+vec3(.068,.01,.026),doomNight);gl_FragColor=vec4(mix(c,mix(vec3(.72,.81,.69),vec3(.42,.012,.057),doomNight),fog*.88),1.);}`;
  program=gl.createProgram();let vs=shader(gl.VERTEX_SHADER,v),fs=shader(gl.FRAGMENT_SHADER,f);gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);gl.deleteShader(vs);gl.deleteShader(fs);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  const attrs={},un={};for(const k of ['pos','norm','uv'])attrs[k]=gl.getAttribLocation(program,k);for(const k of ['vp','model','eye','baseMap','rmMap','normalMap','glow','doomNight','feet','body','walkBody','footSide','toes','cape','staff','freeArm'])un[k]=gl.getUniformLocation(program,k);
  const sizes={SCALAR:1,VEC2:2,VEC3:3,VEC4:4};
  async function uploadAccessor(i,target){let a=j.accessors[i],b=j.bufferViews[a.bufferView];if(b.byteStride||a.sparse)throw Error('Formato de atributo inesperado');let start=off+(b.byteOffset||0)+(a.byteOffset||0),size=a.count*sizes[a.type]*({5125:4,5126:4}[a.componentType]);let arr=await blob.slice(start,start+size).arrayBuffer();if(arr.byteLength!==size)throw Error('GLB incompleto');let buf=gl.createBuffer();resources.push(buf);gl.bindBuffer(target,buf);gl.bufferData(target,arr,gl.STATIC_DRAW);let e=gl.getError();if(e!==gl.NO_ERROR)throw Error('Memória de GPU insuficiente ('+e+')');return buf;}
  nexusInfo('Geometria original…');const pos=await uploadAccessor(primitive.attributes.POSITION,gl.ARRAY_BUFFER),norm=await uploadAccessor(primitive.attributes.NORMAL,gl.ARRAY_BUFFER),uv=await uploadAccessor(primitive.attributes.TEXCOORD_0,gl.ARRAY_BUFFER),index=await uploadAccessor(primitive.indices,gl.ELEMENT_ARRAY_BUFFER);
  async function uploadTexture(tid){const im=j.images[j.textures[tid].source],b=j.bufferViews[im.bufferView];let imageBlob=blob.slice(off+(b.byteOffset||0),off+(b.byteOffset||0)+b.byteLength,im.mimeType);let image,url;try{if(typeof createImageBitmap==='function'){image=await createImageBitmap(imageBlob,{imageOrientation:'none',premultiplyAlpha:'none',colorSpaceConversion:'none'});}else throw Error('fallback');}catch(_){url=URL.createObjectURL(imageBlob);image=await new Promise((resolve,reject)=>{let i=new Image();i.onload=()=>resolve(i);i.onerror=reject;i.src=url;});}try{if(image.width!==textureSize||image.height!==textureSize)throw Error('A textura incluída não corresponde à edição.');let tx=gl.createTexture();textures.push(tx);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tx);gl.pixelStorei(gl.UNPACK_ALIGNMENT,4);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);if(gl.getError()!==gl.NO_ERROR)throw Error('Memória insuficiente para textura 4K');return tx;}finally{if(image.close)image.close();if(url)URL.revokeObjectURL(url);gl.bindTexture(gl.TEXTURE_2D,assets.mageTex);}}
  let m=j.materials[primitive.material],pbr=m.pbrMetallicRoughness;nexusInfo('Textura original 1/3…');const base=await uploadTexture(pbr.baseColorTexture.index);nexusInfo('Textura original 2/3…');const rm=await uploadTexture(pbr.metallicRoughnessTexture.index);nexusInfo('Textura original 3/3…');const nm=await uploadTexture(m.normalTexture.index);
  if(nexusOriginal){for(let b of nexusOriginal.resources)gl.deleteBuffer(b);for(let t of nexusOriginal.textures)gl.deleteTexture(t);gl.deleteProgram(nexusOriginal.program);}
  nexusOriginal={program,attrs,un,pos,norm,uv,index,base,rm,nm,count:j.accessors[primitive.indices].count,resources,textures,derivatives};nexusInfo(mobile?'Nexus · edição leve (texturas 2K)':'Nexus original · texturas 4K');
 }catch(e){for(let b of resources)gl.deleteBuffer(b);for(let t of textures)gl.deleteTexture(t);if(program)gl.deleteProgram(program);nexusInfo('Modelo original indisponível: '+(e.message||String(e)));}
 finally{nexusLoading=false;gl.useProgram(renderer.program);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,assets.mageTex);}
}
 function draw(p,time,action,progress,vp,eye,light=false){
  const n=nexusOriginal;if(!n)return false;
  const geo=light&&gameplayLOD?gameplayLOD:n;
  const m=p.ninja?.motion??nexusMotion(p,time);
  const cast=nexusCastPose(action,progress), strike=nexusComboPose(action,progress,p.visualCombo), recoil=nexusRecoil(p);
  const l=nexusSupportFoot(m.left,-1,cast,strike,m.air), r=nexusSupportFoot(m.right,1,cast,strike,m.air);
  const locomote=1-Math.max(strike.weight,cast.duet);
  const walk=p.ninja?null:action?null:walkTorso(p,time);
  const run=p.ninja||action?0:m.run*m.ground*(1-m.pivot);
  const airEase=action?0:smooth(0,.12,p.gaitAirAge??.16)*m.rise;
  const runner=Math.sin(p.phase-.48)*run;
  const freeSwing=p.ninja?.arms[0].pitch??(-.52*(walk?.shoulder||0)-.19*runner-.31*airEase);
  const stride=action ? .34 : mix(.405,.465,m.run*m.ground);
  const clearance=action ? .38 : .47;
  const model=matTRS(p.x,p.y,p.z,0,p.rot,0,1.62,1.62,1.62);
  gl.useProgram(n.program);
  gl.uniform3f(n.un.staff,
    (p.ninja?.arms[1].pitch??0)*(p.ninja?.isStaff?.66:.74)+strike.staffPitch+.55*cast.staffPitch+.18*cast.staffElbow+.15*recoil,
    (p.ninja?.arms[1].yaw??0)*(p.ninja?.isStaff?.64:.74)+strike.staffYaw+.62*cast.staffYaw,
    (p.ninja?.arms[1].roll??0)*(p.ninja?.isStaff?.81:.74)+strike.staffRoll+.34*cast.staffLateral);
  gl.uniform3f(n.un.freeArm,.37*cast.offPitch+.15*cast.offElbow+.18*recoil+freeSwing,p.ninja?.arms[0].yaw??0,(p.ninja?.arms[0].roll??0)-.38*cast.offLateral-.11*airEase);
  gl.uniform2f(n.un.footSide,l.lateral*.34,r.lateral*.34);
  gl.uniform2f(n.un.toes,l.toe*.78,r.toe*.78);
  gl.uniform2f(n.un.cape,.57*cast.capePitch+.22*(m.cape+.21)+(.20*m.run+.025)*m.ground*locomote-.16*strike.follow-.18*recoil-.052*Math.sin(p.phase-1.18)*run,.53*cast.capeRoll+.046*runner);
  const limit=(v,M)=>p.ninja?.isStaff?Math.max(-M,Math.min(M,v)):v;
  gl.uniform4f(n.un.body,limit(m.pitch*locomote+cast.pitch+strike.bodyPitch-.24*recoil,.27),
    limit(m.yaw*locomote+strike.turn+cast.yaw,.40),limit(m.roll*locomote+strike.bodyRoll+cast.roll-.10*recoil,.21),
    (m.bob*locomote+cast.bob+strike.bodyBob-.045*recoil)/1.62);
  gl.uniform4f(n.un.walkBody,(walk?.pitch||0)+.032*Math.cos(p.phase*2-.32)*run,
    (walk?.yaw||0)+.048*runner,(walk?.roll||0)-.046*Math.cos(p.phase-.58)*run,
    ((walk?.lateral||0)-.026*Math.cos(p.phase-.24)*run)/1.62);
  gl.uniformMatrix4fv(n.un.vp,false,vp);
  gl.uniformMatrix4fv(n.un.model,false,model);
  gl.uniform3fv(n.un.eye,eye);
  gl.uniform1f(n.un.glow,cast.glow+.17*strike.hit);
  gl.uniform1f(n.un.doomNight,renderer.doomNight||0);
  gl.uniform4f(n.un.feet,l.forward*stride,l.lift*clearance,r.forward*stride,r.lift*clearance);
  for(const [key,size] of [['pos',3],['norm',3],['uv',2]]){
    gl.bindBuffer(gl.ARRAY_BUFFER,geo[key]);gl.enableVertexAttribArray(n.attrs[key]);gl.vertexAttribPointer(n.attrs[key],size,gl.FLOAT,false,0,0);
  }
  for(const [i,key,tex] of [[0,'baseMap',n.base],[1,'rmMap',n.rm],[2,'normalMap',n.nm]]){
    if(n.un[key]===null)continue;
    gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,tex);gl.uniform1i(n.un[key],i);
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,geo.index);gl.drawElements(gl.TRIANGLES,geo.count,gl.UNSIGNED_INT,0);
  for(const i of Object.values(n.attrs))gl.disableVertexAttribArray(i);
  gl.useProgram(renderer.program);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,assets.mageTex);
  return true;
 }
 return {draw,prepareLOD,get lodReady(){return !!gameplayLOD;},load:loadOriginalNexus,get ready(){return !!nexusOriginal;}};
}

