import { PLAYER_STATS } from './player-xp.js?v=034';
import { projectToScreen } from './math.js';
import { MODIFIER_DEFS, STAT_DEFS, LINE_CUT_PRICE } from './progression.js?v=energia-corte';
import { FRAGMENT_DEFS, H } from './world.js?v=vale10';
import { getElderDialogue, getQuestStatus } from './story.js?v=vale10';
import { createActionBar, HEROES } from './characters.js?v=energia-corte';
import { CUSTOM_SKILLS, SKILL_SLOTS } from './dark-blades.js?v=vale10';
import { sfx } from './audio.js';
import { questBearing, selectQuestTarget } from './quest-navigation.js?v=vale10';

export function altarDashCooldown(hero, stats) {
  const base = HEROES[hero].skills.dash.cooldown;
  if (hero === 'nexus') return base * stats.cdMult * (stats.dodgeCooldownMult ?? 1);
  if (hero === 'cogumela') return base * stats.cdMult * (stats.dodgeCooldownMult ?? 1) / stats.moveSpeedMult;
  return stats.dashRechargeTime;
}

export function altarModifierControl(hero, unlocked, equipped, cost, clay) {
  if (hero !== 'mage') return { disabled: true, label: 'Disponível apenas para o Mago' };
  return {
    disabled: !unlocked && clay < cost,
    label: !unlocked ? `Moldar · ${cost} Argila` : equipped ? 'Equipado ✓ (Remover)' : 'Equipar Modificador',
  };
}

export function altarStatDescription(stat, hero) {
  if (stat.key === 'potencia') return 'Aumenta o dano base em 18% por nível, com qualquer personagem.';
  if (stat.key !== 'maleabilidade') return stat.desc;
  if (hero === 'nexus') return 'Aumenta a velocidade de movimento. Não reduz a recarga de Órbita.';
  return `Aumenta a velocidade de movimento e acelera a recarga de ${HEROES[hero].skills.dash.name}.`;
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
      hideBtn.textContent = missionsHidden ? 'Mostrar' : 'Ocultar';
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
    $('clay-count').textContent = String(progression.state.rawClay);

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
      const label=alternate||golemShellBadge(progression.state.character,boss.shellActive,boss.shellBrokenTimer);
      if(badge.textContent!==label)badge.textContent=label;
      badge.className = boss.shellActive ? 'shell-badge hardened' : 'shell-badge broken';
    } else {
      bossPanel.classList.add('hidden');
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

    // Prioritize the target and enemies actively telegraphing. When Nexus
    // bunches several enemies together, one compact bar wins instead of a pile.
    const narrow=w<650, cardWidth=narrow?94:114;
    const liveIds=new Set(), candidates=[];
    for(const e of enemySys.enemies){
      if(!e.alive||e.isBoss)continue;
      liveIds.add(e.id);
      const p=projectToScreen(e.x,H(e.x,e.z)+(e.gravityLift||0)+e.scale*1.18,e.z,vp,w,h);
      if(!p||p.depth>22||p.x<cardWidth/2||p.x>w-cardWidth/2||p.y<51||p.y>h-68)continue;
      const targeted=e.id===targetId, preparing=e.aiState==='windup'||e.aiState==='lunge';
      // Unhurt enemies away from the current fight do not need a nameplate.
      if(!targeted&&!preparing&&e.hp>=e.maxHp)continue;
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
      el.style.opacity=targeted||preparing?'1':'.78';
      const name=preparing?'▲ '+e.name:e.name;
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

  // ---- SCULPTING TABLE MODAL ("Mesa de Escultura") ----
  let altarSection = 'bake';
  function chooseAltarSection(section) {
    altarSection = section;
    for (const name of ['bake','skills','xp']) {
      const selected = section === name;
      const tab = $('altar-tab-'+name), panel = $('altar-pane-'+name);
      if (tab && panel) { tab.setAttribute('aria-pressed',String(selected)); panel.hidden = !selected; }
    }
  }
  $('altar-tab-bake')?.addEventListener('click',() => chooseAltarSection('bake'));
  $('altar-tab-skills')?.addEventListener('click',() => chooseAltarSection('skills'));
  $('altar-tab-xp')?.addEventListener('click',() => chooseAltarSection('xp'));

  function renderSkillSwap() {
    const grid = $('altar-skills-grid');
    if (!grid) return;
    const hero = progression.state.character;
    const heroInfo = HEROES[hero];
    const equipped = progression.getEquippedSkills
      ? progression.getEquippedSkills(hero)
      : (progression.state.equippedSkills?.[hero] || { ultimate: 'default' });
    const hint = $('altar-skills-hint');
    if (hint) {
      hint.textContent = `Personagem atual: ${heroInfo.name} · Cada personagem mantém seu próprio kit; habilidades extras abaixo são equipadas individualmente só em ${heroInfo.name}.`;
    }
    grid.replaceChildren();
    const cut = document.createElement('div');
    const bought = progression.state.lineCutPurchased;
    const armed = progression.state.lineCutEquipped;
    cut.className = `forge-card ${armed ? 'equipped' : ''}`;
    cut.innerHTML = '<div class="fc-head"><span class="fc-title">Corte Traçado</span><span class="fc-skill">G · Habilidade extra</span></div><p class="fc-desc">Trace uma linha na tela para cortar o cenário e atingir inimigos. Chefes recebem dano sem se partir. Não ocupa slot de magia.</p><button type="button" class="fc-btn"></button>';
    const cutButton = cut.querySelector('button');
    cutButton.textContent = bought ? (armed ? 'Equipado ✓ (Remover)' : 'Equipar Corte Traçado') : `Comprar · ${LINE_CUT_PRICE} Argila Bruta`;
    cutButton.disabled = progression.saveProtected || (!bought && progression.state.rawClay < LINE_CUT_PRICE);
    cutButton.onclick = () => {
      const result = progression.toggleOrBuyLineCut();
      if (!result.ok) { notice(result.reason); return; }
      sfx.upgrade();
      notice(result.equipped ? 'Corte Traçado equipado · botão Corte ou tecla G' : 'Corte Traçado removido');
      renderAltarModal();
    };
    grid.appendChild(cut);


    for (const slotDef of SKILL_SLOTS) {
      const currentId = equipped[slotDef.slot] || 'default';
      const defaultSkill = heroInfo.skills[slotDef.slot];
      const options = [
        {
          id: 'default',
          name: defaultSkill?.fullName || defaultSkill?.name || 'Sem suprema equipada',
          desc: defaultSkill?.description || 'Mantenha somente os poderes próprios da maga.',
          badge: `${slotDef.key} · Padrão de ${heroInfo.name}`,
        },
        ...Object.values(CUSTOM_SKILLS)
          .filter((s) => s.slot === slotDef.slot && (!Array.isArray(s.heroes) || s.heroes.includes(hero)))
          .map((s) => ({
            id: s.id,
            name: s.fullName || s.name,
            desc: s.description,
            badge: `${slotDef.key} · ${s.category || 'Habilidade Extra'}`,
          })),
      ];

      for (const opt of options) {
        const active = currentId === opt.id;
        const card = document.createElement('div');
        card.className = `forge-card ${active ? 'equipped' : ''} ${opt.id === 'mil_laminas' ? 'dark-skill-card' : ''}`;
        card.innerHTML = `
          <div class="fc-head">
            <span class="fc-title">${opt.name}</span>
            <span class="fc-skill">${opt.badge}</span>
          </div>
          <p class="fc-desc">${opt.desc}</p>
          <button class="fc-btn" type="button" ${active ? 'disabled' : ''}>
            ${active ? `Equipada em ${heroInfo.name} (${slotDef.key}) ✓` : `Equipar em ${heroInfo.name} (${slotDef.key})`}
          </button>
        `;
        card.querySelector('button').onclick = () => {
          const res = progression.equipSkill(slotDef.slot, opt.id, hero);
          if (res.ok) {
            sfx.upgrade();
            notice(`${opt.name} equipada no slot ${slotDef.key} de ${heroInfo.name}!`);
            renderAltarModal();
          }
        };
        grid.appendChild(card);
      }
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
    chooseAltarSection(altarSection);
    renderSkillSwap();
    renderXP();
    const derived = progression.getDerivedStats();
    const hero = progression.state.character;
    const dash = HEROES[hero].skills.dash;
    const seconds = altarDashCooldown(hero, derived);
    $('altar-clay').textContent = String(progression.state.rawClay);
    $('altar-summary').textContent =
      `PV Máx: ${derived.maxHp} · Potência: ${Math.round(derived.damageMult * 100)}% · ` +
      `Velocidade: ${Math.round(derived.moveSpeedMult * 100)}%`+(dash?` · Recarga ${dash.name}: ${seconds.toFixed(1)}s`:'');

    const statsGrid = $('altar-stats');
    statsGrid.innerHTML = '';
    for (const s of STAT_DEFS) {
      const lvl = progression.state.stats[s.key];
      const max = s.costs.length;
      const cost = lvl < max ? s.costs[lvl] : null;
      const card = document.createElement('div');
      card.className = 'forge-card';
      card.innerHTML = `
        <div class="fc-head">
          <span class="fc-title">${s.icon} ${s.name}</span>
          <span class="fc-lvl">Nv. ${lvl}/${max}</span>
        </div>
        <p class="fc-desc">${altarStatDescription(s, hero)}</p>
        <button class="fc-btn" ${cost === null || progression.state.rawClay < cost ? 'disabled' : ''}>
          ${cost === null ? 'Cozimento Máximo' : `Evoluir · ${cost} Argila`}
        </button>
      `;
      card.querySelector('button').onclick = () => {
        const res = progression.upgradeStat(s.key);
        if (res.ok) {
          sfx.upgrade();
          callbacks.onStatsChanged?.();
          notice(`${s.name} evoluída para Nv. ${res.level}!`);
          renderAltarModal();
        }
      };
      statsGrid.appendChild(card);
    }

    const modsGrid = $('altar-mods');
    modsGrid.innerHTML = '';
    for (const m of MODIFIER_DEFS) {
      const unlocked = progression.state.modifiersUnlocked[m.key];
      const equipped = progression.state.modifiersEquipped[m.key];
      const control = altarModifierControl(hero, unlocked, equipped, m.cost, progression.state.rawClay);
      const card = document.createElement('div');
      card.className = `forge-card ${hero === 'mage' && equipped ? 'equipped' : ''}`;
      card.innerHTML = `
        <div class="fc-head">
          <span class="fc-title">${m.name}</span>
          <span class="fc-skill">${m.skill} · Só Mago</span>
        </div>
        <p class="fc-desc">${m.desc}</p>
        <button class="fc-btn" ${control.disabled ? 'disabled' : ''}>${control.label}</button>
      `;
      card.querySelector('button').onclick = () => {
        if (progression.state.character !== 'mage') return;
        const res = progression.toggleOrBuyModifier(m.key);
        if (res.ok) {
          sfx.upgrade();
          notice(
            res.action === 'unlocked'
              ? `${m.name} moldado e equipado!`
              : res.equipped
              ? `${m.name} equipado!`
              : `${m.name} removido.`
          );
          renderAltarModal();
        }
      };
      modsGrid.appendChild(card);
    }

    // Fragment bonus list
    const fragsEl = $('altar-frags');
    fragsEl.innerHTML = FRAGMENT_DEFS.map((f) => {
      const got = progression.state.fragments[f.id];
      return `<span class="frag-chip ${got ? 'got' : ''}">${got ? '✦' : '○'} ${f.name} (${f.bonusLabel})</span>`;
    }).join('');
  }

  function openAltar() {
    activeModal = 'altar';
    callbacks.onHealFull?.();
    renderAltarModal();
    $('altar-modal').classList.remove('hidden');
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
    activeModal = null;
    $('altar-modal').classList.add('hidden');
    $('dialogue-modal').classList.add('hidden');
  }

  $('altar-close').onclick = closeModals;
  $('dlg-close').onclick = closeModals;
  $('altar-reset-save').onclick = () => {
    if (confirm('Reiniciar todo o progresso salvo (Fragmentos, Argila e Missões)?')) {
      closeModals();
      callbacks.onResetSave?.();
    }
  };

  $('btn-audio').onclick = () => {
    const muted = sfx.toggleMute();
    $('btn-audio').innerHTML = muted ? 'Som ✕ <kbd>V</kbd>' : 'Som ♪ <kbd>V</kbd>';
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
    openElder,
    closeModals,
  };
}
