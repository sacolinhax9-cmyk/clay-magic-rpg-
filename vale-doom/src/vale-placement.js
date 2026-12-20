import {VALE_AREAS,valeRegionId} from './vale-layout.js?v=pizza02';
const names={tree:'Árvores do vale',pine:'Pinheiros',dead:'Árvores secas',twisted:'Árvores retorcidas',bush:'Arbustos',rock:'Rochas',pebble:'Seixos',path:'Pedras de caminho',grass:'Gramíneas',flower:'Flores',petal:'Pétalas',mushroom:'Cogumelos',plant:'Outras plantas'};
const scale={tree:[2.9,5],pine:[3.1,5.5],dead:[2.7,4.4],twisted:[3.6,5.9],bush:[.5,1.1],rock:[.7,1.65],pebble:[.18,.36],path:[.15,.34],grass:[.23,.49],flower:[.27,.57],petal:[.1,.2],mushroom:[.23,.57],plant:[.23,.68]};
const noReserve=()=>false;
export function placeValeProps(models, land, reserved=noReserve) {
 const byKind = new Map(), all=[];
 for(const m of models){if(!byKind.has(m.kind))byKind.set(m.kind,[]);byKind.get(m.kind).push(m);}
 let seed=271831;
 const rand=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
 const slope=(x,z)=>Math.hypot(land(x+2,z)-land(x-2,z),land(x,z+2)-land(x,z-2))/4;
 const good=(x,z)=>Math.abs(x)<224&&Math.abs(z)<224&&!reserved(x,z)&&slope(x,z)<.58;
 const pools={bottom:[],shelf:[],ridge:[],dry:[]};
 for(let i=0;i<10500;i++){
  const x=(rand()-.5)*448,z=(rand()-.5)*448;
  if(!good(x,z))continue;
  const h=land(x,z);
  let p=h<17?'bottom':h<30?'shelf':h<45?'ridge':'dry';
  pools[p].push({x,z,h});
 }
 const rules={tree:['bottom','shelf'],pine:['shelf','ridge'],dead:['dry','ridge'],twisted:['ridge','dry'],bush:['bottom','shelf'],rock:['ridge','dry','shelf'],pebble:['bottom','shelf'],path:['bottom','shelf'],grass:['bottom','shelf'],flower:['bottom','shelf'],petal:['bottom','shelf'],mushroom:['bottom','shelf'],plant:['bottom','shelf']};
 const add=(m,q,s=.18+rand()*.7)=>{
  const [a,b]=scale[m.kind], h=a+(b-a)*s;
  const spot={x:q.x,z:q.z,h,m,s,r:rand()*Math.PI*2,near:0};all.push(spot);
  return spot;
 };
 for(const kind of Object.keys(names)){
  const variants=byKind.get(kind)??[];
  if(!variants.length)continue;
  const [primary,...rest]=rules[kind], pool=[...pools[primary],...rest.flatMap(k=>pools[k])];
  if(!pool.length)throw Error('Sem pontos utilizáveis: '+kind);
  for(const [i,m] of variants.entries()){
   // Each prefab receives its own world anchor, then additional placements as appropriate.
   const q=pool[Math.floor(rand()*Math.min(pool.length,pools[primary].length||pool.length))];
   m.anchor=add(m,q,.62);
  }
  // Keep all imported models, but concentrate their repeated instances in compatible districts.
  const habitat={
   tree:['woods','core','ridge','swamp'],pine:['woods','core','ridge','porcelain'],
   dead:['desert','furnace','abyss','ruins'],twisted:['swamp','abyss','ruins'],
   bush:['woods','core','ridge','swamp','ruins'],grass:['woods','core','ridge','swamp','ruins'],
   flower:['woods','core','ridge','swamp','ruins'],petal:['woods','core','ridge','swamp'],
   mushroom:['woods','core','ridge','swamp'],plant:['woods','core','ridge','swamp','abyss'],
  }[kind];
  const local=reserved!==noReserve&&habitat?pool.filter(({x,z})=>habitat.includes(valeRegionId(x,z))):pool;
  const eligible=local.length?local:pool;
  const primaryQuota={tree:104,pine:87,dead:20,twisted:20,bush:126,rock:125,pebble:38,path:30,grass:115,flower:52,petal:30,mushroom:24,plant:46}[kind];
  for(let i=0;i<primaryQuota;i++){
   const v=variants[i%variants.length], q=eligible[Math.floor(rand()*eligible.length)];
   const clustered=kind==='path'||kind==='petal'||kind==='mushroom';
   let selected=q;
   if(clustered){
    const anchor=v.anchor, x=anchor.x+(rand()-.5)*8,z=anchor.z+(rand()-.5)*8;
    if(good(x,z)&&(reserved===noReserve||!habitat||habitat.includes(valeRegionId(x,z))))selected={x,z};
   }
   add(v,selected);
  }
 }
 if(reserved!==noReserve){
  const dresses={
   core:['tree','bush','rock','flower'], arena:['rock','pebble'], ruins:['rock','dead','bush'], woods:['tree','bush','mushroom'], ridge:['grass','mushroom','flower','rock'],
   swamp:['twisted','mushroom','bush','rock'], desert:['rock','dead','pebble'],
   porcelain:['pine','rock','pine','rock'], furnace:['rock','dead','rock'],
   abyss:['twisted','rock','dead','plant'],
  };
  for(const [id,a] of Object.entries(VALE_AREAS)){
   const kinds=dresses[id];
   for(let j=0;j<24;j++){
    const angle=(j+.19)*Math.PI/12,r=a.r+4+(j%3)*2.8;
    const x=a.x+Math.cos(angle)*r,z=a.z+Math.sin(angle)*r;
    if(!good(x,z))continue;
    const variants=byKind.get(kinds[j%kinds.length]);
    if(variants?.length)add(variants[j%variants.length],{x,z},.35+(j%4)*.13);
   }
  }
 }
 return all;
}
