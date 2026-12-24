import {punchV6Pose,preservePunchV6Gait,punchV6Lift} from './hero-punch-v6.mjs';
import {dodgeMeshFloor} from './vale-dodge-contact.mjs?v=vale-vivo3';
import {heroEvading,sampleHeroEvade} from './vale-dodge-pose.mjs?v=vale-vivo3';
import {createBakedLegCloth,applyBakedLegCloth} from './hero-leg-cloth-runtime.mjs?v=vale-vivo2-fix1';
import {patchMageCape,createClothRun} from './hero-cloth-fix.mjs?v=roupas1';
import {rpgJumpActive,sampleRpgJump} from './rpg-motion.mjs?v=vale-vivo2-fix1';
import {castBasePalette,composeCastPalette} from './conjuracao.mjs?v=vale-vivo2-fix1';
import {createRig,pose,skinMesh} from './cogumela.js?v=22';
import {sampleStaffCompatibleLocomotion,overlayStaffOnAuthoredGait,preserveStaffLowerDuringFade,selectStaffGaitKey} from './hero-staff-transfer.js?v=vale-vivo2-fix1';
import {createCogumelaClips} from './cogumela-clips.js?v=vale-vivo2';
import {parseGLB} from './glb.js?v=duelo3';
import {blank,branch,crystal,ellipsoid} from './gl.js?v=vale-vivo2-fix1';
import {mat,matTRS,mul,smooth} from './math.js';

const filenames={mage:'mago',energia:'maga',nexus:'nexus'};
const heights={mage:1.72,energia:1.72,nexus:1.62};
const rests={LeftArm:[0,0,-.24],RightArm:[0,0,.24],LeftForeArm:[-.2,0,0],RightForeArm:[-.2,0,0]};
const selectClip=(p)=>p.moving>.045?(p.gaitRun>.52||p.ninja?.clip==='run'?'run':'walk'):'look_around';

export function heroRigData({gltf,readAccessor:R}){
 const primitive=gltf.meshes[0].primitives[0], skin=gltf.skins[0];
 const attr=k=>R(primitive.attributes[k]).data;
 const p=attr('POSITION'),n=attr('NORMAL'),uv=attr('TEXCOORD_0'),j=attr('JOINTS_0'),w=attr('WEIGHTS_0');
 const indices=R(primitive.indices).data,bind=R(skin.inverseBindMatrices).data;
 const rig=createRig(gltf,skin,bind),authored=createCogumelaClips(gltf,skin,R);
 for(const key of ['walk','look_around','run','jump'])if(!authored.clips.has(key))throw Error('Clipe ausente: '+key);
 const {min,max}=gltf.accessors[primitive.attributes.POSITION];
 const m=gltf.materials[primitive.material];
 const image=gltf.images[gltf.textures[m.pbrMetallicRoughness.baseColorTexture.index].source];
 return {p,n,uv,j,w,indices,rig,authored,image,min,max};
}

export async function loadNewHero(renderer,hero){
 const {gl,U}=renderer;
 let raw,r,version='4.0';
 try{raw=await parseGLB(new URL('../assets/'+filenames[hero]+'-4-0-jogavel.glb?v=herois4-raildo11',import.meta.url));r=heroRigData(raw);}catch(error){console.warn('Modelo 4.0 indisponível, preservando herói anterior:',hero,error);version='3.0';raw=await parseGLB(new URL('../assets/'+filenames[hero]+'-3-0-jogavel.glb?v=locomocao63-raildo4',import.meta.url));r=heroRigData(raw);}
 const {p,n,uv,j,w,indices,rig,authored,image,min,max}=r;
 if(version==='4.0'&&hero==='mage')patchMageCape(j,w);
 const clothRun=version==='4.0'?createClothRun(hero,indices,p.length/3):null;
 const legCloth=version==='4.0'?createBakedLegCloth(hero,indices,p):null;
 const positions=new Float32Array(p.length),normals=new Float32Array(n.length);
 const scale=heights[hero]/(max[1]-min[1]),mesh=renderer.mesh({p,n,uv,c:new Float32Array(p.length).fill(1)},indices);
 for(const [b,v] of [[mesh.p,p],[mesh.n,n]]){gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,v,gl.DYNAMIC_DRAW);}
 const blob=new Blob([raw.readView(image.bufferView)],{type:image.mimeType});
 let img,url,texture;
 try{
   if(typeof createImageBitmap==='function'){
     try{img=await createImageBitmap(blob,{imageOrientation:'none',premultiplyAlpha:'none'});}catch{}
   }
   if(!img){url=URL.createObjectURL(blob);img=new Image();img.src=url;await img.decode();}
   texture=gl.createTexture();
   gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);
   gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
   for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.LINEAR);
   for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);
 }finally{img?.close?.();if(url)URL.revokeObjectURL(url);}
 const kit={palette:null,skinFloor:min[1],state:null,start:0,last:-Infinity,frame:-1,out:null};
 function draw(player,time=0,id=null,progress=0,options={}){
   const dodge=heroEvading(player,id,options.portrait);
   const punching=!dodge&&!!player.punchV6;
   const staffEligible=hero!=='energia'&&!punching;
   const conjuration=!dodge&&!punching&&!options.portrait?player.ninja?.conjuration:null;
   const staffGait=!dodge&&staffEligible&&id==='melee'&&player.ninja?.dualStaff?player.ninja.gaitLayer:null;
   const rpgAir=rpgJumpActive(authored,player);
   const authoredKey=!dodge&&!punching&&!id?(rpgAir?'jump':!player.gaitAir&&!(player.land>0&&player.landAge<.18)?selectClip(player):null):null;
   const key=options.portrait?'menu:':'play:';
   const cache=options.portrait?(kit.menu??={palette:null,skinFloor:min[1],state:null,start:0,last:-Infinity,frame:-1,out:null}):kit;
   const state=key+(dodge?'evade':punching?'punch-v6:'+player.punchV6.index+':'+!!player.punchV6.charging:conjuration?'conjure:'+conjuration.id:(authoredKey??id??'air'));
   const fps=authoredKey==='look_around'?24:60;
   const frame=Math.floor(time*fps);
   // Both views use the same GPU buffer; upload when returning from the menu too.
   if(frame!==cache.frame||state!==cache.state||kit.buffer!==cache){
     if(state!==cache.state){
       cache.out=time>=cache.last&&time-cache.last<.23?cache.palette:null;
       cache.staffRecovery=cache.wasMovingStaff===true;
       cache.state=state;cache.start=time;
     }
     const t=Math.max(0,time-cache.start);
     authored.clothPose=null;
     let palette,gaitPalette=null,punchResult=null;
     const castingBase=conjuration?castBasePalette(authored,player,t):null;
     if(dodge){
       palette=sampleHeroEvade(rig,hero,player.evadeProgress??progress);
     }else if(punching){
       punchResult=punchV6Pose(rig,authored,player,t);
       palette=punchResult.palette;
     }else if(castingBase){
       gaitPalette=castingBase;
       palette=composeCastPalette(rig,castingBase,conjuration);
     }else if(authoredKey){
       palette=rpgAir?sampleRpgJump(authored,player):sampleStaffCompatibleLocomotion(authored,authoredKey,player,t);
       if(cache.staffRecovery&&(authoredKey==='walk'||authoredKey==='run'))gaitPalette=palette;
     }
     else {
       const rot=pose(rig.bones,player,time,id,progress);
       for(const [name,a] of Object.entries(rests)){const k=rig.bones[name],b=rot[k]??[0,0,0];rot[k]=b.map((v,i)=>v+(a[i]??0));}
       if(player.ninja?.isStaff&&id)for(const [name,a] of Object.entries(player.ninja.rotations)){
         if(rig.bones[name]===undefined)continue;
         rot[rig.bones[name]]=staffGait?.attackRotations[name]??a;
       }
       if(options.rotations)for(const [name,a] of Object.entries(options.rotations)){
         if(rig.bones[name]!==undefined)rot[rig.bones[name]]=a;
       }
       // createRig reuses its internal palette; snapshot the array for fades.
       palette=rig.animate(rot).slice();
       if(staffGait){
         gaitPalette=sampleStaffCompatibleLocomotion(authored,selectStaffGaitKey(player),player,t);
         palette=overlayStaffOnAuthoredGait(rig,palette,gaitPalette,staffGait?.weight??1);
       }
     }
     const fade=smooth(0,dodge ? .045 : id ? .09 : .16,t);
     if(cache.out&&fade<1){
       palette=palette.map((m,i)=>m.map((v,j)=>cache.out[i][j]+(v-cache.out[i][j])*fade));
       if(gaitPalette)palette=preserveStaffLowerDuringFade(rig,palette,gaitPalette,staffGait?.weight??1);
       if(punchResult)palette=preservePunchV6Gait(rig,palette,punchResult);
     }
     else cache.out=null;
     cache.wasMovingStaff=!!punchResult?.gait||!!staffGait||!!(castingBase&&player.moving>.045);
     cache.palette=palette;
     cache.skinFloor=skinMesh(p,n,j,w,palette,positions,normals,min[1]+(max[1]-min[1])*.13);
     if(dodge)cache.skinFloor=dodgeMeshFloor(positions,scale);
     if(clothRun&&authored.clothPose?.key==='run')clothRun(positions,normals,authored.clothPose.time,gaitPalette?1:fade);
     if(!dodge&&!id&&!player.gaitAir)applyBakedLegCloth(legCloth,authored,player,positions,normals,cache.out?fade:1);
     gl.bindBuffer(gl.ARRAY_BUFFER,mesh.p);gl.bufferSubData(gl.ARRAY_BUFFER,0,positions);
     gl.bindBuffer(gl.ARRAY_BUFFER,mesh.n);gl.bufferSubData(gl.ARRAY_BUFFER,0,normals);
     cache.frame=frame;kit.buffer=cache;
   }
   cache.last=time;
   const aerial=(!rpgAir&&player.gaitAir)?smooth(0,.12,player.gaitAirAge??.12):0;
   const sole=Number.isFinite(cache.skinFloor)?cache.skinFloor:min[1];
   // Correct penetration but keep both boots off the ground during flight.
   const floor=authoredKey==='run'?Math.min(sole,min[1]):sole;
   const model=mat(player.x,player.y-(floor+(min[1]-floor)*aerial)*scale+(punching?punchV6Lift(player)*scale:0),player.z,player.rot,scale);
   const bone=(name)=>{const i=rig.bones[name];return i===undefined||!cache.palette[i]?null:mul(model,mul(cache.palette[i],mat(...rig.pivots[i])));};
   gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);gl.uniform1i(U.uTex,0);
   renderer.draw(mesh,model,{textured:1,heroToon:version==='4.0',tint:[1,.35,.28],tintAmt:player.hitFlash>0?.65:0,glow:Math.max(options.flare||0,player.invuln>.15?.25:0)});
   if(punching&&!options.portrait){
     const hand=bone('RightHandMiddle1')??bone('RightHand');
     if(hand)renderer.punchHandWorld=[hand[12],hand[13],hand[14]];
   }
   return {model,positions,indices,bone,base:[player.x,player.y,player.z],clip:authoredKey};
 }
 return {draw,texture,version};
}
