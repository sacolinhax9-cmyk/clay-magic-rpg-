import {decodeRiggedCharacter,createWeightedSkin} from './ninja-hero.js?v=ritmo-original'
import {mat,matTRS,mul,smooth,clamp} from './math.js'
import {blank,branch,crystal,ellipsoid} from './gl.js?v=vale-vivo2-fix1'
import {ninjaGait} from './ninja-gait-20.js'
import {locomotionAt,combineLocomotion,locomotionMatrices,labJointNames} from './hero-staff-transfer.js?v=vale-vivo2-fix1'

const ident=mat()
export function mageFrame(p){
 const phase=(p.importedGaitPhase??p.phase??0)/(2*Math.PI)
 const sample=key=>locomotionAt(key,phase*ninjaGait[key].duration)
 const gait=combineLocomotion(sample('walk'),sample('run'),smooth(.10,.86,p.gaitRun||0))
 const still={...gait,frame:gait.frame.map((_,i)=>i>=3&&(i-3)%4===3?1:0)}
 let frame=combineLocomotion(still,gait,smooth(.035,.66,p.moving||0))
 if(p.gaitAir||p.land>0){
  const age=p.gaitAirAge||0
  const t=p.gaitAir?(p.vy>=0?Math.min(.48,age*1.35):clamp(.52-p.vy*.055,.52,.76)):.76+2*(p.landAge||0)
  frame=combineLocomotion(frame,locomotionAt('jump',t),p.gaitAir?smooth(0,.085,age):1-smooth(.04,.225,p.landAge||0))
 }
 return frame
}
export async function loadWizard(renderer,{signal}={}){
 const {gl}=renderer,raw=await decodeRiggedCharacter('./assets/Mago2.0.glb',{signal})
 const scale=1.72/.98108
 const sourceNodeToBone=Object.fromEntries(raw.jointIds.map((id,i)=>[id,i]))
 const rig=raw.jointIds.map((id,i)=>{
   const parent=sourceNodeToBone[raw.parents[id]]??-1
   const delta=[12,13,14].map(k=>scale*(raw.jointsWorld[i][k]-(raw.jointsWorld[parent]?.[k]||0)))
   return [raw.names[i].replace('mixamorig:',''),parent,...delta]
 })
 // In this GLB jointWorld * inverseBind already includes the mesh's 90 degree turn.
 const skin=createWeightedSkin({...raw,meshWorld:ident},rig,{expectedBones:55,sourceNodeToBone,offset:[0,0,0],scale})
 const mesh=renderer.mesh({p:skin.pp,n:skin.nn,c:new Float32Array(skin.pp.length).fill(1),uv:raw.uv},raw.indices)
 for(const [k,arr] of [['p',skin.pp],['n',skin.nn]]){
  gl.bindBuffer(gl.ARRAY_BUFFER,mesh[k]);gl.bufferData(gl.ARRAY_BUFFER,arr,gl.DYNAMIC_DRAW)
 }
 const tex=gl.createTexture()
 gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex)
 gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false)
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,raw.pic)
 for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.LINEAR)
 for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE)
 const staff=blank()
 branch(staff,[0,-.5,0],[0,.7,0],.023,.036,'643456',9)
 for(const y of [-.46,.45,.53])ellipsoid(staff,0,y,0,.05,.035,.05,'ffc271',0,9,5)
 for(const s of [-1,1])branch(staff,[0,.55,0],[s*.125,.766,0],.046,.023,'e89a4e',8)
 crystal(staff,0,.66,0,.105,'b673ff')
 const staffMesh=renderer.mesh(staff)
 const slots=Object.fromEntries(rig.map(([name],i)=>[name,i]))
 const joints=Object.entries(labJointNames).map(([id,name])=>[+id,slots[name]])
 if(joints.some(([,i])=>i===undefined))throw Error('Esqueleto do Mago incompatível')
 const draw=(p,time,action,progress,a)=>{
   const frame=mageFrame(p),rot=locomotionMatrices(frame)
   // Retain the shorter wizard’s balance beneath the oversized hood.
   const angles=[]
   for(const [key,i] of joints)angles[i]=rot.get(key)
   const pose=p.ninja?.isStaff?p.ninja.rotations:null
   const bones=[]
   for(let i=0;i<rig.length;i++){
     const [name,parent,x,y,z]=rig[i]
     let local=angles[i]||ident
     const arm=name==='LeftArm'||name==='RightArm'
     if(pose?.[name])local=pose[name].length===16?pose[name]:matTRS(0,0,0,...pose[name])
     if(arm&&!p.ninja?.dualStaff)local=mul(local,matTRS(0,0,0,0,0,name==='LeftArm'?-.36:.42))
     if(name==='LeftForeArm'&&!p.ninja?.dualStaff)local=mul(local,matTRS(0,0,0,-.58,0,0))
     if(name==='Spine'&&!p.ninja?.dualStaff)local=mul(local,matTRS(0,0,0,.022*Math.sin(3*time)-.14*(p.gaitRun||0),0,0))
     const m=mul(mat(x,y,z),local)
     bones[i]=parent<0?m:mul(bones[parent],m)
   }
   skin.deform(bones)
   let floor=Infinity
   for(let i=1;i<skin.pp.length;i+=3)floor=Math.min(floor,skin.pp[i])
   const off=p.gaitAir?-floor*(1-smooth(0,.12,p.gaitAirAge||0)): -floor
   const model=mat(p.x,p.y+off,p.z,p.rot)
   for(const [key,arr] of [['p',skin.pp],['n',skin.nn]]){
     gl.bindBuffer(gl.ARRAY_BUFFER,mesh[key]);gl.bufferSubData(gl.ARRAY_BUFFER,0,arr)
   }
   gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex)
   renderer.draw(mesh,model,{textured:1,tint:[1,.35,.28],tintAmt:p.hitFlash>0?.65:0,glow:Math.max(a.flare,p.invuln>.15?.25:0)})
   const hand=bones[slots.LeftHandMiddle1]
   const bone=name=>{const i=slots[name];return i===undefined?null:mul(model,bones[i]);};
   if(!renderer.importedStaff?.draw(bone,'mage',p,a.flare,tex))renderer.draw(staffMesh,mul(model,matTRS(hand[12],hand[13]+.022,hand[14],.12+a.hit*.96-a.load*.46,-a.yaw*.42,-.19-.32*a.hit)),{glow:a.flare})
 }
 draw.texture=tex
 return draw
}
