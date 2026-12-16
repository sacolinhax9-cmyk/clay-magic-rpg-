import { GRID_SIZE, HEIGHT_GRID } from './vale-height-data.js';

const bytes = Uint8Array.from(atob(HEIGHT_GRID), c => c.charCodeAt(0));
const heightField = new DataView(bytes.buffer);
const maxIdx = GRID_SIZE - 1;
export const VALE_SIZE = 464;
const clamp01 = v => Math.max(0, Math.min(1, v));
const mix = (a,b,t) => a+(b-a)*t;
const smoothstep = (lo,hi,x) => { const t=clamp01((x-lo)/(hi-lo)); return t*t*(3-2*t); };
function at(i,j) { return heightField.getUint16((j*GRID_SIZE+i)*2,true)/65535; }

export function sampleVale(x,z) {
  const u=clamp01(x/VALE_SIZE+.5)*maxIdx, v=clamp01(z/VALE_SIZE+.5)*maxIdx;
  const i=Math.min(maxIdx-1,Math.floor(u)), j=Math.min(maxIdx-1,Math.floor(v));
  return mix(mix(at(i,j),at(i+1,j),u-i),mix(at(i,j+1),at(i+1,j+1),u-i),v-j);
}

export function makeValeHeight(legacyHeight, biomes, shelters) {
  // Terrain beneath established stages, arrival points and shelters must stay playable.
  const anchors = [{ x:0, z:-27, inner:8, outer:24 }];
  for (const biome of biomes) {
    for (const e of biome.encounters || []) {
      if (e.isBiomeBoss) anchors.push({x:e.x,z:e.z,inner:8,outer:24});
    }
  }
  for (const shelter of shelters) {
    if (shelter.biomeId === 'core') continue;
    const inner=shelter.r+2;
    anchors.push({x:shelter.x,z:shelter.z,inner,outer:inner+17});
  }
  const base = sampleVale(0,0);
  return (x,z) => {
    const original=legacyHeight(x,z);
    let weight=smoothstep(21,57,Math.max(Math.abs(x),Math.abs(z)));
    if (!weight) return original;
    for (const a of anchors) {
      const dx=x-a.x,dz=z-a.z;
      if (Math.abs(dx)>=a.outer || Math.abs(dz)>=a.outer) continue;
      weight=Math.min(weight,smoothstep(a.inner,a.outer,Math.hypot(dx,dz)));
      if (!weight) return original;
    }
    // Add the Vale's broad relief without burying biome-specific streams, lava or ledges.
    return original + 21*weight*(sampleVale(x,z)-base);
  };
}
