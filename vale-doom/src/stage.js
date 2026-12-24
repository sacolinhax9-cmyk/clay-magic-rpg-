import {valeHome} from './vale-layout.js?v=pizza02';
import {PUNCH_V6} from './hero-punch-v6.mjs';
import {applyHeroStaffClip} from './hero-staff-transfer.js?v=vale-vivo2-fix1';
import { registerCutGLB } from './glb.js?v=duelo3';
import { previewFrame } from './animation-preview.js?v=vale-vivo2-fix1';
import { H } from './world.js?v=vale-vivo3';
import { blank, branch, crystal, discRing, ellipsoid, vertex } from './gl.js?v=vale-vivo2-fix1';
import { color, createRng, identity, look, mat, mul, perspective, TAU } from './math.js';

// Cenário independente da simulação. Todo o diorama estático usa um único desenho.
function buildClearing() {
  const b = blank();
  const { rnd } = createRng(398);
  const blob = (x, y, z, w, h, d, hex, rot = 0, seg = 10, rings = 6) =>
    ellipsoid(b, x, y, z, w, h, d, hex, rot, seg, rings);
  const pick = (list) => list[Math.floor(rnd(0, list.length))];

  // O gradiente atrás das colinas clareia junto à copa das árvores.
  const sky = [[-10, 'a092bd'], [0, 'ddcae6'], [4, '8780a9'], [12, '4d4b72']];
  for (let i = 1; i < sky.length; i++) {
    for (const [x, j] of [[-32, 0], [32, 0], [32, 1], [-32, 0], [32, 1], [-32, 1]]) {
      const [y, hex] = sky[i - 1 + j];
      vertex(b, [x, y, -14], [0, 1, 0], color(hex));
    }
  }
  for (let layer = 0; layer < 3; layer++) {
    const z = -10 + layer * 3.5;
    for (let i = -7; i <= 7; i++) {
      const x = i * 1.85;
      const top = rnd(0.15, 0.65) + Math.min(Math.abs(x) * 0.24, 1.6) - layer * 0.24;
      blob(x, top - 2, z, 2, 2, 1.3, ['b9a5c6', '887f9f', '746c98'][layer], i);
    }
  }
  blob(0, -1.37, 0, 16, 1, 12, '8c8295', 0, 28, 12);

  for (const sign of [-1, 1]) {
    for (let i = 0; i < 7; i++) {
      const back = i < 4;
      const x = sign * (back ? i * 1.8 + 1.8 : 1.86 + (i - 4) * 1.3);
      const z = back ? rnd(-7, -5) : rnd(-2.7, -1.6);
      const y = rnd(2.3, 3.6);
      const bark = back ? '95ac86' : '826149';
      branch(b, [x, -0.6, z], [x + sign * 0.22, y, z], 0.38, 0.2, bark);
      branch(b, [x + sign * 0.12, 1, z], [x - sign * 0.55, y, z], 0.16, 0.07, bark);
      for (let j = 0; j < 5; j++) {
        const dx = rnd(-0.7, 0.7);
        blob(x + dx, y + rnd(-0.22, 0.48), z + rnd(-0.4, 0.4), 1, 0.87, 0.82,
          back ? 'afce92' : pick(['448466', '569964', '80b364']), j);
      }
    }
    for (let i = 0; i < 15; i++) {
      const x = sign * rnd(1.1, 4.7);
      blob(x, -0.41, rnd(-2, 1), 0.54, rnd(0.49, 1.18), 0.55,
        pick(['408265', '609c5b', '579754', '91c469']), i);
    }
  }

  // Base de pedra, borda de musgo e incrustações douradas.
  blob(0, -0.26, 0, 1.22, 0.2, 1.16, '5a534a', 0, 36, 10);
  blob(0, -0.17, 0, 1.09, 0.16, 1.04, '6d8951', 0, 32, 10);
  blob(0, -0.1, 0, 1.05, 0.1, 1.03, 'b0c968', 0, 36, 12);
  discRing(b, 0.745, 0.76, 'ffe392', 60);
  for (let i = 0; i < 17; i++) {
    const a = i * TAU / 17;
    const x = Math.sin(a), z = Math.cos(a);
    blob(x, -0.16, z, 0.234, rnd(0.105, 0.128), 0.136, pick(['9f8669', 'b19a7a', '857b68']), a);
    blob(x * 0.94, -0.064, z * 0.94, 0.188, 0.041, 0.14, pick(['77a552', '9fbe62']), a);
    blob(x * 0.79, 0, z * 0.79, 0.018, 0.013, 0.035, 'ffe392', a, 5, 3);
  }

  function mushroom(x, y, z, s, cap) {
    blob(x, y + s * 0.45, z, 0.21*s, 0.58*s, 0.21*s, 'ffe4b0');
    blob(x, y + s * 0.79, z, 0.55*s, 0.15*s, 0.55*s, 'ffc89c');
    blob(x, y + s * 0.92, z, 0.59*s, 0.36*s, 0.59*s, cap);
    for (let i = 0; i < 5; i++) {
      const a = TAU * i / 5;
      blob(x + 0.432*s*Math.cos(a), y + 1.15*s, z + 0.432*s*Math.sin(a),
        0.105*s, 0.067*s, 0.105*s, 'fff3d1', 0, 7, 4);
    }
  }
  for (const sign of [-1, 1]) {
    mushroom(sign * 1.25, -0.3, -0.56, sign < 0 ? 0.73 : 0.56, 'db6443');
    mushroom(sign * 1.56, -0.31, -0.23, 0.41, 'eb9458');
    mushroom(sign * 0.88, -0.073, 0.32, 0.22, 'd85b4b');
    mushroom(sign * 0.96, -0.075, 0.39, 0.135, 'f19855');
    for (let i = 0; i < 3; i++) {
      crystal(b, sign * (0.75 + i*0.10), -0.09, -0.42, [0.089, 0.16, 0.107][i], 'c09ae6');
    }
    for (let i = 0; i < 20; i++) {
      const x = sign * rnd(0.86, 2.1), z = rnd(0.6, 1.78);
      blob(x, -0.35, z, 0.24, rnd(0.12, 0.34), 0.2, pick(['6ba258', '3a7855', '548455']), i, 8, 5);
    }
    for (let i = 0; i < 4; i++) {
      const x = sign * rnd(0.71, 1.04), z = rnd(0.58, 0.85);
      const y = rnd(-0.12, -0.025);
      const petals = i % 2 ? 'ffd578' : 'fff3d5';
      for (let k = 0; k < 5; k++) {
        const a = TAU * k / 5;
        blob(x + Math.cos(a)*0.045, y + Math.sin(a)*0.04, z, 0.031, 0.031, 0.02, petals, 0, 6, 4);
      }
      blob(x, y, z + 0.02, 0.026, 0.026, 0.026, 'f89e44', 0, 6, 4);
    }
  }
  // Três marcos de argila e o arco que separa o santuário da campanha.
  for(const [x,hex] of [[-1.65,'84b6dd'],[0,'bb84ed'],[1.65,'e5a67e']]){
    blob(x,-.23,-2.1,.55,.28,.46,'6c5876');
    blob(x,.05,-2.1,.52,.085,.43,'a78ea5');
    crystal(b,x,.12,-2.1,[.18,.55,.19],hex);
    for(let i=0;i<4;i++)blob(x-.28+i*.18,.12,-1.75,.045,.028,.039,hex,0,7,4);
  }
  for(const side of [-1,1]){
    for(let row=0;row<8;row++)blob(side*(2.13-row*.052),-.05+row*.40,-3.75,.28,.265,.34,row%2?'735e85':'896d96',side*.09,12,7);
  }
  for(let i=0;i<13;i++){
    const a=i*Math.PI/12;blob(Math.cos(a)*1.78,2.64+.93*Math.sin(a),-3.75,.27,.24,.32,'987fa6',a,12,7);
  }
  crystal(b,0,3.54,-3.70,[.29,.49,.25],'e4b7ff');
  return b;
}

// The preview repeats the exact in-game nine punches, with a short rest at the end.
const previewPunchTotal=PUNCH_V6.slice(0,9).reduce((n,a)=>n+a.duration,0)+.42;
export function previewPunchV6(elapsed){
 let t=((elapsed%previewPunchTotal)+previewPunchTotal)%previewPunchTotal;
 for(const a of PUNCH_V6.slice(0,9)){if(t<a.duration)return {index:a.index,progress:t/a.duration,charging:false,power:0};t-=a.duration;}
 return null;
}

export function createStage(renderer, assets, getCogumela, world, drawNexus, mageMotion, drawEnergy) {
  const { gl, U, mesh, draw } = renderer;
  const baseEye = [0, 1.76, 5.3];
  const baseView = look(baseEye, [0, 1.02, 0]);
  const scene = mesh(buildClearing());
  const spark = blank();
  ellipsoid(spark, 0, 0, 0, 1, 1, 1, 'fff2a6', 0, 6, 4);
  const mote = mesh(spark);

  return function drawStage(menu, time) {
    const r = menu.stage.getBoundingClientRect();
    if (!r.width || !r.height) return;
    // Frustum assimétrico: mantenha a floresta em tela cheia e o herói na área livre.
    const angle=menu.angle+.075*Math.sin(time*.75);
    const {pose,action:oldAction,progress:oldProgress}=previewFrame(menu.motion,time-menu.motionStarted,angle,menu.preview);
    const punch=menu.motion==='melee'?previewPunchV6(time-menu.motionStarted):null;
    const action=menu.motion==='melee'?(punch?'melee':null):oldAction;
    const progress=punch?punch.progress:menu.motion==='melee'?0:oldProgress;
    if(punch){pose.punchV6=punch;pose.visualCombo=punch.index;}
    const shift=pose.y*.60;
    const eye=shift?[baseEye[0],baseEye[1]+shift,baseEye[2]]:baseEye;
    const view=shift?look(eye,[0,1.02+shift,0]):baseView;
    const span=menu.motion==='jump'?2.90:2.52;
    const pixelsPerUnit = Math.min(r.height / span, r.width / 2.75);
    const fov = 2 * Math.atan(innerHeight / (2 * 5.37 * pixelsPerUnit));
    const projection = perspective(fov, innerWidth / innerHeight, 0.1, 60);
    projection[8] = 1 - (r.left + r.right) / innerWidth;
    projection[9] = (r.top + r.bottom) / innerHeight - 1;
    const vp = mul(projection, view);
    gl.clearColor(0.75, 0.87, 0.79, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.uniformMatrix4fv(U.uVP, false, vp);
    gl.uniform3fv(U.uEye, eye);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, assets.mageTex);
    gl.uniform1i(U.uTex, 0);
    draw(scene, identity);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    draw(world.shadowMesh, mat(0, 0.015, 0, 0, 0.71, 1, 0.5), { shadow: 1 });
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    for (let i = 0; i < 20; i++) {
      const t = time * 0.85 + i * 4.67;
      const x = (i % 2 ? -1 : 1) * (0.8 + (i % 7) * 0.16 + 0.16 * Math.sin(t));
      const y = 0.96 + 0.93 * Math.sin(t * 0.47);
      const s = 0.012 + 0.006 * Math.cos(t * 1.6);
      draw(mote, mat(x, y, Math.cos(t) * 0.9, 0, s), { glow: 0.38 });
    }
    if(menu.preview==='energia'&&drawEnergy){
      const elapsed=time-menu.motionStarted;
      const move=menu.motion;
      let a=null;
      if(move==='spell'||move==='exile'){
        const [clip,len]=move==='spell'?['Rajadas Arcanas',2.98]:['Cerco Arcano',5.37];
        const t=elapsed%(len+.72);if(t<len)a={clip,sample:t};
      }
      drawEnergy(pose,a,time,true);
      return {action:punch?'melee':a?.id??a?.clip??null,progress:punch?.progress??a?.sample??0,airborne:pose.gaitAir};
    }

    const rigPose=menu.motion==='melee'?{...pose,heroPortrait:true}:applyHeroStaffClip({...pose,heroPortrait:true},time,action||menu.motion,progress,menu.preview,.52);
    if(menu.preview==='cogumela')getCogumela()?.draw(rigPose,time,action??'portrait',progress,{motion:menu.motion,elapsed:time-menu.motionStarted});
    else if(menu.preview==='nexus')drawNexus(rigPose,time,action,progress,vp,eye);
    else mageMotion(rigPose,time,action,progress);
    return { action, progress, combo:pose.visualCombo, airborne:pose.gaitAir };
  };
}

export const SHRINE = {...(typeof location==='undefined'?{x:0,z:-2.7}:valeHome(0,-2.7)),radius:2.05};
export function makeShrine(renderer,cutRegistry){
  const b=blank(), c=blank();
  discRing(b,1.06,1.14,'bb91db',36);
  ellipsoid(b,0,-.15,0,1.15,.14,1.12,'746185',0,24,9);
  for(const sign of [-1,1]){
    for(let i=0;i<5;i++)ellipsoid(b,sign*(.91-i*.046),.18+i*.31,-.65,.19,.21,.19,'9888a6',0,10,6);
  }
  for(let i=0;i<9;i++){const a=i*Math.PI/8;ellipsoid(b,.73*Math.cos(a),1.40+.56*Math.sin(a),-.65,.17,.17,.18,'9d84b6',a,10,6);}
  crystal(c,0,0,0,[.17,.26,.13],'ebbeff');
  const frame=renderer.mesh(b),gem=renderer.mesh(c),y=H(SHRINE.x,SHRINE.z);
  const matrix=mat(SHRINE.x,y+.075,SHRINE.z);
  // Paving, beads, and lintel are independent surfaces: do not cap the
  // open portal itself with a fabricated cross-section.
  const id=registerCutGLB(cutRegistry,{cutSource:{data:{...b,openCutMesh:true}}},matrix);
  const drawFrame=()=>{
    if(!cutRegistry?.active(id))renderer.draw(frame,matrix);
  };
  const drawGem=time=>{
    renderer.draw(gem,mat(SHRINE.x,y+1.09+.1*Math.sin(time*2),SHRINE.z-.61,time*.48),{glow:.82});
  };
  const draw=time=>{drawFrame();drawGem(time);};
  return Object.assign(draw,{drawFrame,drawGem,cutId:id});
}
