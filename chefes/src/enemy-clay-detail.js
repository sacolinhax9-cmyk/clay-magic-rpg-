import {blank,branch,crystal,ellipsoid} from './gl.js?v=vale-vivo2-fix1';
import {ENCOUNTER_THEMES,signatureFor} from './encounter-signatures.js?v=vale-vivo2';

// The reference rigs stay intact. Hand-sculpted accents are clipped to an
// existing animated socket, with one cached mesh per silhouette.
const caches=new WeakMap();
const silhouette={
  training:'tablet',magoRachado:'tablet',xama:'pods',ourico:'spikes',
  errante:'strata',erranteRusher:'strata',porcelana:'mask',gargula:'mask',
  fundido:'vents',brasa:'vents',sombra:'split',
  matriarca:'pods',escriba:'tablet',imperatriz:'mask',fornalha:'vents',
  artesao:'split',colossus:'strata',storyGolem:'strata',
};
export function clayDetailFor(renderer,e){
  const signature=signatureFor(e);
  if(!signature) return null;
  const shape=silhouette[signature.id], boss=!!e.isBoss, key=signature.id+'|'+boss;
  if(!shape)return null;
  let cache=caches.get(renderer);
  if(!cache){cache=new Map();caches.set(renderer,cache);}
  if(cache.has(key))return cache.get(key);
  const {base,bright}=ENCOUNTER_THEMES[signature.theme], b=blank();
  let socket='torso';
  // Two collar-edge features for the smaller mobs, a central emblem for
  // the boss version. No extra transparent layers and no physics changes.
  const s=boss?1.34:1, z=boss?.34:.25;
  if(shape==='mask'){
    socket='head';
    for(const d of [-1,1]){
      branch(b,[d*.14*s,.05,z],[d*.27*s,.24*s,z*.85],.051*s,.022*s,base,6);
      crystal(b,d*.23*s,.188*s,z,.086*s,bright);
    }
    if(boss) crystal(b,0,.38,z*.78,.12,bright);
  }else if(shape==='pods'||shape==='spikes'){
    const count=boss?5:3;
    for(let i=0;i<count;i++){
      const x=(i-(count-1)*.5)*.085*s, y=.085+Math.abs(x)*.27;
      branch(b,[x,.0,z-.04],[x*1.32,y,z+.06],.034*s,.022*s,base,6);
      if(shape==='spikes')crystal(b,x*1.32,y,z+.06,.055*s,bright);
      else ellipsoid(b,x*1.32,y,z+.06,.056*s,.041*s,.053*s,bright,x,7,4,.04);
    }
  }else if(shape==='strata'||shape==='vents'){
    for(let j=0;j<(boss?3:2);j++){
      const y=-.10+j*.092*s, x=(j%2?.032:-.018)*s;
      branch(b,[x-.15*s,y,z-.03],[x+.12*s,y+.033,z+.028],.036*s,.027*s,base,6);
      branch(b,[x-.10*s,y+.011,z+.014],[x+.072*s,y+.04,z+.047],.012*s,.009*s,bright,5);
    }
  }else if(shape==='tablet'){
    ellipsoid(b,0,.065,z,.103*s,.137*s,.045*s,base,0,7,5,.03);
    crystal(b,0,.095,z+.044,.071*s,bright);
    if(boss) for(const d of [-1,1])crystal(b,d*.11,-.03,z+.02,.05,bright);
  }else{
    for(const d of [-1,1]){
      branch(b,[d*.17*s,.16,z],[d*.05*s,-.11,z+.06],.048*s,.018*s,base,6);
      crystal(b,d*.12*s,.11,z+.055,.060*s,bright);
    }
  }
  const detail={mesh:renderer.mesh(b),socket};
  cache.set(key,detail);
  return detail;
}
