import {DUELS} from '../../chefes/src/biome-duels.mjs?v=21';
import {makeDirector} from '../../chefes/src/cine.mjs';
import {createDuelFX} from '../../chefes/src/biome-duel-fx.mjs?v=21';
import {QUALITY_PRESETS,qualityMode} from './vale-quality.mjs?v=vale-vivo2';
import {createTargetLock} from './vale-target-lock.mjs?v=vale-vivo2';
import {makeValeNpcs} from './vale-npcs-v1.mjs?v=vale-vivo3';
import {createValeDodge} from './vale-dodge.mjs?v=vale-vivo1';
import {makeValeExpeditions} from './vale-exploration-v4.mjs?v=vale-vivo1';
import {advanceRpgGait} from './rpg-motion.mjs?v=vale-vivo2-fix1';
import {loadSlime,drawSlime} from './slime-enemy.mjs?v=duelo3';
import {cameraMoveVector,classifyDirectionalRun,cameraForwardFacing} from './corrida-direcional.mjs?v=vale-vivo2-fix1';
import {beginCastVisual,advanceCastVisual,castPosePacket,withCastPose,energyCastVisual} from './conjuracao.mjs?v=vale-vivo2-fix1';
import {createAbismoFX} from './abismo-fx.mjs?v=116';
import {paintProfile,mixProfile,paintMaterial} from './vale-paint.mjs?v=vale-vivo2';
import {createDoomCast} from './doom-cast.mjs?v=vale-doom100';
import {createDoomVisual} from './doom-visual.mjs?v=vale-doom100';
import {LIFT} from './doom-physics.mjs?v=vale-doom100';
import {createValeDoomCamera} from './vale-doom-camera.mjs?v=vale100';
import {loadEnergyRig} from './energia-rig.js?v=22';
import {loadNewHero} from './herois-rig.mjs?v=22';
import {createEnergyKit,createEnergyFX,ENERGY_SKILLS} from './energia-kit.js?v=22';
import {createIntent,GRACE} from './combat-input.js';
import {loadWizard} from './mage2.js?v=22';
import {createInk} from './ink.js?v=vale-vivo2';
import {ambientLayer,valeAtmosphere} from './vale-air.js?v=vale-vivo2-fix1';
import { VALE_START, VALE_AREAS } from './vale-layout.js?v=pizza02';
import { stepValeGround } from './vale-movement.js';
import {limitCutStroke,screenCut,launchCut,advanceCut,cutSection,propCutWindow,planeNear,CUT_SECONDS,LINE_CUT_COOLDOWN,LINE_CUT_BOSS_DAMAGE} from './ninja-line-cut.js?v=corte58';
import {applyHeroStaffClip} from './hero-staff-transfer.js?v=vale-vivo2-fix1';
import {createUnarmedCombo,PUNCHES,punchTarget} from './unarmed-combo-v6.mjs?v=22';
import {bossOpeningView,bossOpeningActive} from './boss-opening-v6.mjs?v=22';
import { createFamilyFX } from './family-attacks.js?v=duelo3';
import { createTitanArenaFX } from './titan-arena-fx.js?v=vale-vivo2-fix1';
import { createGravityOptics } from './gravity-optics.js?v=vale-vivo3';
import { createGardenBloom } from './garden-bloom.js?v=vale-vivo3';
import { createMageMotion } from './mage-motion.js?v=22';
import { createSpellVFX } from './spell-vfx.js?v=vale-vivo3';
import { takeoffSource, updateGait, updatePivot } from './locomotion.js?v=raildo4';
import { createNexusEffectModel, createNexus } from './nexus.js?v=22';
import { createNexusKitFX } from './nexus-kit-vfx.js?v=vale-vivo2-fix1';
import { createOriginalNexus } from './nexus-original.js?v=22';
import { PI, TAU, clamp, identity, look, mat, mix, mul, perspective, smooth } from './math.js';
import { createRenderer } from './gl.js?v=campo2';
import {loadAllAssets} from './glb.js?v=duelo3';
import { ELDER_POS, H, PORTAL_POS, WORLD_LIMIT, FRAGMENT_DEFS } from './world.js?v=vale-vivo3';
import { createProgression } from './progression.js?v=vale-vivo3';
import { createTraining } from './training.js?v=terra08';
import { ACTION_DURATION, recoilAt } from './animation-preview.js?v=vale-vivo2-fix1';
import { createEnemySystem } from './enemies.js?v=22';
import { drawArticulatedEnemy } from './enemy_anim.js?v=22';
import { createCombatSystem } from './combat.js?v=vale-vivo3';
import { createDarkBladesSystem, createDarkBladesVFX, getCustomSkillForSlot } from './dark-blades.js?v=vale-vivo3';
import { createUI } from './ui.js?v=22';
import { createEnxerto } from './enxerto.js?v=22';
import { loadCogumela } from './cogumela.js?v=22';
import { createStage, SHRINE } from './stage.js?v=22';
import { createCharacterMenu, KEY_MAP, HEROES } from './characters.js?v=22';
import { ARENA_XP, REGIONS, getAllKilns, regionAt } from './overworld.js?v=vale-vivo2-fix1';
import { createClimateSystem } from './climate.js?v=vale-vivo2-fix1';
import { createEnemyAuraVFX } from './enemy-vfx.js?v=vale-vivo2-fix1';
import { isSandColossus } from './boss-clay.js?v=vale-vivo2-fix1';
import { createBiomeEnemyModels } from './biome-models.js?v=vale-vivo2-fix1';
import { createExplorerMap } from './explorer-map.js?v=vale-vivo3';
import { loadArenaTitan, drawArenaTitan, titanBoulderGrip } from './arena-titan.js?v=22';
import { sfx } from './audio.js';
import { createValeMusic } from './vale-music.mjs?v=mix5';
import { loadValeWorld } from './vale-game-world.js?v=21';


const $ = (id) => document.getElementById(id);
// Start the published beta in the original clearing. Deep links are optional.
const previewParams=new URLSearchParams(location.search);
const liteMode=previewParams.get('leve')==='1'||previewParams.get('v')==='otimizada-v1';
if(liteMode){
  document.title='Clay Magic · V1 – Otimizada';
  const sub=document.querySelector('.hud-left .sub');if(sub)sub.textContent='V1 – OTIMIZADA · SEM GRAMAS';
  const title=document.querySelector('#loading h1');if(title)title.textContent='Clay Magic — V1 Otimizada';
}
const duelKey=previewParams.get('chefe');
const duelArea=Object.hasOwn(DUELS,duelKey)?VALE_AREAS[DUELS[duelKey].zone]:null;
const desertPreview=previewParams.get('campo')==='deserto';
const ruinsPreview=previewParams.get('campo')==='ruinas';
const arenaPreview = !ruinsPreview&&previewParams.get('arena')==='1'&&!previewParams.has('explorar');


async function boot() {
  const canvas = $('game');
  let graphicsLost = false;
  let pauseInput = ()=>{};
  const recovery = $('graphics-recovery');
  recovery.addEventListener('cancel',e=>e.preventDefault());
  $('recover-graphics').onclick=()=>{const url=new URL(location.href);url.searchParams.set('economico','1');location.replace(url);};
  function showGraphicsRecovery(){
    graphicsLost = true;
    pauseInput();
    if(!recovery.open)recovery.showModal();
  }
  const setStage = (msg) => {
    const p = document.querySelector('#loading p');
    if (p) p.textContent = msg;
  };

  try {
    setStage('Iniciando motor WebGL de argila…');
    const renderer = createRenderer(canvas,{onContextLost:showGraphicsRecovery});
    const { gl, U } = renderer;
    const ink=createInk(renderer,$("art-mode"),true);
    const economical=previewParams.get('economico')==='1';
    let renderQuality=matchMedia('(pointer: coarse)').matches||economical?'leve':'alta';
    try{
      const saved=localStorage.getItem('vale.graphics.quality');
      if(saved&&!economical)renderQuality=qualityMode(saved);
    }catch{}
    const qualityButton=$('render-quality');
    function setRenderQuality(mode,save=true){
      renderQuality=renderer.setQualityPreset(qualityMode(mode));
      qualityButton.textContent='Gráficos · '+QUALITY_PRESETS[renderQuality].label;
      if(save)try{localStorage.setItem('vale.graphics.quality',renderQuality)}catch{}
    }
    setRenderQuality(renderQuality,false);
    qualityButton.onclick=()=>{const opts=['alta','maxima','leve'];setRenderQuality(opts[(opts.indexOf(renderQuality)+1)%opts.length]);};

    let painting=true, currentPaint=null;
    $('paint-toggle').onclick=()=>{
      painting=!painting; $('paint-toggle').textContent=painting?'Comparar original':'Ver Vale Pintado';
      $('paint-toggle').setAttribute('aria-pressed',String(!painting));
    };
    const ambient=ambientLayer(renderer,H,$('vale-vfx'),$('hud-vale-vfx'));

    setStage('Montando o Vale de Argila…');
    const startX = duelArea?duelArea.x:desertPreview ? VALE_AREAS.desert.x : ruinsPreview ? REGIONS.ruins.x - 1.35 : arenaPreview ? REGIONS.arena.x : VALE_START.x;
    const startZ = duelArea?duelArea.z+5.4:desertPreview ? VALE_AREAS.desert.z+9 : ruinsPreview ? REGIONS.ruins.z + 4 : arenaPreview ? REGIONS.arena.z + 4.12 : VALE_START.z;
    const world = await loadValeWorld(renderer,setStage,{stream:true,startX,startZ,noGrass:liteMode});
    if(graphicsLost)return;
    world.fragments=FRAGMENT_DEFS.map(f=>({...f,y:H(f.x,f.z)}));
    const progression = createProgression();
    if(previewParams.get('doom')==='1')progression.state.character='nexus';
    if(previewParams.get('energia')==='1'&&!previewParams.has('nexus'))progression.state.character='energia';
    if(previewParams.get('nexus')==='1')progression.state.character='nexus';
    // Stream replacement skins without delaying terrain or gameplay boot.
    const [assets,slimeRig]=await Promise.all([loadAllAssets(renderer,setStage,{streamBiomes:true}),loadSlime(renderer).catch(error=>{console.warn('Slime indisponível:',error);return null})]);
    assets.slime=slimeRig;
    if(graphicsLost)return;
    renderer.importedStaff=null; // v22: the shared melee combo uses bare hands.
    let wizardStatus='pending';
    function streamWizard(){
      wizardStatus='loading';
      return loadNewHero(renderer,'mage').then(hero=>{
        const draw=(p,time,action,progress,a)=>hero.draw(p,time,action,progress,{...a,portrait:!!p.heroPortrait});
        draw.texture=hero.texture;draw.version=hero.version;
        return draw;
      }).catch(error=>{
        console.warn('Mago atualizado indisponível; usando o Mago 2.0.',error);
        return loadWizard(renderer,{signal:AbortSignal.timeout(25000)});
      }).then(wizard=>{
        assets.wizard=wizard;
        wizardStatus='ready';
      }).catch(error=>{
        wizardStatus='lite';
        console.warn('Mago 2.0 indisponível; usando modelo leve:',error);
      });
    }
    let cogumela=null, cogumelaLoading=null, cogumelaFailed=false, energyRig=null, energyLoading=null, energyStatus='idle';
    function prepareCogumela(){
      if(cogumela||cogumelaLoading||cogumelaFailed||graphicsLost)return cogumelaLoading;
      cogumelaLoading=loadCogumela(renderer).then(model=>{if(graphicsLost)return null;cogumela=model;if(menu.isOpen&&menu.preview==='cogumela')menu.syncAvailability();return model;}).catch(error=>{cogumelaFailed=true;console.warn('Cogumela:',error);ui.notice('Não consegui carregar a Cogumela. Reabra a seleção para tentar novamente.',3200);}).finally(()=>cogumelaLoading=null);
      return cogumelaLoading;
    }
    const usingEnergy=()=>progression.state.character==='energia';
    function prepareEnergy(){
      if(energyLoading)return energyLoading;
      energyStatus='loading';
      const signal=AbortSignal.timeout(30000);
      energyLoading=Promise.all([
        loadEnergyRig(renderer,{signal}),
        createEnergyFX(renderer,{signal,mobile:matchMedia('(pointer: coarse)').matches}),
      ]).then(([rig,fx])=>{
        energyRig=rig;energyKit.setFx(fx);energyStatus='ready';
        if(menu.isOpen)menu.syncAvailability();
        return rig;
      }).catch(e=>{energyStatus='error';energyLoading=null;console.warn('Maga de Energia:',e);
        if(menu.isOpen)menu.syncAvailability();
        ui?.notice('Não consegui carregar a Maga de Energia. Reabra a seleção para tentar de novo.',3400);
      });
      return energyLoading;
    }
    const drawEnergy=(p,a,t,portrait=false)=>energyRig?.draw(p,a,t,portrait);

    // Keep procedural biome models only as fallback if any sculpted Blender GLB fails to load
    const fallbackModels = createBiomeEnemyModels(renderer, assets);
    for (const [k, rig] of Object.entries(fallbackModels)) {
      if (!assets[k]) assets[k] = rig;
    }
    const usingCogumela = () => progression.state.character === 'cogumela';
    const usingNexus = () => progression.state.character === 'nexus';
    let cutAim=false,cutDrag=null,cutWave=null,cutCd=0,cutCamera=null,cutReports=null,cutHalves=new WeakMap();
    const groundCuts=[];
    world.bushes.attachCutRegistry?.(world.cuttablePillars);
    const cutOverlay=$('ninja-cut-overlay');
    const cutButton=$('line-cut');
    const cutLabel=cutButton.querySelector('small');
    const cutMarks=[...cutOverlay.querySelectorAll('line')],cutDots=[...cutOverlay.querySelectorAll('circle')];
    function cutTrace(a,b){
      if(a)b=limitCutStroke(canvas.getBoundingClientRect(),a,b);
      cutOverlay.classList.toggle('hidden',!a);
      if(!a)return;
      for(const line of cutMarks)for(const [k,v] of Object.entries({x1:a[0],y1:a[1],x2:b[0],y2:b[1]}))line.setAttribute(k,v);
      for(const [i,c] of cutDots.entries()){
        c.setAttribute('cx',(i?b:a)[0]); c.setAttribute('cy',(i?b:a)[1]);
      }
    }
    function setCutAim(active){
      cutAim=active;
      document.body.classList.toggle('ninja-cut-aim',active);
      if(!active){
        const id=cutDrag?.id;cutDrag=null;
        if(id!=null&&canvas.hasPointerCapture(id))canvas.releasePointerCapture(id);
        cutTrace(null);
      }
    }
    function armPurchasedCut(){
      if(evade.active||expeditions?.journalOpen||npcJobs?.open)return;
      if(!progression.state.lineCutEquipped || ui.isModalOpen || menu.isOpen || explorer.open) return;
      if(cutAim){setCutAim(false);return;}
      if(cutCd>0 || action || combat.state.ultimate || usingNexus()&&!nexusReady())return;
      if(freeLook)setFreeLook(false);
      intent.clear(); resetPunch();
      zoomPointers.clear();drag=null;pinch=null;yawVel=0;
      setCutAim(true);ui.notice('Corte Traçado · arraste no cenário e solte.',2800);
    }
    function castLineCut(a,b){
      if(!progression.state.lineCutEquipped){setCutAim(false);return;}
      const cut=cutCamera&&screenCut(cutCamera.vp,canvas.getBoundingClientRect(),a,b);
      if(!cut){cutTrace(null);ui.notice('Trace uma linha mais longa.',1800);return;}
      setCutAim(false);
      if($('center').textContent.startsWith('Corte Traçado ·'))$('center').classList.remove('show');
      cutCd=LINE_CUT_COOLDOWN;
      cutWave=launchCut(cut,cutCamera.eye,player);
      cutReports={minor:0,boss:0,pillars:0,impacts:0,line:[...cut.a,...cut.b],order:[]};
      ui.flashSkill('line-cut');sfx.tone(280,130,.23,'triangle',.11);
    }
    function cutJolt(c,force=.21){
      if(c.lastJolt!=null&&c.age-c.lastJolt<.14)return;
      c.lastJolt=c.age;cutReports.impacts++;
      if(!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)triggerShake(force);
    }
    function updateLineCut(dt,time) {
      if(!cutWave)return;
      const c=cutWave, hit=cutReports, candidates=[];
      for(const e of enemySys.enemies){
        if(e.alive&&!(e.allyTime>0)&&!c.hit.has(e)){
          const y=H(e.x,e.z)+(e.hopY||0)+(e.gravityLift||0);
          candidates.push({enemy:e,x:e.x,y,z:e.z,height:e.scale*1.05,r:e.radius});
        }
      }
      const prevDepth=c.depth;
      const struck=advanceCut(c,dt,candidates);
      const props=world.cuttablePillars.targets.filter(prop=>!world.cuttablePillars.active(prop.id));
      const destructible=propCutWindow(c,prevDepth,props);
      for(const t of [...struck,...destructible].sort((a,b)=>a.depth-b.depth)){
        if(t.plane){
          if(world.cuttablePillars.cut(t.id,t.plane,time)){
            hit.pillars++;hit.order.push(['prop',t.depth,c.age]);cutJolt(c,.24);sfx.tone(112,52,.13,'triangle',.11);
          }
          continue;
        }
        const where=planeNear(c.plane,[t.x,t.y+t.height*.52,t.z]);
        const e=t.enemy;
        c.hit.add(e);
        if(e.isBoss){
          if(enemySys.applyDamage(e,LINE_CUT_BOSS_DAMAGE,{color:'#e0caff'})){
            hit.boss++;hit.order.push(['boss',t.depth,c.age]);cutJolt(c,.28);sfx.playerHit();
          }
          continue;
        }
        const damage=e.kind==='training'&&training.stage()==='dodge'?Math.min(28,Math.max(0,e.hp-1)):e.hp;
        if(!damage)continue;
        enemySys.applyDamage(e,damage,{color:'#e0caff',tag:'Corte'});
        if(!e.alive){
          cutHalves.set(e,{plane:c.plane,born:time});
          hit.minor++;hit.order.push(['minor',t.depth,c.age]);cutJolt(c,.18);sfx.playerHit();
        }
        trails.admit('nexus','impact',where.point,where.point,player.rot,1);
      }
      // The floor is continuous. Leave cut scars and small detached clay
      // chips without making parts of the walkable world disappear/reform.
      if(c.lastScarDepth==null||c.depth-c.lastScarDepth>.72){
        const [a,b]=cutSection(c,c.depth);
        const point=t=>a.map((v,i)=>mix(v,b[i],t));
        let p=a,dp=p[1]-H(p[0],p[2]);
        for(let i=1;i<=16;i++){
          const q=point(i/16), dq=q[1]-H(q[0],q[2]);
          if(dp*dq<=0){
            const u=Math.abs(dp)/(Math.abs(dp)+Math.abs(dq)||1), x=mix(p[0],q[0],u), z=mix(p[2],q[2],u),y=H(x,z);
            const last=c.lastScar,cx=last?.x??x,cz=last?.z??z, reach=Math.hypot(x-cx,z-cz);
            const nx=c.plane[0],nz=c.plane[2];
            groundCuts.push({x,z,y,dx:nx,dz:nz,len:reach<2.25?reach:.27,fromX:cx,fromZ:cz,born:time});
            if(groundCuts.length>144)groundCuts.shift();
            c.lastScar={x,z};c.lastScarDepth=c.depth;
            if(!c.groundContact){c.groundContact=true;cutJolt(c,.15);}
            break;
          }
          p=q;dp=dq;
        }
      }
      if(c.age>=CUT_SECONDS)cutWave=null;
    }
    function drawLineCut() {
      if(!cutWave)return;
      const c=cutWave, step=c.depth-c.start, alpha=1-smooth(.925,1,c.age/CUT_SECONDS);
      const mesh=combat.fxMesh;
      gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);
      const n=c.plane.slice(0,3);
      const drawBlade=(d,thickness,color,brightness,width=1,shift=0)=>{
        const [a,b]=cutSection(c,d),span=b.map((v,i)=>(v-a[i])*width*.5), mid=b.map((v,i)=>(v+a[i])*.5+n[i]*shift);
        const t=c.vp;
        renderer.draw(mesh,new Float32Array([...span,0,...n.map(v=>v*thickness),0,t[3]*thickness,t[7]*thickness,t[11]*thickness,0,...mid,1]),
          {tint:color,tintAmt:1,glow:1.55,alpha:Math.max(0,alpha*brightness)});
      };
      // Bright thin head, layered wake and fragments left at past 3D depths.
      const comic=comicMode();
      for(let i=comic===1?1:4;i>=1;i--){
        const d=c.depth-i*1.08;
        if(d>c.start)drawBlade(d,.13+i*.10,[.46,.22,1],.38/(i*.72+.3),1-i*.08,Math.sin(i*5+c.age*16)*i*.13);
      }
      if(comic===2)drawBlade(c.depth,.34,[.069,.023,.15],.94);
      drawBlade(c.depth,.29,[.68,.36,1],comic?.81:.55);
      drawBlade(c.depth,.072,[.95,.95,1],.95);
      for(let i=0;i<(comic===1?5:20);i++){
        const d=c.depth-(i%6)*1.1-.2;
        if(d<c.start)continue;
        const [a,b]=cutSection(c,d),u=.08+.84*((i*.618)%1),scatter=(step%2+.4)*.38*Math.sin(i*7+c.age*14);
        const zAxis=[c.vp[3],c.vp[7],c.vp[11]],spin=c.age*15+i;
        const v=b.map((x,j)=>mix(a[j],x,u)+scatter*n[j]*Math.cos(spin)+zAxis[j]*scatter*Math.sin(spin));
        renderer.draw(mesh,mat(...v,c.age*7+i,.085+(i%3)*.021,.075,.16),{tint:[.7,.48,1],tintAmt:1,glow:1.4,alpha:alpha*.66});
      }
      gl.depthMask(true);gl.disable(gl.BLEND);
    }


    const nexusEffects = createNexusEffectModel(renderer);
    const nexusKitFX = createNexusKitFX(renderer,H,world);
    const mageMotion = createMageMotion(renderer,assets);
    const mobileFx=matchMedia('(pointer: coarse)').matches;
    const trails = createSpellVFX(renderer,mobileFx);
    const fxButton=$('vale-vfx');
    const comicMode=()=>fxButton.getAttribute('aria-pressed')==='true' ? renderer.artMode : 0;
    const optics=createGravityOptics(renderer,mobileFx);
    const blooms=createGardenBloom(renderer,world,mobileFx);
    if(duelArea)await assets.ensureTripo(duelKey);
    const duelFX=createDuelFX(renderer,H);
    const familyFX=createFamilyFX(renderer,world,H);
    const titanFX=createTitanArenaFX(renderer,world,H,titanBoulderGrip);
    function nexusMessage(message){
      $('nexus-status').textContent=message;
      $('nexus-world-status').textContent=message;
    }
    const original = createOriginalNexus(renderer, assets, nexusMessage);
    let nexusNew=null;
    const nexusReady=()=>!!nexusNew||original.ready;

    let drawStage = null;
    let action = null, castVisual = null;
    const punchCombo=createUnarmedCombo();
    let meleeImpacts=0,punchAttempts=0,punchBlocked=0,punchPressTime=0,lastPunchRelease=-Infinity,lastPunchSerial=-1;
    function resetPunch(){punchCombo.reset();punchPressTime=0;lastPunchSerial=-1;if(action?.unarmed)action=null;}
    const training = createTraining(progression, got=>{
      if(got){healPlayerFull();sfx.fragment();}
      ui?.notice(got?'Treino concluído! Fragmento da Clareira: +15 PV Máx.':'Treino concluído! Você já tem o Fragmento da Clareira.',3800);
    });
    const intent=createIntent();
    let resolvingMelee=false;
    const energyKit=createEnergyKit({
      world,enemies:()=>enemySys.enemies,sfx,
      theme:()=>fxButton.getAttribute('aria-pressed')==='true',
      blocked:()=>!!combat?.state.ultimate,
      onHit:(e,amount,id,color,first=true)=>{
        const finish=id==='spell'&&first&&energyKit.state.level>=3;
        const dealt=enemySys.applyDamage(e,amount,{color,breaksShell:finish,directMelee:id==='melee'&&first,shellReason:'Rajada carregada'});
        if(dealt>0&&first){sfx.playerHit();if(!matchMedia('(prefers-reduced-motion: reduce)').matches)triggerShake(id==='melee'?.058:.088);}
        if(dealt>0&&first){
          const a=[e.x,H(e.x,e.z),e.z];
          trails.admit('energia','contact',a,a,0,Math.max(.72,e.radius));
        }
        if(e.kind==='training'&&id==='spell')training.skill('energia',id,dealt>0);
        return dealt;
      },
    });
    function markContact(){
      if(action && !window.matchMedia('(prefers-reduced-motion: reduce)').matches){
        action.accent={at:action.progress,left:.04};
      }
    }

    const start=world.findSpawn(startX,startZ,.55);
    const player = {
      x:start.x,
      z:start.z,
      y:H(start.x,start.z),
      vy: 0,
      jump: 0,
      rot: PI,
      moving: 0,
      phase: 0, importedGaitPhase: 0, gaitRun: 0, gaitAir: false, land: 0,
      vx: 0,
      vz: 0,
      hp: progression.getDerivedStats().maxHp,
      invuln: 0,
      hitFlash: 0,
    };

    const evade=createValeDodge();
    const evadeButton=$('evade');
    let shake = 0;
    let yaw = duelArea?0:0.25;
    let pitch = desertPreview ? 0.18 : 0.40;
    let dist = 8.6, titanFraming=0, meteorFraming=0;
    let targetYaw = yaw;
    let targetPitch = pitch;
    let targetDist = dist;
    let yawVel = 0;
    let manualCamCooldown = 0;
    let camX = player.x;
    let camY = player.y + 1.1;
    let camZ = player.z;
    let joyX = 0;
    let joyY = 0;
    const targetLock=createTargetLock();
    const miraButton=$('target-lock');
    const runPointers = new Set();
    const runButton = $('run');
    const running = () => runPointers.size > 0 || keys.has('ShiftLeft') || keys.has('ShiftRight');
    const syncRunButton = () => runButton.classList.toggle('active', running());
    const keys = new Set();
    let joyId = null;
    let drag = null;
    const zoomPointers = new Map();
    let pinch = null;

    let ui = null;
    let expeditions = null;
    let npcJobs = null;
    let arenaInside=false, arenaTitan=null, titanStatus='idle';
    async function prepareTitan(){
      if(titanStatus!=='idle')return;
      titanStatus='loading';
      try{ arenaTitan=await loadArenaTitan(renderer);titanStatus='ready'; }
      catch(error){ titanStatus='error';console.warn('Titã da arena:',error); }
    }
    let curFog = [0.72, 0.81, 0.69];
    let curSky = [0.72, 0.81, 0.69];
    function fastTravelTo(kiln) {
      if (!kiln) return;
      if (combat?.state?.ultimate || graft?.state?.garden || darkBlades?.state?.active) {
        ui?.notice('Aguarde o fim da magia para viajar.');
        return;
      }
      arenaInside = false;
      targetLock.clear();
      nexus.clearTransient();
      const spawn=world.findSpawn(kiln.spawnX,kiln.spawnZ,.55);
      player.x=spawn.x;
      player.z=spawn.z;
      player.y = world.groundHeight(player.x, player.z, H(player.x, player.z) + 1);
      player.vy = 0;
      player.gaitAir = false;
      camX = player.x;
      camY = player.y + 1.1;
      camZ = player.z;
      const targetAtmo = valeAtmosphere(regionAt(player.x,player.z).id);
      curFog = [...targetAtmo.fog];
      curSky = [...targetAtmo.sky];
      stopDoom();
      climate?.reset();
      healPlayerFull();
      sfx.upgrade();
      explorer.updateRegion();
      ui?.notice(`Viagem Rápida · ${kiln.name}`, 2800);
    }
    const labZones=$('paint-zones');
    labZones.onchange=()=>{
      const region=REGIONS[labZones.value];
      if(!region)return;
      const gate=getAllKilns().find(k=>k.id===region.id || k.biomeId===region.id || k.regionId===region.id);
      if(region.id==='core')fastTravelTo({spawnX:VALE_START.x,spawnZ:VALE_START.z,name:region.name??'Clareira'});
      else {
        const pos=VALE_AREAS[labZones.value];
        const dx=labZones.value==='porcelain'?13:0,dz=labZones.value==='porcelain'?12:0;
        const safeGate=gate && Number.isFinite(gate.spawnX) && Math.hypot(gate.spawnX-pos.x,gate.spawnZ-pos.z)<65;
        fastTravelTo(safeGate?gate:{spawnX:pos.x+dx,spawnZ:pos.z+dz,name:region.name??region.id});
        if(labZones.value==='porcelain'){
          // View of the cabin across the slope, without taking camera control away.
          targetYaw=yaw=Math.atan2(player.x-2,player.z-24);
        }
      }
      labZones.value='';
    };
    const explorer=createExplorerMap(player,progression,()=>{clearInput();evade.cancel();if(freeLook)setFreeLook(false);if(cutAim)setCutAim(false);},{onFastTravel:fastTravelTo,vale:true,blocked:()=>!!(ui?.isModalOpen||menu.isOpen||expeditions?.journalOpen||npcJobs?.open)});
    let combat = null;
    let enemySys = null, doom=null;
    const doomCanvas=$('doom-canvas'),doomButton=$('doom'),doomLabel=doomButton.querySelector('small');
    const doomVisual=createDoomVisual(doomCanvas,renderer);
    const doomCamera=createValeDoomCamera();
    const director=makeDirector();
    let film=previewParams.get('cinema')!=='0';
    const filmButton=$('boss-cinema');
    function updateFilm(){
      filmButton.setAttribute('aria-pressed',String(film&&!reduceDoomCamera.matches));
      filmButton.textContent=reduceDoomCamera.matches?'Câmera reduzida':film?'Câmera de golpes ligada':'Câmera de golpes desligada';
      filmButton.disabled=reduceDoomCamera.matches;
    }
    const reduceDoomCamera=window.matchMedia('(prefers-reduced-motion: reduce)');
    filmButton.onclick=()=>{film=!film;updateFilm()};
    reduceDoomCamera.addEventListener?.('change',updateFilm);updateFilm();
    const stopDoom=(reset=false)=>{doom?.cancel({reset});doomVisual.hide();};
    function tryDoom(){
      if(evade.active||expeditions?.journalOpen||npcJobs?.open)return;
      if(!usingNexus()||nativeState!=='ready'||ui.isModalOpen||menu.isOpen||explorer.open||cutAim||nexus.state.fields.some(f=>f.id==='ultimate'||f.id==='spell'))return;
      sfx.unlock();
      if(doom.shot('nexus',[-Math.sin(yaw),-Math.cos(yaw)],performance.now())){
        action={id:'ultimate',progress:0,hero:'nexus',doom:true};
        ui.notice('DOOM · mantenha o olhar no céu',1550);
      }
    }
    doomButton.addEventListener('click',tryDoom);


    function triggerShake(amount) {
      shake = Math.max(shake, amount);
    }

    function healPlayerFull() {
      player.hp = progression.getDerivedStats().maxHp;
    }

    let restartDuel=false;
    function damagePlayer(rawDmg, srcX, srcZ) {
      if (player.invuln > 0 || evade.protected || ui.isModalOpen || expeditions?.journalOpen || npcJobs?.open) return;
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
        stopDoom();
        evade.cancel();
        targetLock.clear();
        energyKit.reset();
        action=null;castVisual=null;
        intent.clear(); resetPunch();
        nexus.clearTransient();
        // Respawn at a clear point in the Vale; keep RPG progress.
        const restart=duelArea?world.findSpawn(startX,startZ,.55):world.findSpawn(VALE_START.x,VALE_START.z,.55);
        restartDuel=!!duelArea;
        player.x=restart.x;
        player.z=restart.z;
        player.y = H(player.x, player.z);
        player.vy = 0;
        player.jump = 0;
        player.hp = derived.maxHp;
        player.invuln = 1.8;
        ui.notice(duelArea?'Nova tentativa · PV restaurados.':'Você voltou à entrada do Vale. PV restaurados.');
      }
    }

    const levelNotice = ({levels,level,points}) => levels ? ` · Nível ${level}! +${points} pontos de atributo.` : '';
    document.body.classList.toggle('arena-quick-preview', arenaPreview||!!duelArea);
    document.body.classList.toggle('biome-duel', !!duelArea);
    let previewOpening = arenaPreview;
    enemySys = createEnemySystem(world, progression, {
      duelKey:duelArea?duelKey:null,
      opening:duelArea?previewParams.get('golpe'):null,
      slimeAvailable:()=>!!assets.slime,
      energyContainment:e=>energyKit.containment(e),
      titanOpening: choices => {
        if (!previewOpening || !choices.includes('titan-fissure')) return null;
        previewOpening = false;
        return 'titan-fissure';
      },
      onNotice: (txt) => ui?.notice(txt),
      onBossOpening:e=>ui?.notice('BRECHA · '+e.name+'! Aproxime-se e use SOCO.',1200),
      onProjectileFlight: (pr,p,x,z) => usingNexus() && nexus.capture(pr,p,x,z),
      trainingActive:training.active,
      titanBoulderGrip,
      trainingDodgeProtected:()=>evade.protected,
      onTrainingDodge:()=>{if(training.dodge())ui?.notice('Boa esquiva! Agora use a habilidade indicada no objetivo.',2600);},
      onFloatingText: (wx, wy, wz, txt, col) => {
        if(resolvingMelee)markContact();
        ui?.spawnFloatingText(wx, wy, wz, txt, col);
      },
      onShake: triggerShake,
      onCounter:e=>{
        ui?.spawnFloatingText(e.x,H(e.x,e.z)+e.scale*1.65,e.z,'INTERROMPIDO','#93ebff');
        const a=[e.x,H(e.x,e.z),e.z];trails.admit('energia','counter',a,a,0,e.radius);
      },
      onEnemyRelease:(e,angle)=>{
        const a=[e.x,H(e.x,e.z),e.z];trails.admit('hostile','release',a,a,angle,e.radius);
      },
      onBossSlamFX: (sx, sz, r) => {
        combat?.spawnFX(sx, sz, 0, 1, 'shockwave', 0.2, r * 1.15, [1.0, 0.45, 0.2]);
        const a=[sx,H(sx,sz),sz];trails.admit('hostile','impact',a,a,0,r);
      },
      onEnemyDefeated: (enemy) => {
        // NPC bounties observe the real defeat event; coins already drop in enemies.js.
        const isBountyKill=enemy.kind==='slime';
        if (enemy.kind === 'training') {
          training.finish();
          progression.state.quest.trainingDefeated = true;
          if (progression.state.quest.act < 2) progression.state.quest.act = 2;
          progression.save();
          ui?.notice('Mago de Treino derrotado! Ato 2 iniciado: recupere os 8 Fragmentos Arcanos!');
        } else if (enemy.farmGolem) {
          const xp = progression.awardXP(ARENA_XP, true);
          sfx.fragment();
          ui?.notice('+'+ARENA_XP+' XP de Arena! Saia do círculo e entre de novo para repetir.'+levelNotice(xp),4600);
        } else if (enemy.biomeBoss) {
          const reward = enemy.xpReward || 120;
          const xp = progression.awardXP(reward, false);
          sfx.fragment();
          ui?.notice(`${enemy.name} derrotado! +${reward} XP${levelNotice(xp)}`, 4400);
        } else if (enemy.isBoss) {
          progression.state.quest.bossDefeated = true;
          progression.state.quest.act = 4;
          progression.save();
          sfx.fragment();
          ui?.notice('VITÓRIA! Golem de Terracota derrotado — a Floresta dos Moldados foi salva!', 5500);
        } else {
          const amount = enemy.xpReward || (enemy.kind === 'rachado' ? 24 : enemy.kind === 'errante' ? 12 : 0);
          const xp = progression.awardXP(amount);
          ui?.notice(`${enemy.name} derrotado!${enemy.clayDrop ? " · +"+enemy.clayDrop+(enemy.clayDrop===1?" moeda":" moedas") : ""}${xp.gained ? ' · +'+xp.gained+' XP' : ''}${levelNotice(xp)}`);
        }
        if(isBountyKill)npcJobs?.enemyDefeated(enemy);
      },
    });

    const onImpact=hero=>(x,z,radius)=>{
      const point=[x,H(x,z),z];
      trails.admit(hero,'impact',point,point,0,radius);
    };
    combat = createCombatSystem(renderer, world, enemySys, progression, {
      onImpact:onImpact('mage'),
      onNotice: (txt) => ui?.notice(txt),
      onShake: triggerShake,
    });

    const graft = createEnxerto(renderer, world, enemySys, progression, {
      onImpact:onImpact('cogumela'),
      onNotice: txt => ui?.notice(txt),
      onShake: triggerShake,
      onFloatingText: (...args) => ui?.spawnFloatingText(...args),
    });

    const abismoFX=createAbismoFX(renderer,canvas,H);
    requestAnimationFrame(()=>abismoFX.prepare());
    const nexus = createNexus(world, enemySys, progression, nexusEffects, text => ui?.notice(text),
      (x,z,radius,hitTarget,kind) => {if(radius>0&&kind!=='meteor')onImpact('nexus')(x,z,radius);
        if(kind==='meteor'){abismoFX.hit(sfx.muted);triggerShake(.36);}
        if(hitTarget?.kind==='training')training.skill('nexus','spell',true);
      });
    const darkBlades = createDarkBladesSystem(enemySys, progression, {
      onNotice: (txt) => ui?.notice(txt),
      onShake: triggerShake,
    });
    const darkBladesVFX = createDarkBladesVFX(renderer);
    const enemyVFX = createEnemyAuraVFX(renderer);
    const climate = createClimateSystem({
      onNotice: (txt, dur) => ui?.notice(txt, dur),
      onHazardDamage: (rawDmg, clim) => {
        if (ui?.isModalOpen) return;
        const dmg = Math.max(2, Math.round(rawDmg));
        player.hp = Math.max(0, player.hp - dmg);
        sfx.playerHit();
        triggerShake(0.14);
        ui?.spawnFloatingText(player.x, player.y + 1.9, player.z, `-${dmg} ${clim.icon}`, clim.color || '#7ae2ff');
        if (player.hp <= 0) {
          player.x = VALE_START.x;
          player.z = VALE_START.z;
          player.y = H(player.x, player.z);
          camX = player.x;
          camY = player.y + 1.1;
          camZ = player.z;
          arenaInside = false;
          climate.reset();
          healPlayerFull();
          ui?.notice(`${clim.dangerLabel} Você foi trazido de volta ao Forno da Clareira.`, 3600);
        }
      },
    });
    ui = createUI(progression, {
      onStatsChanged: () => {
        const maxHp = progression.getDerivedStats().maxHp;
        player.hp = Math.min(maxHp, player.hp + 25);
      },
      onPlayerStatChanged: () => { player.hp = Math.min(player.hp, progression.getDerivedStats().maxHp); },
      onHealFull: healPlayerFull,
      onDialogueAction: (actId) => {
        if (actId === 'start_test') {
          progression.state.quest.talkedElder = true;
          progression.save();
          enemySys.spawnTrainingDummy();
          ui.notice(training.active()?'Treino: vá à clareira e saia da marca laranja.':'Ato 1: enfrente o Mago de Treino!');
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
        stopDoom(true);
        progression.reset();
        expeditions?.reset();
        npcJobs?.reset();
        arenaInside=false;
        graft.reset();
        nexus.reset();
        intent.clear(); resetPunch();
        trails.reset();
        blooms.reset();
        combat.reset();
        darkBlades.reset();
        cutCd=0;cutWave=null;groundCuts.length=0;cutReports=null;world.cuttablePillars.clear?.();cutHalves=new WeakMap();setCutAim(false);
        action = null;castVisual=null;
        enemySys.populateForest();
        const start=world.findSpawn(startX,startZ,.55);
        player.x=start.x;player.z=start.z;player.y=H(start.x,start.z);
        healPlayerFull();
        ui.notice('Progresso reiniciado!');
      },
    });

    enemySys.populateForest();
    if (!duelArea && progression.state.quest.sealOpened && !progression.state.quest.bossDefeated) {
      enemySys.spawnBoss();
    }

    // ---- INTERACTION CONTEXT (Elder, Sculpting Altar, Portal Seal) ----
    function getInteractionContext() {
      if(expeditions?.journalOpen||npcJobs?.open)return null;
      if (Math.hypot(player.x - SHRINE.x, player.z - SHRINE.z) <= SHRINE.radius) {
        return { action: 'shrine', label: 'Entrar no Santuário dos Moldes' };
      }
      if (Math.hypot(player.x - ELDER_POS.x, player.z - ELDER_POS.z) <= ELDER_POS.interactDist) {
        return { action: 'elder', label: 'Conversar com Ancião Moldado' };
      }
      for (const kiln of getAllKilns()) {
        if (world.isVale || kiln.id === 'core') continue;
        if (Math.hypot(player.x - kiln.x, player.z - kiln.z) <= 3.15) {
          return { action: 'altar', label: `Forno · ${kiln.shortName} (Curar e abrir Grimório)` };
        }
      }
      if (
        progression.fragmentCount() === 8 &&
        !progression.state.quest.sealOpened &&
        Math.hypot(player.x - PORTAL_POS.x, player.z - PORTAL_POS.z) <= 3.6
      ) {
        return { action: 'seal', label: 'Abrir Selo do Portal (Despertar Golem)' };
      }
      return npcJobs?.context(player)??expeditions?.context(player)??null;
    }

    function triggerInteract() {
      sfx.unlock();
      if (ui.isModalOpen || menu.isOpen || explorer.open) return;
      const ctx = getInteractionContext();
      if (!ctx) return;
      if (ctx.action === 'shrine' || ctx.action === 'elder' || ctx.action === 'altar') {
        clearInput();
        if (freeLook) setFreeLook(false);
      }
      if (ctx.action === 'vale-contract') {
        npcJobs?.interact(player);
      } else if (ctx.action === 'vale-exploration') {
        expeditions?.interact(player);
      } else if (ctx.action === 'shrine') {
        ui.openAltar();
      } else if (ctx.action === 'elder') {
        ui.openElder();
      } else if (ctx.action === 'altar') {
        ui.openAltar(true);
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

    function toggleTargetLock(){
      if(ui.isModalOpen||explorer.open||menu.isOpen||expeditions?.journalOpen||npcJobs?.open||cutAim||doom.cast)return;
      const active=usingEnergy()?energyKit.state:usingNexus()?nexus.state:usingCogumela()?graft.state:combat.state;
      const had=targetLock.id!=null;const target=targetLock.toggle(player,enemySys.enemies,cameraForwardFacing(yaw),world,active.targetId);
      if(target){targetYaw=Math.atan2(player.x-target.x,player.z-target.z);yawVel=0;ui.notice('Mira fixada · '+target.name,1000);}
      else if(had)ui.notice('Mira livre',900);else ui.notice('Aproxime-se de um inimigo visível',1300);
    }
    function tryEvade(){
      sfx.unlock();
      if(ui.isModalOpen||explorer.open||menu.isOpen||expeditions?.journalOpen||npcJobs?.open||cutAim||combat.state.ultimate||doom.cast||(usingNexus()&&!nexusReady())||(usingEnergy()&&energyKit.movementLocked))return;
      if(!evade.start(player,getMoveInputDir()))return;
      action=null;castVisual=null;intent.clear();resetPunch();
      sfx.tone(180,390,.06,'triangle',.035);
    }

    function jump() {
      if(evade.active||expeditions?.journalOpen||npcJobs?.open)return;
      if(usingEnergy()&&energyKit.movementLocked)return;
      sfx.unlock();
      if (combat.state.ultimate || ui.isModalOpen || menu.isOpen || explorer.open || (usingNexus()&&(!nexusReady()))) return;
      if (!player.gaitAir && player.vy <= 0.05) {
        // Capture the grounded pose before marking the jump as active.
        player.takeoffFrom=takeoffSource(player);
        player.vy = 6.35;
        player.gaitAir = true;
        sfx.jump();
        ui.flashSkill('jump');
      }
    }

    // ---- BIND CONTROLS (PC + MOBILE) ----
    doom=createDoomCast({world,enemySys,player,ground:H,limit:WORLD_LIMIT,muted:()=>sfx.muted,
      notify:(message,ms)=>ui.notice(message,ms),trainingStage:()=>training.stage()});
    const menu = createCharacterMenu(hero => {
      if(hero!=='mage')stopDoom();
      menu.close();
      if (!hero || hero === progression.state.character) return;
      progression.state.character = hero;
      targetLock.clear();
      energyKit.reset();
      $('book-energy-level').hidden=hero!=='energia';
      document.body.toggleAttribute('data-nexus-blocked',hero==='nexus'&&!nexusReady());
      progression.save();
      action = null;castVisual=null;player.rpgGait=null;
      intent.clear(); resetPunch();
      sfx.upgrade();
      ui.refreshBook();
      ui.notice(HEROES[hero].name + ' · ' + HEROES[hero].type, 1500);
    }, hero => hero==='energia'?!!energyRig:hero==='cogumela'?!!cogumela:hero !== 'nexus' || nexusReady());

    function openCharacters() {
      if (menu.isOpen || explorer.open) return;
      if (combat.state.ultimate || graft.state.garden || nexus.state.fields.length || darkBlades.state.active || energyKit.busy || energyKit.state.phase) {
        ui.notice(graft.state.garden ? 'Libere o Jardim com F antes de trocar.' : 'Aguarde o fim da magia para trocar.');
        return;
      }
      sfx.unlock();
      clearInput();
      if (!drawStage) drawStage = createStage(renderer, assets, () => cogumela, world, drawNexus, mageMotion, drawEnergy);
      cogumelaFailed=false;
      if (energyStatus==='error') energyStatus='idle';
      menu.open(progression.state.character);
      if(usingCogumela())prepareCogumela();
      if(usingEnergy()&&!energyRig)prepareEnergy();
      if(usingNexus())tryEmbeddedNexus();
    }
    $('characters').onclick = openCharacters;
    $('hud-characters').onclick = openCharacters;
    const energyLevelBtn=document.createElement('button');
    energyLevelBtn.type='button';energyLevelBtn.id='energy-level';energyLevelBtn.textContent='Rajada · Nv. 1/5';
    energyLevelBtn.setAttribute('aria-label','Trocar nível da rajada: 1 de 5');
    energyLevelBtn.onclick=()=>{
      energyKit.state.level=energyKit.state.level%5+1;
      energyLevelBtn.textContent='Rajada · Nv. '+energyKit.state.level+'/5';
      energyLevelBtn.setAttribute('aria-label','Trocar nível da rajada: '+energyKit.state.level+' de 5');
      sfx.tone(486,635,.08,'sine',.037);
    };
    $('book-energy-level').append(energyLevelBtn);
    $('book-energy-level').hidden=!usingEnergy();
    const nexusChunks=[...document.querySelectorAll('script.nexus-embedded')];
    const nexusWeb=document.getElementById('nexus-web-manifest');
    const webAsset=nexusWeb ? JSON.parse(nexusWeb.textContent) : null;
    const mobileNexus=(nexusWeb??nexusChunks[0])?.dataset.profile==='mobile';
    const nexusLabel=mobileNexus?'Nexus da edição leve':'Nexus original 4K';
    let nativeState='idle';
    nexusMessage('Nexus incluído no jogo.');
    async function tryEmbeddedNexus(){
      if(nativeState!=='idle')return;
      nativeState='loading';
      nexusMessage('Carregando Nexus…');
      try{
        nexusNew=await loadNewHero(renderer,'nexus');
        nativeState='ready';
        nexusMessage('Nexus '+nexusNew.version);
        if(menu.isOpen)menu.syncAvailability();
        document.body.removeAttribute('data-nexus-blocked');
        return;
      }catch(error){console.warn('Nexus atualizado indisponível; tentando a edição anterior.',error);}
      const pendingLOD=original.prepareLOD();
      try{
        nexusMessage('Carregando '+nexusLabel+'…');
        await new Promise(requestAnimationFrame);
        const parts=[];
        for(let i=0;i<nexusChunks.length;i++){
          const encoded=nexusChunks[i].textContent;
          if(typeof Uint8Array.fromBase64==='function')parts.push(Uint8Array.fromBase64(encoded));
          else parts.push(Uint8Array.from(atob(encoded),c=>c.charCodeAt(0)));
          if(i%12===0){nexusMessage('Carregando '+nexusLabel+' · '+Math.round((i+1)/nexusChunks.length*100)+'%');await new Promise(requestAnimationFrame);}
        }
        if(webAsset){
          let total=0;
          for(let start=0;start<webAsset.count;start+=4){
            const batch=await Promise.all(Array.from({length:Math.min(4,webAsset.count-start)},async (_,i)=>{
              const n=String(start+i).padStart(2,'0');
              const res=await fetch(new URL('../assets/nexus-mobile.'+n+'.bin?v=024',import.meta.url));
              if(!res.ok)throw Error('O modelo não pôde ser baixado.');
              return res.arrayBuffer();
            }));
            parts.push(...batch);
            total+=batch.reduce((sum,part)=>sum+part.byteLength,0);
            nexusMessage('Carregando '+nexusLabel+' · '+Math.round(Math.min(1,total/webAsset.size)*100)+'%');
          }
          if(total!==webAsset.size)throw Error('O download do modelo ficou incompleto.');
        }
        if(typeof DecompressionStream!=='function')throw Error('Abra esta edição num navegador com suporte a gzip.');
        const stream=new Blob(parts).stream().pipeThrough(new DecompressionStream('gzip'));
        await original.load(await new Response(stream).blob(),mobileNexus?'mobile':'original');
        await pendingLOD;
        nativeState=original.ready?'ready':'error';
        if(original.ready)for(const chunk of nexusChunks.splice(0))chunk.remove();
      }catch(e){
        nativeState='error';
        nexusMessage(nexusLabel+' indisponível: '+String(e.message||e));
      }
      if(menu.isOpen)menu.syncAvailability();
      document.body.toggleAttribute('data-nexus-blocked',usingNexus()&&!nexusReady());
    }
    if(usingNexus()){
      document.body.setAttribute('data-nexus-blocked','');
      await tryEmbeddedNexus();
    }
    function drawNexus(p,t,id,phase,vp,eye){
      if(nexusNew){nexusNew.draw(p,t,id,phase,{portrait:!!p.heroPortrait});gl.bindTexture(gl.TEXTURE_2D,assets.mageTex);return true;}
      return original.draw(p,t,id,phase,vp,eye,!!doom?.cast||mobileFx||doomFrameMs>31);
    }

    const mageSkills = {
      melee: combat.castMelee, spell: combat.castRasura, dash: combat.castDash,
      exile: combat.castExile, ultimate: combat.castColapso,
    };
    const durations = ACTION_DURATION;
    const shortcuts = new Map(['spell', 'dash', 'exile', 'ultimate', 'melee'].map((id, i) => ['Digit' + (i + 1), id]));
    function waitFor(id){
      if(id==='melee')return punchCombo.active?Math.max(0,punchCombo.active.duration-punchCombo.active.elapsed):0;
      if(usingEnergy())return id==='dash'?energyKit.state.cd.dash:0;
      if(id!=='dash')return 0;
      if(usingCogumela()&&!graft.state.reboteCharges)return 0;
      if(usingNexus()&&nexus.state.portal)return 0;
      if(!usingNexus()&&!usingCogumela()&&(combat.state.ultimate||!combat.state.dashCharges))return Infinity;
      return Math.max(0,usingNexus()?nexus.state.cd.dash:usingCogumela()?graft.state.cd.dash:combat.state.dashLock);
    }
    function punchAllowed(hero=progression.state.character){
      return !evade.active&&!expeditions?.journalOpen&&!npcJobs?.open&&!ui.isModalOpen&&!menu.isOpen&&!explorer.open&&!cutAim&&
        !combat.state.ultimate&&!doom.cast&&
        (hero!=='nexus'||(nexusReady()&&!nexus.state.fields.some(f=>f.id==='ultimate'&&f.t<.75)))&&
        (hero!=='energia'||(!!energyRig&&!energyKit.action));
    }
    function syncPunch(frame){
      if(!frame)return;
      action=frame;
      if(frame.serial===lastPunchSerial)return;
      lastPunchSerial=frame.serial;castVisual=null;intent.clear();
      // Same original locomotion/yaw while moving. At rest face a reachable enemy.
      if(!getMoveInputDir()&&(player.moving||0)<.13){
        const target=punchTarget(player,enemySys.enemies,world,{...PUNCHES[frame.index],reach:PUNCHES[frame.index].reach+.48},{preferId:targetLock.id,autoFace:true});
        if(target)player.rot=Math.atan2(target.x-player.x,target.z-player.z);
      }
      sfx.tone(280,390,.032,'triangle',.036);ui.flashSkill('melee');
    }
    function tapPunch(){
      const hero=progression.state.character;if(!punchAllowed(hero))return;
      if(action&&!action.unarmed){action=null;castVisual=null;}
      syncPunch(punchCombo.tap(hero));
    }
    function beginPunch(source){
      const hero=progression.state.character;if(!punchAllowed(hero))return false;
      if(punchCombo.begin(hero,source)){punchPressTime=performance.now();intent.clear();return true;}
      return false;
    }
    function endPunch(source,cancel=false){
      if(punchCombo.source!==source)return;
      const held=(performance.now()-punchPressTime)/1000;
      lastPunchRelease=performance.now();
      const frame=punchCombo.finish(source,cancel||!punchAllowed(),held);
      if(frame)syncPunch(frame);
    }
    function punchContact(cue){
      if(cue.hero!==progression.state.character)return;
      const def=PUNCHES[cue.index],stats=progression.getDerivedStats();
      const e=punchTarget(player,enemySys.enemies,world,def,{preferId:targetLock.id});
      punchAttempts++;
      const ax=Math.sin(player.rot),az=Math.cos(player.rot),strong=cue.strong;
      const contact=e?Math.min(Math.max(.36,Math.hypot(e.x-player.x,e.z-player.z)-(e.radius||.4)*.65),def.reach):def.reach;
      const point=[player.x+ax*contact,player.y,player.z+az*contact];
      trails.admit(cue.hero,'contact',point,point,player.rot,strong?1.15:.42);
      sfx.noise(strong?.16:.07,strong?.12:.065,1550);
      if(!e)return;
      const isMage=cue.hero==='mage',third=isMage&&combat.state.combo===2;
      const power=Math.max(0,Math.min(1,cue.power||0));
      const damage=(strong?def.damage+17*power:def.damage)*(stats.meleeDamageMult??stats.damageMult??1)*(third?1.22:1);
      resolvingMelee=true;
      let dealt;
      try{dealt=enemySys.applyDamage(e,damage,{directMelee:true,addCrack:third?1:0,color:strong?'#fff1a3':'#e1ffe4',tag:strong?'PUNHO!':'',punchV6:{index:cue.index,strong,power}});}
      finally{resolvingMelee=false;}
      if(!dealt){if(e.isBoss&&!bossOpeningActive(e)){punchBlocked++;punchCombo.impact(.024);sfx.tone(170,100,.075,'triangle',.06);}return;}
      meleeImpacts++;punchCombo.impact(strong?.052:cue.index===8?.036:.020);
      if(isMage){combat.state.combo=third?0:combat.state.combo+1;combat.state.comboTime=1.15;combat.state.castCount++;}
      if(cue.hero==='cogumela')graft.registerPunch(player);
      if(cue.hero==='nexus'){nexus.state.density=Math.min(100,nexus.state.density+8);nexus.state.castCount++;}
      if(cue.hero==='energia'){energyKit.state.casts.melee++;energyKit.state.hits++;}
      sfx.playerHit();triggerShake(strong?.19:.065);
      if(strong)combat.spawnFX(point[0],point[2],ax,az,'shockwave',.18,1.22+power*.52,[.94,1,.55]);
    }
    function pressSkill(id){
      if(evade.active||expeditions?.journalOpen||npcJobs?.open||ui.isModalOpen||menu.isOpen||explorer.open||cutAim)return;
      if(id==='melee'){tapPunch();return;}
      const delay=waitFor(id);
      const immediate=intent.press(id,progression.state.character,delay);
      if(delay>0&&delay<=GRACE){ui.flashSkill(id);sfx.tone(530,690,.036,'sine',.028);}
      if(immediate)useSkill(id);
    }
    function useSkill(id,contact=false) {
      if(id==='melee'){if(!contact)tapPunch();return;}
      if(evade.active||expeditions?.journalOpen||npcJobs?.open)return;
      if(usingEnergy()){
        if(!energyRig||ui.isModalOpen||menu.isOpen||explorer.open||cutAim||contact)return;
        const preferred=(id==='spell'&&training.stage()==='skill'?enemySys.enemies.find(e=>e.kind==='training'&&e.alive&&Math.hypot(e.x-player.x,e.z-player.z)<16):null)??enemySys.enemies.find(e=>e.alive&&!(e.allyTime>0)&&e.id===targetLock.id);
        const custom=getCustomSkillForSlot(progression.state.equippedSkills,id,'energia');
        const target=enemySys.enemies.find(e=>e.alive&&e.id===energyKit.state.targetId);
        const started=custom?.id==='mil_laminas'?darkBlades.cast(player,target):energyKit.cast(id,player,getMoveInputDir(),progression.getDerivedStats(),preferred);
        if(started){resetPunch();ui.flashSkill(id);}
        return;
      }
      if(usingNexus()&&(!nexusReady()||(id==='ultimate'&&doom.cast)))return;
      if(ui.isModalOpen||menu.isOpen)return;
      const dir = getMoveInputDir();
      const hero=progression.state.character;
      const origin=[player.x,player.y,player.z];
      const oldGarden=graft.state.garden;
      const targetId=(hero==='nexus'?nexus.state:hero==='cogumela'?graft.state:combat.state).targetId;
      const exercise=training.active()&&enemySys.enemies.find(e=>e.kind==='training'&&e.alive);
      const exerciseHP=exercise?.hp;
      if(hero==='nexus'&&(id==='spell'||id==='ultimate')&&doom.cast)return;
      if(hero==='nexus'&&id==='spell')abismoFX.arm();
      const preferred=(id==='spell'&&training.stage()==='skill'&&exercise&&
        Math.hypot(exercise.x-player.x,exercise.z-player.z)<9.6?exercise:null)??enemySys.enemies.find(e=>e.alive&&!(e.allyTime>0)&&e.id===targetLock.id);
      const target=preferred||enemySys.enemies.find(e=>e.alive&&!(e.allyTime>0)&&e.id===(targetLock.id??targetId));
      const customSkill = getCustomSkillForSlot(progression.state.equippedSkills, id, hero);
      const ok = customSkill?.id === 'mil_laminas'
        ? darkBlades.cast(player, target)
        : hero==='cogumela' ? graft.cast(id, player, dir) : hero==='nexus' ? nexus.cast(id, player, dir, id==='spell'?preferred??(targetId?target:null):preferred) : mageSkills[id](player, dir, preferred);
      if (ok) {
        if(!contact){
          resetPunch();
          action = { id, progress: 0 };
        }
        else meleeImpacts++;
        const f=hero==='nexus'?nexus.state.fields.findLast(e=>e.id===id):null;
        if(!contact)castVisual=customSkill?.id==='mil_laminas'?null:beginCastVisual(hero,id,f);
        let tx=target?.x??player.x+Math.sin(player.rot)*2.5;
        let tz=target?.z??player.z+Math.cos(player.rot)*2.5;
        if(id==='dash'){tx=f?.endX??player.x;tz=f?.endZ??player.z;}
        else if(f){tx=f.x;tz=f.z;}
        else if(hero==='cogumela'&&id==='ultimate'){const g=graft.state.garden||oldGarden;tx=g?.x??player.x;tz=g?.z??player.z;}
        else if(id==='melee'){tx=player.x+Math.sin(player.rot)*1.2;tz=player.z+Math.cos(player.rot)*1.2;}
        if (!(hero==='cogumela'&&id==='exile') && !(hero==='nexus'&&id!=='ultimate'&&id!=='melee') && customSkill?.id !== 'mil_laminas') trails.admit(hero,id,origin,[tx,H(tx,tz),tz],player.rot);
        if(exercise&&id==='spell'&&hero!=='nexus')training.skill(hero,id,exercise.hp<exerciseHP);
        if(!contact)ui.flashSkill(id);
      }
    }
    for (const [id, key] of Object.entries(KEY_MAP)) {
      shortcuts.set('Key' + key, id);
      const button = $(id);
      button.onpointerdown = e => {
        if (e.button !== 0) return;
        e.preventDefault();
        sfx.unlock();
        if(id==='melee'){if(beginPunch('pointer:'+e.pointerId))button.setPointerCapture?.(e.pointerId);}
        else pressSkill(id);
      };
      if(id==='melee'){
        button.onpointerup=e=>{e.preventDefault();endPunch('pointer:'+e.pointerId);};
        button.onpointercancel=e=>endPunch('pointer:'+e.pointerId,true);
        button.onlostpointercapture=e=>endPunch('pointer:'+e.pointerId,true);
        button.oncontextmenu=e=>e.preventDefault();
      }
      button.onclick = e => { if (e.detail === 0&&(id!=='melee'||performance.now()-lastPunchRelease>200)) pressSkill(id); };
    }
    cutButton.onclick=()=>{sfx.unlock();armPurchasedCut();};
    const interactButton=$('interact-btn');
    interactButton.onpointerdown = (e) => {
      if(e.button!==0)return;
      e.preventDefault();
      triggerInteract();
    };
    interactButton.onclick = e => {if(e.detail===0)triggerInteract();};
    let freeLook = false;
    const freeLookBtn = $('btn-freelook');
    function setFreeLook(enable) {
      if (!canvas.requestPointerLock) return;
      if (enable && document.pointerLockElement !== canvas) {
        const failed=()=>ui?.notice('Câmera livre indisponível. Arraste a tela para olhar.',2400);
        try { canvas.requestPointerLock()?.catch?.(failed); }
        catch { failed(); }
      } else if (!enable && document.pointerLockElement === canvas) {
        document.exitPointerLock?.();
      }
    }
    document.addEventListener('pointerlockchange', () => {
      freeLook = document.pointerLockElement === canvas;
      if (freeLookBtn) {
        freeLookBtn.classList.toggle('active', freeLook);
        freeLookBtn.innerHTML = freeLook ? 'Câmera livre ligada' : 'Câmera livre';
      }
      if (freeLook) ui?.notice('Câmera Livre ativada · Mova o mouse para olhar (ESC/L sai)', 2400);
    });
    if (freeLookBtn) freeLookBtn.onclick = () => { sfx.unlock(); ui.closeModals(); setFreeLook(!freeLook); };
    window.addEventListener('mousemove', (e) => {
      if (!freeLook || cutAim || ui.isModalOpen || explorer.open || menu.isOpen) return;
      targetYaw -= e.movementX * 0.0042;
      targetPitch = clamp(targetPitch + e.movementY * 0.0032, 0.12, 1.15);
      manualCamCooldown = 1.6;
    });

    $('btn-altar-quick').onclick = () => {
      sfx.unlock();
      if (freeLook) setFreeLook(false);
      if (ui.isModalOpen) ui.closeModals();
      else { clearInput(); ui.openAltar(); }
    };

    try {
      expeditions=makeValeExpeditions({
        renderer,world,progression,
        notice:(msg)=>ui.notice(msg,4300),
        blocked:()=>ui.isModalOpen||explorer.open||menu.isOpen,
        onOpen:()=>{clearInput();setCutAim(false);if(freeLook)setFreeLook(false);}
      });
    }catch(error){console.warn('Expedições indisponíveis, mantendo a jornada principal.',error);}
    try {
      npcJobs=makeValeNpcs({
        renderer,world,progression,expeditionSites:expeditions?.layout?.sites,
        player:()=>player,slimeAvailable:!!assets.slime,
        notice:msg=>{ui.notice(msg,4100);if(msg.startsWith('Contrato aceito'))sfx.tone(430,620,.075,'triangle',.045);else if(msg.startsWith('Contrato concluído')||msg.startsWith('Placa de teste fabricada'))sfx.upgrade();},
        blocked:()=>ui.isModalOpen||explorer.open||menu.isOpen||expeditions?.journalOpen,
        onOpen:()=>{clearInput();setCutAim(false);if(freeLook)setFreeLook(false);}
      });
      const collideVale=world.collide;
      world.collide=(x,z,r,y)=>collideVale(x,z,r,y)||npcJobs.collide(x,z,r,y);
    }catch(error){npcJobs=null;console.warn('Contratos locais indisponíveis.',error);}
    window.addEventListener('keydown', (e) => {
      sfx.unlock();
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if(expeditions?.journalOpen||npcJobs?.open)return;
      if(e.code==='Escape'&&cutAim){setCutAim(false);return;}
      if (explorer.open) { if(e.code==='KeyB'&&!e.repeat)explorer.close();return; }
      if (menu.isOpen) {
        if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
          e.preventDefault();
          menu.step(e.code === 'ArrowLeft' ? -1 : 1);
          $('equip').focus({ preventScroll: true });
        }
        return;
      }
      if (ui.isModalOpen) {
        if (e.code === 'Escape' || (e.code === 'KeyM' && !e.repeat)) ui.closeModals();
        return;
      }
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        e.preventDefault();
      }
      if(e.code==='KeyB'&&!e.repeat){e.preventDefault();explorer.show();return;}
      if(e.code==='KeyZ'&&!e.repeat){e.preventDefault();toggleTargetLock();return;}
      if (e.repeat) {
        if(e.code==='Enter' && e.target.closest?.('.magicpad'))e.preventDefault();
        return;
      }
      keys.add(e.code);
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') syncRunButton();
      if (e.code === 'KeyM') {
        clearInput();
        if (freeLook) setFreeLook(false);
        ui.openAltar();
      } else if(e.code==='KeyL'&&freeLook) setFreeLook(false);
      else if (e.code === 'KeyG') armPurchasedCut();
      else if (e.code === 'KeyX') tryDoom();
      else if (e.code === 'KeyC') { e.preventDefault();tryEvade(); }
      else if (e.code === 'Space') jump();
      else if (shortcuts.has(e.code)) {const id=shortcuts.get(e.code);if(id==='melee'){e.preventDefault();sfx.unlock();beginPunch('key:'+e.code);}else pressSkill(id);}
      else if (e.code === 'KeyT' || e.code === 'Enter') {
        if (e.code === 'Enter' && e.target.tagName === 'BUTTON') return;
        triggerInteract();
      }
    });
    window.addEventListener('keyup', e => {
      keys.delete(e.code);
      if(shortcuts.get(e.code)==='melee')endPunch('key:'+e.code);
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') syncRunButton();
    });
    function clearInput() {
      keys.clear();
      runPointers.clear();
      intent.clear(); resetPunch();
      joyId = null;
      player.pivot = null;
      player.vx = player.vz = 0;
      joyX = joyY = 0;
      yawVel = 0;
      drag = pinch = null;
      zoomPointers.clear();
      syncRunButton();
      $('knob').style.transform = '';
    }
    function interruptInput(){
      evade.cancel();
      clearInput();
      yawVel=0;
      if(cutAim)setCutAim(false);
    }
    const explorationMusic=createValeMusic();
    const syncMusic=()=>explorationMusic.setAllowed(!graphicsLost && !document.hidden && !sfx.muted && !doom.cast);
    const unlockMusic=(event)=>{
      if(!event.isTrusted || (event.type==='keydown' && event.repeat)) return;
      syncMusic();
      explorationMusic.gesture();
    };
    for(const name of ['pointerup','click','keydown']) document.addEventListener(name,unlockMusic);
    pauseInput=()=>{interruptInput();stopDoom();explorationMusic.setAllowed(false);};
    syncMusic();
    window.addEventListener('blur', interruptInput);
    window.addEventListener('pagehide', pauseInput);
    document.addEventListener('visibilitychange', ()=>{
      if(document.visibilityState==='hidden')pauseInput();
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

    const jumpButton=$('jump');
    jumpButton.onpointerdown = (e) => {
      if(e.button!==0)return;
      e.preventDefault();
      jump();
    };
    jumpButton.onclick = e => {if(e.detail===0)jump();};
    evadeButton.onpointerdown=e=>{if(e.button!==0)return;e.preventDefault();tryEvade();};
    evadeButton.onclick=e=>{if(e.detail===0)tryEvade();};
    miraButton.onpointerdown=e=>{if(e.button!==0)return;e.preventDefault();toggleTargetLock();};
    miraButton.onclick=e=>{if(e.detail===0)toggleTargetLock();};
    runButton.onpointerdown = (e) => {
      if (e.button !== 0) return;
      sfx.unlock();
      e.preventDefault();
      runButton.setPointerCapture(e.pointerId);
      runPointers.add(e.pointerId);
      syncRunButton();
    };
    runButton.onpointerup = runButton.onpointercancel = runButton.onlostpointercapture = (e) => {
      runPointers.delete(e.pointerId);
      syncRunButton();
    };
    $('settings').onclick = () => {
      targetYaw = player.rot + PI;
      targetPitch = 0.40;
      targetDist = 8.6;
      yawVel = 0;
      ui.notice('Câmera centralizada');
    };

    // Camera pointer drag (left or right mouse + touch) & pinch-to-zoom with smooth inertia
    canvas.oncontextmenu = (e) => e.preventDefault();
    canvas.onpointerdown = (e) => {
      sfx.unlock();
      if(cutAim){
        if(e.button!==0||cutDrag)return;
        e.preventDefault();
        canvas.setPointerCapture(e.pointerId);
        cutDrag={id:e.pointerId,start:[e.clientX,e.clientY]};
        cutTrace(cutDrag.start,cutDrag.start);
        return;
      }
      if (freeLook || ui.isModalOpen || explorer.open || menu.isOpen) return;
      if (e.pointerType==='mouse' && e.button!==0 && e.button!==2) return;
      if (zoomPointers.size>=2 || zoomPointers.has(e.pointerId)) return;
      canvas.setPointerCapture(e.pointerId);
      zoomPointers.set(e.pointerId, [e.clientX, e.clientY]);
      if (zoomPointers.size === 1) {
        drag = [e.clientX, e.clientY];
        yawVel = 0;
        manualCamCooldown = 1.6;
      }
      if (zoomPointers.size === 2) {
        const a = [...zoomPointers.values()];
        pinch = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]);
        drag = null;
      }
    };
    canvas.onpointermove = (e) => {
      if(cutAim){
        if(cutDrag?.id===e.pointerId)cutTrace(cutDrag.start,[e.clientX,e.clientY]);
        return;
      }
      if (!zoomPointers.has(e.pointerId)) return;
      zoomPointers.set(e.pointerId, [e.clientX, e.clientY]);
      if (zoomPointers.size === 2) {
        const a = [...zoomPointers.values()];
        const d = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]);
        // Coincident touch points are not a valid pinch baseline.
        if (d>=1 && pinch>=1) targetDist = clamp((targetDist * pinch) / d, 4.0, 16.5);
        pinch = d>=1 ? d : null;
      } else if (drag) {
        const dxDrag = e.clientX - drag[0];
        const dyDrag = e.clientY - drag[1];
        const deltaYaw = -dxDrag * 0.0068;
        targetYaw += deltaYaw;
        yawVel = mix(yawVel, clamp(deltaYaw * 42, -5.5, 5.5), 0.55);
        targetPitch = clamp(targetPitch + dyDrag * 0.0046, 0.12, 1.15);
        manualCamCooldown = 1.8;
        drag = [e.clientX, e.clientY];
      }
    };
    canvas.onpointerup = canvas.onpointercancel = canvas.onlostpointercapture = (e) => {
      if(cutDrag?.id===e.pointerId){
        const {start}=cutDrag;cutDrag=null;
        if(e.type==='pointerup')castLineCut(start,[e.clientX,e.clientY]);else cutTrace(null);
        return;
      }
      if (!zoomPointers.delete(e.pointerId)) return;
      pinch = null;
      drag = zoomPointers.size === 1 ? [...zoomPointers.values()][0] : null;
    };
    canvas.onwheel = (e) => {
      if (cutAim || ui.isModalOpen || explorer.open || menu.isOpen || e.ctrlKey) return;
      e.preventDefault();
      const pixels=e.deltaY*(e.deltaMode===2?canvas.clientHeight:e.deltaMode===1?16:1);
      if(Number.isFinite(pixels))targetDist = clamp(targetDist + pixels * 0.0075, 4.0, 16.5);
    };

    // Resize only while drawing; an Android resize outside the game loop clears the framebuffer.
    renderer.resize();

    // ---- MAIN LOOP ----
    let last = 0;
    let frames = 0;
    let ft = 0,doomFrameMs=16.7;

    function safeFrame(ms){
      try{frame(ms);}catch(error){console.error('Falha no quadro:',error);showGraphicsRecovery();}
    }
    function frame(ms) {
      if(graphicsLost || gl.isContextLost()){explorationMusic.setAllowed(false);energyKit.hideVisuals();if(!graphicsLost)showGraphicsRecovery();return;}
      const actualDt = last ? Math.max(0,(ms-last)/1000) : .016;
      const dt = Math.min(actualDt,.045);
      last = ms;
      const time = ms / 1000;
      doomFrameMs=.92*doomFrameMs+.08*Math.min(85,actualDt*1000);
      renderer.resize(doom?.cast?(doomFrameMs>41?.60:doomFrameMs>27?.77:.9):1,ms);
      if(cutAim&&(!progression.state.lineCutEquipped||ui.isModalOpen||explorer.open||menu.isOpen))setCutAim(false);
      cutButton.hidden=!progression.state.lineCutEquipped;
      cutButton.disabled=!cutAim&&cutCd>0;
      cutButton.classList.toggle('cut-armed',cutAim);
      cutButton.setAttribute('aria-pressed',String(cutAim));
      cutLabel.textContent=cutAim?'Trace a linha':cutCd>0?Math.ceil(cutCd)+' s':'';
      cutCd=Math.max(0,cutCd-dt);
      doom.step(dt,ms);
      syncMusic();
      doomButton.hidden=!usingNexus();
      doomButton.disabled=nativeState!=='ready'||!!doom.cast||doom.cd>0;
      const doomText=doom.cast?'Ativo':doom.cd>0?Math.ceil(doom.cd)+' s':'';
      if(doomText!==doomLabel.textContent)doomLabel.textContent=doomText;
      if (menu.isOpen) {
        evade.cancel();
        doomVisual.hide();
        energyKit.hideVisuals();
        intent.clear();resetPunch();
        if(menu.preview==='nexus')tryEmbeddedNexus();
        if(menu.preview==='energia'&&energyStatus==='idle')prepareEnergy();
        if(menu.preview==='cogumela'&&!cogumela)prepareCogumela();
        const previewFrame=drawStage(menu, time);
        if (window.__game) { window.__game.modalOpen = true; window.__game.preview=menu.preview; window.__game.previewMotion=menu.motion; window.__game.previewFrame=previewFrame; window.__game.originalNexus=original.ready&&!mobileNexus; window.__game.optimizedNexus=original.ready&&mobileNexus; window.__game.nexusStatus=nativeState; }
        requestAnimationFrame(safeFrame);
        return;
      }
      if(ui.isModalOpen||explorer.open||expeditions?.journalOpen||npcJobs?.open){evade.cancel();intent.clear();resetPunch();}
      if(action?.accent && (action.accent.left-=dt)<=0)delete action.accent;
      const mushroom = usingCogumela();
      const isNexus = usingNexus();
      const isEnergy=usingEnergy();
      const lockedTarget=targetLock.update(player,enemySys.enemies,dt,world);
      miraButton.classList.toggle('locked',!!lockedTarget);
      miraButton.setAttribute('aria-pressed',String(!!lockedTarget));

      const derived = progression.getDerivedStats();

      if (!ui.isModalOpen && !explorer.open && !expeditions?.journalOpen && !npcJobs?.open && (!isNexus || nexusReady())) {
        expeditions?.tick(dt);
        energyKit.update(dt,player,derived,isEnergy&&!!energyRig);
        // Player movement
        let ix = joyX + (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
        let iz = -joyY + (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
        let len = Math.hypot(ix, iz);
        if (len > 1) {
          ix /= len;
          iz /= len;
          len = 1;
        }
        const {x:wx,z:wz}=cameraMoveVector(ix,iz,yaw);
        const sprint = running();
        const baseSpd = (sprint ? 6.2 : 3.45)*(punchCombo.charging?.37:1);
        const speed = baseSpd * derived.moveSpeedMult * (climate?.state?.speedMult ?? 1);
        const sm = 1 - Math.exp(-dt * 12);

        const directionalYaw=lockedTarget?Math.atan2(lockedTarget.x-player.x,lockedTarget.z-player.z):cameraForwardFacing(yaw);
        const requestedDirection=classifyDirectionalRun(wx,wz,directionalYaw,player.rpgGait?.direction);
        const sideSprint=sprint&&!player.gaitAir&&len>.08&&(requestedDirection==='left'||requestedDirection==='right');
        const canPivot = !sideSprint && (!action || action.unarmed) && !combat.state.ultimate;
        const pivot = updatePivot(player,wx,wz,dt,canPivot,derived.moveSpeedMult);
        const drive = pivot?.acceleration ?? 1, response = pivot?.speedResponse ?? sm;
        player.vx = mix(player.vx, wx * speed * drive, response);
        player.vz = mix(player.vz, wz * speed * drive, response);
        if (combat.state.ultimate || (isEnergy&&energyKit.movementLocked)) {
          player.vx = 0;
          player.vz = 0;
          len = 0;
        }

        const evading=evade.active;
        const oldX = player.x, oldZ = player.z;
        const oldGround=world.groundHeight(oldX,oldZ,player.y);
        const wasGrounded=player.vy<=0&&player.y<=oldGround+.025;

        if(isEnergy&&!evading){
          const move=energyKit.takeMove();
          if(move){
            const d=Math.hypot(move.x,move.z),steps=Math.max(1,Math.ceil(d/.07));
            for(let k=0;k<steps;k++){
              const x=clamp(player.x+move.x/steps,-WORLD_LIMIT,WORLD_LIMIT),z=clamp(player.z+move.z/steps,-WORLD_LIMIT,WORLD_LIMIT);
              const nextY=world.groundHeight(x,z,player.y);
              if(world.collide(x,z,.29,player.y)||Math.abs(nextY-player.y)>.245)break;
              player.x=x;player.z=z;player.y=nextY;
            }
          }
        }
        if(evading){len=0;evade.step(dt,player,{...world,inBounds:(x,z)=>Math.abs(x)<=WORLD_LIMIT&&Math.abs(z)<=WORLD_LIMIT});}
        else{
          evade.step(dt,player,world);
          const nx = clamp(player.x + player.vx * dt, -WORLD_LIMIT, WORLD_LIMIT);
          const nz = clamp(player.z + player.vz * dt, -WORLD_LIMIT, WORLD_LIMIT);
          if (!world.collide(nx, player.z, 0.29, player.y)) player.x = nx;
          if (!world.collide(player.x, nz, 0.29, player.y)) player.z = nz;
        }
        // V6's short approach is collision-checked and counted in actual gait travel.
        // No automatic lunge during a guarded boss phase, sprint, or backward input.
        if(!evading&&len<.08&&punchCombo.active&&!punchCombo.active.hit&&!player.gaitAir){
          const a=punchCombo.active,def=PUNCHES[a.index];
          const foe=punchTarget(player,enemySys.enemies,world,{...def,reach:def.reach+.38},{preferId:targetLock.id});
          if(foe&&(!foe.isBoss||bossOpeningActive(foe))){
            const dx=foe.x-player.x,dz=foe.z-player.z,d=Math.hypot(dx,dz);
            const step=Math.min(Math.max(0,d-(foe.radius||.4)-.66),dt*2.1);
            if(step>.001&&d>.01){
              const move=world.tracePath(player.x,player.z,dx/d,dz/d,step,{radius:.29,curY:player.y});
              if(!move.hitObstacle&&!world.collide(move.x,move.z,.29,player.y)&&Math.abs(world.groundHeight(move.x,move.z,player.y)-oldGround)<.24){player.x=move.x;player.z=move.z;}
            }
          }
        }
        player.evadeProgress=evade.active?evade.progress:0;
        evadeButton.style.setProperty('--stamina',Math.round(evade.stamina)+'%');
        evadeButton.disabled=!evade.ready||player.gaitAir;
        evadeButton.classList.toggle('evading',evade.active);

        if (len > 0.08 && (action?.id!=='melee'||action.unarmed) && !(isEnergy&&energyKit.holdsAim)) {
          const target=sideSprint?directionalYaw:Math.atan2(wx,wz);
          const diff=Math.atan2(Math.sin(target-player.rot),Math.cos(target-player.rot));
          player.rot+=pivot?.rotation??diff*sm;
        }else if(lockedTarget&&!evading&&!player.gaitAir&&!action&&len<=.08){
          const diff=Math.atan2(Math.sin(directionalYaw-player.rot),Math.cos(directionalYaw-player.rot));player.rot+=diff*sm;
        }


        // Gravity & platform landing
        const groundY = world.groundHeight(player.x, player.z, player.y);
        const inAir=stepValeGround(player,groundY,dt,{wasGrounded});
        updateGait(player,player.x-oldX,player.z-oldZ,dt,inAir,sprint||evading,derived.moveSpeedMult);
        advanceRpgGait(player,progression.state.character,{dx:player.x-oldX,dz:player.z-oldZ,dt,sprint:sideSprint,inAir,facingYaw:directionalYaw,
          blocked:evading||action?.id==='dash'||!!combat.state.ultimate||(isEnergy&&energyKit.movementLocked)});

        player.invuln = Math.max(0, player.invuln - dt);
        // Share the active dodge window with every legacy projectile/contact gate.
        if(evade.protected)player.invuln=Math.max(player.invuln,.001);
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

        const arenaDistance=Math.hypot(player.x-REGIONS.arena.x,player.z-REGIONS.arena.z);
        if (arenaDistance<21 && titanStatus==='idle') prepareTitan();
        if (!arenaInside && arenaDistance<4.65) {
          arenaInside=true;
          const active = enemySys.enemies.some(e=>e.farmGolem&&e.alive&&e.titanEngaged);
          enemySys.spawnArenaGolem();
          if(!active)ui.notice('Arena do Titã · derrote o guardião para ganhar '+ARENA_XP+' XP.',3400);
        } else if (arenaInside && arenaDistance>REGIONS.arena.r+.55) {
          arenaInside=false;
        }
        world.bushes.update(player,dt);
        explorer.updateRegion();

        // Update combat & enemies
        const actor=progression.state.character;
        if(!punchAllowed(actor)){resetPunch();}
        else{
          const beat=punchCombo.step(dt,actor);
          if(beat.active)syncPunch(beat.active);
          else if(action?.unarmed)action=null;
          for(const hit of beat.contacts)punchContact(hit);
        }
        if(action&&!action.unarmed){
          action.progress+=dt/(durations[action.id]||.5);
          if(action.progress>=1)action=null;
        }
        combat.update(dt, player, !mushroom && !isNexus && !isEnergy);
        darkBlades.update(dt, player);
        nexus.update(dt, player, isNexus);
        castVisual=advanceCastVisual(castVisual,dt,actor);
        trails.update(dt);
        graft.update(dt, player, mushroom);
        blooms.update(dt,graft.state.garden,enemySys.enemies);
        if(mushroom&&training.stage()==='skill'&&graft.state.garden){
          const dummy=enemySys.enemies.find(e=>e.kind==='training'&&e.alive);
          if(dummy)training.skill('cogumela','ultimate',graft.state.garden.caught.has(dummy.id));
        }
        const queued=intent.update(progression.state.character,dt,waitFor);
        if(queued)useSkill(queued);
        const delay=waitFor('melee');
        $('melee').classList.toggle('link-ready',delay>0&&delay<=GRACE);
        $('dash').classList.toggle('link-ready',!!action&&waitFor('dash')===0&&
          (!mushroom||graft.state.reboteCharges>0)&&(action.id==='melee'&&action.hit));
        npcJobs?.update(player,enemySys.enemies);
        enemySys.update(dt, player, damagePlayer);
        if(restartDuel){
          restartDuel=false;
          enemySys.populateForest();
          player.vx=player.vz=0;
          yaw=targetYaw=0;
        }
        if(cutWave)updateLineCut(dt,time);
        energyKit.trackFields(player);
      }

      const active = isEnergy ? energyKit.state : mushroom ? graft.state : isNexus ? nexus.state : combat.state;

      // Silky-smooth responsive camera with Free-Look, inertia, sprint/boss framing, look-ahead & terrain clearance
      shake = Math.max(0, shake - dt * 1.4);
      if (!drag && !freeLook) {
        targetYaw += yawVel * dt;
        yawVel *= Math.exp(-dt * 11.0);
        if (Math.abs(yawVel) < 0.01) yawVel = 0;
        manualCamCooldown = Math.max(0, manualCamCooldown - dt);
        const moveHoriz = Math.hypot(player.vx, player.vz);
        if(lockedTarget&&!ui.isModalOpen&&!explorer.open&&!expeditions?.journalOpen&&!npcJobs?.open){
          const want=Math.atan2(player.x-lockedTarget.x,player.z-lockedTarget.z);
          targetYaw+=Math.atan2(Math.sin(want-targetYaw),Math.cos(want-targetYaw))*(1-Math.exp(-dt*7));
        }else if (!running()&&manualCamCooldown <= 0 && moveHoriz > 1.8 && !ui.isModalOpen && !explorer.open) {
          const strafeDot = (player.vx * Math.cos(targetYaw) - player.vz * Math.sin(targetYaw)) / moveHoriz;
          targetYaw -= strafeDot * dt * 0.58;
        }
      }
      const rotDamp = 1 - Math.exp(-dt * 22);
      const posDamp = 1 - Math.exp(-dt * 11);
      yaw += Math.atan2(Math.sin(targetYaw - yaw), Math.cos(targetYaw - yaw)) * rotDamp;
      pitch = mix(pitch, targetPitch, rotDamp);
      const nearBigBoss = enemySys.enemies.some((e) => e.biomeBoss && e.alive && Math.hypot(e.x - player.x, e.z - player.z) < 24);
      const dynZoom = targetDist + (running() && player.moving > 0.35 ? 1.15 : 0) + (nearBigBoss ? 1.45 : 0);
      dist = mix(dist, dynZoom, 1 - Math.exp(-dt * 10));

      // Tactile hero animation polish: sprint clay dust puffs & jump/landing burst rings for all 3 heroes!
      const wasAir = player._wasAir || false;
      if (!wasAir && player.gaitAir) {
        combat.spawnFX(player.x, player.z, 0, 1, 'shockwave', 0.14, 0.72, [0.88, 0.82, 0.68]);
      } else if (wasAir && !player.gaitAir) {
        combat.spawnFX(player.x, player.z, 0, 1, 'shockwave', 0.16, 0.95, [0.92, 0.84, 0.66]);
      }
      player._wasAir = player.gaitAir;
      player._dustTimer = (player._dustTimer || 0) - dt;
      if (!player.gaitAir && player.moving > 0.45 && running() && player._dustTimer <= 0) {
        player._dustTimer = 0.22;
        combat.spawnFX(player.x - Math.sin(player.rot) * 0.25, player.z - Math.cos(player.rot) * 0.25, 0, 1, 'shockwave', 0.12, 0.42, [0.86, 0.8, 0.65]);
      }
      player.darkCasting = !!darkBlades.state.active;

      const lookAheadX = clamp(player.vx * 0.24, -1.5, 1.5);
      const lookAheadZ = clamp(player.vz * 0.24, -1.5, 1.5);
      camX = mix(camX, player.x + lookAheadX, posDamp);
      camZ = mix(camZ, player.z + lookAheadZ, posDamp);
      const sx = shake > 0 ? (Math.random() - 0.5) * shake * 0.45 : 0;
      const sy = shake > 0 ? (Math.random() - 0.5) * shake * 0.35 : 0;
      // Let the overhead lift read above the boss HUD without turning or taking
      // over the player's camera. Portrait needs more space than landscape.
      const throwCue=enemySys.titanAttacks.find(a=>a.kind==='titan-boulder');
      let wantedFrame=0;
      if(throwCue&&canvas.width<canvas.height){
        const dx=throwCue.owner.x-camX,dz=throwCue.owner.z-camZ, range=Math.hypot(dx,dz);
        const facing=(-Math.sin(yaw)*dx-Math.cos(yaw)*dz)/Math.max(.01,range);
        const phase=throwCue.t/throwCue.windup;
        wantedFrame=smooth(.24,.58,phase)*(1-smooth(1.10,1.48,phase))*smooth(.0,.63,facing)*(1-smooth(7.5,11,range));
      }
      titanFraming=mix(titanFraming,wantedFrame,1-Math.exp(-dt*14));
      // The portrait boss bar overlaps raised hands at some zoom levels.
      // Fade it briefly during the lift; the ground warning remains visible.
      $('boss-panel').style.opacity=titanFraming>.015?String(1-.97*smooth(.18,.84,titanFraming)):'';
      const meteorCue=nexus.state.fields.find(f=>f.id==='spell');
      const facingMeteor=meteorCue?((-Math.sin(yaw)*(meteorCue.x-camX)-Math.cos(yaw)*(meteorCue.z-camZ))/Math.max(1,Math.hypot(meteorCue.x-camX,meteorCue.z-camZ))):0;
      const wantMeteor=meteorCue?smooth(0,.23,meteorCue.t)*(1-smooth(.05,.45,meteorCue.scene?.ageImpact??0))*smooth(-.02,.68,facingMeteor):0;
      meteorFraming=mix(meteorFraming,wantMeteor,1-Math.exp(-dt*9));
      const dcast=doom.cast;
      const dq=dcast?.frame;
      const aspect=canvas.width/canvas.height;
      const shot=doomCamera({cast:dcast,dt,yaw,cx:camX,cz:camZ,playerY:player.y,aspect,lift:LIFT,reduced:reduceDoomCamera.matches});
      const subject=film&&!reduceDoomCamera.matches&&!dcast&&!meteorCue&&nearBigBoss
        ? enemySys.enemies.find(e=>e.alive&&e.biomeBoss&&e.bossCombat?.move?.skill&&Math.hypot(e.x-player.x,e.z-player.z)<19):null;
      const filmShot=director(subject,player,dt,aspect,manualCamCooldown>0);
      const visibleDoom=shot.weight,doomLookX=shot.x,doomLookZ=shot.z;
      const shotDist=dist+2.3*titanFraming+(aspect<1?4.4:3.05)*meteorFraming+shot.back+shot.dolly+filmShot.back;
      const drawnYaw=yaw+shot.yaw,drawnPitch=pitch+shot.pitch;
      camY = mix(camY, player.y + 1.18 + 1.25 * titanFraming + 1.32*meteorFraming + (nearBigBoss ? 0.45 : 0), 1 - Math.exp(-dt * 11));
      const liftView=meteorCue?.scene?.phase==='forming'?1.6:0;
      const lookY=camY+shot.y+meteorFraming*(1.85+liftView);
      const sceneShake=reduceDoomCamera.matches?0:1;
      const rawEyeX=camX+filmShot.x+Math.sin(drawnYaw)*Math.cos(drawnPitch)*shotDist+sx*sceneShake+Math.cos(drawnYaw)*(shot.side+filmShot.side);
      const rawEyeZ=camZ+filmShot.z+Math.cos(drawnYaw)*Math.cos(drawnPitch)*shotDist-Math.sin(drawnYaw)*(shot.side+filmShot.side);
      const eye=[
        rawEyeX,
        Math.max(H(rawEyeX,rawEyeZ)+.95,camY+filmShot.lift+shot.y*.36+Math.sin(drawnPitch)*shotDist+sy*sceneShake),
        rawEyeZ
      ];
      const projection=perspective(PI / 3 / shot.focal,aspect,.15,820);
      const meteorPan=meteorCue?meteorFraming*.21:0;
      let view=look(eye,[camX+filmShot.x+doomLookX+(meteorCue?Math.max(-4,Math.min(4,(meteorCue.x-camX)*meteorPan)):0),lookY+filmShot.lift*.13,camZ+filmShot.z+doomLookZ+(meteorCue?Math.max(-4,Math.min(4,(meteorCue.z-camZ)*meteorPan)):0)]);
      if(Math.abs(shot.roll)>.0001){
        const a=shot.roll,cos=Math.cos(a),sin=Math.sin(a);
        view=mul(new Float32Array([cos,sin,0,0,-sin,cos,0,0,0,0,1,0,0,0,0,1]),view);
      }
      const vp = mul(projection,view);
      cutCamera={vp,time,eye};

      // Smooth per-biome sky & fog atmosphere blending
      const region=regionAt(player.x,player.z).id;
      const atmoBlend = 1 - Math.exp(-dt * 2.4);
      currentPaint=mixProfile(currentPaint,paintProfile(region),atmoBlend);
      const targetAtmo=painting?{fog:currentPaint[1],sky:currentPaint[0]}:valeAtmosphere(region);
      for (let c = 0; c < 3; c++) {
        curFog[c] = mix(curFog[c], targetAtmo.fog[c], atmoBlend);
        curSky[c] = mix(curSky[c], targetAtmo.sky[c], atmoBlend);
      }

      // ---- RENDER SCENE ----
      const doomTint=shot.tint;
      const ash=smooth(.6,2.4,dq?.age??0);
      const dome=[mix(.43,.23,ash),mix(.012,.027,ash),mix(.051,.071,ash)];
      const sky=curSky.map((v,i)=>mix(v,dome[i],doomTint));
      const fog=curFog.map((v,i)=>mix(v,dome[i],doomTint*.84));
      gl.clearColor(...sky, 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      renderer.artMode=ink(region,dt,view,projection,painting?currentPaint:null,time,doomTint);
      gl.enable(gl.DEPTH_TEST);
      gl.uniformMatrix4fv(U.uVP, false, vp);
      gl.uniform3fv(U.uEye, eye);
      gl.uniform3fv(U.uFogColor, fog);
      gl.uniform1f(U.uDoomNight,doomTint);
      renderer.painted=painting;
      paintMaterial(renderer,painting?currentPaint:null,time,player,ambient.enabled);
      renderer.doomNight=doomTint;
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, assets.mageTex);
      gl.uniform1i(U.uTex, 0);

      // Camera forward vector on XZ plane for fast frustum culling of terrain chunks, enemies & VFX
      let camFwdX = camX + filmShot.x - eye[0];
      let camFwdZ = camZ + filmShot.z - eye[2];
      const camFwdLen = Math.hypot(camFwdX, camFwdZ) || 1;
      camFwdX /= camFwdLen;
      camFwdZ /= camFwdLen;
      const isVisibleXZ = (wx, wz, maxDist = 58, behindPad = 10) => {
        const dx = wx - camX;
        const dz = wz - camZ;
        const d2 = dx * dx + dz * dz;
        if (d2 > maxDist * maxDist) return false;
        if (d2 > 14 * 14 && dx * camFwdX + dz * camFwdZ < -behindPad) return false;
        return true;
      };

      // Only a confirmed physical split removes scenery. An uncut mesh
      // never displays a fake slit while the spell passes through its bounds.
      world.overworld.setViewDir?.(camFwdX, camFwdZ);
      const focusDoom=!!dcast&&doomFrameMs>25;
      const forwardX=camX+filmShot.x+doomLookX-eye[0],forwardZ=camZ+filmShot.z+doomLookZ-eye[2];
      const forwardNorm=Math.hypot(forwardX,forwardZ)||1;
      const groundFrustum={x:eye[0],z:eye[2],fx:forwardX/forwardNorm,fz:forwardZ/forwardNorm,tan:.59*canvas.width/canvas.height+.33};
      world.overworld.draw(camX,camZ,focusDoom?groundFrustum:null,time,{vp,eye,fog,night:doomTint,frustum:groundFrustum,walker:player});
      ambient.draw(regionAt(player.x,player.z).id,player.x,player.z,time,world.campfire,painting);
      gl.bindTexture(gl.TEXTURE_2D, assets.mageTex);
      world.cuttablePillars.draw(time,isVisibleXZ,'debris');
      world.cuttablePillars.drawGravity(isVisibleXZ);
      const activeHole=nexus.state.fields.find(f=>f.id==='ultimate');
      document.body.classList.toggle('horizon-active',!!activeHole);

      // Ground shadows & telegraph / lock-on rings
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);

      renderer.draw(
        world.shadowMesh,
        mat(player.x, H(player.x, player.z) + 0.045, player.z, 0, 0.62 + player.jump * 0.1, 1, 0.45 + player.jump * 0.1),
        { shadow: 1 }
      );
      for (const f of world.fragments) {
        if (!progression.state.fragments[f.id] && isVisibleXZ(f.x, f.z, 54, 8)) {
          renderer.draw(world.shadowMesh, mat(f.x, f.y + 0.04, f.z, 0, 0.36, 1, 0.36), { shadow: 1 });
        }
      }
      // Prepare nearby replacement rigs before they enter the camera. Never
      // block the game loop or download every biome at boot.
      if(!assets.nextEnemyWarm || time>=assets.nextEnemyWarm){
        assets.nextEnemyWarm=time+1.0;
        const nearby=enemySys.enemies.filter(e=>e.alive&&!e.farmGolem&&e.kind!=='slime'&&Math.hypot(e.x-player.x,e.z-player.z)<48)
          .sort((a,b)=>Math.hypot(a.x-player.x,a.z-player.z)-Math.hypot(b.x-player.x,b.z-player.z));
        assets.prewarmTripo?.(nearby.map(e=>isSandColossus(e)?'colosso':e.meshKey));
      }
      const visibleEnemies = [];
      for (const e of enemySys.enemies) {
        if ((!e.alive && !e.dying)||doom.hides(e)) continue;
        if (!isVisibleXZ(e.x, e.z, e.isBoss ? 72 : 52, e.isBoss ? 14 : 9)) continue;
        visibleEnemies.push(e);
        const sr = (e.isBoss ? 1.58 : 0.65) * (e.dying ? 1 + (1 - e.deathTimer / 0.56) * 0.4 : 1);
        const ey = H(e.x, e.z);
        renderer.draw(world.shadowMesh, mat(e.x, ey + 0.045, e.z, 0, sr, 1, sr), { shadow: 1 });
        // Lock-on ring around current auto-selected target
        if (e.alive && !(e.allyTime>0) && (e.id === (targetLock.id??active.targetId) || (e.kind==='training'&&training.stage()==='skill'))) {
          const lr = e.radius * 1.45 + Math.sin(time * 6) * 0.06;
          renderer.draw(world.groundRingMesh, mat(e.x, ey + 0.08, e.z, time, lr, 1, lr), {
            glow: 0.95,
            tint: e.cracks > 0 ? [0.95, 0.55, 1.0] : [1.0, 0.9, 0.55],
            tintAmt: 0.78,
            alpha: 0.82,
          });
        }
      }
      for (const tg of enemySys.telegraphs) {
        if(tg.duel||tg.t<0||tg.titanGuard||tg.titanAttack||tg.titanMove||!isVisibleXZ(tg.x,tg.z,36,12))continue;
        const prog = clamp(tg.t / tg.duration, 0, 1);
        // Dark, low-glow rims stay visible against the bright porcelain summit.
        const onSnow=['imperatriz','porcelana','gargula'].includes(tg.owner?.meshKey);
        const snowRim=[.34,.045,.15];
        if(tg.length!==undefined){
          const sy=tg.length*.5+tg.r;
          const floor=H(tg.x,tg.z)+.10;
          renderer.draw(world.dangerDiscMesh,mat(tg.x,floor,tg.z,tg.angle,tg.r,1,sy),
            {glow:.52+.32*prog,tint:tg.arcane?[.78,.30,1]:[1,.34,.15],tintAmt:.92,alpha:.29+.27*prog});
          renderer.draw(world.groundRingMesh,mat(tg.x,floor+.01,tg.z,tg.angle,tg.r,1,sy),
            {glow:onSnow?.06:.78,tint:onSnow?snowRim:tg.arcane?[1,.72,.98]:[1,.62,.20],tintAmt:onSnow?1:.92,alpha:onSnow?.98:.85});
          continue;
        }
        const curR = tg.r * (0.28 + 0.72 * prog);
        renderer.draw(world.dangerDiscMesh, mat(tg.x, H(tg.x, tg.z) + 0.07, tg.z, 0, curR, 1, curR), {
          glow: 0.9 + prog * 0.9,
          tint: [1.0, 0.32, 0.18],
          tintAmt: 0.85,
          alpha: 0.35 + prog * 0.35,
        });
        renderer.draw(world.groundRingMesh, mat(tg.x, H(tg.x, tg.z) + 0.09, tg.z, 0, tg.r, 1, tg.r), {
          glow: onSnow?.06:1.1,
          tint: onSnow?snowRim:[1.0, 0.55, 0.25],
          tintAmt: onSnow?1:.9,
          alpha: onSnow?.98:.85,
        });
      }
      for(const e of enemySys.enemies)if(e.bossCombat?.move?.skill)duelFX(e);
      familyFX(enemySys.enemies,$('vale-vfx').getAttribute('aria-pressed')!=='false');
      titanFX.drawGround(enemySys.titanAttacks??[],time);
      gl.depthMask(true);
      gl.disable(gl.BLEND);

      expeditions?.draw(player,time,isVisibleXZ);
      npcJobs?.draw(player,time,isVisibleXZ);

      // Blender-sculpted Arcane Fragments (distance/frustum culled)
      for (let i = 0; i < world.fragments.length; i++) {
        const f = world.fragments[i];
        if (progression.state.fragments[f.id] || !isVisibleXZ(f.x, f.z, 62, 8)) continue;
        renderer.draw(
          assets.fragmento,
          mat(f.x, f.y + 0.18 + Math.sin(time * 2.6 + i) * 0.1, f.z, time * 1.0 + i, 0.85, 0.85, 0.85),
          { glow: 0.32 }
        );
      }

      // Raw Clay Drops (distance culled)
      for (const d of enemySys.clayDrops) {
        if (!d.active || d.doomStored || !isVisibleXZ(d.x, d.z, 44, 8)) continue;
        renderer.draw(
          world.clayDropMesh,
          mat(d.x, d.y + Math.sin(time * 5 + d.x) * 0.05, d.z, time * 2.2, 1.12, 1.12, 1.12),
          { glow: 0.38, spec: 0.55 }
        );
      }

      player.visualCombo=action?.combo??0;
      player.motionRecoil=player.hitFlash>0?recoilAt(.4-player.hitFlash):0;
      player.poseGround=world.groundHeight;

      // Hold only the striking pose. Simulation, inputs and cooldowns keep advancing.
      const poseProgress=evade.active?evade.progress:(action?.accent?.at??action?.progress);
      const conjuration=castPosePacket(castVisual);
      const reportedConjuration=isEnergy?castPosePacket(energyCastVisual(energyKit.action)):conjuration;
      const punchVisual=punchCombo.visual();
      const staffAction=evade.active?'dash':punchVisual?'melee':(conjuration?.id??action?.id);
      // Preserve exact authored locomotion/casting base. Never request the retired staff action.
      const renderedPlayer={...withCastPose(applyHeroStaffClip(player,time,action?.unarmed?null:action?.id,poseProgress,progression.state.character),conjuration),punchV6:punchVisual};
      renderer.punchHandWorld=null;
      if (isEnergy&&energyRig) {
        drawEnergy(renderedPlayer,energyKit.action,time);
        gl.bindTexture(gl.TEXTURE_2D,assets.mageTex);
      } else if (isNexus) {
        drawNexus(renderedPlayer,time,staffAction,poseProgress,vp,eye);
      } else if (mushroom && cogumela) {
        cogumela.draw(renderedPlayer, time, staffAction, poseProgress);
        if(renderer.importedStaff)gl.bindTexture(gl.TEXTURE_2D,assets.mageTex);
      } else {
        mageMotion(renderedPlayer,time,staffAction,poseProgress);
      }

      if(punchVisual&&(punchVisual.charging||punchVisual.index===9&&punchVisual.progress<.54)){
        const ct=punchVisual.charging?.35+.65*punchVisual.power:1-punchVisual.progress/.54;
        const anchor=renderer.punchHandWorld??[player.x+Math.cos(player.rot)*.28+Math.sin(player.rot)*.23,player.y+1.08,player.z-Math.sin(player.rot)*.28+Math.cos(player.rot)*.23];
        const palette={cogumela:[.35,1,.65],mage:[.42,.8,1],nexus:[.76,.45,1],energia:[.75,1,.98]};
        const color=palette[progression.state.character]||palette.mage;
        const mesh=combat.fxMesh,rad=.075+ct*.08;
        gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE);gl.depthMask(false);
        renderer.draw(mesh,mat(...anchor,time*2,rad,rad,rad),{tint:color,tintAmt:1,glow:1.35,alpha:.82});
        renderer.draw(mesh,mat(...anchor,-time*3,rad*1.65,rad*1.65,rad*1.65),{tint:color,tintAmt:1,glow:1.1,alpha:.23});
        for(let i=0;i<7;i++){const q=time*(3+i*.18)+i*TAU/7,r=rad*(1.7+.22*Math.sin(time*8+i));renderer.draw(mesh,mat(anchor[0]+Math.cos(q)*r,anchor[1]+Math.sin(q*1.31)*r*.8,anchor[2]+Math.sin(q)*r,q,.021+.012*ct),{tint:color,tintAmt:1,glow:1.3,alpha:.7});}
        gl.depthMask(true);gl.disable(gl.BLEND);
      }

      // Visible Enemies Only (Frustum & Distance Culled — huge FPS win!)
      for (const e of visibleEnemies) {
        const meshKey=isSandColossus(e)?'colosso':e.meshKey;
        if(!e.farmGolem&&e.kind!=='slime')assets.ensureTripo?.(meshKey);
        const rig=assets[meshKey]||assets.errante;
        const pose=e.gravityLift>0?{...e,hopY:(e.hopY||0)+e.gravityLift}:e;
        const dtx=doom.enemyTransform(e);
        const drawMob=(p,t)=>{
          if(e.kind==='slime'){
            if(assets.slime)drawSlime(renderer,assets.slime,p,H(p.x,p.z));
          }else drawArticulatedEnemy(renderer,rig,p,t);
        };
        if(dtx)renderer.withModelTransform(dtx,()=>{
          if(e.farmGolem&&arenaTitan)drawArenaTitan(renderer,arenaTitan,{...pose,dying:false},time);
          else drawMob({...pose,dying:false},time);
        });
        else if (e.farmGolem && arenaTitan) drawArenaTitan(renderer,arenaTitan,pose,time);
        else {
          const split=e.dying&&cutHalves.get(e);
          if(split){
            const age=clamp(time-split.born,0,.56),gap=.53*smooth(0,.42,age);
            for(const sign of [-1,1]){
              const shift=split.plane.slice(0,3).map(n=>n*sign*gap);
              shift[1]+=.09*Math.sin(age*8)-.75*age*age;
              renderer.clayHalf(split.plane,sign,shift,()=>drawMob({...pose,dying:false,moving:0,attackBlend:0,strikeBlend:0},split.born));
            }
          }else drawMob(pose,time);
        }
        if (e.dying) continue;

        if(e.biomeBoss && e.familyRecovery>0 && e.stun<=0){
          const openingR=e.radius*1.18;
          renderer.draw(world.groundRingMesh,mat(e.x,H(e.x,e.z)+.105,e.z,0,openingR,1,openingR),
            {glow:.68,tint:[.37,.95,.88],tintAmt:1,alpha:Math.min(.93,e.familyRecovery*4)});
        }
        // Dizzy golden stars orbiting stunned enemy head
        if (e.stun > 0 && !e.gravityHeld && !e.doomHeld) {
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

      titanFX.drawSolid(enemySys.titanAttacks??[],time);

      // Enemy projectiles
      for (const pr of enemySys.projectiles) {
        if (!pr.active || pr.doomStored || !isVisibleXZ(pr.x,pr.z,45,10)) continue;
        renderer.draw(
          combat.fxMesh,
          mat(pr.x, pr.y, pr.z, time * 5, pr.r, pr.r, pr.r),
          { tint: pr.color, tintAmt: 0.9, glow: 1.4 }
        );
        if(!mobileFx && fxButton.getAttribute('aria-pressed')==='true'){
          const tail=Math.min(.074,pr.life*.65);
          renderer.draw(combat.fxMesh,mat(pr.x-pr.vx*tail,pr.y,pr.z-pr.vz*tail,
            Math.atan2(pr.vx,pr.vz),pr.r*.51,pr.r*.42,pr.r+tail*7),{tint:pr.color,tintAmt:1,glow:.76});
        }
      }

      // Clay chips lift out of the etched ground and settle alongside it.
      for(const [i,mark] of groundCuts.entries()){
        if(!isVisibleXZ(mark.x,mark.z,43,5))continue;
        const {x,z,y,dx,dz,len,fromX,fromZ,born}=mark,age=Math.min(.7,Math.max(0,time-born));
        const useLink=Math.hypot(x-fromX,z-fromZ)<2.25&&len>.075;
        const sx=useLink?(x+fromX)/2:x,sz=useLink?(z+fromZ)/2:z;
        const angle=useLink?Math.atan2(z-fromZ,-(x-fromX)):Math.atan2(dz,dx)+Math.PI/2;
        renderer.draw(combat.fxMesh,mat(sx,H(sx,sz)+.012,sz,angle,len*.61+.16,.018,.083),
          {tint:[.30,.15,.11],tintAmt:1});
        if(i<groundCuts.length-28)continue;
        for(const side of [-1,1]){
          const px=x+dx*side*(.13+age*.19),pz=z+dz*side*(.13+age*.19);
          const py=H(px,pz)+.055+Math.max(0,1.7*age-2.8*age*age);
          renderer.draw(combat.fxMesh,mat(px,py,pz,angle+side*.72*age,.12,.062,.085),
            {tint:[.64,.37,.23],tintAmt:.85});
        }
      }
      // Combat VFX
      drawLineCut();
      energyKit.render(time,{vp,view,focal:projection[5],occluder:isEnergy?energyRig?.occluder:null},energyRig?.hands);
      combat.renderFX(time);
      graft.renderFX(time);
      blooms.render();
      const focus=[camX,lookY,camZ];
      const singularities=nexus.state.fields.filter(f=>f.id==='ultimate');
      const lensCount=optics.render(vp,eye,focus,singularities,time);
      if(!lensCount)nexus.renderFX(time);
      if(nexus.state.portal||nexus.state.fold||nexus.state.fields.length||nexus.state.reflected.length||nexus.state.bursts?.length){
        gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
        nexusKitFX(nexus.state,player,time);gl.disable(gl.BLEND);
      }
      trails.render(vp,eye,focus,nexus.state.fields,graft.state.garden,comicMode());
      darkBladesVFX.render(vp, darkBlades, time, eye);
      enemyVFX.render(vp, visibleEnemies, camX, camZ, eye, time, H);


      doomVisual.render(dcast,vp,projection,renderer.artMode,dcast?.seconds??0,H,doomFrameMs);
      if(meteorCue?.scene){
        meteorCue.scene.drawRing=(x,y,z,r,alpha)=>renderer.draw(world.groundRingMesh,mat(x,y,z,0,r,1,r),{tint:[1,.58,.20],tintAmt:1,alpha,glow:.70});
        abismoFX.render(meteorCue.scene,vp,projection,eye);
      }
      document.body.classList.toggle('doom-present',visibleDoom>.20);

      // Update HUD & floating 3D projections
      expeditions?.hud(player);
      npcJobs?.hud(player);
      ui.setInteractPrompt(getInteractionContext());
      ui.updateHUD(player, combat, enemySys, graft, nexus, darkBlades, climate, energyKit.state, energyStatus);
      const punchButton=$('melee'),pb=punchButton.querySelector('b'),ps=punchButton.querySelector('small');
      const charging=punchCombo.charging,percent=Math.round(punchCombo.power*100);
      punchButton.classList.toggle('punch-charging',charging);
      punchButton.style.setProperty('--punch-charge',percent+'%');
      if(pb)pb.textContent=charging?(percent>=100?'SOLTE!':'Carregando'):'SOCO';
      if(ps)ps.textContent=charging?percent+'%':punchCombo.active?PUNCHES[punchCombo.active.index].name:'Próx. '+(punchCombo.next+1)+'/9';
      punchButton.disabled=!punchAllowed();
      punchButton.setAttribute('aria-label','Soco: toque para avançar ou segure e solte para carregar');

      if(training.active()){
        $('quest-act').textContent=training.stage()==='dodge'?'TREINO 1/2 · ESQUIVA':'TREINO 2/2 · HABILIDADE';
        $('quest-obj').textContent=training.hint(progression.state.character);
      }
      ui.updateQuestRoute(player, yaw, enemySys.enemies, world.fragments, training.stage());
      ui.updateProjections(dt, vp, enemySys, targetLock.id??active.targetId);

      // FPS counter
      frames++;
      ft += actualDt;
      if (ft > 0.75) {
        $('fps').textContent = `${Math.round(frames / ft)} FPS`;
        frames = 0;
        ft = 0;
      }

      // Telemetry hook for automated QA
      const fightTitan=enemySys.enemies.find(e=>e.alive&&e.farmGolem);
      window.__game = {
        version: liteMode?'Clay Magic · V1 – Otimizada':'Clay Magic · Vale Vivo v22', optimizedNoGrass:liteMode, doomCamera:shot, bossCamera:{...filmShot}, painting, paintRegion:region, doom:doom.status, grassStats:world.grassStats,valeProps:world.propStats,forestPines:world.pineCount, cutAim,cutCd,cutReports,shake,brokenProps:world.cuttablePillars.brokenCount,fallenProps:world.cuttablePillars.fallenCount,groundScars:groundCuts.length,cutTravel:cutWave?{age:cutWave.age,depth:cutWave.depth}:null,horizonBursts:nexus.state.bursts?.length??0,renderedStaffClip:null,punchVisual:punchVisual??null,cogumelaModel:cogumela?.version??null, orbitingCount:[...nexus.state.orbiting].filter(e=>e.gravityHeld&&e.alive).length, portalRemaining:nexus.state.portal?.remaining??0, foldCaptured:nexus.state.fold?.captured.length??0,foldCd:nexus.state.cd.exile,foldPayload:nexus.state.fold?.captured.map(b=>b.kind??'bolt')??[], reflectedBolts:nexus.state.reflected.length, bushContacts:world.bushes.events,bushesMoving:world.bushes.active, titanStatus, titanVisible:!!arenaTitan&&enemySys.enemies.some(e=>e.farmGolem&&(e.alive||e.dying)),
        conjuration: reportedConjuration?.phase??null,
        conjurationSource: reportedConjuration?.source??null,
        wizardStatus,energyStatus,energyAction:energyKit.action?.id??null,energyClip:energyKit.action?.clip??null,
        energyCerco:energyKit.tracking,energyCombo:energyKit.action?.step??null,energyHits:energyKit.state.hits,energyLanceImpacts:energyKit.state.lanceHits,
        energyPhase:energyKit.state.phase,energyVisualFrames:energyKit.visualFrames,energyFieldAge:energyKit.fieldAge,energyLevel:energyKit.state.level,energyCasts:{...energyKit.state.casts},energyCd:{...energyKit.state.cd},
        region: regionAt(player.x,player.z).name, arenaXP: progression.state.arenaXp, playerLevel: progression.playerXP.level, totalXP: progression.playerXP.totalXp, playerPoints: progression.playerXP.pointsAvailable,
        expeditions:expeditions?.report()??null, expeditionJournal:expeditions?.journalOpen??false,
        npcContracts:npcJobs?.status()??null, npcContractDialog:npcJobs?.open??false,
        farmGolemAlive: enemySys.enemies.some(e=>e.farmGolem&&e.alive), mapOpen:explorer.open,
        meleeWindup:action?.unarmed&&!action.hit, meleeImpacts,punchAttempts,punchBlocked,punchNext:punchCombo.next,punchCharge:punchCombo.power,punchQueued:!!punchCombo.pending,bossOpenings:enemySys.enemies.filter(e=>e.isBoss&&e.alive&&e.meleeOpening).map(e=>({id:e.id,name:e.name,...bossOpeningView(e)})), importedStaff:false, visualCombo:player.visualCombo, training:training.stage(), practiceHP:enemySys.enemies.find(e=>e.kind==='training'&&e.alive)?.hp??null,
        titanArena:fightTitan?{x:fightTitan.x,z:fightTitan.z,hp:fightTitan.hp,engaged:!!fightTitan.titanEngaged,returning:!!fightTitan.titanReturning}:null,
        titanAttacks:(enemySys.titanAttacks??[]).map(a=>({kind:a.kind,phase:a.phase,x:a.x,z:a.z,locked:!!a.locked,projectile:!!a.projectile,rockState:a.boulderStopped??null,cue:a.kind==='titan-boulder'?(a.phase!=='windup'?a.phase:a.progress<.36?'reach':a.progress<.46?'grip':a.progress<.80?'lift':'throw'):a.phase,origin:a.launch??null})),
        duels:enemySys.enemies.filter(e=>e.biomeBoss&&e.bossCombat).map(e=>({boss:e.name,move:e.combatMove,phase:e.combatPhase,step:e.comboStep})),
        danger:enemySys.telegraphs.map(t=>[t.x,t.z,t.r,t.t,t.duration,!!t.training]),
        pivotAge:player.pivot?.age??null, pivotSupport:player.pivot?.side??null, facing:player.rot,
        gravityLenses:lensCount, gravityPixels:optics.copiedPixels,
        abismo:meteorCue?.scene?.report()??null, nexusFields:nexus.state.fields.map(f=>[f.id,Number(f.t.toFixed(2))]),
        gardenBlooms:blooms.count,gardenCaptures:blooms.groups,
        spellVfxVertices: trails.vertices,
        directionalRun:player.rpgGait?.key==="run"?{...player.rpgGait}:null,
        gait: player.gaitAir ? 'air' : player.land>0 ? 'landing' : player.moving<.08 ? 'idle' : player.gaitRun>.5 ? 'run' : 'walk',
        phase: player.phase, importedGaitPhase: player.importedGaitPhase, preview: null, nexusLOD:original.lodReady, originalNexus: original.ready&&!mobileNexus, optimizedNexus: original.ready&&mobileNexus, nexusStatus:nativeState, heroModelVersions:{mage:assets.wizard?.version??'anterior',energia:energyRig?.version??null,nexus:nexusNew?.version??(original.ready?'anterior':null)}, density:nexus.state.density,
        character: progression.state.character,
        impulse: graft.state.energy,
        reboteCharges: graft.state.reboteCharges,
        fungusActive: !!graft.state.repasse,
        fungalAllies: enemySys.enemies.filter(e=>e.alive&&e.allyTime>0).length,
        garden: graft.state.garden?.remaining || 0,
        meleeCD: waitFor('melee'),
        targetHP: enemySys.enemies.find(e => e.id === active.targetId)?.hp ?? null,
        x: Number(player.x.toFixed(2)),
        y: Number(player.y.toFixed(2)),
        z: Number(player.z.toFixed(2)),
        hp: player.hp,
        maxHp: derived.maxHp,
        coins: progression.state.coins,
        fragments: progression.fragmentCount(),
        act: progression.state.quest.act,
        enemiesAlive: enemySys.enemies.filter((e) => e.alive).length,
        slimesAlive:enemySys.enemies.filter(e=>e.kind==='slime'&&e.alive).length,
        bossAlive: enemySys.enemies.some((e) => e.isBoss && e.alive),
        castCount: active.castCount,
        graphicsQuality:renderer.qualityPreset,
        targetLockId:targetLock.id,
        dodge:{active:evade.active,protected:evade.protected,stamina:evade.stamina,ready:evade.ready},
        dashCharges: combat.state.dashCharges,
        worldVertices: world.vertexCount,
        modalOpen: ui.isModalOpen,
      };

      const loading = $('loading');
      if (loading) {
        loading.remove();
        // Prioritize the active hero, then stream scenery and enemies without overlapping
        // every large decoder and GPU allocation on the first frame.
        const schedule=task=>setTimeout(task,200);
        schedule(async()=>{
          if(graphicsLost)return;
          await world.streamProps().catch(error=>console.warn('Cenário:',error));
          if(graphicsLost)return;
          await assets.streamSecondary().catch(error=>console.warn('Inimigos secundários:',error));
          if(!graphicsLost)await assets.streamBiomes().catch(error=>console.warn('Inimigos:',error));
        });
        if(window.requestIdleCallback)requestIdleCallback(()=>{if(!graphicsLost)doomVisual.warm();},{timeout:5000});
        if(!arenaPreview&&!duelArea)ui.notice('Abra o Grimório para ver inventário, equipamento e feitiços.', 3600);
      }

      requestAnimationFrame(safeFrame);
    }

    // Finish the active skin before the first expensive forest frame.
    setStage('Preparando personagem e animações…');
    const wizardReady=streamWizard();
    if(usingCogumela())await prepareCogumela();
    else if(usingEnergy())await prepareEnergy();
    await wizardReady;
    if(graphicsLost)return;
    setStage('Desenhando a primeira cena 3D…');
    requestAnimationFrame(safeFrame);
  } catch (err) {
    const el = $('loading');
    if (el) {
      el.dataset.failed='1';
      el.innerHTML = `
        <h1>Não foi possível iniciar</h1>
        <p></p>
        <button type="button" id="retry-boot">Tentar novamente</button>
        <button type="button" id="offline-book">Abrir Grimório sem 3D</button>
        <a style="color:#ffdb8e;margin-top:.9rem" href="./atlas/">Ver o mapa sem 3D</a>
      `;
      el.querySelector("p").textContent=String(err.message||err);
      $('retry-boot').onclick=()=>location.reload();
      let offlineUI;
      $('offline-book').onclick=()=>{
        const bookUI=offlineUI??=createUI(createProgression(),{});
        $('altar-reset-save').hidden=true;
        $('characters').disabled=true;
        $('hud-characters').disabled=true;
        $('hud-vale-vfx').disabled=true;
        $('open-explorer-map').disabled=true;
        $('book-game-settings').hidden=true;
        el.hidden=true;
        const modal=$('altar-modal');
        const close=()=>{
          bookUI.closeModals();el.hidden=false;$('offline-book').focus();
        };
        $('altar-close').onclick=close;
        modal.onkeydown=e=>{if(e.key==='Escape'){e.preventDefault();close()}};
        bookUI.openAltar();
      };
    }
    console.error(err);
  }
}

boot();
