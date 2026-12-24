import {bossOpeningView} from './boss-opening-v6.mjs?v=22';
import { PLAYER_STATS } from './player-xp.js?v=034';
import { projectToScreen } from './math.js';
import { LINE_CUT_PRICE, DARK_BLADES_PRICE } from './progression.js?v=vale-vivo3';
import { FRAGMENT_DEFS, H } from './world.js?v=vale-vivo3';
import { getElderDialogue, getQuestStatus } from './story.js?v=vale-vivo3';
import { createActionBar, HEROES, KEY_MAP } from './characters.js?v=22';
import { CUSTOM_SKILLS } from './dark-blades.js?v=vale-vivo3';
import { sfx } from './audio.js';
import { questBearing, selectQuestTarget } from './quest-navigation.js?v=vale-vivo3';

export function altarDashCooldown(hero, stats) {
  const base = HEROES[hero].skills.dash.cooldown;
  if (hero === 'nexus') return base * stats.cdMult * (stats.dodgeCooldownMult ?? 1);
  if (hero === 'cogumela') return base * stats.cdMult * (stats.dodgeCooldownMult ?? 1) / stats.moveSpeedMult;
  return stats.dashRechargeTime;
}

export function golemShellBadge(hero, shellActive, timer = 0) {
  if (!shellActive) return `CASCA QUEBRADA! (+40% dano · ${Math.max(0,timer).toFixed(1)}s)`;
  if (hero === 'nexus') return 'CASCA DURA · Não quebra com Nexus. Desgaste com Abismo e Horizonte.';
  if (hero === 'energia') return 'CASCA DURA · Use Rajadas Arcanas no nível 3 ou acima';
  if (hero === 'cogumela') return 'CASCA DURA · Capture o Golem no Jardim e libere a força';
  return 'CASCA DURA · Use Exílio nos pilares ou Colapso';
}

export function createUI(progression, callbacks) {
  const $ = (id) => document.getElementById(id);

  const floatingTexts = [];
  const floatingLayer = $('floating-layer');
  const enemyBarsLayer = $('enemy-bars');
  const bossOpeningEls=new Map();
  const updateActions = createActionBar();
  let noticeTimer = null;
  let activeModal = null; // 'altar' | 'elder' | null
  let currentDialogue = null;
  let dialoguePage = 0;
  let routeQuestKind = null, previousFragment = null;
  const route=document.createElement('div');
  route.className='quest-route';
  route.hidden=true;
  route.innerHTML='<span class="quest-route-arrow" aria-hidden="true">↑</span><span class="quest-route-label"></span>';
  const routeLabel=route.querySelector('.quest-route-label');
  $('quest-body')?.appendChild(route) || $('quest-tracker')?.appendChild(route);

  // Hide/Show Missions toggle (button + persisted in localStorage)
  const QUEST_HIDE_KEY = 'clay_magic_hide_missions';
  let missionsHidden = false;
  try { missionsHidden = localStorage.getItem(QUEST_HIDE_KEY) === '1'; } catch {}
  function syncMissionsVisibility() {
    const tracker = $('quest-tracker');
    const hideBtn = $('btn-hide-missions');
    if (tracker) tracker.classList.toggle('missions-hidden', missionsHidden);
    if (hideBtn) {
      hideBtn.setAttribute('aria-pressed', String(missionsHidden));
      hideBtn.textContent = missionsHidden ? 'Mostrar missões no HUD' : 'Ocultar missões no HUD';
    }
  }
  function toggleMissions() {
    missionsHidden = !missionsHidden;
    try { localStorage.setItem(QUEST_HIDE_KEY, missionsHidden ? '1' : '0'); } catch {}
    syncMissionsVisibility();
    sfx.click?.();
  }
  const hideMissionBtn = $('btn-hide-missions');
  if (hideMissionBtn) hideMissionBtn.onclick = toggleMissions;
  syncMissionsVisibility();

  function updateQuestRoute(player,yaw,enemies,fragments,trainingStage) {
    if(activeModal||progression.state.quest.bossDefeated){
      route.hidden=true;
      return;
    }
    const target=selectQuestTarget({kind:routeQuestKind,trainingStage,player,enemies,fragments,
      collected:progression.state.fragments,previousFragment});
    previousFragment=target?.fragmentId??null;
    const bearing=questBearing(player,target,yaw);
    route.hidden=!bearing;
    if(!bearing)return;
    if(routeLabel.textContent!==bearing.label)routeLabel.textContent=bearing.label;
    if(routeLabel.getAttribute('aria-label')!==bearing.ariaLabel)routeLabel.setAttribute('aria-label',bearing.ariaLabel);
    const degrees=Math.round(bearing.bearing)+'deg';
    if(route.style.getPropertyValue('--quest-bearing')!==degrees)route.style.setProperty('--quest-bearing',degrees);
  }

  function notice(text, duration = 3100) {
    const el = $('center');
    el.textContent = text;
    el.classList.add('show');
    clearTimeout(noticeTimer);
    noticeTimer = setTimeout(() => el.classList.remove('show'), duration);
  }

  function spawnFloatingText(wx, wy, wz, text, color = '#fff0b3') {
    const el = document.createElement('div');
    el.className = 'float-dmg';
    el.textContent = text;
    el.style.color = color;
    floatingLayer.appendChild(el);
    floatingTexts.push({ wx, wy, wz, t: 0, life: 1.05, el });
  }

  function flashSkill(id) {
    const btn = $(id);
    if (!btn) return;
    btn.classList.add('flash');
    clearTimeout(btn._flashTimer);
    btn._flashTimer = setTimeout(() => btn.classList.remove('flash'), 170);
  }

  function updateHUD(player, combat, enemySys, graft, nexus, darkBlades = null, climate = null, energy = null, energyStatus = 'idle') {
    const derived = progression.getDerivedStats();
    const xp = progression.playerXP;
    const levelBar = $('player-xp-bar');
    if (xp && levelBar && levelBar.dataset.total !== String(xp.totalXp)) {
      levelBar.dataset.total = String(xp.totalXp);
      $('player-xp-label').textContent = `Nv. ${xp.level} · ${xp.xpIntoLevel}/${xp.xpForNextLevel} XP`;
      const lvlBadge = $('hero-level-badge');
      if (lvlBadge) lvlBadge.textContent = `Nv. ${xp.level}`;
      $('player-xp-progress').max = Math.max(1,xp.xpForNextLevel);
      $('player-xp-progress').value = xp.xpIntoLevel;
    }
    const hpPct = Math.max(0, Math.min(100, (player.hp / derived.maxHp) * 100));
    $('player-hp-text').textContent = `${Math.ceil(player.hp)} / ${derived.maxHp} PV`;
    $('player-hp-fill').style.width = `${hpPct}%`;
    const hpTrail = $('player-hp-trail');
    if (hpTrail) hpTrail.style.width = `${hpPct}%`;
    const hpBar = $('player-hp-bar');
    if (hpBar) {
      hpBar.classList.toggle('hp-low', hpPct <= 26);
      hpBar.classList.toggle('hp-mid', hpPct > 26 && hpPct <= 55);
    }
    $('count').textContent = `${progression.fragmentCount()} / ${FRAGMENT_DEFS.length}`;
    $('coin-count').textContent = String(progression.state.coins);

    const q = getQuestStatus(progression);
    routeQuestKind = q.targetKind;
    $('quest-act').textContent = missionsHidden ? 'MISSÕES OCULTAS' : q.actLabel;
    $('quest-obj').textContent = q.objective;

    updateActions(
      progression.state.character,
      combat.state,
      graft.state,
      nexus.state,
      derived,
      progression.state.modifiersEquipped,
      activeModal !== null,
      progression.state.equippedSkills,
      darkBlades?.state,energy,energyStatus
    );

    // Boss bar
    const boss =
      enemySys.enemies.find(e=>e.farmGolem&&e.alive&&(e.titanEngaged||e.titanReturning)) ||
      enemySys.enemies.find(e=>e.biomeBoss&&e.alive&&Math.hypot(e.x-player.x,e.z-player.z)<22) ||
      enemySys.enemies.find(e=>e.isBoss&&e.alive&&!e.farmGolem&&!e.biomeBoss);
    const bossPanel = $('boss-panel');
    if (boss) {
      bossPanel.classList.remove('hidden');
      const bpct = Math.max(0, Math.min(100, (boss.hp / boss.maxHp) * 100));
      $('boss-hp-fill').style.width = `${bpct}%`;
      const bossTrail = $('boss-hp-trail');
      if (bossTrail) bossTrail.style.width = `${bpct}%`;
      bossPanel.classList.toggle('boss-enraged', !!(boss.biomeBoss && bpct <= 50));
      $('boss-hp-text').textContent = `${Math.ceil(boss.hp)} / ${boss.maxHp} PV`;
      const badge = $('boss-shell-badge');
      const title=$('boss-name');
      if(title){
        const name=boss.farmGolem
          ?'TITÃ PRIMORDIAL · GUARDIÃO DA ARENA'
          :boss.biomeBoss
          ?`${boss.name.toUpperCase()} · ${boss.zone?.name?.toUpperCase() || 'CHEFE DE BIOMA'}`
          :'GOLEM DE TERRACOTA · GUARDIÃO CORROMPIDO';
        if(title.textContent!==name)title.textContent=name;
      }
      const tells={'titan-boulder':'PEDRA ARRANCADA','titan-sweep':'VARRIDA DE BARRO','titan-fissure':'RACHADURA VIVA','titan-charge':'INVESTIDA DE TERRACOTA'};
      const alternate=boss.farmGolem&&((boss.titanReturning&&'VOLTANDO AO DOMÍNIO')||tells[boss.titanMove?.kind]);
      const skill=boss.bossCombat?.move.skill;
      const finalGap=boss.biomeBoss&&boss.combatPhase==='recovery'&&boss.comboStep+1===boss.comboLength;
      const tell=finalGap?'BRECHA · CONTRA-ATAQUE':skill&&boss.combatPhase!=='recovery'?skill.name.toUpperCase()+' · '+skill.hint:'';
      const opening=bossOpeningView(boss);
      const bar=$('boss-opening-hud');if(bar){bar.hidden=!opening;bar.classList.toggle('open',!!opening?.open);if(opening){$('boss-opening-label').textContent=opening.label;$('boss-opening-fill').style.width=(100*opening.fraction).toFixed(1)+'%';}}
      const label=(opening?.open?'BRECHA · ATAQUE CORPO A CORPO':'')||tell||alternate||golemShellBadge(progression.state.character,boss.shellActive,boss.shellBrokenTimer);
      if(badge.textContent!==label)badge.textContent=label;
      badge.className = boss.shellActive ? 'shell-badge hardened' : 'shell-badge broken';
    } else {
      bossPanel.classList.add('hidden');const bar=$('boss-opening-hud');if(bar)bar.hidden=true;
    }

    // Biome Climate Survival Gauge & Screen-Edge Vignette
    const climEl = $('climate-meter');
    const vigEl = $('climate-vignette');
    if (climEl && vigEl) {
      const cs = climate?.state;
      const activeClim = cs?.climate;
      if (activeClim && (cs.meter > 1 || cs.sheltered)) {
        climEl.classList.remove('hidden');
        climEl.style.setProperty('--climate-color', activeClim.color || '#6ce2ff');
        climEl.classList.toggle('danger', !!cs.takingDamage);
        climEl.classList.toggle('sheltered', !!cs.sheltered);
        const pct = Math.round(cs.meter);
        $('climate-label').textContent = cs.takingDamage
          ? `${activeClim.icon} ${activeClim.dangerLabel}`
          : `${activeClim.icon} ${activeClim.label}`;
        $('climate-pct').textContent = cs.sheltered ? 'SEGURO' : `${pct}%`;
        $('climate-fill').style.width = `${pct}%`;
        $('climate-hint').textContent = cs.sheltered
          ? `Protegido por ${cs.sheltered.label}`
          : activeClim.cureLabel;
        const [vr, vg, vb] = cs.sheltered ? [1.0, 0.78, 0.32] : activeClim.vignette || [0.35, 0.78, 1.0];
        const vigAlpha = cs.sheltered ? 0.28 : Math.max(0, (cs.meter - 25) / 75) * (cs.takingDamage ? 0.78 : 0.52);
        vigEl.style.setProperty('--climate-vignette', `rgba(${Math.round(vr * 255)},${Math.round(vg * 255)},${Math.round(vb * 255)},${vigAlpha.toFixed(2)})`);
        vigEl.style.opacity = vigAlpha > 0.02 ? '1' : '0';
      } else {
        climEl.classList.add('hidden');
        vigEl.style.opacity = '0';
      }
    }
  }

  function setInteractPrompt(prompt) {
    const btn = $('interact-btn');
    if (!prompt || activeModal) {
      btn.classList.add('hidden');
      btn.dataset.action = '';
      return;
    }
    btn.classList.remove('hidden');
    btn.dataset.action = prompt.action;
    btn.innerHTML = `<span class="key-pill">T</span> ${prompt.label}`;
  }

  // Render floating enemy bars + damage numbers
  const enemyBarEls = new Map();

  function updateProjections(dt, vp, enemySys, targetId) {
    const w = window.innerWidth;
    const h = window.innerHeight;

    // Floating damage numbers
    for (let i = floatingTexts.length - 1; i >= 0; i--) {
      const ft = floatingTexts[i];
      ft.t += dt;
      if (ft.t >= ft.life) {
        ft.el.remove();
        floatingTexts.splice(i, 1);
        continue;
      }
      const p = projectToScreen(ft.wx, ft.wy + ft.t * 1.15, ft.wz, vp, w, h);
      if (!p) {
        ft.el.style.opacity = '0';
      } else {
        ft.el.style.opacity = String(1 - ft.t / ft.life);
        ft.el.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -50%)`;
      }
    }

    // Always show the physical vulnerability meter above an engaged boss,
    // even at full HP. Separate it from normal enemy nameplates/placement.
    const bossIds=new Set();
    for(const e of enemySys.enemies){
      const view=e.alive&&e.isBoss?bossOpeningView(e):null;
      if(!view)continue;
      bossIds.add(e.id);
      let el=bossOpeningEls.get(e.id);
      if(!el){el=document.createElement('div');el.className='boss-opening-world';el.innerHTML='<div class="opening-name"></div><div class="opening-label"></div><div class="opening-track"><div class="opening-fill"></div></div>';enemyBarsLayer.appendChild(el);el._name=el.querySelector('.opening-name');el._label=el.querySelector('.opening-label');el._fill=el.querySelector('.opening-fill');bossOpeningEls.set(e.id,el);}
      const p=projectToScreen(e.x,H(e.x,e.z)+(e.gravityLift||0)+(e.hopY||0)+e.scale*1.32+.20,e.z,vp,w,h);
      if(!p||p.depth>28||p.x<56||p.x>w-56||p.y<42||p.y>h-70){el.hidden=true;continue;}
      el.hidden=false;el.classList.toggle('open',view.open);
      if(el._name.textContent!==e.name)el._name.textContent=e.name;
      if(el._label.textContent!==view.label)el._label.textContent=view.label;
      el._fill.style.width=(100*view.fraction).toFixed(1)+'%';
      el.style.transform=`translate(${p.x}px, ${p.y}px) translate(-50%, -100%)`;
    }
    for(const [id,el] of bossOpeningEls){if(!bossIds.has(id)){el.remove();bossOpeningEls.delete(id);}}

    // Prioritize the target and enemies actively telegraphing. When Nexus
    // bunches several enemies together, one compact bar wins instead of a pile.
    const narrow=w<650, cardWidth=narrow?94:114;
    const liveIds=new Set(), candidates=[];
    for(const e of enemySys.enemies){
      if(!e.alive||e.isBoss)continue;
      liveIds.add(e.id);
      const p=projectToScreen(e.x,H(e.x,e.z)+(e.gravityLift||0)+(e.kind==='slime'?(e.slimeTop??e.scale*1.317+.20):e.scale*1.18),e.z,vp,w,h);
      if(!p||p.depth>(e.kind==='slime'?31:22)||p.x<cardWidth/2||p.x>w-cardWidth/2||p.y<51||p.y>h-68)continue;
      const targeted=e.id===targetId, preparing=e.aiState==='windup'||e.aiState==='lunge';
      // Unhurt enemies away from the current fight do not need a nameplate.
      if(e.kind!=='slime'&&!targeted&&!preparing&&e.hp>=e.maxHp)continue;
      const score=(targeted?1000:0)+(preparing?500:0)-p.depth-(enemyBarEls.get(e.id)?.hidden===false?-3:0);
      candidates.push({e,p,score,targeted,preparing});
    }
    candidates.sort((a,b)=>b.score-a.score||a.e.id-b.e.id);
    const activeIds=new Set(), placed=[];
    for(const {e,p,targeted,preparing} of candidates){
      if(placed.length>=(narrow?4:7))break;
      if(placed.some(q=>Math.abs(q.x-p.x)<cardWidth&&Math.abs(q.y-p.y)<38))continue;
      placed.push(p);
      activeIds.add(e.id);
      let el=enemyBarEls.get(e.id);
      if(!el){
        el=document.createElement('div');
        el.className='enemy-bar';
        el.innerHTML='<div class="eb-name"></div><div class="eb-track"><div class="eb-fill"></div></div><div class="eb-cracks"></div>';
        el.style.width=cardWidth-2+'px';
        el._name=el.querySelector('.eb-name');
        el._fill=el.querySelector('.eb-fill');
        el._cracks=el.querySelector('.eb-cracks');
        enemyBarsLayer.appendChild(el);
        enemyBarEls.set(e.id,el);
      }
      el.hidden=false;
      el.classList.toggle('targeted',targeted);
      el.style.opacity=targeted||preparing||e.kind==='slime'?'1':'.78';
      const name=(preparing?'▲ ':'')+e.name+(e.kind==='slime'?' · '+Math.ceil(e.hp)+' PV':'');
      if(el._name.textContent!==name)el._name.textContent=name;
      const width=Math.max(0,e.hp/e.maxHp*100).toFixed(1)+'%';
      if(el._fill.style.width!==width)el._fill.style.width=width;
      const cracks=e.cracks>0?'◈'.repeat(e.cracks):'';
      if(el._cracks.textContent!==cracks)el._cracks.textContent=cracks;
      el._cracks.hidden=!cracks;
      el.style.transform=`translate(${p.x}px, ${p.y}px) translate(-50%, -100%)`;
    }
    for(const [id,el] of enemyBarEls){
      if(!liveIds.has(id)){
        el.remove();
        enemyBarEls.delete(id);
      }else if(!activeIds.has(id))el.hidden=true;
    }
  }

  const chapters = ['bag','xp','skills','bake'];
  let altarSection='bag', altarTrigger=null;
  function chooseAltarSection(section, animate=true) {
    const to=chapters.indexOf(section);
    if(to<0 || (animate && section===altarSection))return;
    altarSection=section;
    for(const name of chapters) {
      const selected=section===name;
      $('altar-tab-'+name).setAttribute('aria-pressed',String(selected));
      const spread=$('altar-pane-'+name);
      spread.hidden=!selected;
      if(selected) for(const folio of spread.querySelectorAll('.book-page'))folio.scrollTop=0;
    }
    const prev=$('book-prev'),next=$('book-next');
    // Keep keyboard focus usable on the first and last folio.
    prev.setAttribute('aria-disabled',String(to===0));
    next.setAttribute('aria-disabled',String(to===chapters.length-1));
    $('book-page-number').textContent=(to+1)+' / '+chapters.length;

  }
  for(const name of chapters) $('altar-tab-'+name).onclick=()=>chooseAltarSection(name);
  $('book-prev').onclick=()=>chooseAltarSection(chapters[chapters.indexOf(altarSection)-1]);
  $('book-next').onclick=()=>chooseAltarSection(chapters[chapters.indexOf(altarSection)+1]);
  $('book-open-spells').onclick=()=>{chooseAltarSection('skills');$('altar-tab-skills').focus({preventScroll:true})};
  function renderInventory() {
    const id=progression.state.character, hero=HEROES[id], kit=progression.getEquippedSkills();
    $('coin-count').textContent=String(progression.state.coins);
    $('count').textContent=progression.fragmentCount()+' / '+FRAGMENT_DEFS.length;
    $('book-equipped-hero').textContent=hero.name;
    $('book-equipped-class').textContent=hero.type;
    $('book-equipped-base').textContent=hero.skills.melee?.fullName ?? hero.skills.melee?.name ?? 'Vazio';
    $('book-equipped-ultimate').textContent=kit.ultimate==='mil_laminas'?'Lâminas Sombrias':(hero.skills.ultimate?.name??'Vazio');
    $('book-equipped-cut').textContent=progression.state.lineCutEquipped?'Corte Traçado':'Vazio';
    $('book-energy-level').hidden=id!=='energia';
    const entries = Object.entries(KEY_MAP).filter(([slot])=>hero.skills[slot]).map(([slot,key])=>key+' · '+(hero.skills[slot].fullName??hero.skills[slot].name));
    const found = FRAGMENT_DEFS.filter(f=>progression.state.fragments[f.id]).map(f=>f.name);
    for(const [element,rows] of [[$('book-native-spells'),entries],[$('book-quest-items'),found]]){
      element.replaceChildren(...rows.map(label=>{
        const li=document.createElement('li');li.textContent=label;return li;
      }));
    }
  }
  function renderSkillSwap() {
    const grid=$('altar-skills-grid'), hero=HEROES[progression.state.character];
    $('altar-coins').textContent=progression.state.coins;
    $('altar-skills-hint').textContent=hero.name+' mantém as magias próprias. Equipar Lâminas Sombrias troca somente o slot F desse personagem.';
    grid.replaceChildren();
    const cut=progression.state.lineCutPurchased, swords=progression.state.darkBladesPurchased;
    const cards=[
      ['Corte Traçado','G · Habilidade extra',
        'Trace uma linha para cortar objetos e acertar inimigos. Não ocupa o slot de outro feitiço.',
        cut,progression.state.lineCutEquipped,LINE_CUT_PRICE,()=>progression.toggleOrBuyLineCut()],
      ['Lâminas Sombrias','F · Suprema extra',CUSTOM_SKILLS.mil_laminas.description,
        swords,progression.getEquippedSkills().ultimate==='mil_laminas',DARK_BLADES_PRICE,()=>progression.toggleOrBuyDarkBlades()],
    ];
    for(const [name,badge,desc,bought,armed,cost,apply] of cards) {
      const card=document.createElement('article');
      card.className='forge-card'+(armed?' equipped':'');
      const head=document.createElement('h3'), tag=document.createElement('small'), detail=document.createElement('p'), b=document.createElement('button');
      head.textContent=name;tag.textContent=badge;detail.textContent=desc;
      b.type='button';b.className='fc-btn';
      b.textContent=bought?(armed?'Desequipar':'Equipar'):'Comprar · '+cost+' moedas';
      b.disabled=progression.saveProtected || (!bought&&progression.state.coins<cost);
      b.onclick=()=>{
        const result=apply();
        if(!result.ok){notice(result.reason);return;}
        sfx.upgrade();
        renderAltarModal();
        grid.children[cards.findIndex(c=>c[0]===name)]?.querySelector('button')?.focus({preventScroll:true});
      };
      card.append(head,tag,detail,b);grid.append(card);
    }
  }
  function renderXP() {
    const xp = progression.playerXP, grid = $('altar-xp-grid');
    if (!xp || !grid) return;
    $('altar-xp-points').textContent = `Nv. ${xp.level} · ${xp.pointsAvailable} pontos livres · Vale para todos os personagens.`;
    const warning = $('altar-save-warning');
    if (warning) warning.hidden = !progression.saveProtected;
    grid.replaceChildren();
    for (const [key,def] of Object.entries(PLAYER_STATS)) {
      const rank = progression.state.playerXp.stats[key];
      const card = document.createElement('div');
      card.className = 'forge-card';
      card.innerHTML = `<div class="fc-head"><span class="fc-title"></span><span class="fc-lvl"></span></div><p class="fc-desc"></p><div class="xp-btn-row"><button class="fc-btn xp-one" type="button"></button><button class="fc-btn xp-five" type="button">+5</button></div>`;
      card.querySelector('.fc-title').textContent = def.label;
      card.querySelector('.fc-lvl').textContent = `${rank}/${def.cap}`;
      card.querySelector('.fc-desc').textContent = def.description;
      const button = card.querySelector('.xp-one');
      const btnFive = card.querySelector('.xp-five');
      const maximum = rank >= def.cap;
      const percentage = n => `${key === 'vigor' ? '−' : '+'}${Math.round(n * def.increment * 1000)/10}%`;
      button.textContent = maximum ? 'Máximo' : `+1 · ${percentage(rank)} → ${percentage(rank+1)}`;
      button.disabled = maximum || !xp.pointsAvailable || progression.saveProtected;
      const bulkAmt = Math.min(5, def.cap - rank, xp.pointsAvailable);
      btnFive.textContent = `+${Math.max(1, bulkAmt)}`;
      btnFive.disabled = maximum || bulkAmt < 2 || progression.saveProtected;
      btnFive.hidden = maximum;
      button.onclick = () => {
        button.disabled = true;
        if (progression.spendPlayerPoint(key, 1)) { sfx.upgrade(); callbacks.onPlayerStatChanged?.(); }
        renderAltarModal();
        grid.querySelector('[data-stat="'+key+'"] .xp-one:not(:disabled)')?.focus({preventScroll:true});
      };
      btnFive.onclick = () => {
        btnFive.disabled = true;
        if (progression.spendPlayerPoint(key, bulkAmt)) { sfx.upgrade(); callbacks.onPlayerStatChanged?.(); }
        renderAltarModal();
      };
      card.dataset.stat = key;
      grid.appendChild(card);
    }
  }
  function renderAltarModal() {
    renderInventory();
    renderSkillSwap();
    renderXP();
    const d=progression.getDerivedStats();
    $('altar-summary').textContent='Vida máxima: '+d.maxHp+' PV · Dano de feitiço: '+Math.round(d.damageMult*100)+'%';

  }

  const grimoire=$('grimorio-v2');
  function grimoireState(){
    const attrs=Array.from($('altar-xp-grid').children, card=>({
      title:card.querySelector('.fc-title').textContent,
      rank:card.querySelector('.fc-lvl').textContent,
      disabled:card.querySelector('.xp-one').disabled
    }));
    const spells=Array.from($('altar-skills-grid').children, card=>({
      title:card.querySelector('h3').textContent,label:card.querySelector('button').textContent.trim(),
      disabled:card.querySelector('button').disabled
    }));
    const equipped=['book-equipped-base','book-equipped-ultimate','book-equipped-cut'].map(id=>$(id).textContent);
    return {attrs,spells,equipped,points:progression.playerXP.pointsAvailable,
      level:progression.playerXP.level,coins:progression.state.coins,
      fragments:progression.fragmentCount(),protected:progression.saveProtected};
  }
  const grimoireAPI={state:grimoireState,exit:()=>closeModals(),fallback(){
    grimoire.hidden=true;
    $('grimorio-original-controls').hidden=false;
    $('grimorio-v2-card').classList.add('grimorio-fallback');
  },action(type,index){
    if(activeModal!=='altar'||!Number.isInteger(index)||index<0)return null;
    renderAltarModal();
    const selector=type==='attribute'?'#altar-xp-grid .xp-one':type==='spell'?'#altar-skills-grid button':null;
    if(selector)document.querySelectorAll(selector)[index]?.click();
    return grimoireState();
  }};
  function openAltar(rest=false) {
    altarTrigger=document.activeElement;
    activeModal='altar';
    if(rest)callbacks.onHealFull?.();
    renderAltarModal();
    $('altar-modal').classList.remove('hidden');
    $('hud').inert=true;
    chooseAltarSection('bag',false);
    $('altar-modal').querySelector('.grimorio-card').scrollTop=0;
    grimoire.clayGrimoire=grimoireAPI;
    if(!grimoire.getAttribute('src'))grimoire.src='./grimorio-v2/index.html?v=book58';
    else grimoire.contentWindow?.clayBook?.open();
    $('altar-close').focus({preventScroll:true});
    sfx.talk();
  }

  // ---- ELDER DIALOGUE MODAL ----
  function renderDialogue() {
    if (!currentDialogue) return;
    $('dlg-speaker').textContent = currentDialogue.speaker;
    $('dlg-sub').textContent = currentDialogue.subtitle;
    $('dlg-text').textContent = currentDialogue.lines[dialoguePage];
    $('dlg-progress').textContent = `${dialoguePage + 1} / ${currentDialogue.lines.length}`;

    const actionsEl = $('dlg-actions');
    actionsEl.innerHTML = '';

    if (dialoguePage < currentDialogue.lines.length - 1) {
      const nextBtn = document.createElement('button');
      nextBtn.className = 'dlg-btn primary';
      nextBtn.textContent = 'Continuar ▸';
      nextBtn.onclick = () => {
        dialoguePage++;
        sfx.talk();
        renderDialogue();
      };
      actionsEl.appendChild(nextBtn);
    } else {
      for (const act of currentDialogue.actions) {
        const b = document.createElement('button');
        b.className = 'dlg-btn primary';
        b.textContent = act.label;
        b.onclick = () => {
          closeModals();
          callbacks.onDialogueAction?.(act.id);
        };
        actionsEl.appendChild(b);
      }
    }
  }

  function openElder() {
    activeModal = 'elder';
    currentDialogue = getElderDialogue(progression);
    dialoguePage = 0;
    renderDialogue();
    $('dialogue-modal').classList.remove('hidden');
    sfx.talk();
  }

  function closeModals() {
    const wasBook=activeModal==='altar';
    activeModal = null;
    $('altar-modal').classList.add('hidden');
    if(wasBook)grimoire.contentWindow?.clayBook?.reset();
    $('dialogue-modal').classList.add('hidden');
    if(wasBook)$('hud').inert=false;
    if(wasBook)(altarTrigger?.id==='btn-altar-quick'?altarTrigger:$('btn-altar-quick')).focus({preventScroll:true});
  }

  $('altar-close').onclick = closeModals;
  $('dlg-close').onclick = closeModals;
  $('altar-reset-save').onclick = () => {
    if (confirm('Reiniciar todo o progresso salvo (Fragmentos, moedas e missões)?')) {
      closeModals();
      callbacks.onResetSave?.();
    }
  };

  $('btn-audio').onclick = () => {
    const muted = sfx.toggleMute();
    $('btn-audio').innerHTML = muted ? 'Som desligado' : 'Som ligado';
  };

  return {
    get isModalOpen() {
      return activeModal !== null;
    },
    notice,
    spawnFloatingText,
    flashSkill,
    toggleMissions,
    updateHUD,
    updateQuestRoute,
    setInteractPrompt,
    updateProjections,
    openAltar,
    refreshBook:()=>{if(activeModal==='altar')renderAltarModal();},
    openElder,
    closeModals,
  };
}
