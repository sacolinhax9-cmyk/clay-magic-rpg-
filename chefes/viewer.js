import {createRenderer,blank,discRing} from './src/gl.js?v=vale-vivo2-fix1';
import {mul,mat,perspective,look,clamp} from './src/math.js';
import {drawArticulatedEnemy} from './src/enemy_anim.js?v=21';
import {loadTripoEnemy} from './src/enemy-tripo-skin.mjs?v=duelo3';
import {enemyV4Profiles} from './src/enemy-v4-profiles.mjs';
import {DUELS} from './src/biome-duels.mjs?v=21';
import {createDuelFX} from './src/biome-duel-fx.mjs?v=21';
import {cast,sample} from './src/lab-motion.mjs?v=21';
import {shotAt} from './src/cine.mjs';
import {trial,evade,score,makeTarget} from './src/drill.mjs?v=21';

const $=id=>document.getElementById(id),canvas=document.querySelector('canvas'),notice=document.querySelector('.notice');
const roster={
 colosso:['Colosso','Colosso de Areia','Deserto de Terracota','#ffd187','443832'],
 escriba:['Escriba','Arqui-Escriba do Vazio','Ruínas dos Magos','#d6abff','393448'],
 matriarca:['Matriarca','Matriarca Micélio','Pântano dos Esporos','#b3ee8a','2d4237'],
 imperatriz:['Imperatriz','Imperatriz de Porcelana','Picos de Porcelana','#92e5ff','2e414f'],
 fornalha:['Fornalha','Senhor da Fornalha','Cratera da Fornalha','#ff9676','482f30'],
 artesao:['Artesão','O Primeiro Artesão','Abismo do Molde Quebrado','#ff9dcc','3d2c45']
};
const rigs=new Map(),floors=new Map();
let renderer,fx,gl,U,shadow,line;
let yaw=.64,pitch=.47,distance=11.2,rate=1,playing=true,dirty=true;
let key,attack,boss,move,end,total,clock,last=0,clip,round,target,training=false;
let hitIndex=0,elapsed=0;
let cinema=!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
function setCinema(v){
 cinema=v;
 $('cinema').setAttribute('aria-pressed',String(v));
 $('cinema').textContent=v?'Cinema ligado':'Cinema desligado';
 dirty=true;
 if(move)linkDuel();
}
function linkDuel(){
 $('duel').href='../vale-doom/?chefe='+key+'&golpe='+move.kind+'&v=21&economico=1&cinema='+Number(cinema);
 $('duel').title='Jogar contra '+roster[key][1]+' · '+clip.title;
}
$('cinema').onclick=()=>setCinema(!cinema);
setCinema(cinema);
function train(active){
 training=active;
 $('drill').hidden=!active;
 $('train').textContent=active?'Sair do treino':'Treinar esquiva';
 $('scrub').disabled=active;
 $('contact').disabled=active;
 start(attack);
}
$('train').onclick=()=>train(!training);
function dodge(){if(training&&playing&&notice.hidden)evade(round,clock)}
$('evade').onclick=dodge;
window.addEventListener('keydown',ev=>{
 if(training&&ev.code==='Space'&&!ev.repeat){
  ev.preventDefault();dodge();
 }
});
function ring(r,c){
 const b=blank();discRing(b,r,1,c,100);return renderer.mesh(b);
}
function setup(){
 renderer=createRenderer(canvas,{onContextLost:()=>fail('O 3D foi interrompido. Recarregue a página.')});
 ({gl,U}=renderer);
 fx=createDuelFX(renderer,()=>0);target=makeTarget(renderer);
 shadow=ring(0,'14161a');line=ring(.991,'aa966e');
}
function fail(s){
 notice.hidden=false;$('status').textContent=s;
}
function run(v){
 playing=v;
 dirty=true;
 $('play').textContent=v?'Pausar':'Reproduzir';
}
function seek(t){clock=clamp(t,0,total);dirty=true;}
function start(n){
 attack=n;
 clip=cast(key,n);
 ({boss,move,end,total}=clip);
 linkDuel();
 round=trial(move);hitIndex=0;
 $('hint').textContent=clip.hint+'.';
 $('contact').textContent='Impacto';
 for(const [i,b] of [...$('moves').children].entries())b.setAttribute('aria-pressed',i===n);
 seek(0);run(true);
}
async function choose(k){
 key=k;
 const [short,name,zone,accent]=roster[key];
 document.documentElement.style.setProperty('--accent',accent);
 $('portrait').src=k+'.webp';
 $('name').textContent=name;$('zone').textContent=zone;
 for(const b of $('choices').children)b.setAttribute('aria-pressed',b.dataset.key===k);
 $('moves').replaceChildren(...DUELS[k].moves.map((m,i)=>{
  const b=document.createElement('button');b.textContent=m[1];if(i<2)b.dataset.fresh='true';b.onclick=()=>start(i);return b;
 }));
 start(0);
 try{
  if(!renderer)setup();
  if(!floors.has(k))floors.set(k,ring(0,roster[k][4]));
  if(!rigs.has(k)){
   fail('Carregando '+short+' em 3D…');
   const rig=await loadTripoEnemy(renderer,null,{...enemyV4Profiles[k],packKey:k});
   rigs.set(k,rig);
  }
  if(k===key){notice.hidden=true;dirty=true;}
 }catch(error){
  console.error(error);
  if(k===key)fail('Não foi possível abrir o 3D. Toque no retrato para tentar de novo.');
 }
}
function render(){
 const phase=sample(clip,clock);
 if(training){
  score(round,clock);
  const recent=clock-round.flash<.36;
  const label=recent?(round.success?'Esquivou!':'Atingido!'):round.next===round.times.length?'Fim da série':clock-round.evade<.29?'Esquivando…':'Toque antes do impacto';
  $('result').textContent=label+' · '+round.clean+'/'+round.times.length;
  $('evade').disabled=clock-round.evade<.29||round.next===round.times.length||!playing;
 }
 $('phase').textContent=({windup:'Preparação',active:'Impacto',recovery:'Recuperação'})[phase];
 $('time').textContent=clock.toFixed(2).replace('.',',')+' s';
 $('scrub').value=Math.round(clock/total*1000);
 const w=canvas.clientWidth,h=canvas.clientHeight;
 if(!w||!h)return;
 const scale=Math.min(devicePixelRatio||1,1.7,Math.sqrt(1440000/(w*h)));
 if(canvas.width!==Math.round(w*scale)||canvas.height!==Math.round(h*scale)){
  canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);
 }
 gl.viewport(0,0,canvas.width,canvas.height);
 const s=shotAt(cinema?move:null);
 const r=(distance+s.back*.83)*Math.max(1,1.05*h/w)*(move.kind==="fall"?1.18:1);
 const c=r*Math.cos(pitch),a=yaw+.225*s.side;
 const aim=[boss.x*.26*s.weight,1.22+.15*s.lift,Math.min(1.55,.127*distance)+boss.z*.23*s.weight];
 const eye=[aim[0]+c*Math.sin(a),aim[1]+r*Math.sin(pitch)+s.lift,aim[2]+c*Math.cos(a)];
 gl.clearColor(.068,.09,.115,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 gl.enable(gl.DEPTH_TEST);
 gl.uniformMatrix4fv(U.uVP,false,mul(perspective(.74,w/h,.1,100),look(eye,aim)));
 gl.uniform3fv(U.uEye,eye);
 renderer.draw(floors.get(key),mat(0,-.026,0,0,9.8,1,9.8),{});
 for(const radius of [2.08,5.6,9.24,9.55])renderer.draw(line,mat(0,-.02,0,0,radius,1,radius),{});
 const shade=1-(boss.hopY||0)*.16;
 renderer.draw(shadow,mat(boss.x,0,boss.z,0,1.32*shade,1,1.08*shade),{});
 gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);
 fx(boss);gl.depthMask(true);gl.disable(gl.BLEND);
 drawArticulatedEnemy(renderer,rigs.get(key),boss,elapsed+clock);
 if(training)target(round,clock);
}
function frame(now){
 const delta=Math.min(.09,(now-last)*.001);last=now;
 if(!notice.hidden||!rigs.has(key)||(!dirty&&!playing))return;
 if(playing){
  clock+=delta*rate;
  if(clock>=total){
   elapsed+=total;
   if(training)start((attack+1)%DUELS[key].moves.length);
   else clock%=total;
   hitIndex=0;
  }
 }
 dirty=false;
 try{render()}catch(error){console.error(error);fail('Não foi possível exibir o modelo.');}
}
function animate(now){frame(now);requestAnimationFrame(animate)}
for(const [k,[short,name]] of Object.entries(roster)){
 const b=document.createElement('button'),img=new Image();
 b.dataset.key=k;b.title=name;b.setAttribute('aria-label',name);
 img.src=k+'.webp';img.alt='';b.append(img,short);
 b.onclick=()=>{history.replaceState(null,'','#'+k);choose(k)};
 $('choices').append(b);
}
$('scrub').oninput=e=>{run(false);seek(+e.target.value/1000*total)};
$('play').onclick=()=>run(!playing);
$('contact').onclick=()=>{
 run(false);
 const hits=[...new Set(move.events.map(q=>q.at))].sort((a,b)=>a-b);
 seek(hits[hitIndex]+.055);
 $('contact').textContent='Impacto '+(hitIndex+1)+'/'+hits.length;
 hitIndex=(hitIndex+1)%hits.length;
};
for(const b of document.querySelectorAll('[data-rate]'))b.onclick=()=>{
 rate=+b.dataset.rate;
 for(const v of document.querySelectorAll('[data-rate]'))v.setAttribute('aria-pressed',b===v);
 run(true);
};
function zoom(delta){distance=clamp(distance+delta,5.6,19);dirty=true;}
$('minus').onclick=()=>zoom(1.3);$('plus').onclick=()=>zoom(-1.3);
$('reset').onclick=()=>{yaw=.64;pitch=.47;distance=11.2;dirty=true};
canvas.onwheel=e=>{e.preventDefault();zoom(e.deltaY*.007)};
let drag;
canvas.onpointerdown=e=>{drag=[e.clientX,e.clientY,yaw,pitch];canvas.setPointerCapture(e.pointerId)};
canvas.onpointermove=e=>{
 if(!drag||!canvas.hasPointerCapture(e.pointerId))return;
 yaw=drag[2]-(e.clientX-drag[0])*.012;
 pitch=clamp(drag[3]+(e.clientY-drag[1])*.009,.08,1.42);dirty=true;
};
canvas.onlostpointercapture=()=>drag=null;
new ResizeObserver(()=>dirty=true).observe(canvas);
const initial=location.hash.slice(1);
choose(Object.hasOwn(roster,initial)?initial:'colosso');
requestAnimationFrame(animate);
