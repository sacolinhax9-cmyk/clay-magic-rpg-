import { projectToScreen } from './math.js';
import { MODIFIER_DEFS, STAT_DEFS } from './progression.js?v=029';
import { FRAGMENT_DEFS, H } from './world.js?v=029';
import { getElderDialogue, getQuestStatus } from './story.js?v=029';
import { createActionBar, HEROES } from './characters.js?v=029';
import { sfx } from './audio.js';
import { questBearing, selectQuestTarget } from './quest-navigation.js?v=029';

export function altarDashCooldown(hero, stats) {
  const base = HEROES[hero].skills.dash.cooldown;
  if (hero === 'nexus') return base * stats.cdMult;
  if (hero === 'cogumela') return base * stats.cdMult / stats.moveSpeedMult;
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
  $('quest-tracker')?.appendChild(route);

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

  function updateHUD(player, combat, enemySys, graft, nexus) {
    const derived = progression.getDerivedStats();
    const hpPct = Math.max(0, Math.min(100, (player.hp / derived.maxHp) * 100));
    $('player-hp-text').textContent = `${Math.ceil(player.hp)} / ${derived.maxHp} PV`;
    $('player-hp-fill').style.width = `${hpPct}%`;
    $('count').textContent = `${progression.fragmentCount()} / ${FRAGMENT_DEFS.length}`;
    $('clay-count').textContent = String(progression.state.rawClay);

    const q = getQuestStatus(progression);
    routeQuestKind = q.targetKind;
    $('quest-act').textContent = q.actLabel;
    $('quest-obj').textContent = q.objective;

    updateActions(progression.state.character, combat.state, graft.state, nexus.state, derived, progression.state.modifiersEquipped, activeModal !== null);

    // Boss bar
    const boss = enemySys.enemies.find(e=>e.farmGolem&&e.alive) || enemySys.enemies.find(e=>e.isBoss&&e.alive&&!e.farmGolem);
    const bossPanel = $('boss-panel');
    if (boss) {
      bossPanel.classList.remove('hidden');
      const bpct = Math.max(0, Math.min(100, (boss.hp / boss.maxHp) * 100));
      $('boss-hp-fill').style.width = `${bpct}%`;
      $('boss-hp-text').textContent = `${Math.ceil(boss.hp)} / ${boss.maxHp} PV`;
      const badge = $('boss-shell-badge');
      const label=golemShellBadge(progression.state.character,boss.shellActive,boss.shellBrokenTimer);
      if(badge.textContent!==label)badge.textContent=label;
      badge.className = boss.shellActive ? 'shell-badge hardened' : 'shell-badge broken';
    } else {
      bossPanel.classList.add('hidden');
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
      const p=projectToScreen(e.x,H(e.x,e.z)+e.scale*1.18,e.z,vp,w,h);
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
  function renderAltarModal() {
    const derived = progression.getDerivedStats();
    const hero = progression.state.character;
    const dash = HEROES[hero].skills.dash;
    const seconds = altarDashCooldown(hero, derived);
    $('altar-clay').textContent = String(progression.state.rawClay);
    $('altar-summary').textContent =
      `PV Máx: ${derived.maxHp} · Potência: ${Math.round(derived.damageMult * 100)}% · ` +
      `Velocidade: ${Math.round(derived.moveSpeedMult * 100)}% · Recarga ${dash.name}: ${seconds.toFixed(1)}s`;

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
    updateHUD,
    updateQuestRoute,
    setInteractPrompt,
    updateProjections,
    openAltar,
    openElder,
    closeModals,
  };
}
