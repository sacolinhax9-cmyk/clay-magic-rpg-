import { PI, TAU, clamp, identity, look, mat, mix, mul, perspective } from './math.js';
import { createRenderer } from './gl.js';
import { loadAllAssets } from './glb.js';
import { ALTAR_POS, ELDER_POS, H, PORTAL_POS, WORLD_LIMIT, createWorld } from './world.js';
import { createProgression } from './progression.js';
import { createEnemySystem } from './enemies.js';
import { createCombatSystem } from './combat.js';
import { createUI } from './ui.js';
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
    const assets = await loadAllAssets(renderer, setStage);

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
      if (combat.state.ultimate || ui.isModalOpen) return;
      if (player.jump <= 0.02 && player.vy <= 0.05) {
        player.vy = 6.35;
        player.jump = 0.01;
        sfx.jump();
      }
    }

    // ---- BIND CONTROLS (PC + MOBILE + FULL SHORTCUTS) ----

    let lume = false, stored = 0, garden = 0, gardenEnergy = 0, gardenCD = 0, graftCD = 0;
    let gx = 0, gz = 0;
    const motion = new WeakMap();
    const green = [0.48, 0.95, 0.38];
    const switcher = document.createElement('button');
    switcher.className = 'tool-btn';
    switcher.textContent = 'Personagem: Moldador';
    document.querySelector('.top-tools').prepend(switcher);
    switcher.onclick = () => {
      if (ui.isModalOpen || combat.state.ultimate || garden > 0) return;
      lume = !lume;
      switcher.textContent = 'Personagem: ' + (lume ? 'Lume' : 'Moldador');
      ui.notice(lume ? 'Lume · Enxerto e Jardim da Inércia' : 'Moldador · Magia dimensional');
    };
    function releaseGarden() {
      const ax = Math.sin(player.rot), az = Math.cos(player.rot);
      for (const e of enemySys.enemies) {
        if (!e.alive || Math.hypot(e.x-gx,e.z-gz)>5) continue;
        const p = world.tracePath(e.x,e.z,ax,az,Math.min(5,1+gardenEnergy*.12),{radius:e.radius,curY:H(e.x,e.z)});
        e.x=p.x; e.z=p.z;
        enemySys.applyDamage(e, 12+gardenEnergy*1.8,{breaksShell:gardenEnergy>15,tag:'Inércia'});
      }
      combat.spawnFX(gx,gz,ax,az,'shockwave',.2,5,green);
      garden=0; gardenEnergy=0; gardenCD=18;
      triggerShake(.35);
    }
    function lumeSkill(id) {
      const target = enemySys.enemies.filter(e=>e.alive && Math.hypot(e.x-player.x,e.z-player.z)<8).sort((a,b)=>Math.hypot(a.x-player.x,a.z-player.z)-Math.hypot(b.x-player.x,b.z-player.z))[0];
      const ax=Math.sin(player.rot), az=Math.cos(player.rot);
      if(id==='ultimate'){
        if(garden>0){releaseGarden();return true;}
        if(gardenCD>0)return false;
        garden=6;gardenEnergy=0;gx=player.x;gz=player.z;return true;
      }
      if(id==='spell'){
        if(graftCD>0)return false;
        if(player.vy < -1){stored=Math.min(30,stored-player.vy);player.vy=0;}
        else if(target){const m=motion.get(target)||0;stored=Math.min(30,stored+Math.max(1,m)+target.attackBlend*8);target.stun=Math.max(target.stun,1.4);combat.spawnFX(target.x,target.z,ax,az,'shockwave',.3,1,green);}
        else return false;
        graftCD=.8;return true;
      }
      if(stored<1)return false;
      if(id==='dash'){
        const dir=getMoveInputDir()||{ax,az};
        const p=world.tracePath(player.x,player.z,dir.ax,dir.az,Math.min(7,stored*.45),{radius:.29,curY:player.y});
        player.x=p.x;player.z=p.z;player.invuln=Math.max(player.invuln,.3);
      }else if(id==='exile' && target){
        const p=world.tracePath(target.x,target.z,ax,az,Math.min(5,stored*.3),{radius:target.radius,curY:H(target.x,target.z)});
        target.x=p.x;target.z=p.z;target.stun=Math.max(target.stun,1);
        enemySys.applyDamage(target,stored*3,{breaksShell:stored>12,tag:'Enxerto'});
      }else return false;
      combat.spawnFX(player.x,player.z,ax,az,'shockwave',.2,2,green);
      stored=0;return true;
    }


    // Rounded hand-shaped clay geometry, shared by all Lume body parts.
    function clayOval(){
      const p=[],n=[],c=[],uv=[],idx=[];
      for(let j=0;j<=12;j++)for(let i=0;i<=18;i++){
        const t=j*Math.PI/12,a=i*TAU/18;
        const x=Math.sin(t)*Math.cos(a),y=Math.cos(t),z=Math.sin(t)*Math.sin(a);
        const w=1+.025*Math.sin(a*5+t*7)*Math.sin(t);
        p.push(x*w,y*w,z*w);n.push(x,y,z);c.push(1,1,1);uv.push(i/18,j/12);
      }
      for(let j=0;j<12;j++)for(let i=0;i<18;i++){
        const a=j*19+i,b=a+19;idx.push(a,a+1,b,b,a+1,b+1);
      }
      return renderer.mesh({p:new Float32Array(p),n:new Float32Array(n),c:new Float32Array(c),uv:new Float32Array(uv)},new Uint16Array(idx));
    }
    const lumeOval=clayOval();
    let castPose=0;
    function drawLume(time,bob){
      const stride=Math.sin(player.phase)*player.moving, squash=1-.07*Math.abs(stride)-.08*castPose;
      const rot=player.rot, cs=Math.cos(rot),sn=Math.sin(rot);
      const cream=[.87,.73,.52],cap=[.64,.22,.17],spot=[.96,.85,.61],dark=[.12,.09,.07];
      function part(x,y,z,sx,sy,sz,color,glow=0){
        renderer.draw(lumeOval,mat(player.x+x*cs+z*sn,player.y+bob+y*squash,player.z-x*sn+z*cs,rot,sx,sy*squash,sz),{tint:color,tintAmt:1,glow});
      }
      part(0,.66,0,.32,.47,.25,cream);
      part(0,1.13,0,.33,.31,.29,cream);
      part(0,1.42,0,.62,.29,.51,cap);
      part(0,1.27,0,.52,.09,.43,spot);
      for(let i=0;i<7;i++){const a=i*TAU/7;part(Math.cos(a)*.38,1.58,Math.sin(a)*.29,.09,.035,.08,spot);}
      for(const side of [-1,1]){
        part(side*.12,1.13,.265,.047,.065,.035,dark);
        part(side*.39,.75+castPose*.23,side*stride*.16,.13,.25,.13,cream);
        part(side*.17,.22+Math.max(0,side*stride)*.12,side*stride*.19,.15,.23,.19,cream);
      }
      if(stored>0)for(let i=0;i<Math.min(6,Math.ceil(stored/5));i++){
        const a=time*2+i*TAU/6;part(Math.cos(a)*.72,.9+.12*Math.sin(a*2),Math.sin(a)*.72,.055,.055,.055,green,.6);
      }
    }

    function triggerSkill(id, fn) {
      sfx.unlock();
      if (ui.isModalOpen) return;
      if (lume ? lumeSkill(id) : fn()) { if(lume)castPose=1; ui.flashSkill(id); }
    }

    const skillBindings = [
      ['spell', () => triggerSkill('spell', () => combat.castRasura(player))],
      ['dash', () => triggerSkill('dash', () => combat.castDash(player, getMoveInputDir()))],
      ['exile', () => triggerSkill('exile', () => combat.castExile(player))],
      ['ultimate', () => triggerSkill('ultimate', () => combat.castColapso(player))],
    ];
    for (const [id, fn] of skillBindings) {
      $(id).onpointerdown = (e) => {
        e.preventDefault();
        fn();
      };
    }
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
      if (e.code === 'Escape' && ui.isModalOpen) {
        ui.closeModals();
        return;
      }
      if (e.code === 'KeyM' && !e.repeat) {
        if (ui.isModalOpen) ui.closeModals();
        else ui.openAltar();
        return;
      }
      if (e.code === 'KeyV' && !e.repeat) {
        $('btn-audio').click();
        return;
      }
      keys.add(e.code);
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') $('run').classList.add('active');
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        e.preventDefault();
      }
      if (e.repeat || ui.isModalOpen) return;
      if (e.code === 'Space') {
        jump();
        ui.flashSkill('jump');
      } else if (e.code === 'KeyQ' || e.code === 'Digit1') {
        triggerSkill('spell', () => combat.castRasura(player));
      } else if (e.code === 'KeyE' || e.code === 'Digit2') {
        triggerSkill('dash', () => combat.castDash(player, getMoveInputDir()));
      } else if (e.code === 'KeyR' || e.code === 'Digit3') {
        triggerSkill('exile', () => combat.castExile(player));
      } else if (e.code === 'KeyF' || e.code === 'Digit4') {
        triggerSkill('ultimate', () => combat.castColapso(player));
      } else if (e.code === 'KeyT' || e.code === 'Enter') {
        triggerInteract();
      } else if (e.code === 'KeyC') {
        $('settings').click();
      }
    });
    window.addEventListener('keyup', (e) => {
      keys.delete(e.code);
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') $('run').classList.remove('active');
    });
    window.addEventListener('blur', () => {
      keys.clear();
      run = false;
      joyId = null;
      joyX = 0;
      joyY = 0;
      $('knob').style.transform = '';
    });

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
        combat.update(dt, player);
        const before = enemySys.enemies.map(e=>[e,e.x,e.z]);
        if(lume && garden>0){
          for(const e of enemySys.enemies) if(e.alive && Math.hypot(e.x-gx,e.z-gz)<5){
            gardenEnergy=Math.min(40,gardenEnergy+dt*(1+Math.max(0,e.moving||0)*3+(e.attackBlend||0)*4));
            e.stun=Math.max(e.stun,.12);
          }
          garden-=dt;if(garden<=0)releaseGarden();
        }
        enemySys.update(dt, player, damagePlayer);
        for(const [e,x,z] of before)motion.set(e,Math.hypot(e.x-x,e.z-z)/Math.max(dt,.001));
        castPose=Math.max(0,castPose-dt*3);
        gardenCD=Math.max(0,gardenCD-dt);graftCD=Math.max(0,graftCD-dt);
      }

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
        if (e.alive && e.id === combat.state.targetId) {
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

      // Player Character (Mage)
      const bob = Math.abs(Math.sin(player.phase)) * 0.055 * player.moving;
      const syPlayer = 1.62 * (1 - 0.02 * Math.cos(player.phase * 2) * player.moving);
      gl.uniform1f(U.uAnim, Math.floor(player.phase * 12) / 12);
      gl.uniform1f(U.uMove, player.moving);
      if(lume) drawLume(time,bob);
      else renderer.draw(
        assets.mage,
        mat(player.x, player.y + bob, player.z, player.rot, 1.62, syPlayer, 1.62),
        {
          player: 1,
          textured: 1,
          hurt: player.hitFlash > 0 ? player.hitFlash / 0.4 : 0,
          tint: [1.0, 0.35, 0.28],
          tintAmt: player.hitFlash > 0 ? 0.65 : 0,
          glow: player.invuln > 0.15 ? 0.25 : 0,
          spec: 0.32,
        }
      );

      // Enemies (HQ Blender-sculpted + expressive per-enemy animations + clay death squash!)
      for (const e of enemySys.enemies) {
        if (!e.alive && !e.dying) continue;
        const meshObj = assets[e.meshKey];

        if (e.dying) {
          // Clay squash-and-crumble death animation
          const pDeath = 1 - clamp(e.deathTimer / 0.56, 0, 1);
          const sxz = e.scale * (1 + pDeath * 0.48);
          const sy = e.scale * Math.max(0.06, 1 - pDeath * 0.94);
          gl.uniform1f(U.uAnim, Math.floor(e.phase * 12) / 12);
          gl.uniform1f(U.uMove, 0);
          renderer.draw(
            meshObj,
            mat(e.x, H(e.x, e.z), e.z, e.rot + pDeath * 1.4, sxz, sy, sxz),
            {
              player: 0,
              tint: [1.0, 0.72, 0.38],
              tintAmt: pDeath * 0.75,
              glow: 0.4 + pDeath * 0.8,
              crack: 1.0,
            }
          );
          continue;
        }

        const hurtRatio = e.hitFlash > 0 ? e.hitFlash / 0.45 : 0;
        const squashY = 1 - hurtRatio * 0.12 - e.slamSquash * 0.26 + e.attackBlend * 0.08;
        const stretchXZ = 1 + hurtRatio * 0.08 + e.slamSquash * 0.22;
        const windupGlow = e.attackBlend * (0.42 + Math.sin(time * 22) * 0.18);
        const shellGleam = e.isBoss && e.shellActive ? 0.16 : 0;
        const crackAmt = e.cracks / 3 + (e.isBoss && !e.shellActive ? 0.78 : 0);

        gl.uniform1f(U.uAnim, Math.floor(e.phase * 12) / 12);
        gl.uniform1f(U.uMove, e.stun > 0 ? 0 : e.moving);

        renderer.draw(
          meshObj,
          mat(e.x, H(e.x, e.z) + e.hopY, e.z, e.rot, e.scale * stretchXZ, e.scale * squashY, e.scale * stretchXZ),
          {
            player: e.animStyle,
            attack: e.attackBlend,
            strike: e.strikeBlend,
            hurt: hurtRatio,
            stun: e.stun > 0 ? 1 : 0,
            tint: e.hitFlash > 0 ? [1.0, 0.92, 0.8] : e.tint,
            tintAmt: e.hitFlash > 0 ? 0.55 : e.tintAmt,
            glow: (e.hitFlash > 0 ? 0.45 : 0.06) + windupGlow + shellGleam,
            crack: clamp(crackAmt, 0, 1),
            spec: e.isBoss ? 0.55 : 0.35,
          }
        );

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

      if(lume && garden>0){
        for(let i=0;i<12;i++){
          const a=i*TAU/12, x=gx+Math.cos(a)*3.7,z=gz+Math.sin(a)*3.7,y=H(x,z),k=.22+gardenEnergy*.009;
          renderer.draw(lumeOval,mat(x,y+k,z,a,k*.5,k*1.6,k*.5),{tint:[.88,.76,.52],tintAmt:1});
          renderer.draw(lumeOval,mat(x,y+k*2,z,a,k*1.4,k*.55,k*1.4),{tint:green,tintAmt:1,glow:.15});
        }
      }
      // Combat VFX
      combat.renderFX(time);

      // Update HUD & floating 3D projections
      ui.setInteractPrompt(getInteractionContext());
      ui.updateHUD(player, combat, enemySys);
      if(lume){
        const labels=[['spell','ENXERTO'],['dash','IMPULSO'],['exile','TRANSFERIR'],['ultimate',garden>0?'LIBERAR':'JARDIM']];
        for(const [id,label] of labels){const b=$(id);b.disabled=false;b.querySelector('.skill-body').innerHTML='<b>'+label+'</b>';const f=b.querySelector('.cd-fill');if(f)f.style.height='0%';}
        switcher.textContent='Lume · '+Math.floor(stored)+' impulso'+(garden>0?' · Jardim '+Math.ceil(garden)+'s':gardenCD>0?' · '+Math.ceil(gardenCD)+'s':'');
      }
      ui.updateProjections(dt, vp, enemySys, combat.state.targetId);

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
        version: 'Beta 0.7',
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
        castCount: combat.state.castCount,
        dashCharges: combat.state.dashCharges,
        worldVertices: world.vertexCount,
        modalOpen: ui.isModalOpen,
      };

      const loading = $('loading');
      if (loading) {
        loading.remove();
        ui.notice('Bem-vindo à Floresta dos Moldados! Converse com o Ancião (T) ou enfrente o Mago de Treino.', 4200);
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
