const clamp=(u,a=0,b=1)=>Math.min(b,Math.max(a,u));
const blend=(a,b,u)=>a+(b-a)*u;
const mix3=(a,b,u)=>a.map((x,i)=>blend(x,b[i],u));
const smooth=(a,b,x)=>{const u=clamp((x-a)/(b-a));return u*u*(3-2*u);};
export const SECTORS={
 woodland:{name:'Bosque Dourado',outer:[.70,.43,.13],inner:[.43,.31,.14],fog:[.88,.72,.55]},
 marsh:{name:'Terras do Brejo',outer:[.21,.52,.39],inner:[.23,.37,.32],fog:[.48,.62,.53]},
 ember:{name:'Terras de Brasa',outer:[.78,.29,.16],inner:[.52,.18,.14],fog:[.65,.36,.39]},
 arcane:{name:'Domínio Arcano',outer:[.43,.25,.66],inner:[.32,.27,.46],fog:[.46,.38,.64]},
};
export const REGION_SECTOR={core:'woodland',woods:'woodland',ridge:'woodland',arena:'woodland',
 swamp:'marsh',desert:'ember',furnace:'ember',ruins:'arcane',abyss:'arcane',porcelain:'snow'};

export function seamCoordinates(x,z){
 const wave=smooth(48,121,Math.hypot(x,z));
 return [x+wave*(9.5*Math.sin(z*.019+.10)+4.0*Math.sin(z*.044-.7)),
   z+wave*(8.0*Math.sin(x*.018-.4)+5.8*Math.sin(x*.049+1.2))];
}
export function sectorAt(x,z){
 const [u,v]=seamCoordinates(x,z);
 return u<0?(v<0?'marsh':'woodland'):(v<0?'ember':'arcane');
}
export function sectorWeights(x,z){
 const [u,v]=seamCoordinates(x,z),a=smooth(-11.5,11.5,u),b=smooth(-11.5,11.5,v);
 return {'woodland':(1-a)*b,marsh:(1-a)*(1-b),ember:a*(1-b),arcane:a*b};
}

export function radialElevation(x,z,legacy){
 const radius=Math.hypot(x,z);
 const a=Math.atan2(z,x);
 const ridgeRadius=radius*(1+.086*Math.cos(a*5+.5)+.055*Math.sin(a*3+1.4)*smooth(19,65,radius));
 // The old terrain contributes only its local surface grain here, not its old summit.
 const old=clamp(legacy,0,86)/86;
 const central=86*Math.exp(-Math.pow(ridgeRadius/71,1.72));
 const foothills=5.7*Math.exp(-((radius-79)**2)/760)*(.34+.66*Math.cos(a*4.8+a*.15)**2);
 const w=sectorWeights(x,z), weather= Math.sin(x*.065+Math.sin(z*.029)*2.15);
 const terrain=w.woodland*(3.9+4.7*Math.sin(x*.042-z*.022)**2+2.4*weather)
  +w.marsh*(1.96+3.1*Math.sin(x*.054+z*.047)**2+1.4*weather)
  +w.ember*(6.5+5.6*Math.sin(x*.047-z*.067)**2+2.2*weather)
  +w.arcane*(5.5+5.1*Math.sin(x*.054+z*.043)**2+2.6*weather);
 const shoreR=242+14*Math.sin(a*3-.5)+8*Math.cos(a*7+.7);
 const bank=1-smooth(shoreR-17,shoreR+41,radius);
 return blend(2.5,5.45+terrain+old*4.3+central+foothills,bank);
}
export function snowCover(x,z,height){
 const r=Math.hypot(x,z), a=Math.atan2(z,x);
 if(r<35)return 1;
 const wind=2.6*Math.sin(a*9+.3)+1.8*Math.cos(a*5-.4)+1.4*Math.sin(x*.30+z*.24);
 return (1-smooth(60,88,r))*smooth(45,61,height+wind);
}
export function sectorGround(x,z,height){
 const w=sectorWeights(x,z), stone=.50+.23*Math.sin(.12*x+.13*z)+.18*Math.sin(z*.23-x*.38);
 let ground=[0,0,0];
 for(const [id,weight] of Object.entries(w)){
  const s=SECTORS[id];
  ground=mix3(ground,ground.map((c,i)=>c+blend(s.inner[i],s.outer[i],stone)),weight);
 }
 const snow=snowCover(x,z,height);
 const ice=mix3([.51,.68,.82],[.94,.985,1.],.68+.23*stone);
 return mix3(ground,ice,snow);
}

export function valeCoast(x,z){
 const a=Math.atan2(z,x);
 return Math.hypot(x,z) <= 234+10*Math.sin(a*3-.5)+5*Math.cos(a*7+.7)+3*Math.sin(a*13+.7);
}
