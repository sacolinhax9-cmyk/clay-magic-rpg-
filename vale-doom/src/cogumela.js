import {punchV6Pose,preservePunchV6Gait,punchV6Lift} from './hero-punch-v6.mjs';
import {punchCogumelaWeights} from './hero-punch-v6-cloth.mjs';
import {dodgeMeshFloor} from './vale-dodge-contact.mjs?v=vale-vivo3';
import {heroEvading,sampleHeroEvade} from './vale-dodge-pose.mjs?v=vale-vivo3';
import {createBakedLegCloth,applyBakedLegCloth} from './hero-leg-cloth-runtime.mjs?v=vale-vivo2-fix1';
import {mantle} from './raildo-v11.js?v=63-run4';
import {rpgJumpActive,sampleRpgJump} from './rpg-motion.mjs?v=vale-vivo2-fix1';
import {castBasePalette,composeCastPalette} from './conjuracao.mjs?v=vale-vivo2-fix1';
import {sampleStaffCompatibleLocomotion,overlayStaffOnAuthoredGait,preserveStaffLowerDuringFade,selectStaffGaitKey} from './hero-staff-transfer.js?v=vale-vivo2-fix1';
import { cogumelaClipFor, createCogumelaClips } from './cogumela-clips.js?v=vale-vivo2';
import { applyCogumelaSteps } from './cogumela-step.js?v=033';
import { nexusMotion, walkTorso } from './locomotion.js';
import { meleePose } from './melee-pose.js';
import { parseGLB } from './glb.js?v=duelo3';
import { clamp, identity, mat, mul, smooth } from './math.js';

const HEIGHT = 1.7;
const mobile = typeof matchMedia==='function' && matchMedia('(pointer: coarse)').matches;
const IDLE_FPS = mobile ? 20 : 24, ACTION_FPS = mobile ? 30 : 60;

async function loadTexture(gl, image, bytes) {
  const url = URL.createObjectURL(new Blob([bytes], { type: image.mimeType }));
  try {
    const source = new Image();
    source.src = url;
    await source.decode();
    const texture = gl.createTexture();
    // Keep unit 0 reserved for the mage. UVs in this GLB already start at the top.
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, source);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const powerOfTwo = (n) => (n & (n - 1)) === 0;
    if (powerOfTwo(source.width) && powerOfTwo(source.height)) {
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    } else {
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    }
    gl.activeTexture(gl.TEXTURE0);
    return texture;
  } finally {
    URL.revokeObjectURL(url);
  }
}

// The auto-rig assigns the staff tip to a toe, the satchel to a thigh and
// part of the cap to the shoulders. Keep these clay pieces rigid by island.
// Weld UV seams for this lookup only, leaving geometry and the GLB intact.
export function fixAccessories(p, indices, joints, weights, bones) {
  const parent = new Uint16Array(p.length / 3);
  const weld = new Map();
  function root(i) {
    while (parent[i] !== i) {
      parent[i] = parent[parent[i]];
      i = parent[i];
    }
    return i;
  }
  for (let i = 0; i < parent.length; i++) {
    const key = p.subarray(3 * i, 3 * i + 3).join(',');
    if (!weld.has(key)) weld.set(key, i);
    parent[i] = weld.get(key);
  }
  for (let i = 0; i < indices.length; i += 3) {
    const a = root(indices[i]);
    parent[root(indices[i + 1])] = a;
    parent[root(indices[i + 2])] = a;
  }
  const bounds = new Map();
  for (let i = 0; i < parent.length; i++) {
    const id = root(i);
    if (!bounds.has(id)) bounds.set(id, { minX: Infinity, minY: Infinity, maxY: -Infinity });
    const part = bounds.get(id);
    part.minX = Math.min(part.minX, p[3 * i]);
    part.minY = Math.min(part.minY, p[3 * i + 1]);
    part.maxY = Math.max(part.maxY, p[3 * i + 1]);
  }
  // Measurements in this model's bind space (one unit tall, facing +Z).
  for (let i = 0; i < parent.length; i++) {
    const part = bounds.get(root(i));
    let rigid;
    if (part.minX > 0.17) rigid = bones.LeftHand;
    else if (part.maxY > 0.54) rigid = bones.Head;
    else if (part.minY > 0.16 && part.minY < 0.24) rigid = bones.Spine; // bag and strap
    else if (part.minY < 0.01 && p[3 * i + 1] >= 0.17) rigid = bones.Spine; // robe
    const offset = 4 * i;
    if (rigid !== undefined) {
      joints[offset] = rigid;
      weights[offset] = 1;
      weights.fill(0, offset + 1, offset + 4);
    } else if (part.minY < 0.01 && p[3 * i + 1] > 0.105) {
      // Boots and robe are one island. Fade leg influence into the waist so
      // taking a step does not lift or stretch the whole back of the robe.
      const hem = smooth(0.105, 0.17, p[3 * i + 1]);
      let weakest = offset;
      for (let k = offset + 1; k < offset + 4; k++) {
        if (weights[k] < weights[weakest]) weakest = k;
      }
      for (let k = offset; k < offset + 4; k++) weights[k] *= 1 - hem;
      joints[weakest] = bones.Spine;
      weights[weakest] += hem;
    }
  }
}

// In this Mixamo rig, inverse binds are rigid transforms. The joint pivot in
// mesh space is -Rᵀt. Animating about that pivot in bind axes is equivalent to
// posing the local joint then multiplying by its inverse bind matrix.
export function createRig(gltf, skin, inverseBinds) {
  const bones = {};
  const nodes = new Map(skin.joints.map((id, i) => [id, i]));
  const chain = [];
  function visit(id, parent) {
    const node = gltf.nodes[id];
    const index = nodes.get(id);
    if (index !== undefined) {
      bones[node.name.split(':').pop()] = index;
      const b = inverseBinds.subarray(index * 16, index * 16 + 16);
      const pivot = [0, 4, 8].map((j) => -(b[j] * b[12] + b[j+1] * b[13] + b[j+2] * b[14]));
      chain.push({ index, parent, pivot });
      parent = index;
    }
    for (const child of node.children || []) visit(child, parent);
  }
  for (const id of gltf.scenes[gltf.scene || 0].nodes) visit(id, null);

  const palette = Array(skin.joints.length);
  function animate(rotations) {
    for (const { index, parent, pivot } of chain) {
      const inherited = parent === null ? identity : palette[parent];
      const angles = rotations[index];
      if (!angles) {
        palette[index] = inherited;
        continue;
      }
      const [x, y, z] = angles.length === 16 ? [0,0,0] : angles;
      const cx = Math.cos(x), sx = Math.sin(x);
      const cy = Math.cos(y), sy = Math.sin(y);
      const cz = Math.cos(z), sz = Math.sin(z);
      const m = angles.length === 16 ? [...angles] : [
        cy * cz, cx * sz + sx * sy * cz, sx * sz - cx * sy * cz, 0,
        -cy * sz, cx * cz - sx * sy * sz, sx * cz + cx * sy * sz, 0,
        sy, -sx * cy, cx * cy, 0,
        0, 0, 0, 1,
      ];
      for (let r = 0; r < 3; r++) {
        m[12 + r] = pivot[r] - m[r] * pivot[0] - m[r+4] * pivot[1] - m[r+8] * pivot[2];
      }
      // Optional bind-space side shift on the waist, inherited only by the torso.
      if(angles.length!==16)m[12] += angles[3] ?? 0;
      palette[index] = mul(inherited, m);
    }
    return palette;
  }
  return { bones, animate, chain, pivots:Object.fromEntries(chain.map(q=>[q.index,q.pivot])) };
}

// Delayed position-independent layers. They use the current gait/landing
// clocks rather than an integrator, so pausing/sampling the portrait is safe.
export function cogumelaCapLag(player, motion, action, progress) {
  const h=player.phase||0, age=player.landAge??1, pivot=player.pivot;
  const gait=player.gaitAir?(player.moving||0)*(1-smooth(0,.12,player.gaitAirAge??.12)):motion.ground;
  const stride=gait*(.68+.32*motion.run)*(player.landFrom?smooth(0,.10,age):1);
  const sprint=(!action || action==='portrait') ? smooth(.30,.95,motion.run) : 0;
  const compress=smooth(.015,.082,age)*(1-smooth(.085,.165,age));
  const spring=smooth(.093,.167,age)*(1-smooth(.17,.24,age));
  const brake=pivot?smooth(.018,.084,pivot.age)*(1-smooth(.087,.208,pivot.age)):0;
  const t=action==='melee'?progress:0;
  const lift=smooth(.025,.175,t)*(1-smooth(.189,.385,t));
  const settle=smooth(.36,.64,t)*(1-smooth(.675,1,t));
  const recoil=smooth(.32,.49,t)*(1-smooth(.54,.80,t));
  const toss=clamp(player.gaitTurn||0,-.26,.26)*stride;
  // At high cadence the lighter two-contact pulse reads as a continuous
  // follow-through instead of snapping the oversized cap at every footfall.
  const stridePitch=stride*(.058*(1-.58*sprint)*Math.cos(2*h-.96)+.023*sprint*Math.cos(h-.89));
  return {
    lift,settle,
    pitch:clamp(stridePitch+.13*compress-.106*spring+.11*brake+.075*motion.rise-.071*motion.reach-.11*lift+.15*recoil-.06*settle,-.25,.26),
    yaw:.084*stride*(1-.27*sprint)*Math.sin(h-.54)-.21*toss,
    roll:clamp(.115*stride*(1-.36*sprint)*Math.sin(h-.82)-.48*toss+(pivot?.sign||0)*.13*brake-.10*lift+.09*settle,-.26,.26),
  };
}

// Let the middle spine move first and the chest follow. The cap catches up
// a fraction later so her long silhouette doesn't sway like one solid piece.
export function cogumelaChestMotion(phase, weight) {
  const lead=Math.sin(phase-.14)*weight;
  const follow=Math.sin(phase-.74)*weight;
  return {
    middle:[.032*Math.cos(phase*2-.23)*weight,.079*lead,-.062*Math.cos(phase-.18)*weight],
    chest:[.027*Math.cos(phase*2-.85)*weight,.043*follow,-.034*Math.cos(phase-.74)*weight],
  };
}

export function cogumelaWeightTransfer(phase, moving, feet, waist, envelope) {
  const weight=smooth(.025,.66,moving)*envelope;
  // In the rig's bind pose a negative pitch sends a hanging arm forwards.
  // Keep that opposition tied to the feet, even when the cadence changes.
  const separation=clamp((feet.right.forward-feet.left.forward)*1.18,-1,1);
  return {
    side:clamp(waist-.013*Math.cos(phase-.30)*weight,-.057,.057),
    freeArm:.53*separation*weight,
    gripArm:-.32*separation*weight,
    forearm:-.15*separation*weight,
    wrist:.21*separation*weight,
  };
}

// Short, opposing strides under the robe. The staff hand lifts for casts;
// the free arm counterbalances the movement of the oversized mushroom cap.
export function pose(b, player, time, action, progress) {
  const motion = nexusMotion(player,time);
  const { air: airborne, rise, fall, squash: land, ground: walk, run, step } = motion;
  const breath = Math.sin(time * 2.35);
  const swing = Math.sin(Math.PI * clamp(progress, 0, 1));
  const cast = action && action!=='melee' ? swing : 0;
  const strike = meleePose(action,progress), plant=airborne?0:strike.weight;
  const cap=cogumelaCapLag(player,motion,action,progress);
  // The portrait passes a sentinel rather than an attack ID during preview
  // locomotion. Drive only the spine and its descendants, never the hips.
  const locomoting = !action || action === 'portrait';
  // Let the shoulders finish the grounded pose as the feet leave the soil.
  // This does not alter the leg solver, root bob or the contact correction.
  const carry = locomoting && airborne ? 1-smooth(0,.13,player.gaitAirAge??.13) : 0;
  const walking = locomoting ? walkTorso(carry ? {...player,gaitAir:false} : player,time) : null;
  const walkAmount = airborne ? carry : 1;
  const coreYaw = (walking?.yaw ?? 0)*.70*walkAmount;
  const coreRoll = (walking?.roll ?? 0)*.64*walkAmount;
  const corePitch = (walking?.pitch ?? 0)*.54*walkAmount;
  const shoulder = (walking?.shoulder ?? 0)*walkAmount;
  const elasticWeight = (walking?.weight ?? 0)*walkAmount;
  const phase = player.phase || 0;
  const spine = cogumelaChestMotion(phase,elasticWeight);
  const carriedGround = carry*(player.moving||0);
  const uprightPitch = locomoting
    ? .50*motion.pitch+.052*land
    : motion.pitch+.18*land;
  const uprightRoll = locomoting ? .68*motion.roll : motion.roll;
  const sprint = locomoting ? smooth(.30,.95,run) : 0;
  const landingWeight=player.landFrom?smooth(0,.10,player.landAge??0):1;
  const transfer=locomoting?cogumelaWeightTransfer(phase,player.moving||0,motion,
    (walking?.lateral??0)*walkAmount,walkAmount*landingWeight):null;
  const freeArm=transfer?.freeArm??-(.47+run*.38)*motion.arms;
  const dash = action === 'dash' ? swing : 0;
  const raise = action === 'ultimate' ? swing : 0;
  const throwArm = action === 'exile' ? swing : 0;
  const rotations = [];
  for (const side of ['Left', 'Right']) {
    const sign = side === 'Left' ? 1 : -1;
    const foot = side === 'Left' ? motion.left : motion.right;
    const knee = foot.lift * 4.2 * (1-.8*plant) + land * .48 + foot.toe * .17 + .38*strike.load*plant + .15*strike.hit*plant;
    const stride = -foot.forward * 1.66 * (1-.76*plant) - knee * 0.5 + sign*.35*strike.step*plant - rise * 0.13 + fall * sign * 0.09;
    rotations[b[side + 'UpLeg']] = [stride, 0, foot.lateral*1.45];
    rotations[b[side + 'Leg']] = [knee, 0, 0];
    rotations[b[side + 'Foot']] = [-stride - knee + foot.toe, 0, 0];
  }
  rotations[b.Spine] = [0.024 * breath + uprightPitch + 0.19 * dash - 0.09 * raise -.25*cap.lift + .43*strike.hit + .24*strike.follow-.07*cap.settle+corePitch,
    motion.yaw - .54*strike.turn + coreYaw, uprightRoll-.19*strike.load+.13*strike.follow+coreRoll,transfer?.side??0];
  if(b.Spine1!==undefined)rotations[b.Spine1]=spine.middle;
  if(b.Spine2!==undefined)rotations[b.Spine2]=spine.chest;
  // The broad cap follows the turn a fraction of a step later; a little
  // counter-rotation stops it from exaggerating every shoulder movement.
  rotations[b.Head] = [-0.04 * breath - 0.04 * (walk+carriedGround) - 0.09 * cast - .36*corePitch + (locomoting ? .31*cap.pitch-.27*uprightPitch : 0),
    -0.04 * step + 0.035 * Math.sin(time)+cap.yaw - .42*coreYaw-.53*(spine.middle[1]+spine.chest[1])+.033*elasticWeight*Math.sin(phase-.65),
    motion.head + 0.026 * breath + 0.06 * land+cap.roll - .55*coreRoll-.49*(spine.middle[2]+spine.chest[2])+.031*elasticWeight*Math.sin(phase-.75)];
  rotations[b.RightArm] = [freeArm - 0.5 * throwArm + (-rise * 0.28 + fall * 0.17)*(1-carry) + .70*shoulder, 0.43 * cast+.30*strike.load-.24*strike.hit,
    -0.055 * breath - 0.3 * airborne*(1-carry) - 0.74 * raise - .32*strike.load + .16*strike.hit + .19*shoulder];
  rotations[b.RightForeArm] = [-0.18 * walk+(transfer?.forearm??0), 0.24 * throwArm, -0.1 * cast];
  rotations[b.LeftArm] = [.59*strike.load-.80*strike.hit-.33*strike.follow - .26*shoulder+(transfer?.gripArm??0), 0.24 * step - 0.26 * cast + .52*strike.load-.43*strike.follow - .18*coreYaw, 0.14 * walk + 0.55 * cast + .85*cap.lift-.33*strike.hit-.24*strike.follow + .19*cap.settle];
  rotations[b.LeftForeArm] = [-0.12 * walk - 0.35 * cast+.44*cap.lift-.36*strike.hit, -.23*strike.follow, .27*cap.lift-.26*strike.hit];
  rotations[b.LeftHand] = [0.06 * breath + (transfer?.wrist??(.16+run*.18)*(1-.42*sprint)*step) + 0.22 * rise - 0.19 * land + 0.67 * cast + (.55*cap.lift+.77*strike.hit-.23*strike.follow-.17*cap.settle) - 0.46 * raise,
    -.50*strike.follow, -0.2 * walk - 0.72 * cast-.50*strike.load+.39*strike.follow];
  return rotations;
}

// CPU skinning with a lower idle cadence keeps the shared WebGL1 shader within
// the minimum uniform budget, even with all 65 joints in this asset.
export function skinMesh(p, n, joints, weights, palette, positions, normals, soleLimit = null) {
  let floor = Infinity;
  for (let i = 0, j = 0; i < p.length; i += 3, j += 4) {
    const x = p[i], y = p[i+1], z = p[i+2];
    const nx = n[i], ny = n[i+1], nz = n[i+2];
    let px = 0, py = 0, pz = 0, ax = 0, ay = 0, az = 0;
    for (let k = j; k < j + 4; k++) {
      const w = weights[k];
      if (!w) continue;
      const m = palette[joints[k]];
      px += w * (m[0] * x + m[4] * y + m[8] * z + m[12]);
      py += w * (m[1] * x + m[5] * y + m[9] * z + m[13]);
      pz += w * (m[2] * x + m[6] * y + m[10] * z + m[14]);
      ax += w * (m[0] * nx + m[4] * ny + m[8] * nz);
      ay += w * (m[1] * nx + m[5] * ny + m[9] * nz);
      az += w * (m[2] * nx + m[6] * ny + m[10] * nz);
    }
    positions[i] = px;
    positions[i+1] = py;
    positions[i+2] = pz;
    normals[i] = ax;
    normals[i+1] = ay;
    normals[i+2] = az;
    if (soleLimit === null ? x < 0.187 && y < 0.1 : y < soleLimit) floor = Math.min(floor, py);
  }
  return floor;
}

export async function loadCogumela(renderer) {
  try {
    return await loadModel(renderer,'./assets/locomocao/cogumela-v11.glb?v=63-run4',true,'5.0',true);
  } catch(error){console.warn('Cogumela v11 indisponível',error);
    try { return await loadModel(renderer, './assets/cogumella-3-0.glb', true); }
    catch { return loadModel(renderer, './assets/cogumello.glb', false); }
  }
}

async function loadModel(renderer, url, newModel, version = newModel ? '3.0' : 'anterior', raildo=false) {
  const { gl, U } = renderer;
  const { gltf, readView, readAccessor } = await parseGLB(url);
  const primitive = gltf.meshes[0].primitives[0];
  const attr = (key) => readAccessor(primitive.attributes[key]).data;
  const p = attr('POSITION'), n = attr('NORMAL');
  const joints = attr('JOINTS_0'), weights = attr('WEIGHTS_0');
  const indices = readAccessor(primitive.indices).data;
  const skin = gltf.skins[0];
  const rig = createRig(gltf, skin, readAccessor(skin.inverseBindMatrices).data);
  const authored = gltf.animations?.length ? createCogumelaClips(gltf, skin, readAccessor) : null;
  const raw={gltf,readAccessor,readView};
  const cloth=raildo?mantle(raw,p):null;
  const legCloth=raildo?createBakedLegCloth('cogumela',indices,p):null;
  const punchWeights=raildo?punchCogumelaWeights(joints,weights):null;
  const bounds = gltf.accessors[primitive.attributes.POSITION];
  const span = bounds.max[1] - bounds.min[1];
  const scale = newModel ? HEIGHT / span : HEIGHT;
  const soleLimit = newModel ? bounds.min[1] + span * .11 : null;
  // The previous model's staff, bag and robe fixes use its exact geometry.
  // This model keeps the Tripo rig's original weights.
  if (!newModel) fixAccessories(p, indices, joints, weights, rig.bones);
  const material = gltf.materials[primitive.material];
  const baseColor = material.pbrMetallicRoughness.baseColorTexture.index;
  const image = gltf.images[gltf.textures[baseColor].source];
  const texture = await loadTexture(gl, image, readView(image.bufferView));
  const mesh = renderer.mesh({ p, n, uv: attr('TEXCOORD_0'), c: new Float32Array(p.length).fill(1) }, indices);
  const positions = new Float32Array(p.length);
  const normals = new Float32Array(n.length);
  let prevFrame = -1, prevAction, prevPose, floor = 0;

  let state, stateStart=0, lastTime=-Infinity, lastPalette=null, outgoing=null, wasMovingStaff=false, staffRecovery=false;
  function draw(player, time, action = null, actionProgress = 0, preview = null) {
    const dodge=heroEvading(player,action,!!preview);
    const punching=!dodge&&!!player.punchV6;
    const conjuration=!dodge&&!punching&&!preview?player.ninja?.conjuration:null;
    const staffGait=!dodge&&!punching&&!preview&&action==='melee'&&player.ninja?.dualStaff?player.ninja.gaitLayer:null;
    const requested=dodge||punching?null:cogumelaClipFor(player,action,preview);
    const jumpEmbedded=!dodge&&!punching&&(!action||action==='portrait')&&rpgJumpActive(authored,player);
    const embedded=jumpEmbedded?'jump':authored?.clips.has(requested)?requested:null;
    const nextState=(preview?'preview:'+preview.motion:'play')+':'+(dodge?'evade':punching?'punch-v6:'+player.punchV6.index+':'+!!player.punchV6.charging:conjuration?'conjure:'+conjuration.id:(embedded??action??player.ninja?.clip??'procedural'));
    if (state!==nextState) {
      outgoing=(time-lastTime<.22)?lastPalette:null;
      staffRecovery=wasMovingStaff;
      state=nextState;
      stateStart=time;
    }
    lastTime=time;

    const fps = player.moving > .025 || player.gaitAir || player.land || (action && action !== 'portrait') ? ACTION_FPS : IDLE_FPS;
    const frame = Math.floor(time * fps);
    const poseMode = nextState + (player.ninja?.clip||'') + fps + (player.gaitAir ? 'air' : 'ground') + (action === 'portrait' ? '-portrait' : '');
    if (frame !== prevFrame || prevAction !== action || prevPose !== poseMode) {
      const matrices=staffGait?.attackRotations??player.ninja?.rotations;
      const retarget = matrices && Object.fromEntries(Object.entries(matrices)
        .filter(([bone])=>rig.bones[bone]!==undefined).map(([bone,m])=>[rig.bones[bone],m]));
      const elapsed=time-stateStart;
      if(raildo)authored.clothPose=null;
      let palette=dodge?sampleHeroEvade(rig,'cogumela',player.evadeProgress??actionProgress):jumpEmbedded ? sampleRpgJump(authored,player) : embedded ? sampleStaffCompatibleLocomotion(authored,embedded,preview?{...player,rpgPreviewElapsed:preview.elapsed??elapsed,rpgGait:null}:player,preview?.elapsed??elapsed) : rig.animate(retarget || pose(rig.bones, player, time, action, actionProgress)).slice();
      const punchResult=punching?punchV6Pose(rig,authored,player,elapsed):null;
      if(punchResult)palette=punchResult.palette;
      let gaitPalette=(staffRecovery&&(embedded==='walk'||embedded==='run'))?palette:null;
      const castingBase=conjuration?castBasePalette(authored,player,elapsed):null;
      if(castingBase){
        gaitPalette=castingBase;
        palette=composeCastPalette(rig,castingBase,conjuration);
      }else if(staffGait){
        gaitPalette=sampleStaffCompatibleLocomotion(authored,selectStaffGaitKey(player),player,elapsed);
        palette=overlayStaffOnAuthoredGait(rig,palette,gaitPalette,staffGait?.weight??1);
      }
      const mask=!dodge&&(!action||action==='portrait')?1:0;
      const move=smooth(.045,.30,player.moving||0);
      const groundBlend=player.gaitAir ? 1-smooth(0,.10,player.gaitAirAge??.10) :
        player.landFrom?smooth(0,.10,player.landAge??0):1;
      const feet=player.gaitAir&&player.takeoffFrom ? player.takeoffFrom : nexusMotion(player,time);
      const pivotAge=player.pivot?.age??1;
      const pivotBlend=1-.76*smooth(0,.04,pivotAge)*(1-smooth(.13,.23,pivotAge));
      if(!newModel&&!retarget&&feet.left&&feet.right)applyCogumelaSteps(palette,rig,feet,mask*move*groundBlend*pivotBlend);
      const fade=smooth(0,dodge?.045:action&&action!=='portrait'?.09:.17,time-stateStart);
      if(outgoing&&fade<1){
        palette=palette.map((m,i)=>m.map((v,k)=>outgoing[i][k]+(v-outgoing[i][k])*fade));
        if(gaitPalette)palette=preserveStaffLowerDuringFade(rig,palette,gaitPalette,staffGait?.weight??1);
        if(punchResult)palette=preservePunchV6Gait(rig,palette,punchResult);
      }
      else outgoing=null;
      wasMovingStaff=!!punchResult?.gait||!!staffGait||!!(castingBase&&player.moving>.045);
      lastPalette=palette;
      const drape=authored?.clothPose;
      const source=cloth?cloth(drape?.key,drape?.time??0,outgoing?fade:1,1):p;
      floor = skinMesh(source, n, punching&&punchWeights?punchWeights.joints:joints, punching&&punchWeights?punchWeights.weights:weights, palette, positions, normals, soleLimit);
      if(dodge)floor=dodgeMeshFloor(positions,scale);
      if(!dodge&&(!action||action==='portrait')&&!player.gaitAir)applyBakedLegCloth(legCloth,authored,preview?{...player,rpgGait:null}:player,positions,normals,outgoing?fade:1);
      if(raildo&&embedded==='run')floor=Math.min(floor,bounds.min[1]);
      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.p);
      gl.bufferData(gl.ARRAY_BUFFER, positions, gl.DYNAMIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.n);
      gl.bufferData(gl.ARRAY_BUFFER, normals, gl.DYNAMIC_DRAW);
      prevFrame = frame;
      prevAction = action;
      prevPose = poseMode;
    }
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.uniform1i(U.uTex, 1);
    const model=mat(player.x, player.y + (dodge || embedded || player.ninja ? 0 : nexusMotion(player,time).bob) - floor * scale+(punching?punchV6Lift(player)*scale:0), player.z, player.rot, scale);
    renderer.draw(mesh, model, {
      textured: 1,
      tint: [1.0, 0.35, 0.28],
      tintAmt: player.hitFlash > 0 ? 0.65 : 0,
      glow: player.invuln > 0.15 ? 0.25 : 0,
    });
    gl.uniform1i(U.uTex, 0);
    gl.activeTexture(gl.TEXTURE0);
    if(punching&&!preview&&lastPalette){
      const i=rig.bones.RightHandMiddle1??rig.bones.RightHand;
      if(i!==undefined&&lastPalette[i]){const hand=mul(model,mul(lastPalette[i],mat(...rig.pivots[i])));renderer.punchHandWorld=[hand[12],hand[13],hand[14]];}
    }
    return embedded;
  }

  function drawPortrait(time = 0) {
    draw({ x: 0, y: 0, z: 0, rot: 0, moving: 0, phase: 0, vy: 0 }, time, 'portrait');
  }

  return { draw, drawPortrait, height: HEIGHT, version };
}
