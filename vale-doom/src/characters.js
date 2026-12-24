import { NEXUS_SKILLS } from './nexus.js?v=22';
import { COGUMELA_SKILLS } from './enxerto.js?v=22';
import { getCustomSkillForSlot, getHeroEquippedSkills } from './dark-blades.js?v=vale-vivo3';

import {ENERGY_SKILLS} from './energia-kit.js?v=22';
export const KEY_MAP = { melee: 'J', spell: 'Q', dash: 'E', exile: 'R', ultimate: 'F' };


export const HEROES = {
  energia:{
    name:'Maga de Energia',type:'Selos Arcanos',
    bio:'Conjure selos mágicos de energia ou encadeie nove golpes de mãos livres em combate próximo.',
    skills:ENERGY_SKILLS,
  },
  nexus: {
    name: 'Nexus', type: 'Mago da singularidade',
    bio: 'Controle a distância com gravidade. A densidade cheia fortalece a próxima magia.',
    skills: NEXUS_SKILLS,
  },
  mage: {
    name: 'Mago',
    type: 'Magia espacial',
    bio: 'Aproxime o alvo com Rasura. Use socos para abrir rachaduras e detone as marcas com Colapso.',
    skills: {
      melee: { name: 'Soco', fullName: 'Combo de mãos livres', description: 'Toque para avançar os nove golpes. Segure e solte para carregar. O terceiro acerto abre uma rachadura.' },
      spell: { name: 'Rasura', description: 'Corta a distância até o alvo e deixa uma marca de Rachadura.' },
      dash: { name: 'Avanço', description: 'Atravesse inimigos para acelerar a recarga das magias. Tem cinco cargas.' },
      exile: { name: 'Exílio', description: 'Arremessa o alvo. Impactos contra obstáculos quebram a casca do Golem.' },
      ultimate: { name: 'Colapso', description: 'Detona marcas em área e rompe a casca do Golem.' },
    },
  },
  cogumela: {
    name: 'Cogumela',
    type: 'Enxerto de movimento',
    bio: 'Roube impulso com Enxerto para avançar com Rebote. Lance o fungo do Repasse para virar inimigos contra o próprio grupo.',
    skills: COGUMELA_SKILLS,
  },
};

// Os mesmos glifos identificam as ações na seleção e durante a partida.
const glyphs = {
  energia:{
    melee:'M4 27 23 8m-3-3 9-2-2 9-4-4M8 19l5 5M4 12l4-4m10 15 4-4',
    spell:'M4 7q12-8 24 0-12 8-24 0Zm10 9 2 13m0-13 4 11M8 26l4-5m9 7 4-2',
    dash:'M4 7l8 9-8 9m11-18 8 9-8 9m9-13h4m-4 9h5',
    exile:'M5 4q6 12 0 24m22-24q-6 12 0 24M9 14h13m-13 4h13M13 9h6m-6 14h6',
    ultimate:'M16 3v26M5 16h22',
  },
  mage: {
    melee: 'M5 26 20 11m-2-3 5-5 6 2-1 6-5 4-5-7ZM4 13Q3 3 14 5M17 28Q27 29 28 17',
    spell: 'M7 27 21 4l-2 10 7-5-16 20 3-10ZM4 6v6M1 9h6m19 10v8m-4-4h8',
    dash: 'M10 6l8 10-8 10M19 6l8 10-8 10M2 12h6m-8 5h10M3 22h4',
    exile: 'M6 26 26 6M14 6h12v12M4 7l6 7m8 8 7 6M2 17l3 3m8 7 3 3',
    ultimate: 'M16 1l4 11 11 4-11 4-4 11-4-11-11-4 11-4ZM5 5l3 3m16 16 3 3M27 5l-3 3M8 24l-3 3',
  },
  cogumela: {
    melee: 'M3 11q15-14 26 1l-8 3-8 1-10-5Zm10 5L9 25q6 6 14 0l-3-9M3 19l4 3m22-3-4 3M12 10h1m6-2h1',
    spell: 'M16 28V10m0 12Q4 22 4 11q8 0 12 11Zm0-4Q19 7 29 8q-1 11-13 10ZM14 6a2 2 0 1 1 4 0 2 2 0 0 1-4 0',
    dash: 'M4 22h21Q16 8 4 22Zm7 1-1 5h9l-1-5M15 12 24 3m-9 0h9v9M4 7l4 5',
    exile: 'M3 16h25m-9-9 9 9-9 9M4 7l9 9-9 9M1 11h2M1 21h2',
    ultimate: 'M16 28Q5 28 2 16q9 0 14 12Zm0 0q12 0 14-12-9 0-14 12Zm-6-12q0-6 6-13 6 7 6 13M16 13v15M4 6v5M2 9h4m21-5v5m-2-2h4',
  },
};

function glyph(hero, id) {
  if(id==='melee')return '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 15V8a3 3 0 0 1 6 0v5-8a3 3 0 0 1 6 0v8-6a3 3 0 0 1 6 0v11q0 7-7 10H11L5 21q-3-4 1-6l5 3"/></svg>';
  return `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.5"
    stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${(glyphs[hero] || glyphs.mage)[id]}"/></svg>`;
}

export function createCharacterMenu(onEquip, isAvailable = () => true) {
  const $ = id => document.getElementById(id);
  const dialog = $('roster');
  const tabs = [...dialog.querySelectorAll('[data-hero]')];
  const equip=$('equip');
  function syncAvailability(){
    const enabled=isAvailable(selected);
    equip.disabled=!enabled;
    equip.textContent=enabled ? (selected===current?'Continuar com ':'Jogar com ')+HEROES[selected].name : (selected==='energia'?'Carregando Maga de Energia…':selected==='cogumela'?'Carregando Cogumela…':'Nexus ainda indisponível');
  }
  let selected, current;
  let angle = 0;
  let motion = 'idle';
  let motionStarted = performance.now()/1000;
  function setMotion(id){ motion=id;motionStarted=performance.now()/1000;for(const b of dialog.querySelectorAll('[data-motion]'))b.setAttribute('aria-pressed',b.dataset.motion===motion); }
  for(const b of dialog.querySelectorAll('[data-motion]'))b.onclick=()=>setMotion(b.dataset.motion);
  let drag = null;

  function select(hero) {
    selected = hero;
    angle = 0;
    setMotion('idle');
    const info = HEROES[hero];
    dialog.dataset.preview = hero;
    for(const b of dialog.querySelectorAll('[data-motion]')){
      const allowed=true;
      b.hidden=!allowed;
    }
    for (const tab of tabs) tab.setAttribute('aria-pressed', tab.dataset.hero === hero);
    $('hero-class').textContent = info.type;
    $('hero-title').textContent = info.name;
    $('hero-bio').textContent = info.bio;
    $('skill-list').innerHTML = Object.entries(KEY_MAP).filter(([id])=>!!info.skills[id]).map(([id, key]) => {
      const skill = info.skills[id];
      return `<li class="skill-${id}">
          ${glyph(hero, id)}
          <div><strong>${skill.fullName || skill.name}</strong><p>${skill.description}</p></div>
          <kbd>${key}</kbd>
        </li>`;
    }).join('');
    $('skill-list').scrollTop = 0;
    syncAvailability();
  }

  const stage = $('turntable');
  stage.onpointerdown = e => {
    if (drag) return;
    stage.setPointerCapture(e.pointerId);
    drag = { id: e.pointerId, x: e.clientX };
  };
  stage.onpointermove = e => {
    if (drag?.id !== e.pointerId) return;
    angle += (e.clientX - drag.x) * 0.014;
    drag.x = e.clientX;
  };
  stage.onlostpointercapture = () => { drag = null; };
  for (const tab of tabs) tab.onclick = () => select(tab.dataset.hero);
  equip.onclick = () => { if(isAvailable(selected))onEquip(selected); };
  $('roster-close').onclick = () => onEquip(null);
  dialog.oncancel = e => {
    e.preventDefault();
    onEquip(null);
  };

  function open(hero) {
    current = hero;
    select(hero);
    document.body.classList.add('choosing');
    dialog.showModal();
    tabs.find(tab => tab.dataset.hero === hero).focus({ preventScroll: true });
  }

  function close() {
    dialog.close();
    $('characters').blur();
    document.body.classList.remove('choosing');
  }

  return {
    open, close, select, stage, syncAvailability,
    step(delta){const ids=tabs.map(b=>b.dataset.hero);select(ids[(ids.indexOf(selected)+delta+ids.length)%ids.length]);},
    get motion(){return motion;},
    get motionStarted(){return motionStarted;},
    get isOpen() { return dialog.open; },
    get preview() { return selected; },
    get angle() { return angle; },
  };
}

export function createActionBar() {
  const $ = id => document.getElementById(id);
  const buttons = Object.keys(KEY_MAP).map(id => $(id));
  const pips = [...$('impulse-pips').children];
  let previous;

  return function updateActions(hero, mage, graft, nexus, stats, mods, paused, equippedSkills = null, darkBlades = null, energy = null, energyStatus = 'idle') {
    if(hero==='energia'){
      const custom=getCustomSkillForSlot(equippedSkills,'ultimate',hero);
      const key='energia:'+String(custom?.id);
      if(previous!==key){
        previous=key;document.body.dataset.hero=hero;
        $('hero-name').textContent=HEROES.energia.name;$('impulse').classList.add('hidden');
        for(const b of buttons){
          const def=ENERGY_SKILLS[b.id]??(b.id==='ultimate'?custom:null);
          b.hidden=!def;
          b.classList.remove('cut-armed','release','recovering','has-mod');
          b.classList.toggle('custom-dark-blades',def?.id==='mil_laminas');
          b.removeAttribute('aria-pressed');
          if(!def){b.disabled=true;continue;}
          b.innerHTML=`<kbd class="hotkey">${KEY_MAP[b.id]}</kbd><div class="cd-fill"></div><div class="skill-body">${glyph('energia',b.id)}<b></b><small></small></div>`;
          b.title=def.description;b.setAttribute('aria-label',def.fullName||def.name);
        }
      }
      for(const b of buttons){
        const def=ENERGY_SKILLS[b.id]??(b.id==='ultimate'?custom:null);if(!def)continue;
        const cd=energy?.cd?.[b.id]??(b.id==='ultimate'?darkBlades?.cd??0:0);
        const name=b.querySelector('b'),detail=b.querySelector('small');
        const text=def.name;
        const sub=b.id==='spell'?'Nv. '+(energy?.level??1)+(cd>0?' · '+cd.toFixed(1)+' s':''):cd>0&&b.id!=='melee'?cd.toFixed(1)+' s':'';
        if(name.textContent!==text)name.textContent=text;
        if(detail.textContent!==sub)detail.textContent=sub;
        b.querySelector('.cd-fill').style.height=Math.min(100,100*cd/(def.cooldown||2.9))+'%';
        b.disabled=paused||energyStatus!=='ready'||(b.id!=='melee'&&cd>0)||(b.id==='ultimate'&&!!darkBlades?.active);
        b.classList.toggle('recovering',b.id==='melee'&&cd>0);
      }
      return;
    }

    const isCogumela = hero === 'cogumela';
    const singular = hero==='nexus';
    const garden = graft.garden;
    const info = HEROES[hero];
    const heroEquipped = getHeroEquippedSkills(equippedSkills, hero);
    const customUlt = getCustomSkillForSlot(heroEquipped, 'ultimate', hero);
    const layoutKey = `${hero}:${heroEquipped.spell || 'default'}:${heroEquipped.dash || 'default'}:${heroEquipped.exile || 'default'}:${heroEquipped.ultimate || 'default'}`;
    if (previous !== layoutKey) {
      previous = layoutKey;
      document.body.dataset.hero = hero;
      $('hero-name').textContent = info.name;
      $('impulse').classList.toggle('hidden', !isCogumela);
      for (const button of buttons) {
        button.hidden=false;
        button.removeAttribute('aria-pressed');
        button.classList.remove('cut-armed');
        const id = button.id;
        const custom = getCustomSkillForSlot(heroEquipped, id, hero);
        const skill = custom || info.skills[id];
        const svgHtml = custom?.glyph
          ? `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${custom.glyph}"/></svg>`
          : glyph(hero, id);
        button.innerHTML = `<kbd class="hotkey">${KEY_MAP[id]}</kbd><i class="mod-dot">⚡</i>
          <div class="cd-fill"></div><div class="skill-body">${svgHtml}<b></b><small></small></div>`;
        button.classList.toggle('custom-dark-blades', custom?.id === 'mil_laminas');
        button.title = (skill.fullName || skill.name) + ' · ' + skill.description;
        button.setAttribute('aria-label', skill.fullName || skill.name);
        button.setAttribute('aria-keyshortcuts', KEY_MAP[id]);
      }
    }
    if (isCogumela) {
      const count = graft.energy;
      for (const [i, pip] of pips.entries()) pip.classList.toggle('filled', i < count);
      $('impulse-count').textContent = count + '/5';
    }
    const cds = singular ? { ...nexus.cd } : isCogumela ? { ...graft.cd } : {
      melee: mage.meleeCD, spell: mage.rasuraCD, dash: mage.dashRecharge,
      exile: mage.exileCD, ultimate: mage.ultimateCD,
    };
    if (customUlt?.id === 'mil_laminas' && darkBlades) {
      cds.ultimate = darkBlades.cd;
    }
    if(singular) $('hero-name').textContent = 'Nexus · '+nexus.density+'%';
    const lengths = { spell: 1.35 * stats.cdMult, dash: stats.dashRechargeTime,
      exile: 5.4 * stats.cdMult, ultimate: 15.5 * stats.cdMult };
    const modified = { spell: mods.rasuraPerfurante, dash: mods.avancoExplosivo, exile: mods.exilioGravitacional };
    for (const button of buttons) {
      const id = button.id;
      const custom = getCustomSkillForSlot(heroEquipped, id, hero);
      const cd = cds[id];
      const release = !custom && isCogumela && garden && id === 'ultimate';
      const portal=!custom&&singular&&id==='dash'?nexus.portal:null;
      const fold=!custom&&singular&&id==='exile'?nexus.fold:null;
      const repeat=!!portal||!!fold?.captured.length;
      const label = release ? 'Liberar' : portal?'Voltar':fold?.captured.length?'Devolver':(custom ? custom.name : info.skills[id].name);
      let extra = '';
      if (id === 'dash' && !isCogumela && !singular && !cd) extra = mage.dashCharges + '/5';

      if (id === 'dash' && isCogumela) extra = graft.reboteCharges ? graft.reboteCharges + (graft.reboteCharges===1 ? ' carga' : ' cargas') : 'Use Enxerto';
      button.classList.toggle('needs-enxerto',isCogumela && id==='dash' && !graft.reboteCharges);
      if (release) extra = garden.remaining.toFixed(1) + 's';
      if (custom?.id === 'mil_laminas' && darkBlades?.active) extra = 'ATIVO';
      if(portal)extra=portal.remaining.toFixed(1)+'s';
      if(fold)extra=fold.captured.length+' em órbita';
      const title = cd > 0 && id !== 'melee' && !repeat && !fold ? cd.toFixed(1) + 's' : label;
      const name = button.querySelector('b'), detail = button.querySelector('small');
      if (name.textContent !== title) name.textContent = title;
      if (detail.textContent !== extra) detail.textContent = extra;
      // O botão de golpe mantém a captura do ponteiro durante a recarga.
      button.classList.toggle('has-mod', !custom && !isCogumela && !singular && !!modified[id]);
      if (id !== 'melee') {
        const max = custom
          ? custom.cooldown * stats.cdMult
          : singular ? info.skills[id].cooldown*stats.cdMult*(id==='dash'?(stats.dodgeCooldownMult??1):1) : isCogumela
          ? info.skills[id].cooldown * stats.cdMult / (id === 'dash' ? stats.moveSpeedMult/(stats.dodgeCooldownMult??1) : 1)
          : lengths[id];
        button.querySelector('.cd-fill').style.height = Math.min(100, 100 * (repeat ? 0 : cd) / max).toFixed(1) + '%';
      }
      button.disabled = paused || !!mage.ultimate || (id !== 'melee' && ((cd > 0 && !repeat) || (custom?.id === 'mil_laminas' && !!darkBlades?.active) || (!isCogumela && !singular && id === 'dash' && mage.dashLock > 0)));
      button.classList.toggle('recovering', id === 'melee' && cd > 0);
      button.classList.toggle('release', !!release||repeat);
      if(id==='dash'||id==='exile')button.setAttribute('aria-label',repeat?label:(custom?.fullName||info.skills[id].fullName||label));
      if (id === 'ultimate') button.setAttribute('aria-label', release ? 'Liberar Jardim' : (custom ? custom.fullName : info.skills[id].fullName || label));
    }
  };
}
