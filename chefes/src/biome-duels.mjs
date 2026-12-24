// Six abilities per biome. All hit regions are locked in the target's frame on cue.
// side is perpendicular to the aim, forward points away from the caster.
export const DUELS={
 escriba:{zone:'ruins',color:[.88,.42,1],moves:[
  ['quill','Caligrafia do vazio','Cruze o primeiro risco e saia da diagonal de volta',.83],
  ['zenith','Sol negro','Entre no olho do anel e fuja antes do raio',1.02],
  ['eclipse','Eclipse duplo','Escape do núcleo e volte antes do colapso',.96],
  ['needles','Agulhas astrais','Cruze a fileira após a primeira lança',.81],
  ['ruling','Linhas do destino','Saia do centro e passe entre as linhas',.85],
  ['seal','Selo do vazio','Saia do selo e volte para o centro',.90]]},
 colosso:{zone:'desert',color:[1,.64,.15],moves:[
  ['ram','Investida de basalto','Desvie de lado e recue da cotovelada',.84],
  ['avalanche','Avalanche de âmbar','Passe para o lado que acabou de desabar',.97],
  ['fall','Queda sísmica','Saia da aterrissagem e entre no olho do tremor',1.04],
  ['hook','Gancho de areia','Saia do gancho e recue da varrida',.79],
  ['fault','Falha de arenito','Esquive para o lado da fissura',.76],
  ['pincer','Mandíbulas da duna','Atravesse a pinça antes que se feche',.89]]},
 matriarca:{zone:'swamp',color:[.54,1,.34],moves:[
  ['snap','Mandíbula carnívora','Saia pela frente antes que as pétalas se fechem',.81],
  ['bloom','Flor da febre','Siga o giro dos brotos e abandone o centro',.98],
  ['waltz','Valsa tóxica','Fique junto ao caule durante o giro e recue',.85],
  ['pollen','Chuva de pólen','Passe entre as sementes antes da última queda',.93],
  ['roots','Raízes vorazes','Saia da trilha de raízes',.79],
  ['spores','Jardim de esporos','Atravesse o anel e saia do núcleo',.93]]},
 imperatriz:{zone:'porcelain',color:[.23,.87,1],moves:[
  ['scythe','Foice de geada','Recue do arco e atravesse o corte diagonal',.88],
  ['hail','Granizo de vidro','Volte para a primeira fileira depois da queda',.96],
  ['lance','Estocada glacial','Esquive de lado e evite o corte de volta',.76],
  ['crown','Coroa de estilhaços','Saia pelo espaço entre os cristais',.97],
  ['prism','Leque de cristal','Passe entre as lâminas',.86],
  ['mirror','Espelho partido','Troque de diagonal após o corte',.82]]},
 fornalha:{zone:'furnace',color:[1,.27,.07],moves:[
  ['furnaceJet','Sopro de escória','Cruze o leque na direção contrária às chamas',.86],
  ['wheel','Roda incandescente','Atravesse o aro e recue antes da aterrissagem',.91],
  ['maul','Martelo de lava','Saia da bigorna e passe entre as fissuras',.94],
  ['triple','Trinca de brasas','Evite os dois punhos e saia da explosão',.78],
  ['kiln','Pulso de magma','Salte a onda de lava',.88],
  ['anvil','Bigorna rubra','Recue para longe dos punhos',.78]]},
 artesao:{zone:'abyss',color:[1,.28,.68],moves:[
  ['shuttle','Tear de punhos','Desvie do punho esquerdo e saia da linha central',.82],
  ['vault','Abóbada astral','Entre entre os pilares e escape do núcleo',1.05],
  ['orbit','Órbita dos punhos','Entre no centro e recue quando os punhos fecharem',.88],
  ['collapse','Colapso do molde','Atravesse a parede e escape do centro',1.03],
  ['press','Quatro punhos','Escolha uma abertura entre os punhos',.89],
  ['loom','Tear do abismo','Saia da cruz e evite as diagonais',.97]]}
};
export function pattern(kind,d,late){
 const events=[];
 const disc=(s,f,r,delay=0,inner=0)=>events.push({s,f,r,delay,inner});
 const strip=(s,f,r,half,turn=0,delay=0)=>events.push({s,f,r,half,turn,delay});
 const w=late?1.12:1;
 switch(kind){
  case 'ram':
   strip(0,-d/2,.99*w,d/2+1);strip(0,.24,.98*w,3.7,1.57,.53);break;
  case 'avalanche':
   disc(-2.14,-.36,1.69*w);disc(2.14,.36,1.69*w,.30);disc(0,0,1.86*w,.72);break;
  case 'quill':
   strip(-.29,0,.7*w,4.13,.73);strip(.29,0,.78*w,4.31,-.83,.53);break;
  case 'zenith':
   disc(0,0,4.93,0,1.89);disc(0,0,2.19*w,.53);break;
  case 'snap':
   for(const i of [-1,1])strip(1.94*i,0,.91*w,2.55,-.28*i);
   disc(0,0,2.11*w,.53);break;
  case 'bloom':
   for(let i=0;i<6;i++){
    const a=i*Math.PI/3;
    disc(2.85*Math.cos(a),2.85*Math.sin(a),1.27*w,i%2*.30);
   }
   disc(0,0,1.86*w,.72);break;
  case 'scythe':
   strip(0,0,.82*w,3.67,1.42);strip(0,.3,.89*w,4,-.97,.53);break;
  case 'hail':
   for(let i=0;i<3;i++)for(let j=-1;j<=1;j++)disc(j*2.42,[2.18,-2.18,0][i],1.12*w,[0,.30,.72][i]);
   break;
  case 'furnaceJet':
   for(let i=0;i<3;i++){
    const a=(1-i)*.48,h=d/2+1.55;
    strip(h*Math.sin(a),h*Math.cos(a)-d,.8*w,h,a,[0,.30,.72][i]);
   }
   break;
  case 'wheel':
   disc(0,-.82,3.93,0,1.55);disc(0,-.82,2.35*w,.53);break;
  case 'shuttle':
   strip(-1.25,-.48,.96*w,2.51,.23);strip(1.25,-.48,.96*w,2.51,-.23,.30);
   strip(0,0,1.1*w,3.61,0,.72);break;
  case 'vault':
   for(let i=0;i<4;i++)disc((i%2?1:-1)*1.94,(i<2?1:-1)*1.94,1.72*w);
   disc(0,0,2.37*w,.53);break;
  case 'fall':
   disc(0,-.43,2.16);disc(0,-.43,4.32,.52,2.29);break;
  case 'hook':
   strip(.56,-1.1,.97,2.53,.14);strip(0,.4,1.02,3.52,Math.PI/2,.40);break;
  case 'eclipse':
   disc(0,0,1.72);disc(0,0,4.45,.54,2.22);disc(0,0,5.6,.54,4.8);break;
  case 'needles':
   for(let i=-1;i<=1;i++)disc(-2.55,i*1.9,1.03);
   for(let i=-1;i<=1;i++)disc(2.55,i*1.9,1.03,.3);
   strip(0,0,1.12,3.8,0,.72);break;
  case 'waltz':
   disc(0,1.3-d,3.2,0,1.48);disc(0,1.3-d,4.64,.28,3.2);disc(0,1.3-d,1.64,.53);break;
  case 'pollen':
   for(let i=0;i<7;i++){
    const a=i*Math.PI*2/7;
    disc(Math.sin(a)*3,Math.cos(a)*3,1.03,(i%2)*.26);
   }
   disc(0,0,1.68,.53);break;
  case 'lance':
   strip(0,2.55-d,.85,2.91);strip(.55,2.48-d,.76,3.58,.58,.52);break;
  case 'crown':
   disc(0,0,1.8);
   for(let i=0;i<8;i++){
    const a=i*Math.PI/4+.14;
    strip(Math.sin(a)*3.48,Math.cos(a)*3.48,.55,1.56,a,.53);
   }break;
  case 'maul':
   disc(0,-.28,1.94);
   for(const a of [-1.2,0,1.2])strip(2.5*Math.sin(a),2.5*Math.cos(a)-.28,.56,2.24,a,.40);
   break;
  case 'triple':
   disc(-1.11,-.93,1.59);disc(1.11,-.55,1.59,.30);disc(0,.64,2.17,.72);break;
  case 'orbit':
   disc(0,.52-d,4.16,0,2.19);disc(0,.52-d,4.16,.27,2.19);disc(0,.52-d,2.1,.53);break;
  case 'collapse':
   for(const i of [-1,1]){
    strip(2.74*i,0,.81,3.54);
    strip(0,2.48*i,.81,2.12,Math.PI/2,.26);
   }
   disc(0,0,2.27,.53);break;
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
