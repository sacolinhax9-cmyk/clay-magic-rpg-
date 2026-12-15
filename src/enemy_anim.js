import { clamp, matTRS, mul, smooth, mix } from './math.js';
import { H } from './world.js?v=029';

/**
 * Articulated clay animation. Keep clay accents, but blend structural weight continuously.
 * Drives independent joint poses (torso, head, arm_L, arm_R, leg_L, leg_R, extra)
 * for Moldado Errante, Mago Rachado, Mago de Treino, and Golem de Terracota.
 */

function pose(dx = 0, dy = 0, dz = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  return { dx, dy, dz, rx, ry, rz, sx, sy, sz };
}

export function computeEnemyPoses(e, time) {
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

  if (e.kind === 'errante') {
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

  return poses;
}

export function drawArticulatedEnemy(renderer, rig, e, time) {
  const baseY = H(e.x, e.z);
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
      const localMat = matTRS(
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

  const windupGlow = (e.attackBlend || 0) * (0.36 + Math.sin(time * 22) * 0.14);
  const crackAmt = clamp(e.cracks / 3 + (e.isBoss && !e.shellActive ? 0.78 : 0), 0, 1);
  const rootMat = matTRS(e.x, baseY + (e.hopY || 0), e.z, 0, e.rot, 0, e.scale, e.scale, e.scale);
  const poses = computeEnemyPoses(e, time);

  for (const part of rig.list) {
    const [px, py, pz] = part.pivot;
    const p = poses[part.name] || pose();
    const localMat = matTRS(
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

    const isShell = e.isBoss && part.name === 'extra';
    const isGlowingShard = (e.kind === 'rachado' || e.kind === 'training') && part.name === 'extra';
    const partGlow =
      (e.hitFlash > 0 ? 0.48 : 0.04) +
      windupGlow +
      (isGlowingShard ? 0.42 : 0) +
      (isShell && e.shellActive ? 0.12 : 0);

    renderer.draw(part.mesh, mul(rootMat, localMat), {
      player: 0,
      textured: useTex,
      tint: e.hitFlash > 0 ? [1.0, 0.92, 0.8] : isShell && !e.shellActive ? [0.42, 0.22, 0.16] : [1, 1, 1],
      tintAmt: e.hitFlash > 0 ? 0.52 : isShell && !e.shellActive ? 0.55 : 0,
      glow: partGlow,
      crack: isShell && e.shellActive ? crackAmt * 0.35 : crackAmt,
    });
  }
}
