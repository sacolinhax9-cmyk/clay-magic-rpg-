import { projectToScreen } from './math.js';
import { MODIFIER_DEFS, STAT_DEFS } from './progression.js';
import { FRAGMENT_DEFS, H } from './world.js';
import { getElderDialogue, getQuestStatus } from './story.js';
import { sfx } from './audio.js';

export function createUI(progression, callbacks) {
  const $ = (id) => document.getElementById(id);

  const floatingTexts = [];
  const floatingLayer = $('floating-layer');
  const enemyBarsLayer = $('enemy-bars');
  const spellLabels = {};
  let noticeTimer = null;
  let activeModal = null; // 'altar' | 'elder' | null
  let currentDialogue = null;
  let dialoguePage = 0;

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

  function setSkillButton(id, icon, name, cd, maxCd = 1, extra = '', disabled = false, hasMod = false) {
    const btn = $(id);
    const body = btn.querySelector('.skill-body');
    const html = `<span>${icon}</span><b>${cd > 0 ? cd.toFixed(1) + 's' : name}</b>${extra}`;
    if (spellLabels[id] !== html) {
      body.innerHTML = html;
      spellLabels[id] = html;
    }
    btn.disabled = disabled || cd > 0;
    const fill = btn.querySelector('.cd-fill');
    if (fill) {
      const pct = cd > 0 && maxCd > 0 ? Math.min(100, (cd / maxCd) * 100) : 0;
      fill.style.height = `${pct.toFixed(1)}%`;
    }
    btn.classList.toggle('has-mod', hasMod);
    const dot = btn.querySelector('.mod-dot');
    if (dot) dot.textContent = hasMod ? '⚡' : '';
  }

  function flashSkill(id) {
    const btn = $(id);
    if (!btn) return;
    btn.classList.add('flash');
    clearTimeout(btn._flashTimer);
    btn._flashTimer = setTimeout(() => btn.classList.remove('flash'), 170);
  }

  function updateHUD(player, combat, enemySys) {
    const derived = progression.getDerivedStats();
    const hpPct = Math.max(0, Math.min(100, (player.hp / derived.maxHp) * 100));
    $('player-hp-text').textContent = `${Math.ceil(player.hp)} / ${derived.maxHp} PV`;
    $('player-hp-fill').style.width = `${hpPct}%`;
    $('count').textContent = `${progression.fragmentCount()} / ${FRAGMENT_DEFS.length}`;
    $('clay-count').textContent = String(progression.state.rawClay);

    const q = getQuestStatus(progression);
    $('quest-act').textContent = q.actLabel;
    $('quest-obj').textContent = q.objective;

    // Skills with hotkey badges, cooldown fill & equipped modifier indicators
    const mods = progression.state.modifiersEquipped;
    const locked = !!combat.state.ultimate || activeModal !== null;
    setSkillButton('spell', '◈', 'RASURA', combat.state.rasuraCD, 1.35 * derived.cdMult, '', locked, mods.rasuraPerfurante);
    setSkillButton(
      'dash',
      '»',
      'AVANÇO',
      combat.state.dashRecharge,
      derived.dashRechargeTime,
      combat.state.dashRecharge ? '' : `<small>${combat.state.dashCharges}/5</small>`,
      locked || combat.state.dashLock > 0,
      mods.avancoExplosivo
    );
    setSkillButton('exile', '↗', 'EXÍLIO', combat.state.exileCD, 5.4 * derived.cdMult, '', locked, mods.exilioGravitacional);
    setSkillButton('ultimate', '✦', 'COLAPSO', combat.state.ultimateCD, 15.5 * derived.cdMult, '', locked, false);

    // Boss bar
    const boss = enemySys.enemies.find((e) => e.isBoss && e.alive);
    const bossPanel = $('boss-panel');
    if (boss) {
      bossPanel.classList.remove('hidden');
      const bpct = Math.max(0, Math.min(100, (boss.hp / boss.maxHp) * 100));
      $('boss-hp-fill').style.width = `${bpct}%`;
      $('boss-hp-text').textContent = `${Math.ceil(boss.hp)} / ${boss.maxHp} PV`;
      const badge = $('boss-shell-badge');
      if (boss.shellActive) {
        badge.textContent = 'CASCA DURA (-65% dano · Use Exílio nos pilares ou Colapso)';
        badge.className = 'shell-badge hardened';
      } else {
        badge.textContent = `CASCA QUEBRADA! (+40% dano · ${boss.shellBrokenTimer.toFixed(1)}s)`;
        badge.className = 'shell-badge broken';
      }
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

    // Floating enemy health bars (non-boss enemies)
    const activeIds = new Set();
    for (const e of enemySys.enemies) {
      if (!e.alive || e.isBoss) continue;
      const p = projectToScreen(e.x, H(e.x, e.z) + e.scale * 1.18, e.z, vp, w, h);
      if (!p || p.depth > 22) continue;
      activeIds.add(e.id);
      let el = enemyBarEls.get(e.id);
      if (!el) {
        el = document.createElement('div');
        el.className = 'enemy-bar';
        el.innerHTML = `<div class="eb-name"></div><div class="eb-track"><div class="eb-fill"></div></div><div class="eb-cracks"></div>`;
        enemyBarsLayer.appendChild(el);
        enemyBarEls.set(e.id, el);
      }
      el.classList.toggle('targeted', e.id === targetId);
      el.querySelector('.eb-name').textContent = e.name;
      el.querySelector('.eb-fill').style.width = `${Math.max(0, (e.hp / e.maxHp) * 100)}%`;
      el.querySelector('.eb-cracks').textContent = e.cracks > 0 ? '◈'.repeat(e.cracks) : '';
      el.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -100%)`;
    }

    for (const [id, el] of enemyBarEls.entries()) {
      if (!activeIds.has(id)) {
        el.remove();
        enemyBarEls.delete(id);
      }
    }
  }

  // ---- SCULPTING TABLE MODAL ("Mesa de Escultura") ----
  function renderAltarModal() {
    const derived = progression.getDerivedStats();
    $('altar-clay').textContent = String(progression.state.rawClay);
    $('altar-summary').textContent =
      `PV Máx: ${derived.maxHp} · Potência: ${Math.round(derived.damageMult * 100)}% · ` +
      `Velocidade: ${Math.round(derived.moveSpeedMult * 100)}% · Recarga Avanço: ${derived.dashRechargeTime.toFixed(1)}s`;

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
        <p class="fc-desc">${s.desc}</p>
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
      const card = document.createElement('div');
      card.className = `forge-card ${equipped ? 'equipped' : ''}`;
      card.innerHTML = `
        <div class="fc-head">
          <span class="fc-title">${m.name}</span>
          <span class="fc-skill">${m.skill}</span>
        </div>
        <p class="fc-desc">${m.desc}</p>
        <button class="fc-btn" ${!unlocked && progression.state.rawClay < m.cost ? 'disabled' : ''}>
          ${!unlocked ? `Moldar · ${m.cost} Argila` : equipped ? 'Equipado ✓ (Clique para remover)' : 'Equipar Modificador'}
        </button>
      `;
      card.querySelector('button').onclick = () => {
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
    setInteractPrompt,
    updateProjections,
    openAltar,
    openElder,
    closeModals,
  };
}
