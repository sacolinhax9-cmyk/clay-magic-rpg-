import {applyV6BossReaction,hasV6BossReaction} from './boss-hit-v6.mjs?v=22';
import {choreographEnemy} from './enemy-choreography.mjs?v=21';
import {drawTripoEnemy} from './enemy-tripo-skin.mjs?v=duelo3';
import {clayDetailFor} from './enemy-clay-detail.js?v=vale-vivo2-fix1';
import { clamp, matTRS, mul, smooth, mix } from './math.js';
import { H } from './world.js?v=vale-vivo3';

/**
 * Articulated clay animation. Keep clay accents, but blend structural weight continuously.
 * Drives independent joint poses (torso, head, arm_L, arm_R, leg_L, leg_R, extra)
 * for Moldado Errante, Mago Rachado, Mago de Treino, and Golem de Terracota.
 */

function pose(dx = 0, dy = 0, dz = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  return { dx, dy, dz, rx, ry, rz, sx, sy, sz };
}

export function computeEnemyPoses(e, time) {
  // Keep emissive hitFlash on the original actor; suppress only the old
  // generic visual flinch when V6 is already supplying the reaction.
  const reactionActor=e;
  if(hasV6BossReaction(e))e={...e,hitFlash:0};
  const choreographed=choreographEnemy(e,time);
  if(choreographed)return applyV6BossReaction(choreographed,reactionActor);
  const ph = e.phase||0;
  const mv = e.stun > 0 ? 0 : e.moving;
  const atk = e.attackBlend || 0;
  const strk = e.strikeBlend || 0;
  const flashAge=.45-(e.hitFlash||0);
  const hurt = smooth(-.014,.036,flashAge)*(1-smooth(.066,.33,flashAge));
  const stun = smooth(0,.20,e.stun||0);
  const rawSlam=e.slamSquash||0;
  const slam = 1.0*smooth(0,.42,rawSlam);
  const balance=Math.cos(ph)*mv;
  const lunge=e.aiState==='lunge'?1:0;
  const charge=e.kind==='errante'&&e.rusher ? atk : 0;
  const s = Math.sin(ph);
  const c = Math.cos(ph);

  const poses = {
    torso: pose(),
    head: pose(),
    arm_L: pose(),
    arm_R: pose(),
    leg_L: pose(),
    leg_R: pose(),
    extra: pose(),
  };

  const mk = e.meshKey || '';
  const enraged = !!(e.biomeBoss && e.hp <= e.maxHp * 0.5);
  const spdMul = enraged ? 1.55 : 1.0;

  if (mk === 'ourico') {
    // Spiky clay urchin: bouncy hop-waddle, coils back on windup, rolls & spins forward like a spiky cannonball on lunge!
    const bounce = Math.abs(s) * 0.085 * mv;
    const rollSpin = lunge ? time * 18.0 : s * 0.22 * mv;
    poses.torso = pose(
      0, bounce - slam * 0.1 - atk * 0.05, 0,
      rollSpin - atk * 0.45 - hurt * 0.3,
      s * 0.2 * mv,
      c * 0.14 * mv + (stun ? Math.sin(time * 9) * 0.25 : 0),
      1 + slam * 0.2 + atk * 0.12,
      1 - slam * 0.22 - atk * 0.1,
      1 + slam * 0.2 + atk * 0.12
    );
    poses.head = pose(0, bounce - slam * 0.08, 0, -atk * 0.25, stun ? Math.sin(time * 10) * 0.4 : 0, 0);
    poses.leg_L = pose(0, Math.max(0, -s) * 0.09 * mv, 0, -s * 0.85 * mv);
    poses.leg_R = pose(0, Math.max(0, s) * 0.09 * mv, 0, s * 0.85 * mv);
  } else if (mk === 'gargula' || mk === 'brasa') {
    // Winged porcelain gargoyle / blazing magma elemental: rhythmic wing flaps + banking hover + flare on cast!
    const hover = Math.sin(time * 4.2 + ph * 0.4) * 0.09 + 0.14 + atk * 0.16;
    const flap = Math.sin(time * 9.5 + e.id) * 0.58 + atk * 0.45;
    poses.torso = pose(0, hover, 0, 0.18 * mv - atk * 0.24 + strk * 0.34 - hurt * 0.28, Math.sin(time * 2.2) * 0.12, -s * 0.12 * mv);
    poses.head = pose(0, hover + 0.02, 0, -atk * 0.28 + strk * 0.22, stun ? Math.sin(time * 11) * 0.5 : 0, 0);
    poses.arm_L = pose(0, hover, 0, -atk * 0.5 + strk * 0.6, flap * 0.55, flap * 0.65 + atk * 0.3);
    poses.arm_R = pose(0, hover, 0, -atk * 0.5 + strk * 0.6, -flap * 0.55, -flap * 0.65 - atk * 0.3);
    poses.extra = pose(0, hover, 0, Math.sin(time * 3.1) * 0.22, time * (mk === 'brasa' ? 3.8 : 2.2), Math.cos(time * 2.6) * 0.22, 1 + atk * 0.22, 1 + atk * 0.22, 1 + atk * 0.22);
  } else if (mk === 'matriarca') {
    // Giant Mushroom Matriarch: pulsing bioluminescent cap, sweeping twin root-tentacle whips, spinning spore ring!
    const pulse = Math.sin(time * 3.4 * spdMul) * 0.06;
    poses.torso = pose(0, Math.abs(s) * 0.04 * mv - slam * 0.12, 0, 0.08 * mv - atk * 0.26 + strk * 0.28, s * 0.12 * mv, s * 0.06 * mv, 1 + pulse + slam * 0.16, 1 - pulse * 0.6 - slam * 0.22, 1 + pulse + slam * 0.16);
    poses.head = pose(0, pulse * 0.6 - slam * 0.08, 0, -atk * 0.22 + slam * 0.24, Math.sin(time * 1.8) * 0.15, Math.sin(time * 2.4) * 0.08, 1 + pulse * 1.2 + atk * 0.12, 1 - pulse * 0.5, 1 + pulse * 1.2 + atk * 0.12);
    const whip = Math.sin(time * 5.2 * spdMul) * 0.42;
    poses.arm_L = pose(0, 0, 0, whip - atk * 1.35 + strk * 1.1, 0.25 * whip, 0.28 + atk * 0.45);
    poses.arm_R = pose(0, 0, 0, -whip - atk * 1.35 + strk * 1.1, -0.25 * whip, -0.28 - atk * 0.45);
    poses.leg_L = pose(0, Math.max(0, -s) * 0.05 * mv, 0, -s * 0.45 * mv);
    poses.leg_R = pose(0, Math.max(0, s) * 0.05 * mv, 0, s * 0.45 * mv);
    const ringS = e.shellActive ? 1.05 + atk * 0.15 : 0.68;
    poses.extra = pose(0, Math.sin(time * 3.0) * 0.05, 0, 0, time * 1.9 * spdMul, Math.sin(time * 2.1) * 0.12, ringS, ringS, ringS);
  } else if (mk === 'escriba' || mk === 'imperatriz' || mk === 'sombra' || mk === 'artesao') {
    // Regal/ethereal hovering bosses & apparitions: levitating glide, sweeping arcane gestures, spinning orbiting swords/mirrors/hands!
    const hover = Math.sin(time * 3.1 * spdMul + e.id) * 0.08 + (mk === 'artesao' ? 0.14 : 0.08) + atk * 0.16;
    const isArtesao = mk === 'artesao';
    poses.torso = pose(0, hover - slam * 0.1, 0, 0.14 * mv - atk * 0.22 + strk * 0.26 - hurt * 0.2, Math.sin(time * 1.6) * 0.1, stun ? Math.sin(time * 8) * 0.16 : -s * 0.06 * mv, 1 + slam * 0.1, 1 - slam * 0.12, 1 + slam * 0.1);
    poses.head = pose(0, hover + 0.02, 0, -atk * 0.24 + strk * 0.18 - hurt * 0.25, stun ? Math.sin(time * 9) * 0.48 : Math.sin(time * 1.5) * 0.12, Math.sin(time * 2.0) * 0.06);
    const wave = Math.sin(time * 3.8 * spdMul);
    poses.arm_L = pose(
      isArtesao ? Math.sin(time * 2.6) * 0.08 : 0,
      hover + (isArtesao ? Math.cos(time * 3.2) * 0.1 : 0),
      strk * 0.16,
      -0.35 + wave * 0.28 - atk * 1.45 + strk * 1.2,
      wave * 0.22,
      0.24 + atk * 0.48
    );
    poses.arm_R = pose(
      isArtesao ? -Math.sin(time * 2.6) * 0.08 : 0,
      hover + (isArtesao ? -Math.cos(time * 3.2) * 0.1 : 0),
      strk * 0.16,
      -0.35 - wave * 0.28 - atk * 1.45 + strk * 1.2,
      -wave * 0.22,
      -0.24 - atk * 0.48
    );
    const spinSpeed = (mk === 'imperatriz' ? 2.8 : mk === 'escriba' ? 2.4 : 1.7) * spdMul * (1 + atk * 1.4);
    const extraScale = e.isBoss ? (e.shellActive ? 1.06 + atk * 0.18 : 0.72) : 1 + atk * 0.2;
    poses.extra = pose(
      0,
      hover + Math.sin(time * 3.6) * 0.06,
      0,
      isArtesao ? Math.sin(time * 2.2) * 0.18 - atk * 0.35 : Math.sin(time * 1.9) * 0.14,
      isArtesao ? Math.sin(time * 1.5) * 0.25 : time * spinSpeed,
      Math.cos(time * 2.3) * 0.12,
      extraScale, extraScale, extraScale
    );
  } else if (e.kind === 'errante') {
    // Heavy clay gorilla brute: alternating leg stomp, huge arm swings, overhead double-fist windup & smash!
    const breath = Math.sin(ph * 0.65) * 0.03;
    poses.torso = pose(
      0,
      Math.abs(s) * 0.04 * mv - slam * 0.08-.103*charge,
      0,
      0.12 * mv - atk * 0.35 + strk * 0.42 - hurt * 0.32+.73*charge+.25*lunge,
      s * 0.14 * mv-.14*charge,
      s * 0.06 * mv + (stun ? Math.sin(time * 7) * 0.16 : 0),
      1 + breath + slam * 0.14,
      1 - breath * 0.5 - slam * 0.18,
      1 + breath + slam * 0.14
    );
    poses.head = pose(
      0,
      breath * 0.5,
      strk * 0.05,
      -atk * 0.32 + strk * 0.25 - hurt * 0.35,
      stun ? Math.sin(time * 9.5) * 0.5 : -s * 0.12 * mv,
      stun ? Math.cos(time * 9.5) * 0.22 : 0
    );
    // Arms: swing opposite legs while walking; raise HIGH OVERHEAD (-2.2 rad around X) on windup; smash down (+1.1) on strike!
    const armSwing = s * 0.72 * mv;
    const armWindup = -atk * (e.rusher?.72:2.15);
    const armSmash = strk * (e.rusher?1.48:1.15);
    poses.arm_L = pose(
      0, 0, 0,
      armSwing + armWindup + armSmash - hurt * 0.5,
      0,
      0.12 + atk * 0.25 + stun * 0.45
    );
    poses.arm_R = pose(
      0, 0, 0,
      -armSwing + armWindup + armSmash - hurt * 0.5,
      0,
      -0.12 - atk * 0.25 - stun * 0.45
    );
    // Legs stomp alternately
    poses.leg_L = pose(-.045*charge,Math.max(0,-balance)*.083, .14*charge-.09*lunge,-s*.68*mv+.30*charge);
    poses.leg_R = pose(.045*charge,Math.max(0,balance)*.083,-.20*charge+.11*lunge,s*.68*mv-.43*charge);
  } else if (e.kind === 'rachado' || e.kind === 'training') {
    // Hovering corrupted/training mage: smooth levitation, crooked hat bob, staff raise on windup & forward thrust on cast!
    const hover = Math.sin(ph * 0.75) * 0.045 + atk * 0.14;
    poses.torso = pose(
      0,
      hover,
      0,
      0.14 * mv - atk * 0.16 + strk * 0.24 - hurt * 0.22,
      Math.sin(ph * 0.5) * 0.08,
      stun ? Math.sin(time * 8) * 0.18 : -s * 0.05 * mv
    );
    poses.head = pose(
      0,
      hover + Math.sin(ph * 0.75 + 0.6) * 0.018,
      0,
      -0.06 * mv - atk * 0.20 + strk * 0.18 - hurt * 0.3,
      stun ? Math.sin(time * 10) * 0.55 : Math.sin(ph * 0.4) * 0.12,
      Math.sin(ph * 0.6) * 0.09 + (stun ? 0.28 : 0)
    );
    // Left arm balances & rises slightly while channeling
    poses.arm_L = pose(
      0, hover, 0,
      -0.25 - atk * 0.95 + Math.sin(ph) * 0.15,
      0,
      0.18 + atk * 0.35 + stun * 0.4
    );
    // Right arm holds the crystal staff: raises high on channel, thrusts sharply forward on cast!
    poses.arm_R = pose(
      0, hover, strk * 0.12,
      -0.15 - atk * 1.35 + strk * 1.15 - hurt * 0.4,
      0,
      -0.1 - atk * 0.18
    );
    // Floating shoulder shards orbit/spin rapidly when casting!
    const shardSpin = time*1.8+Math.sin(time*3.1)*atk*.70+strk*.80;
    poses.extra = pose(
      0,
      hover + Math.sin(time * 3.5) * 0.05,
      0,
      Math.sin(shardSpin * 0.7) * 0.15,
      Math.sin(shardSpin) * 0.35,
      Math.cos(shardSpin * 0.8) * 0.18,
      1 + atk * 0.18,
      1 + atk * 0.18,
      1 + atk * 0.18
    );
  } else if (e.isBoss) {
    // Terracotta Golem Boss: seismic stomp, towering double-arm overhead smash, roar & detachable Casca Dura plates!
    const breath = Math.sin(ph * 0.55) * 0.035;
    poses.torso = pose(
      0,
      Math.abs(s) * 0.035 * mv - slam * 0.11,
      0,
      0.08 * mv - atk * 0.28 + strk * 0.25 - hurt * 0.14,
      s * 0.12 * mv,
      s * 0.05 * mv + (stun ? Math.sin(time * 6) * 0.14 : 0),
      1 + breath + slam * 0.14,
      1 - breath * 0.4 - slam * 0.2,
      1 + breath + slam * 0.14
    );
    poses.head = pose(
      0,
      breath * 0.6 - slam * 0.06,
      0,
      -atk * 0.38 - hurt * 0.25 + slam * 0.25,
      stun ? Math.sin(time * 8) * 0.4 : -s * 0.1 * mv,
      stun ? Math.cos(time * 8) * 0.18 : 0
    );
    // Giant boulder arms raise sky-high on Ground Slam windup, open wide on Volley Roar, smash down on impact!
    const armSwing = s * 0.52 * mv;
    const armLift = -atk * 2.25 + slam * 0.85;
    const armWide = strk * 0.95 + (e.shellActive ? 0.08 : 0.28);
    poses.arm_L = pose(
      0, -slam * 0.08, 0,
      armSwing + armLift - hurt * 0.35,
      0,
      armWide + atk * 0.22 + stun * 0.35
    );
    poses.arm_R = pose(
      0, -slam * 0.08, 0,
      -armSwing + armLift - hurt * 0.35,
      0,
      -armWide - atk * 0.22 - stun * 0.35
    );
    poses.leg_L = pose(0, Math.max(0, -s) * 0.06 * mv, 0, -s * 0.52 * mv);
    poses.leg_R = pose(0, Math.max(0, s) * 0.06 * mv, 0, s * 0.52 * mv);

    // EXTRA = "Casca Dura" armor plates: firmly locked when shellActive, visibly shrunk/cracked away when broken!
    if (e.shellActive) {
      poses.extra = pose(
        0,
        poses.torso.dy,
        0,
        poses.torso.rx,
        poses.torso.ry,
        poses.torso.rz,
        poses.torso.sx * 1.02,
        poses.torso.sy * 1.02,
        poses.torso.sz * 1.02
      );
    } else {
      // Armor shell shattered! Plates retract/diminish so exposed glowing molten furnace core is unmistakable
      poses.extra = pose(0, -0.06, 0.04, 0.2, 0, 0, 0.72, 0.72, 0.72);
    }
  }

  // Gather inward, turn toward the locked pattern and open on first contact.
  if (e.familyCast && !e.farmGolem) {
    const { t, family, end } = e.familyCast;
    const lift = smooth(0, family.wind * .7, t) * (1 - smooth(family.wind - .14, family.wind + .12, t));
    const release = smooth(family.wind - .14, family.wind, t) * (1 - smooth(family.wind, end, t));
    for (const [name, side] of [['arm_L', -1], ['arm_R', 1]]) {
      const arm = poses[name];
      if (!arm) continue;
      arm.rz += side * (.38 * lift - .25 * release);
      arm.rx -= .34 * lift;
    }
    if (poses.head) poses.head.ry += family.twist * lift;
  }
  return applyV6BossReaction(poses,reactionActor);
}

export function drawArticulatedEnemy(renderer, rig, e, time) {
  const baseY = H(e.x, e.z);
  if(rig.tripoSkin)return drawTripoEnemy(renderer,rig,e,time,baseY,computeEnemyPoses(e,time));
  const useTex = rig.texture ? 1 : 0;
  if (rig.texture) {
    renderer.gl.activeTexture(renderer.gl.TEXTURE0);
    renderer.gl.bindTexture(renderer.gl.TEXTURE_2D, rig.texture);
  }

  if (e.dying) {
    // Clay slumps in three readable beats: recoil, buckle, settle.
    const pDeath = 1 - clamp(e.deathTimer / 0.56, 0, 1);
    const recoil=smooth(0,.21,pDeath)*(1-smooth(.26,.53,pDeath));
    const buckle=smooth(.16,.77,pDeath);
    const settle=smooth(.64,1,pDeath);
    const mass=e.isBoss?.83:1;
    const sxz=e.scale*(1+.28*buckle+.12*settle-.055*recoil);
    const sy=e.scale*mix(1.0,.115,mass*buckle)*(1-.27*settle);
    const rootMat=matTRS(e.x,baseY+.035*recoil,e.z,-.34*recoil+.48*buckle,
      e.rot+.32*buckle,(e.id%2?1:-1)*(.16*recoil+.24*buckle),sxz,sy,sxz);

    for (const part of rig.list) {
      const [px, py, pz] = part.pivot;
      const spread = part.name === 'head' ? buckle*.16 : part.name.startsWith('arm') ? buckle*.26 : 0;
      let localMat = matTRS(
        px * (1 + spread),
        py * (1 - buckle * 0.33),
        pz * (1 + spread),
        part.name === 'head' ? -recoil*.28+buckle*.79 : part.name.startsWith('leg')?buckle*.35:0,
        0,
        part.name === 'arm_L' ? buckle*.92+recoil*.20 : part.name === 'arm_R' ? -buckle*.84-recoil*.23 : 0,
        1, 1, 1
      );
      renderer.draw(part.mesh, mul(rootMat, localMat), {
        player: 0,
        textured: useTex,
        tint: [1.0, 0.72, 0.38],
        tintAmt: recoil*.34+buckle*.34,
        glow: .22+recoil*.52+settle*.18,
        crack: 1.0,
      });
    }
    return;
  }

  const windupGlow = (e.attackBlend || 0) * (e.familyCast ? .15 + Math.sin(time * 9) * .065 : .36 + Math.sin(time * 22) * .14);
  const crackAmt = clamp(e.cracks / 3 + (e.isBoss && !e.shellActive ? 0.78 : 0), 0, 1);
  const rootMat = matTRS(e.x, baseY + (e.hopY || 0), e.z, 0, e.rot, 0, e.scale, e.scale, e.scale);
  const poses = computeEnemyPoses(e, time);
  const detail=rig.sculptedClay||typeof renderer.mesh!=="function"?null:clayDetailFor(renderer,e);
  let detailMatrix=null;
  let parent=null;
  if(poses.hierarchical && rig.parts?.torso){
    const [px,py,pz]=rig.parts.torso.pivot, p=poses.torso;
    parent=matTRS(px+p.dx,py+p.dy,pz+p.dz,p.rx,p.ry,p.rz,p.sx,p.sy,p.sz);
    parent[12]-=parent[0]*px+parent[4]*py+parent[8]*pz;
    parent[13]-=parent[1]*px+parent[5]*py+parent[9]*pz;
    parent[14]-=parent[2]*px+parent[6]*py+parent[10]*pz;
  }

  for (const part of rig.list) {
    const [px, py, pz] = part.pivot;
    const p = poses[part.name] || pose();
    let localMat = matTRS(
      px + p.dx,
      py + p.dy,
      pz + p.dz,
      p.rx,
      p.ry,
      p.rz,
      p.sx,
      p.sy,
      p.sz
    );

    if(parent&&part.name!=='torso')localMat=mul(parent,localMat);
    if(detail?.socket===part.name) detailMatrix=mul(rootMat,localMat);
    const isShell = e.isBoss && part.name === 'extra';
    const isGlowingShard =
      ((e.kind === 'rachado' || e.kind === 'training') && part.name === 'extra') ||
      (['escriba', 'imperatriz', 'matriarca', 'artesao', 'gargula', 'brasa', 'sombra', 'xama'].includes(e.meshKey) && part.name === 'extra') ||
      e.meshKey === 'brasa';
    const enragedGlow = e.biomeBoss && e.hp <= e.maxHp * 0.5 ? 0.22 + Math.sin(time * 9) * 0.1 : 0;
    const partGlow =
      (e.hitFlash > 0 ? 0.48 : 0.05) +
      windupGlow +
      enragedGlow +
      (isGlowingShard ? 0.42 : 0) +
      (isShell && e.shellActive ? 0.14 : 0);

    const isBespoke = !useTex || [
      'ourico', 'matriarca', 'xama', 'escriba', 'porcelana', 'gargula',
      'imperatriz', 'fundido', 'brasa', 'fornalha', 'sombra', 'artesao',
    ].includes(e.meshKey);
    renderer.draw(part.mesh, mul(rootMat, localMat), {
      player: 0,
      textured: useTex,
      clayBoss: e.biomeBoss && !e.hitFlash && ['matriarca','escriba','imperatriz','fornalha','artesao'].includes(e.meshKey),
      tint:
        e.hitFlash > 0
          ? [1.0, 0.92, 0.8]
          : isShell && !e.shellActive
          ? [0.42, 0.22, 0.16]
          : isBespoke
          ? [1, 1, 1]
          : e.tint || [1, 1, 1],
      tintAmt:
        e.hitFlash > 0
          ? 0.52
          : isShell && !e.shellActive
          ? 0.55
          : isBespoke
          ? 0
          : e.tintAmt || 0,
      glow: partGlow,
      crack: isShell && e.shellActive ? crackAmt * 0.35 : crackAmt,
    });
  }
  if(detailMatrix){
    renderer.draw(detail.mesh,detailMatrix,{textured:0,glow:.10+windupGlow*.36,
      tintAmt:e.hitFlash>0?.22:0,tint:[1,.95,.85]});
  }
}
