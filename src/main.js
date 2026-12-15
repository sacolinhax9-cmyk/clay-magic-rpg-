import { PI, TAU, clamp, identity, look, mat, mix, mul, perspective } from './math.js';
import { createRenderer } from './gl.js';
import { loadAllAssets } from './glb.js';
import { ALTAR_POS, ELDER_POS, H, PORTAL_POS, WORLD_LIMIT, createWorld } from './world.js';
import { createProgression } from './progression.js';
import { createEnemySystem } from './enemies.js';
import { drawArticulatedEnemy } from './enemy_anim.js';
import { createCombatSystem } from './combat.js';
import { createUI } from './ui.js';
import { createEnxerto } from './enxerto.js';
import { loadCogumela } from './cogumela.js';
import { createStage } from './stage.js';
import { createCharacterMenu, KEY_MAP, HEROES } from './characters.js';
import { sfx } from './audio.js';

const $ = (id) => document.getElementById(id);

async function boot() {
  const canvas = $('game');
  const setStage = (msg) => {
    const p = document.querySelector('#loading p');
    if (p) p.textContent = msg;
  };

  try {
    setStage('Iniciando motor WebGL de argila…');
    const renderer = createRenderer(canvas);
    const { gl, U } = renderer;

    setStage('Construindo a Floresta dos Moldados…');
    const world = createWorld(renderer);
    const progression = createProgression();
    const [assets, cogumela] = await Promise.all([
      loadAllAssets(renderer, setStage), loadCogumela(renderer),
    ]);
    const usingCogumela = () => progression.state.character === 'cogumela';
    let drawStage = null;
    let action = null;
    let meleePointer = null;

    const player = {
      x: 0,
      z: 1.5,
      y: H(0, 1.5),
      vy: 0,
      jump: 0,
      rot: PI,
      moving: 0,
      phase: 0,
      vx: 0,
      vz: 0,
      hp: progression.getDerivedStats().maxHp,
      invuln: 0,
      hitFlash: 0,
    };

    let shake = 0;
    let yaw = 0.25;
    let pitch = 0.44;
    let dist = 7.2;
    let camX = player.x;
    let camZ = player.z;
    let joyX = 0;
    let joyY = 0;
    let run = false;
    const keys = new Set();
    let joyId = null;
    let drag = null;
    const zoomPointers = new Map();
    let pinch = null;

    let ui = null;
    let combat = null;
    let enemySys = null;

    function triggerShake(amount) {
      shake = Math.max(shake, amount);
    }

    function healPlayerFull() {
      player.hp = progression.getDerivedStats().maxHp;
    }

    function damagePlayer(rawDmg, srcX, srcZ) {
      if (player.invuln > 0 || ui.isModalOpen) return;
      const derived = progression.getDerivedStats();
      const dmg = Math.max(2, Math.round(rawDmg * (1 - derived.damageReduction)));
      player.hp = Math.max(0, player.hp - dmg);
      player.invuln = 0.65;
      player.hitFlash = 0.4;
      sfx.playerHit();
      triggerShake(0.22);
      ui.spawnFloatingText(player.x, player.y + 1.85, player.z, `-${dmg}`, '#ff8c7a');

      // Gentle knockback
      const dx = player.x - srcX;
      const dz = player.z - srcZ;
      const d = Math.hypot(dx, dz) || 1;
      const res = world.tracePath(player.x, player.z, dx / d, dz / d, 1.1, { radius: 0.28, curY: player.y });
      player.x = res.x;
      player.z = res.z;

      if (player.hp <= 0) {
        // Respawn safely at the Sculpting Altar with full HP (keeps RPG progress!)
        player.x = 0.5;
        player.z = 2.2;
        player.y = H(player.x, player.z);
        player.vy = 0;
        player.jump = 0;
        player.hp = derived.maxHp;
        player.invuln = 1.8;
        ui.notice('Sua argila foi remodelada no Altar Central! PV restaurados.');
      }
    }

    enemySys = createEnemySystem(world, progression, {
      onNotice: (txt) => ui?.notice(txt),
      onFloatingText: (wx, wy, wz, txt, col) => ui?.spawnFloatingText(wx, wy, wz, txt, col),
      onShake: triggerShake,
      onBossSlamFX: (sx, sz, r) => combat?.spawnFX(sx, sz, 0, 1, 'shockwave', 0.2, r * 1.15, [1.0, 0.45, 0.2]),
      onClayCollected: (amt, cx, cz) => {
        ui?.spawnFloatingText(cx, H(cx, cz) + 1.1, cz, `+${amt} Argila`, '#ffcf86');
      },
      onEnemyDefeated: (enemy) => {
        if (enemy.kind === 'training') {
          progression.state.quest.trainingDefeated = true;
          if (progression.state.quest.act < 2) progression.state.quest.act = 2;
          progression.save();
          ui?.notice('Mago de Treino derrotado! Ato 2 iniciado: recupere os 8 Fragmentos Arcanos!');
        } else if (enemy.isBoss) {
          progression.state.quest.bossDefeated = true;
          progression.state.quest.act = 4;
          progression.save();
          sfx.fragment();
          ui?.notice('VITÓRIA! Golem de Terracota derrotado — a Floresta dos Moldados foi salva!', 5500);
        } else {
          ui?.notice(`${enemy.name} derrotado! (+${enemy.clayDrop} Argila Bruta)`);
        }
      },
    });

    combat = createCombatSystem(renderer, world, enemySys, progression, {
      onNotice: (txt) => ui?.notice(txt),
      onShake: triggerShake,
    });

    const graft = createEnxerto(renderer, world, enemySys, progression, {
      onNotice: txt => ui?.notice(txt),
      onShake: triggerShake,
      onFloatingText: (...args) => ui?.spawnFloatingText(...args),
    });

    ui = createUI(progression, {
      onStatsChanged: () => {
        const maxHp = progression.getDerivedStats().maxHp;
        player.hp = Math.min(maxHp, player.hp + 25);
      },
      onHealFull: healPlayerFull,
      onDialogueAction: (actId) => {
        if (actId === 'start_test') {
          progression.state.quest.talkedElder = true;
          progression.save();
          enemySys.spawnTrainingDummy();
          ui.notice('Ato 1: Derrote o Mago de Treino à frente!');
        } else if (actId === 'respawn_training') {
          enemySys.spawnTrainingDummy();
          ui.notice('Mago de Treino invocado na clareira norte!');
        } else if (actId === 'rematch') {
          progression.state.quest.bossDefeated = false;
          progression.state.quest.sealOpened = true;
          progression.save();
          enemySys.spawnBoss();
          ui.notice('Golem de Terracota despertado novamente no Portal Norte!');
        }
      },
      onResetSave: () => {
        progression.reset();
        graft.reset();
        combat.reset();
        action = null;
        enemySys.populateForest();
        player.x = 0;
        player.z = 1.5;
        player.y = H(0, 1.5);
        healPlayerFull();
        ui.notice('Progresso reiniciado!');
      },
    });

    enemySys.populateForest();
    if (progression.state.quest.sealOpened && !progression.state.quest.bossDefeated) {
      enemySys.spawnBoss();
    }

    // ---- INTERACTION CONTEXT (Elder, Sculpting Altar, Portal Seal) ----
    function getInteractionContext() {
      if (Math.hypot(player.x - ELDER_POS.x, player.z - ELDER_POS.z) <= ELDER_POS.interactDist) {
        return { action: 'elder', label: 'Conversar com Ancião Moldado' };
      }
      if (Math.hypot(player.x - ALTAR_POS.x, player.z - ALTAR_POS.z) <= ALTAR_POS.interactDist) {
        return { action: 'altar', label: 'Abrir Mesa de Escultura (Cozimento)' };
      }
      if (
        progression.fragmentCount() === 8 &&
        !progression.state.quest.sealOpened &&
        Math.hypot(player.x - PORTAL_POS.x, player.z - PORTAL_POS.z) <= 3.6
      ) {
        return { action: 'seal', label: 'Abrir Selo do Portal (Despertar Golem)' };
      }
      return null;
    }

    function triggerInteract() {
      sfx.unlock();
      if (ui.isModalOpen) return;
      const ctx = getInteractionContext();
      if (!ctx) return;
      if (ctx.action === 'elder') {
        ui.openElder();
      } else if (ctx.action === 'altar') {
        ui.openAltar();
      } else if (ctx.action === 'seal') {
        progression.state.quest.sealOpened = true;
        progression.state.quest.act = 3;
        progression.save();
        enemySys.spawnBoss();
        sfx.bossSlam();
        triggerShake(0.45);
        ui.notice('O SELO SE ROMPEU! O Golem de Terracota despertou!', 4500);
      }
    }

    function getMoveInputDir() {
      const ix = joyX + (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
      const iz = -joyY + (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
      const len = Math.hypot(ix, iz);
      if (len <= 0.1) return null;
      return {
        ax: (ix * Math.cos(yaw) - iz * Math.sin(yaw)) / len,
        az: (-ix * Math.sin(yaw) - iz * Math.cos(yaw)) / len,
      };
    }

    function jump() {
      sfx.unlock();
      if (combat.state.ultimate || ui.isModalOpen || menu.isOpen) return;
      if (player.jump <= 0.02 && player.vy <= 0.05) {
        player.vy = 6.35;
        player.jump = 0.01;
        sfx.jump();
        ui.flashSkill('jump');
      }
    }

    // ---- BIND CONTROLS (PC + MOBILE) ----
    const menu = createCharacterMenu(hero => {
      menu.close();
      if (!hero || hero === progression.state.character) return;
      progression.state.character = hero;
      progression.save();
      action = null;
      sfx.upgrade();
      ui.notice(HEROES[hero].name + ' · ' + HEROES[hero].type, 1500);
    });

    function openCharacters() {
      if (ui.isModalOpen || menu.isOpen) return;
      if (combat.state.ultimate || graft.state.garden) {
        ui.notice(graft.state.garden ? 'Libere o Jardim com F antes de trocar.' : 'Aguarde o fim do Colapso.');
        return;
      }
      sfx.unlock();
      clearInput();
      if (!drawStage) drawStage = createStage(renderer, assets, cogumela, world);
      menu.open(progression.state.character);
    }
    $('characters').onclick = openCharacters;

    const mageSkills = {
      melee: combat.castMelee, spell: combat.castRasura, dash: combat.castDash,
      exile: combat.castExile, ultimate: combat.castColapso,
    };
    const durations = { melee: 0.35, spell: 0.55, dash: 0.32, exile: 0.5, ultimate: 0.82 };
    const shortcuts = new Map(['spell', 'dash', 'exile', 'ultimate', 'melee'].map((id, i) => ['Digit' + (i + 1), id]));
    function useSkill(id) {
      if (ui.isModalOpen || menu.isOpen) return;
      const dir = getMoveInputDir();
      const ok = usingCogumela() ? graft.cast(id, player, dir) : mageSkills[id](player, dir);
      if (ok) {
        action = { id, progress: 0 };
        ui.flashSkill(id);
      }
    }
    for (const [id, key] of Object.entries(KEY_MAP)) {
      shortcuts.set('Key' + key, id);
      const button = $(id);
      button.onpointerdown = e => {
        if (e.button !== 0) return;
        e.preventDefault();
        sfx.unlock();
        if (id === 'melee') {
          meleePointer = e.pointerId;
          button.setPointerCapture(e.pointerId);
        }
        useSkill(id);
      };
      // Keyboard and assistive activation of a focused button.
      button.onclick = e => { if (e.detail === 0) useSkill(id); };
    }
    const melee = $('melee');
    melee.onpointerup = melee.onpointercancel = melee.onlostpointercapture = e => {
      if (meleePointer === e.pointerId) meleePointer = null;
    };
    $('interact-btn').onpointerdown = (e) => {
      e.preventDefault();
      triggerInteract();
    };
    $('btn-altar-quick').onclick = () => {
      sfx.unlock();
      if (ui.isModalOpen) ui.closeModals();
      else ui.openAltar();
    };

    window.addEventListener('keydown', (e) => {
      sfx.unlock();
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (menu.isOpen) {
        if (e.code === 'KeyP' && !e.repeat) menu.close();
        if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
          e.preventDefault();
          menu.select(e.code === 'ArrowLeft' ? 'mage' : 'cogumela');
          $('equip').focus({ preventScroll: true });
        }
        return;
      }
      if (ui.isModalOpen) {
        if (e.code === 'Escape' || (e.code === 'KeyM' && !e.repeat)) ui.closeModals();
        return;
      }
      if (e.code === 'KeyP') {
        if (!e.repeat) openCharacters();
        return;
      }
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        e.preventDefault();
      }
      if (e.repeat) return;
      keys.add(e.code);
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') $('run').classList.add('active');
      if (e.code === 'KeyM') {
        clearInput();
        ui.openAltar();
      } else if (e.code === 'KeyV') $('btn-audio').click();
      else if (e.code === 'KeyC') $('settings').click();
      else if (e.code === 'Space') jump();
      else if (shortcuts.has(e.code)) useSkill(shortcuts.get(e.code));
      else if (e.code === 'KeyT' || e.code === 'Enter') {
        if (e.code === 'Enter' && e.target.tagName === 'BUTTON') return;
        triggerInteract();
      }
    });
    window.addEventListener('keyup', e => {
      keys.delete(e.code);
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') $('run').classList.remove('active');
    });
    function clearInput() {
      keys.clear();
      run = false;
      meleePointer = null;
      joyId = null;
      joyX = joyY = 0;
      drag = pinch = null;
      zoomPointers.clear();
      $('run').classList.remove('active');
      $('knob').style.transform = '';
    }
    window.addEventListener('blur', clearInput);

    const joy = $('joy');
    function setJoy(e) {
      const r = joy.getBoundingClientRect();
      const dx = e.clientX - r.left - r.width / 2;
      const dy = e.clientY - r.top - r.height / 2;
      const maxR = r.width * 0.35;
      const k = Math.max(1, Math.hypot(dx, dy) / maxR);
      joyX = dx / k / maxR;
      joyY = dy / k / maxR;
      $('knob').style.transform = `translate(${dx / k}px, ${dy / k}px)`;
    }
    joy.onpointerdown = (e) => {
      sfx.unlock();
      e.preventDefault();
      if (joyId !== null) return;
      joyId = e.pointerId;
      joy.setPointerCapture(e.pointerId);
      setJoy(e);
    };
    joy.onpointermove = (e) => {
      if (e.pointerId === joyId) setJoy(e);
    };
    joy.onpointerup = joy.onpointercancel = joy.onlostpointercapture = (e) => {
      if (e.pointerId === joyId) {
        joyId = null;
        joyX = 0;
        joyY = 0;
        $('knob').style.transform = '';
      }
    };

    $('jump').onpointerdown = (e) => {
      e.preventDefault();
      jump();
    };
    $('run').onpointerdown = (e) => {
      sfx.unlock();
      e.preventDefault();
      run = true;
      $('run').classList.add('active');
      $('run').setPointerCapture(e.pointerId);
    };
    $('run').onpointerup = $('run').onpointercancel = $('run').onlostpointercapture = () => {
      run = false;
      $('run').classList.remove('active');
    };
    $('settings').onclick = () => {
      yaw = player.rot + PI;
      pitch = 0.44;
      dist = 7.2;
      ui.notice('Câmera centralizada');
    };

    // Camera pointer drag & pinch-to-zoom
    canvas.onpointerdown = (e) => {
      sfx.unlock();
      canvas.setPointerCapture(e.pointerId);
      zoomPointers.set(e.pointerId, [e.clientX, e.clientY]);
      if (zoomPointers.size === 1) drag = [e.clientX, e.clientY];
      if (zoomPointers.size === 2) {
        const a = [...zoomPointers.values()];
        pinch = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]);
        drag = null;
      }
    };
    canvas.onpointermove = (e) => {
      if (!zoomPointers.has(e.pointerId)) return;
      zoomPointers.set(e.pointerId, [e.clientX, e.clientY]);
      if (zoomPointers.size === 2) {
        const a = [...zoomPointers.values()];
        const d = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]);
        if (pinch) dist = clamp((dist * pinch) / d, 3.8, 12.5);
        pinch = d;
      } else if (drag) {
        yaw -= (e.clientX - drag[0]) * 0.007;
        pitch = clamp(pitch + (e.clientY - drag[1]) * 0.004, 0.22, 0.96);
        drag = [e.clientX, e.clientY];
      }
    };
    canvas.onpointerup = canvas.onpointercancel = canvas.onlostpointercapture = (e) => {
      zoomPointers.delete(e.pointerId);
      pinch = null;
      drag = zoomPointers.size === 1 ? [...zoomPointers.values()][0] : null;
    };
    canvas.onwheel = (e) => {
      e.preventDefault();
      dist = clamp(dist + e.deltaY * 0.006, 3.8, 12.5);
    };

    window.addEventListener('resize', renderer.resize);
    renderer.resize();

    // ---- MAIN LOOP ----
    let last = 0;
    let frames = 0;
    let ft = 0;

    function frame(ms) {
      const dt = last ? Math.min((ms - last) / 1000, 0.045) : 0.016;
      last = ms;
      const time = ms / 1000;
      renderer.resize();
      if (menu.isOpen) {
        drawStage(menu, time);
        if (window.__game) window.__game.modalOpen = true;
        requestAnimationFrame(frame);
        return;
      }
      const mushroom = usingCogumela();

      const derived = progression.getDerivedStats();

      if (!ui.isModalOpen) {
        // Player movement
        let ix = joyX + (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
        let iz = -joyY + (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
        let len = Math.hypot(ix, iz);
        if (len > 1) {
          ix /= len;
          iz /= len;
          len = 1;
        }
        const wx = ix * Math.cos(yaw) - iz * Math.sin(yaw);
        const wz = -ix * Math.sin(yaw) - iz * Math.cos(yaw);
        const baseSpd = run || keys.has('ShiftLeft') || keys.has('ShiftRight') ? 5.8 : 3.25;
        const speed = baseSpd * derived.moveSpeedMult;
        const sm = 1 - Math.exp(-dt * 12);

        player.vx = mix(player.vx, wx * speed, sm);
        player.vz = mix(player.vz, wz * speed, sm);
        if (combat.state.ultimate) {
          player.vx = 0;
          player.vz = 0;
          len = 0;
        }

        const nx = clamp(player.x + player.vx * dt, -WORLD_LIMIT, WORLD_LIMIT);
        const nz = clamp(player.z + player.vz * dt, -WORLD_LIMIT, WORLD_LIMIT);
        if (!world.collide(nx, player.z, 0.29, player.y)) player.x = nx;
        if (!world.collide(player.x, nz, 0.29, player.y)) player.z = nz;

        const moving = Math.min(1, Math.hypot(player.vx, player.vz) / 2.2);
        player.moving = mix(player.moving, moving, sm);
        if (len > 0.08) {
          const target = Math.atan2(wx, wz);
          const diff = Math.atan2(Math.sin(target - player.rot), Math.cos(target - player.rot));
          player.rot += diff * sm;
        }
        player.phase += dt * (player.moving > 0.1 ? (speed > 4.2 ? 15 : 10) : 2.2);

        // Gravity & platform landing
        const groundY = world.groundHeight(player.x, player.z, player.y);
        if (player.y > groundY + 0.005 || player.vy > 0) {
          player.vy -= 13.8 * dt;
          player.y += player.vy * dt;
          if (player.y <= groundY) {
            player.y = groundY;
            player.vy = 0;
          }
        } else {
          player.y = groundY;
        }
        player.jump = Math.max(0, player.y - H(player.x, player.z));

        player.invuln = Math.max(0, player.invuln - dt);
        player.hitFlash = Math.max(0, player.hitFlash - dt);

        // Collect Arcane Fragments (each gives real permanent stat bonus!)
        for (const f of world.fragments) {
          if (progression.state.fragments[f.id]) continue;
          const dHoriz = Math.hypot(player.x - f.x, player.z - f.z);
          const dVert = Math.abs(player.y - f.y);
          if (dHoriz < 1.15 && dVert < 1.1) {
            if (progression.collectFragment(f.id)) {
              sfx.fragment();
              if (f.bonusType === 'hp') {
                player.hp = Math.min(progression.getDerivedStats().maxHp, player.hp + f.bonusValue);
              }
              const cnt = progression.fragmentCount();
              ui.spawnFloatingText(f.x, f.y + 1.2, f.z, `${f.bonusLabel}!`, '#f1c7ff');
              ui.notice(
                cnt === 8
                  ? `8/8 Fragmentos! Vá ao Portal Norte para abrir o selo do Golem!`
                  : `Fragmento coletado (${cnt}/8) · ${f.name} (${f.bonusLabel})`,
                3800
              );
            }
          }
        }

        // Update combat & enemies
        if (action) {
          action.progress += dt / durations[action.id];
          if (action.progress >= 1) action = null;
        }
        combat.update(dt, player, !mushroom);
        graft.update(dt, player, mushroom);
        if (meleePointer !== null || keys.has('KeyJ') || keys.has('Digit5')) useSkill('melee');
        enemySys.update(dt, player, damagePlayer);
      }

      const active = mushroom ? graft.state : combat.state;

      // Camera & screen shake
      shake = Math.max(0, shake - dt * 1.4);
      camX = mix(camX, player.x, 1 - Math.exp(-dt * 7));
      camZ = mix(camZ, player.z, 1 - Math.exp(-dt * 7));
      const sx = shake > 0 ? (Math.random() - 0.5) * shake * 0.45 : 0;
      const sy = shake > 0 ? (Math.random() - 0.5) * shake * 0.35 : 0;
      const lookY = player.y + 1.05;
      const eye = [
        camX + Math.sin(yaw) * Math.cos(pitch) * dist + sx,
        lookY + Math.sin(pitch) * dist + sy,
        camZ + Math.cos(yaw) * Math.cos(pitch) * dist,
      ];
      const vp = mul(perspective(PI / 3, canvas.width / canvas.height, 0.1, 80), look(eye, [camX, lookY, camZ]));

      // ---- RENDER SCENE ----
      gl.clearColor(0.72, 0.81, 0.69, 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);
      gl.uniformMatrix4fv(U.uVP, false, vp);
      gl.uniform3fv(U.uEye, eye);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, assets.mageTex);
      gl.uniform1i(U.uTex, 0);

      // Static forest terrain & props (classic massinha look)
      renderer.draw(world.sceneMesh, identity, {});

      // Blender-sculpted Central Sculpting Table / Kiln Altar
      const altarY = H(ALTAR_POS.x, ALTAR_POS.z);
      renderer.draw(
        assets.mesa,
        mat(ALTAR_POS.x, altarY, ALTAR_POS.z, -0.45, 1.15, 1.15, 1.15),
        { glow: 0.12 + Math.sin(time * 4.5) * 0.05, spec: 0.35 }
      );

      // Blender-sculpted Elder NPC (Ancião Moldado)
      const elderY = H(ELDER_POS.x, ELDER_POS.z);
      const elderRot = Math.atan2(player.x - ELDER_POS.x, player.z - ELDER_POS.z);
      gl.uniform1f(U.uAnim, Math.floor(time * 2.5 * 12) / 12);
      gl.uniform1f(U.uMove, 0.08);
      renderer.draw(
        assets.anciao,
        mat(ELDER_POS.x, elderY, ELDER_POS.z, elderRot, 1.54, 1.54, 1.54),
        { player: 1, glow: 0.05, spec: 0.22 }
      );
      // Floating quest marker crystal above Elder when relevant
      if (!progression.state.quest.talkedElder || progression.fragmentCount() === 8) {
        renderer.draw(
          combat.fxMesh,
          mat(ELDER_POS.x, elderY + 1.98 + Math.sin(time * 3.2) * 0.1, ELDER_POS.z, time * 2, 0.12, 0.16, 0.12),
          { tint: [1.0, 0.85, 0.35], tintAmt: 0.9, glow: 0.95 }
        );
      }

      // Northern Portal energy curtain (glows once 8/8 fragments collected)
      if (progression.fragmentCount() === 8) {
        const bossAlive = enemySys.enemies.some((e) => e.isBoss && e.alive);
        renderer.draw(
          world.portalMesh,
          mat(PORTAL_POS.x, 1.08, PORTAL_POS.z, 0, 1.3, 1.18, 0.14),
          {
            glow: 0.72 + Math.sin(time * 3) * 0.16,
            tint: bossAlive ? [1.0, 0.42, 0.22] : [0.68, 0.52, 1.0],
            tintAmt: 0.55,
          }
        );
      }

      // Ground shadows & telegraph / lock-on rings
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      renderer.draw(world.staticShadowsMesh, identity, { shadow: 1 });
      renderer.draw(
        world.shadowMesh,
        mat(player.x, H(player.x, player.z) + 0.045, player.z, 0, 0.62 + player.jump * 0.1, 1, 0.45 + player.jump * 0.1),
        { shadow: 1 }
      );
      for (const f of world.fragments) {
        if (!progression.state.fragments[f.id]) {
          renderer.draw(world.shadowMesh, mat(f.x, f.y + 0.04, f.z, 0, 0.36, 1, 0.36), { shadow: 1 });
        }
      }
      for (const e of enemySys.enemies) {
        if (!e.alive && !e.dying) continue;
        const sr = (e.isBoss ? 1.58 : 0.65) * (e.dying ? 1 + (1 - e.deathTimer / 0.56) * 0.4 : 1);
        renderer.draw(world.shadowMesh, mat(e.x, H(e.x, e.z) + 0.045, e.z, 0, sr, 1, sr), { shadow: 1 });
        // Lock-on ring around current auto-selected target
        if (e.alive && e.id === active.targetId) {
          const lr = e.radius * 1.45 + Math.sin(time * 6) * 0.06;
          renderer.draw(world.groundRingMesh, mat(e.x, H(e.x, e.z) + 0.08, e.z, time, lr, 1, lr), {
            glow: 0.95,
            tint: e.cracks > 0 ? [0.95, 0.55, 1.0] : [1.0, 0.9, 0.55],
            tintAmt: 0.78,
            alpha: 0.82,
          });
        }
      }
      for (const tg of enemySys.telegraphs) {
        const prog = clamp(tg.t / tg.duration, 0, 1);
        const curR = tg.r * (0.28 + 0.72 * prog);
        renderer.draw(world.dangerDiscMesh, mat(tg.x, H(tg.x, tg.z) + 0.07, tg.z, 0, curR, 1, curR), {
          glow: 0.9 + prog * 0.9,
          tint: [1.0, 0.32, 0.18],
          tintAmt: 0.85,
          alpha: 0.35 + prog * 0.35,
        });
        renderer.draw(world.groundRingMesh, mat(tg.x, H(tg.x, tg.z) + 0.09, tg.z, 0, tg.r, 1, tg.r), {
          glow: 1.1,
          tint: [1.0, 0.55, 0.25],
          tintAmt: 0.9,
          alpha: 0.85,
        });
      }
      gl.depthMask(true);
      gl.disable(gl.BLEND);

      // Blender-sculpted Arcane Fragments
      for (let i = 0; i < world.fragments.length; i++) {
        const f = world.fragments[i];
        if (progression.state.fragments[f.id]) continue;
        renderer.draw(
          assets.fragmento,
          mat(f.x, f.y + 0.18 + Math.sin(time * 2.6 + i) * 0.1, f.z, time * 1.0 + i, 0.85, 0.85, 0.85),
          { glow: 0.32 }
        );
      }

      // Raw Clay Drops
      for (const d of enemySys.clayDrops) {
        if (!d.active) continue;
        renderer.draw(
          world.clayDropMesh,
          mat(d.x, d.y + Math.sin(time * 5 + d.x) * 0.05, d.z, time * 2.2, 1.12, 1.12, 1.12),
          { glow: 0.38, spec: 0.55 }
        );
      }

      if (mushroom) {
        cogumela.draw(player, time, action?.id, action?.progress);
      } else {
        const swing = action?.id === 'melee' ? Math.sin(action.progress * PI) : 0;
        const bob = Math.abs(Math.sin(player.phase)) * 0.055 * player.moving;
        const height = 1.62 * (1 - 0.018 * Math.cos(player.phase * 2) * player.moving - swing * 0.06);
        gl.uniform1f(U.uAnim, Math.floor(player.phase * 12) / 12);
        gl.uniform1f(U.uMove, player.moving);
        renderer.draw(assets.mage,
          mat(player.x + Math.sin(player.rot) * swing * 0.18, player.y + bob,
            player.z + Math.cos(player.rot) * swing * 0.18, player.rot + 0.92 * swing, 1.62, height, 1.62),
          {
            player: 1, textured: 1, spec: 0.32,
            hurt: player.hitFlash > 0 ? player.hitFlash / 0.4 : 0,
            tint: [1.0, 0.35, 0.28],
            tintAmt: player.hitFlash > 0 ? 0.65 : 0,
            glow: player.invuln > 0.15 ? 0.25 : 0,
          }
        );
      }

      // Enemies (Crisp Articulated Clay Figurines with full limb animations & death collapse!)
      for (const e of enemySys.enemies) {
        if (!e.alive && !e.dying) continue;
        const rig = assets[e.meshKey];
        drawArticulatedEnemy(renderer, rig, e, time);
        if (e.dying) continue;

        // Dizzy golden stars orbiting stunned enemy head
        if (e.stun > 0) {
          for (let s = 0; s < 3; s++) {
            const sa = time * 5.2 + (s * TAU) / 3;
            const sr = e.radius * 0.85;
            renderer.draw(
              combat.fxMesh,
              mat(e.x + Math.cos(sa) * sr, H(e.x, e.z) + e.scale * 1.12, e.z + Math.sin(sa) * sr, sa, 0.075),
              { tint: [1.0, 0.92, 0.36], tintAmt: 0.95, glow: 1.5 }
            );
          }
        }

        // Visual orbiting Rachadura crack shards around marked enemies
        for (let k = 0; k < e.cracks; k++) {
          const ang = time * 2.8 + (k * TAU) / Math.max(1, e.cracks);
          const rad = e.radius * 1.25;
          renderer.draw(
            combat.fxMesh,
            mat(
              e.x + Math.cos(ang) * rad,
              H(e.x, e.z) + e.scale * 0.65 + Math.sin(time * 4 + k) * 0.08,
              e.z + Math.sin(ang) * rad,
              ang,
              0.09, 0.12, 0.09
            ),
            { tint: [0.95, 0.45, 1.0], tintAmt: 0.95, glow: 1.5 }
          );
        }
      }

      // Enemy projectiles
      for (const pr of enemySys.projectiles) {
        if (!pr.active) continue;
        renderer.draw(
          combat.fxMesh,
          mat(pr.x, pr.y, pr.z, time * 5, pr.r, pr.r, pr.r),
          { tint: pr.color, tintAmt: 0.9, glow: 1.4 }
        );
      }

      // Combat VFX
      combat.renderFX(time);
      graft.renderFX(time);

      // Update HUD & floating 3D projections
      ui.setInteractPrompt(getInteractionContext());
      ui.updateHUD(player, combat, enemySys, graft);
      ui.updateProjections(dt, vp, enemySys, active.targetId);

      // FPS counter
      frames++;
      ft += dt;
      if (ft > 0.75) {
        $('fps').textContent = `${Math.round(frames / ft)} FPS`;
        frames = 0;
        ft = 0;
      }

      // Telemetry hook for automated QA
      window.__game = {
        version: 'Beta 0.8',
        character: progression.state.character,
        impulse: graft.state.energy,
        garden: graft.state.garden?.remaining || 0,
        meleeCD: mushroom ? graft.state.cd.melee : combat.state.meleeCD,
        targetHP: enemySys.enemies.find(e => e.id === active.targetId)?.hp ?? null,
        x: Number(player.x.toFixed(2)),
        y: Number(player.y.toFixed(2)),
        z: Number(player.z.toFixed(2)),
        hp: player.hp,
        maxHp: derived.maxHp,
        rawClay: progression.state.rawClay,
        fragments: progression.fragmentCount(),
        act: progression.state.quest.act,
        enemiesAlive: enemySys.enemies.filter((e) => e.alive).length,
        bossAlive: enemySys.enemies.some((e) => e.isBoss && e.alive),
        castCount: active.castCount,
        dashCharges: combat.state.dashCharges,
        worldVertices: world.vertexCount,
        modalOpen: ui.isModalOpen,
      };

      const loading = $('loading');
      if (loading) {
        loading.remove();
        ui.notice('Troque entre Mago e Cogumela em Personagens (P).', 3600);
      }

      requestAnimationFrame(frame);
    }

    requestAnimationFrame(frame);
  } catch (err) {
    const el = $('loading');
    if (el) {
      el.innerHTML = `
        <h1>Não foi possível iniciar</h1>
        <p>${String(err.message || err)}</p>
        <p>Sirva o projeto via HTTP local (ex.: <code>python3 -m http.server</code>) em um navegador com WebGL.</p>
      `;
    }
    console.error(err);
  }
}

boot();
