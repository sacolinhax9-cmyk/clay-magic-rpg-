// One pair per biome. All hit regions are locked in the target's frame on cue.
// side is perpendicular to the aim, forward points away from the caster.
export const DUELS={
 escriba:{zone:'ruins',color:[.88,.42,1],moves:[
  ['ruling','Linhas do destino','Saia do centro e passe entre as linhas',.85],
  ['seal','Selo do vazio','Saia do selo e volte para o centro',.90]]},
 colosso:{zone:'desert',color:[1,.64,.15],moves:[
  ['fault','Falha de arenito','Esquive para o lado da fissura',.76],
  ['pincer','Mandíbulas da duna','Atravesse a pinça antes que se feche',.89]]},
 matriarca:{zone:'swamp',color:[.54,1,.34],moves:[
  ['roots','Raízes vorazes','Saia da trilha de raízes',.79],
  ['spores','Jardim de esporos','Atravesse o anel e saia do núcleo',.93]]},
 imperatriz:{zone:'porcelain',color:[.23,.87,1],moves:[
  ['prism','Leque de cristal','Passe entre as lâminas',.86],
  ['mirror','Espelho partido','Troque de diagonal após o corte',.82]]},
 fornalha:{zone:'furnace',color:[1,.27,.07],moves:[
  ['kiln','Pulso de magma','Salte a onda de lava',.88],
  ['anvil','Bigorna rubra','Recue para longe dos punhos',.78]]},
 artesao:{zone:'abyss',color:[1,.28,.68],moves:[
  ['press','Quatro punhos','Escolha uma abertura entre os punhos',.89],
  ['loom','Tear do abismo','Saia da cruz e evite as diagonais',.97]]}
};
export function pattern(kind,d,late){
 const events=[];
 const disc=(s,f,r,delay=0,inner=0)=>events.push({s,f,r,delay,inner});
 const strip=(s,f,r,half,turn=0,delay=0)=>events.push({s,f,r,half,turn,delay});
 const w=late?1.12:1;
 switch(kind){
  case 'ruling':
   strip(0,0,.82*w,5);
   for(const side of [-1,1])strip(3.24*side,0,.69*w,5,0,.36);
   break;
  case 'seal':disc(0,0,1.95*w);disc(0,0,5.35,.56,2.38);break;
  case 'fault':
   // Propagate from the feet to just past the locked target.
   for(let i=0;i<4;i++)strip(0,(i+.5)*(d+3)/4-d,1.20*w,(d+3)/8+.03,0,i*.105);
   break;
  case 'pincer':
   for(const side of [-1,1])strip(3.15*side,0,.95*w,4,.29*side);
   strip(0,0,1.58*w,4.5,0,.44);break;
  case 'roots':
   for(let i=-2;i<=2;i++)disc(Math.sin(i*1.9)*.85,i*1.68,1.27*w,(i+2)*.145);
   break;
  case 'spores':
   for(let i=0;i<6;i++)disc(3.26*Math.cos(i*Math.PI/3),3.26*Math.sin(i*Math.PI/3),1.34*w,.08*(i%2));
   disc(0,0,1.74*w,.54);break;
  case 'prism':
   for(let i=-2;i<=2;i++){
    const a=i*.47,h=(d+4)/2;
    strip(h*Math.sin(a),h*Math.cos(a)-d,.48*w,h,a,Math.abs(i)*.15);
   }break;
  case 'mirror':
   strip(0,0,.9*w,5,.72);strip(0,0,.9*w,5,-.72,.47);break;
  case 'kiln':
   for(let i=0;i<3;i++)disc(0,-d,Math.max(3,d+1.4)*(i+1)/3,.21*i,Math.max(3,d+1.4)*i/3);
   break;
  case 'anvil':
   disc(-1.32,0,1.84*w);disc(1.32,0,1.84*w,.23);
   strip(0,2.7,.82*w,4.25,Math.PI/2,.49);break;
  case 'press':
   for(let i=0;i<4;i++)disc((i%2?1:-1)*(i<2?2.75:1.08),i<2?-.85:.68,1.59*w,i*.16);
   break;
  case 'loom':
   for(let i=0;i<4;i++)strip(0,0,.64*w,5.35,i*Math.PI/4,(i%2)*.56);
 }
 return events;
}
export function lockPattern(m,p,late){
 const co=Math.cos(m.angle),si=Math.sin(m.angle);
 return pattern(m.kind,Math.hypot(p.x-m.x,p.z-m.z),late).map(({s,f,turn=0,delay,...shape})=>({
  ...shape,x:p.x+s*co+f*si,z:p.z+f*co-s*si,angle:m.angle+turn,at:m.wind+delay
 }));
}
export function containsStrike(q,p){
 const dx=p.x-q.x,dz=p.z-q.z;
 if(!q.half){
  const d=Math.hypot(dx,dz);
  return d<=q.r && d>=q.inner;
 }
 const c=Math.cos(q.angle),s=Math.sin(q.angle);
 return Math.abs(dx*c-dz*s)<=q.r && Math.abs(dx*s+dz*c)<=q.half;
}
