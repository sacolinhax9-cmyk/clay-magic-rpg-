import { EXPLORE_LIMIT, REGIONS, TRAILS, regionAt } from './overworld.js?v=029';
import { ALTAR_POS, PORTAL_POS } from './world.js?v=029';

const fmt=new Intl.NumberFormat('pt-BR');
const projection=(x,z)=>[180+x*4.65,180+z*4.65];
const path=points=>points.map(([x,z],i)=>(i?'L':'M')+projection(x,z).join(' ')).join(' ');
const pt=(x,z)=>projection(x,z).join(' ');
export function createExplorerMap(player,progression,clearInput){
 const dialog=document.getElementById('explorer-map'), button=document.getElementById('open-explorer-map'),
  svg=document.getElementById('explorer-graphic'), status=document.getElementById('region-entry');
 const cx=180-EXPLORE_LIMIT*4.65,width=EXPLORE_LIMIT*9.3;
 svg.innerHTML=`<defs><pattern id="explorer-grid" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M 20 0 L 0 0 0 20" fill="none" stroke="#dac99b" stroke-opacity=".13"/></pattern></defs>
  <rect x="${cx}" y="${cx}" width="${width}" height="${width}" rx="21" fill="#62765d" stroke="#e2c899" stroke-width="2"/>
  <rect x="${cx}" y="${cx}" width="${width}" height="${width}" rx="21" fill="url(#explorer-grid)"/>
  <ellipse cx="179" cy="184" rx="85" ry="78" fill="#a8a36e" fill-opacity=".5"/>
  <path d="${path([[27,7],[26,11],[28,14],[27,18]])}" stroke="#87c9c3" opacity=".65" stroke-width="8" stroke-linecap="round" fill="none"/>
  ${TRAILS.map(t=>`<path d="${path(t)}" fill="none" stroke="#e3be88" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" opacity=".86"/>`).join('')}
  <path d="${path([[0,-23],[0,-13],[0,0],[0,18]])}" fill="none" stroke="#e3be88" stroke-width="2.5" opacity=".85"/>
  ${Object.entries(REGIONS).filter(([k])=>k!=='core').map(([k,r])=>{const [x,z]=projection(r.x,r.z);
  return `<circle cx="${x}" cy="${z}" r="${r.r*4.65}" fill="${r.color}" fill-opacity=".28" stroke="${r.color}" stroke-width="1.3" stroke-dasharray="3 3"/>
  <g transform="translate(${x} ${z})"><circle r="9" fill="#302c30" stroke="${r.color}" stroke-width="2"/>
  <text y="3.4" text-anchor="middle" fill="#fff5de" font-size="8" font-weight="900">${{arena:'G',ruins:'R',woods:'B',ridge:'M'}[k]}</text>
  <text y="${k==='ridge'?23:-15}" class="map-label" text-anchor="middle">${{arena:'Arena do Golem',ruins:'Ruínas',woods:'Bosque',ridge:'Mirante'}[k]}</text></g>`;}).join('')}
  <g transform="translate(${pt(PORTAL_POS.x,PORTAL_POS.z)})"><path d="M-4 5v-4a4 4 0 0 1 8 0v4" fill="none" stroke="#e9d8fd" stroke-width="2"/><text class="map-label" x="9" y="3">Portal Norte</text></g>
  <g transform="translate(${pt(ALTAR_POS.x,ALTAR_POS.z)})"><circle r="4" fill="#fff1c5"/><text class="map-label" x="-10" y="6" text-anchor="end">Clareira</text></g>
  <g transform="translate(317 48)" fill="#fff6d5"><text y="-5" x="0" text-anchor="middle" font-weight="900" font-size="10">N</text><path d="M0 0L5 13 0 10 -5 13Z"/></g>
  <g id="map-you"><circle r="9" fill="#473622" opacity=".8"/><path d="M0 -7L5 5 0 3 -5 5Z" fill="#fff09c" stroke="#3b2b28"/></g>`;
 let last=REGIONS.core,hide;
 function updateRegion(){
  const r=regionAt(player.x,player.z);
  if(r===last)return;
  last=r;
  status.textContent=r.name;
  status.classList.add('visible');
  clearTimeout(hide);hide=setTimeout(()=>status.classList.remove('visible'),2600);
 }
 function show(){
  if(dialog.open)return;
  clearInput();
  document.getElementById('map-you').setAttribute('transform',`translate(${pt(player.x,player.z)}) rotate(${180-player.rot*180/Math.PI})`);
  document.getElementById('map-location').textContent=regionAt(player.x,player.z).name;
  document.getElementById('map-xp').textContent=fmt.format(progression.state.arenaXp)+' XP de Arena';
  dialog.showModal();
  button.setAttribute('aria-expanded','true');
 }
 function close(){if(dialog.open)dialog.close();}
 button.onclick=show;
 document.getElementById('close-explorer-map').onclick=close;
 dialog.addEventListener('click',e=>{if(e.target===dialog)close();});
 dialog.addEventListener('close',()=>{button.setAttribute('aria-expanded','false');clearInput();});
 return {show,close,updateRegion,get open(){return dialog.open;}};
}
