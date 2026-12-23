import {sectorAt,SECTORS,REGION_SECTOR} from './vale-sectors.mjs?v=pizza02';
import {VALE_ROADS,VALE_LAKE,VALE_CAMP} from './vale-layout.js?v=pizza02';
import {
  EXPLORE_LIMIT,
  REGIONS,
  getAllKilns,
  getAllTrails,
  getOuterBiomes,
  regionAt,
} from './overworld.js?v=vale-vivo2-fix1';
import { ALTAR_POS, PORTAL_POS } from './world.js?v=vale-vivo2-fix1';

const fmt = new Intl.NumberFormat('pt-BR');

export function createExplorerMap(player, progression, clearInput, callbacks = {}) {
  const dialog = document.getElementById('explorer-map');
  const button = document.getElementById('open-explorer-map');
  const svg = document.getElementById('explorer-graphic');
  const status = document.getElementById('region-entry');
  const travelBar = document.getElementById('map-fast-travel');

  const limit=callbacks.vale?250:EXPLORE_LIMIT;
  const scale = 148 / limit;
  const projection = (x, z) => [180 + x * scale, 180 + z * scale];
  const path = (points) => points.map(([x, z], i) => (i ? 'L' : 'M') + projection(x, z).join(' ')).join(' ');
  const pt = (x, z) => projection(x, z).join(' ');

  function renderMapGraphic() {
    const cx = 180 - limit * scale;
    const width = limit * scale * 2;
    const outerBiomes = getOuterBiomes();
    const trails = callbacks.vale?VALE_ROADS:getAllTrails();
    const kilns = getAllKilns();
    const innerR = 20.25 * scale;
    const [lakeX,lakeZ]=projection(VALE_LAKE.x,VALE_LAKE.z);
    const [campX,campZ]=projection(VALE_CAMP.x,VALE_CAMP.z);

    svg.innerHTML = `<defs>
      <pattern id="explorer-grid" width="20" height="20" patternUnits="userSpaceOnUse">
        <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#dac99b" stroke-opacity=".12"/>
      </pattern>
    </defs>
    <rect x="${cx}" y="${cx}" width="${width}" height="${width}" rx="18" fill="#465645" stroke="#e2c899" stroke-width="2"/>
    <rect x="${cx}" y="${cx}" width="${width}" height="${width}" rx="18" fill="url(#explorer-grid)"/>
    ${callbacks.vale ? `<image href="./assets/vale/atlas-radial.svg?v=pizza02" x="${cx}" y="${cx}" width="${width}" height="${width}"/>` : ''}
    ${(callbacks.vale ? [] : outerBiomes)
      .map((b) => {
        const [bx, bz] = projection(b.x, b.z);
        const domR = (b.domainRadius || 32) * scale * 1.05;
        return `<circle cx="${bx}" cy="${bz}" r="${domR.toFixed(1)}" fill="${b.color}" fill-opacity=".22"/>`;
      })
      .join('')}
    ${callbacks.vale ? '' : `<circle cx="180" cy="180" r="${(innerR * 1.45).toFixed(1)}" fill="#8fb36b" fill-opacity=".35" stroke="#c8d8a2" stroke-opacity=".35" stroke-width="1"/>
    <circle cx="180" cy="180" r="${innerR.toFixed(1)}" fill="#9bb873" fill-opacity=".48"/>`}
    ${callbacks.vale ? `<g text-anchor="middle" font-size="7.6" font-weight="800" stroke="#2d1c2b" stroke-width="2.4" paint-order="stroke" stroke-linejoin="round" fill="#fff4d2">
      <text x="82" y="296">BOSQUE DOURADO</text><text x="86" y="63">TERRAS DO BREJO</text>
      <text x="274" y="63">TERRAS DE BRASA</text><text x="274" y="301">DOMÍNIO ARCANO</text>
    </g>` : ''}
    ${trails
      .map(
        (t, idx) =>
          `<path d="${path(t)}" fill="none" stroke="${callbacks.vale && idx===1 ? '#9deaff' : '#e3be88'}" stroke-width="${callbacks.vale && idx===1 ? 3.6 : idx>=8 ? 1.65 : 2.4}" stroke-linecap="round" stroke-linejoin="round" opacity=".84"/>`
      )
      .join('')}
    ${callbacks.vale ? '' : `<path d="${path([[0, -23], [0, -13], [0, 0], [0, 18]])}" fill="none" stroke="#e3be88" stroke-width="1.8" opacity=".82"/>`}
    ${Object.values(REGIONS)
      .filter((r) => r.tier === 'inner')
      .map((r) => {
        const [x, z] = projection(r.x, r.z);
        const rr = Math.max(4, (r.r || 5) * scale);
        return `<circle cx="${x}" cy="${z}" r="${rr.toFixed(1)}" fill="${r.color}" fill-opacity=".32" stroke="${r.color}" stroke-width="1"/>
        <g transform="translate(${x} ${z})">
          <circle r="5.5" fill="#2d292d" stroke="${r.color}" stroke-width="1.4"/>
          <text y="2.3" text-anchor="middle" fill="#fff5de" font-size="5.6" font-weight="900">${r.badge || '?'}</text>
          ${callbacks.vale&&r.id==='arena'?'<text y="-9" text-anchor="middle" class="map-label">Titã</text>':''}
        </g>`;
      })
      .join('')}
    ${outerBiomes
      .map((b) => {
        const [x, z] = projection(b.x, b.z);
        const arenaR = Math.max(8, (b.r || 9) * scale);
        const labelY = b.z > 40 ? -15 : 19;
        return `<g class="map-biome-pin" data-kiln="${b.id}" style="cursor:pointer">
          <circle cx="${x}" cy="${z}" r="${arenaR.toFixed(1)}" fill="${b.color}" fill-opacity=".3" stroke="${b.color}" stroke-width="1.4" stroke-dasharray="3 2.5"/>
          <g transform="translate(${x} ${z})">
            <circle r="9.2" fill="#282328" stroke="${b.color}" stroke-width="2"/>
            <text y="3.2" text-anchor="middle" fill="#fff6e0" font-size="8.2" font-weight="900">${b.badge}</text>
            <text y="${labelY}" class="map-label" text-anchor="middle">${b.shortName}</text>
            <text y="${labelY + 9}" class="map-sub-label" text-anchor="middle">${b.levelRange || ''}</text>
          </g>
        </g>`;
      })
      .join('')}
    ${kilns
      .filter((k) => k.id !== 'core')
      .map((k) => {
        const [kx, kz] = projection(k.x, k.z);
        return `<g class="map-kiln-dot" data-kiln="${k.id}" transform="translate(${kx} ${kz})" style="cursor:pointer">
          <circle r="3.4" fill="#ffe29a" stroke="#2c221b" stroke-width="1.1"/>
        </g>`;
      })
      .join('')}
    <g transform="translate(${pt(PORTAL_POS.x, PORTAL_POS.z)})"><path d="M-3 4v-3a3 3 0 0 1 6 0v3" fill="none" stroke="#e9d8fd" stroke-width="1.5"/></g>
    <g class="map-biome-pin" data-kiln="core" transform="translate(${pt(ALTAR_POS.x, ALTAR_POS.z)})" style="cursor:pointer">
      <circle r="4.5" fill="#fff1c5" stroke="#473622" stroke-width="1.2"/>
      <text class="map-label" x="0" y="13" text-anchor="middle">Clareira</text>
    </g>
    <g transform="translate(321 44)" fill="#fff6d5"><text y="-5" x="0" text-anchor="middle" font-weight="900" font-size="10">N</text><path d="M0 0L4.5 12 0 9.5 -4.5 12Z"/></g>
    ${callbacks.vale? `<ellipse cx="${lakeX}" cy="${lakeZ}" rx="${VALE_LAKE.rx*scale}" ry="${VALE_LAKE.rz*scale}" fill="#5cbdbe" stroke="#b0d9ce" stroke-width=".95"/>
    <path d="M${campX-2.5} ${campZ+1.8}l2.5 -4.4 2.5 4.4z" fill="#ffe4a6" stroke="#674933" stroke-width=".9"/>` : ''}
    <g id="map-you"><circle r="7.5" fill="#473622" opacity=".85"/><path d="M0 -6L4.5 4.5 0 2.5 -4.5 4.5Z" fill="#fff09c" stroke="#3b2b28" stroke-width="0.9"/></g>`;

    for (const pin of svg.querySelectorAll('[data-kiln]')) {
      pin.addEventListener('click', () => {
        const kiln = kilns.find((k) => k.id === pin.dataset.kiln);
        if (kiln && callbacks.onFastTravel) {
          close();
          callbacks.onFastTravel(kiln);
        }
      });
    }

    if (travelBar) {
      travelBar.replaceChildren();
      for (const kiln of kilns) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'fast-travel-btn';
        btn.style.setProperty('--biome-accent', kiln.color || '#edcf91');
        btn.innerHTML = `<span class="ft-dot"></span>${kiln.shortName}${kiln.levelRange ? ` <small>${kiln.levelRange}</small>` : ''}`;
        btn.onclick = () => {
          close();
          callbacks.onFastTravel?.(kiln);
        };
        travelBar.appendChild(btn);
      }
    }
  }

  renderMapGraphic();

  let last = REGIONS.core;
  let hide;
  function updateRegion() {
    const r = regionAt(player.x, player.z);
    if (r === last) return;
    last = r;
    const sector=callbacks.vale?(SECTORS[REGION_SECTOR[r.id]??sectorAt(player.x,player.z)]?.name??'Montanha Nevada'):'';
    const level=r.tier==='outer'&&r.levelRange?` · ${r.levelRange}`:'';
    status.textContent=r.name+level+(sector?` • ${sector}`:'');
    status.classList.add('visible');
    clearTimeout(hide);
    hide = setTimeout(() => status.classList.remove('visible'), 2900);
  }

  function show() {
    if (dialog.open || callbacks.blocked?.()) return;
    clearInput();
    renderMapGraphic();
    document
      .getElementById('map-you')
      .setAttribute('transform', `translate(${pt(player.x, player.z)}) rotate(${180 - (player.rot * 180) / Math.PI})`);
    const cur = regionAt(player.x, player.z);
    document.getElementById('map-location').textContent =
      cur.tier === 'outer' && cur.levelRange ? `${cur.name} (${cur.levelRange})` : cur.name;
    document.getElementById('map-xp').textContent = fmt.format(progression.state.arenaXp) + ' XP de Arena';
    dialog.showModal();
    button.setAttribute('aria-expanded', 'true');
    document.getElementById('close-explorer-map')?.focus({preventScroll:true});
  }

  function close() {
    if (dialog.open) dialog.close();
  }

  button.addEventListener('click', show);
  document.getElementById('close-explorer-map').onclick = close;
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) close();
  });
  dialog.addEventListener('cancel',e=>{e.preventDefault();close();});
  dialog.addEventListener('close', () => {
    button.setAttribute('aria-expanded', 'false');
    clearInput();
    button.focus?.({preventScroll:true});
  });

  return {
    show,
    close,
    updateRegion,
    renderMapGraphic,
    get open() {
      return dialog.open;
    },
  };
}
