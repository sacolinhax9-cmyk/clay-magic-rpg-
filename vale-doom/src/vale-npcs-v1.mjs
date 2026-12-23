import {matTRS} from './math.js';
import {VALE_AREAS, VALE_START, valeGrade, valeReserved, valeSetpieceReserved, valeRegionId} from './vale-layout.js';
import {sectorAt, valeCoast} from './vale-sectors.mjs';
import {slimeSpawns} from './slime-enemy.mjs?v=vale-vivo2-fix1';

export const CONTRACT_SAVE='valeContracts1';
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const inRange=(p,s,r=2.65)=>dist(p,s)<r&&(!Number.isFinite(p.y)||Math.abs(p.y-s.y)<1.8);
const TAU=Math.PI*2;
const MAX_CLOCK=120000;
const people=[
 {id:'ivo',name:'Ivo do Musgo',title:'Vigia do Bosque',bio:'Meu turno acaba quando a trilha ficar tranquila. Você topa uma patrulha?',at:[-144,162],zone:['woodland'],palette:[.30,.55,.42],accent:[.94,.76,.34],style:'cap'},
 {id:'nara',name:'Nara das Águas',title:'Herborista do Brejo',bio:'Não arranque as plantas da margem. As maduras já soltaram bulbos perto das pedras.',at:[-139,-89],zone:['marsh'],palette:[.35,.62,.56],accent:[.73,.53,.34],style:'hat'},
 {id:'bruna',name:'Bruna Rubra',title:'Ferreira da Fornalha',bio:'Com três escórias de cores diferentes eu consigo testar o esmalte sem aquecer a forja toda.',at:[104,-122],zone:['ember'],region:'furnace',palette:[.55,.27,.18],accent:[.94,.64,.38],style:'apron'},
 {id:'elo',name:'Elo do Horizonte',title:'Cartógrafo do Abismo',bio:'A distância no meu mapa engana. Só posso publicar a rota depois que alguém pisar nos dois mirantes.',at:[122,126],zone:['arcane'],region:'abyss',palette:[.46,.38,.66],accent:[.86,.71,.91],style:'hood'}
];
export const CONTRACT_DEFS=[
 {id:'slimes',npc:'ivo',kind:'hunt',label:'Patrulha dos slimes',desc:'Derrote slimes no Bosque Dourado e volte ao Ivo. As moedas de cada slime continuam caindo normalmente.',goal:4,coins:16,xp:35,repeat:{goal:6,coins:9,xp:18},targets:[]},
 {id:'bulbos',npc:'nara',kind:'gather',label:'O remédio da margem',desc:'Recolha três bulbos que brilham nas margens. Entregue os bulbos à Nara para preparar o remédio.',goal:3,coins:24,xp:60,seed:[[-100,-102],[-157,-102],[-154,-137]],targets:['Bulbo de Pérola','Bulbo de Hortelã','Bulbo de Neblina'],tint:[.58,.92,.76]},
 {id:'esmalte',npc:'bruna',kind:'gather',label:'O teste do esmalte',desc:'Recolha três amostras de escória fora da arena. Use a bancada ao lado da Bruna para fabricar a placa de teste.',goal:3,coins:34,xp:75,seed:[[116,-112],[67,-130],[129,-148]],targets:['Escória de Cobre','Escória de Basalto','Escória Rubra'],tint:[1,.49,.22],bench:true},
 {id:'mirantes',npc:'elo',kind:'survey',label:'Dois olhos para o abismo',desc:'Alcance os dois mirantes. As anotações entram no mapa quando você pisar perto das referências; depois, volte a Elo.',goal:2,coins:40,xp:95,seed:[[92,128],[140,108]],targets:['Mirante da Lua','Mirante do Véu'],tint:[.73,.65,1]}
];
const stationDefs=[
 {id:'mural',kind:'board',name:'Mural de Ofícios',at:[-147,163],zone:['woodland']},
 {id:'bancada',kind:'bench',name:'Bancada da Bruna',at:[109,-122],zone:['ember'],region:'furnace'}
];
export function buildNpcLayout(world,expeditionSites=[]){
 const points=[], byId={},bad=[];
 const height=(x,z)=>world.groundHeight?.(x,z)??valeGrade(x,z);
 function candidate(cx,cz,def,kind,id){
  const firstPass=kind==='npc'||kind==='board';
  for(let ring=0;ring<=23;ring++){
   const count=ring===0?1:Math.max(10,5*ring);
   for(let j=0;j<count;j++){
    const a=j*TAU/count+ring*.61;
    const x=Math.round((cx+ring*1.05*Math.cos(a))*4)/4,z=Math.round((cz+ring*1.05*Math.sin(a))*4)/4;
    if(!valeCoast(x,z)||!def.zone.includes(sectorAt(x,z))||def.region&&valeRegionId(x,z)!==def.region)continue;
    if(valeSetpieceReserved(x,z)||valeReserved(x,z)&&!(firstPass&&def.zone[0]==='woodland'&&Math.hypot(x-VALE_START.x,z-VALE_START.z)>9&&Math.hypot(x-VALE_START.x,z-VALE_START.z)<18))continue;
    if(Object.entries(VALE_AREAS).some(([key,v])=>key!=='core'&&Math.hypot(x-v.x,z-v.z)<v.r+6))continue;
    const y=height(x,z), r=kind==='bench'||kind==='board'?1.45:1.08;
    if(!Number.isFinite(y)||world.collide?.(x,z,r,y))continue;
    const s={x,z,y,id,kind};
    if(expeditionSites.some(q=>dist(s,q)<5.7)||points.some(q=>dist(s,q)<5.2))continue;
    let safe=true;
    for(const [u,v] of [[+.9,0],[-.9,0],[0,+.9],[0,-.9]]){
     if(Math.abs(y-height(x+u,z+v))>.39||world.collide?.(x+u,z+v,.48,height(x+u,z+v)))safe=false;
    }
    if(!safe)continue;
    return s;
   }
  }
  return null;
 }
 function add(def,kind){
  const s=candidate(...def.at,def,kind,def.id);
  if(s){Object.assign(s,def,{kind});byId[def.id]=s;points.push(s);}else bad.push(def.id);
 }
 for(const p of people)add(p,'npc');
 for(const p of stationDefs)add(p,p.kind);
 const contracts=[];
 for(const d of CONTRACT_DEFS){
  const npc=byId[d.npc];
  if(!npc||d.bench&&!byId.bancada){bad.push(d.id);continue;}
  const find=[];
  for(const [i,a] of (d.seed||[]).entries()){
   const n=candidate(...a,npc,d.kind,d.id+':'+i);
   if(!n)break;
   Object.assign(n,{contract:d.id,index:i,label:d.targets[i],tint:d.tint});
   find.push(n);points.push(n);
  }
  if(d.seed&&find.length!==d.seed.length){bad.push(d.id);for(const n of find)points.splice(points.indexOf(n),1);continue;}
  contracts.push({...d,sites:find,npcObject:npc});
 }
 const hunts=slimeSpawns(world);
 return {points,byId,contracts,bad,hunts};
}

export function createContracts(layout,{progression,notice=()=>{},now=()=>Date.now(),slimeAvailable=true}){
 let pinned=null;
 let handled=new WeakSet();
 const empty=()=>({active:false,count:0,sites:[],trips:0,last:0});
 const rules=(d,s)=>s.trips>0&&d.repeat?d.repeat:d;
 let state={};
 function rehydrate(){
  const raw=progression.state.quest[CONTRACT_SAVE];
  state=Object.fromEntries(layout.contracts.map(d=>{
   const v=raw?.[d.id],s=empty();
   s.trips=Number.isInteger(v?.trips)?Math.max(0,Math.min(100000,v.trips)):0;
   s.last=Number.isFinite(v?.last)?Math.max(0,Math.min(now(),v.last)):0;
   s.active=v?.active===true&&(!s.trips||!!d.repeat);
   if(s.active&&d.kind==='hunt')s.count=Number.isInteger(v.count)?Math.max(0,Math.min(rules(d,s).goal,v.count)):0;
   if(s.active&&d.kind!=='hunt'){
    s.sites=[...new Set((Array.isArray(v.sites)?v.sites:[]).filter(i=>Number.isInteger(i)&&i>=0&&i<d.sites.length))];s.count=s.sites.length;
   }
   return [d.id,s];
  }));
  pinned=layout.contracts.find(d=>state[d.id].active)?.id??null;
 }
 rehydrate();
 function save(write=true){if(progression.saveProtected)return;progression.state.quest[CONTRACT_SAVE]=JSON.parse(JSON.stringify(state));if(write)progression.save();}
 const get=id=>layout.contracts.find(d=>d.id===id);
 const clock=s=>Math.max(0,Math.ceil((s.last+MAX_CLOCK-now())/1000));
 function next(d,s){
  if(progression.saveProtected)return 'protected';
  if(d.kind==='hunt'&&(!slimeAvailable||!layout.hunts.length))return 'missing';
  if(s.active)return s.count>=rules(d,s).goal?'ready':'active';
  if(s.trips&&!d.repeat)return 'done';
  if(s.trips&&clock(s))return 'wait';
  return 'offer';
 }
 const officer=(d,o)=>o===d.npc||o==='mural'&&d.npc==='ivo';
 const seller=(d,o)=>d.bench?o==='bancada':o===d.npc;
 function perform(id,verb,station,player){
  const d=get(id),s=state[id], spot=layout.byId[station];
  if(!d||!s||!spot||!inRange(player,spot)||progression.saveProtected)return false;
  const stage=next(d,s);
  if(verb==='accept'&&stage==='offer'&&officer(d,station)){
   s.active=true;s.count=0;s.sites=[];pinned=id;save();
   notice('Contrato aceito · '+d.label);return true;
  }
  if(verb==='claim'&&stage==='ready'&&seller(d,station)){
   const r=rules(d,s);
   s.trips++;s.last=now();s.active=false;s.count=0;s.sites=[];
   pinned=layout.contracts.find(v=>state[v.id].active)?.id??null;
   // Commit completion into the same quest record before the coin API persists it.
   save(false);progression.awardCoins(r.coins);const xp=progression.awardXP(r.xp);save();
   notice((d.bench?'Placa de teste fabricada':'Contrato concluído')+' · +'+r.coins+' moedas'+(xp?.gained?' · +'+xp.gained+' XP':''));return true;
  }
  return false;
 }
 function enemyDefeated(e){
  if(!e||e.kind!=='slime'||e.alive!==false||e.isBoss||handled.has(e))return false;
  handled.add(e);
  const s=state.slimes, d=get('slimes');if(!d||!s?.active||next(d,s)!=='active')return false;
  s.count++;save();
  const earned=Number(e.clayDrop)>0?' · +'+e.clayDrop+(e.clayDrop===1?' moeda':' moedas'):'';
  notice((s.count>=rules(d,s).goal?'Patrulha pronta · volte ao Ivo':'Patrulha · '+s.count+'/'+rules(d,s).goal+' slimes')+earned+'.');
  return true;
 }
 function mark(n){
  const d=get(n.contract),s=state[n.contract];
  if(!d||next(d,s)!=='active'||s.sites.includes(n.index))return false;
  s.sites.push(n.index);s.count=s.sites.length;save();
  notice(n.label+' · '+s.count+'/'+d.goal+(s.count===d.goal?' · volte para a entrega.':''));
  return true;
 }
 function update(player,enemies){
  for(const e of enemies||[])if(e.alive&&handled.has(e))handled.delete(e);
  const d=get('mirantes'),s=state.mirantes;
  if(!d||next(d,s)!=='active')return;
  for(const n of d.sites)if(inRange(player,n,3.35))mark(n);
 }
 function context(player){
  let best=null;
  for(const n of layout.points){
   if(n.kind==='survey')continue;
   if(n.kind==='gather'&&(next(get(n.contract),state[n.contract])!=='active'||state[n.contract].sites.includes(n.index)))continue;
   if(!inRange(player,n)||best&&dist(player,n)>=dist(player,best.site))continue;
   const prefix={npc:'Conversar com ',board:'Ler ',bench:'Usar ',gather:'Recolher '}[n.kind];
   best={action:'vale-contract',label:prefix+(n.name||n.label),site:n};
  }
  return best;
 }
 function status(){
  return {pinned,completed:layout.contracts.filter(d=>state[d.id].trips>0).length,
   contracts:layout.contracts.map(d=>{const s=state[d.id], r=rules(d,s),stage=next(d,s);
    return {id:d.id,name:d.label,npc:d.npc,npcName:d.npcObject.name,kind:d.kind,desc:d.desc,stage,completed:s.trips,progress:s.count,goal:r.goal,coins:r.coins,xp:r.xp,wait:stage==='wait'?clock(s):0,bench:!!d.bench};
   })};
 }
 function target(player,id=pinned){
  const d=get(id);if(!d)return null;const s=state[id],stage=next(d,s);
  if(stage==='ready')return d.bench?layout.byId.bancada:d.npcObject;
  if(stage!=='active')return d.npcObject;
  const candidates=d.kind==='hunt'?layout.hunts:d.sites.filter(q=>!s.sites.includes(q.index));
  return [...candidates].sort((a,b)=>dist(player,a)-dist(player,b))[0]??d.npcObject;
 }
 const reset=()=>{handled=new WeakSet();rehydrate();save();};
 return {perform,enemyDefeated,update,context,status,target,reset,layout,pickup:n=>mark(n),activeSite:n=>{const d=get(n.contract),s=state[n.contract];return !!d&&next(d,s)==='active'&&!s.sites.includes(n.index);},pin:id=>{if(get(id))pinned=id;}};
}

function buildShapes(renderer){
 let p=[],n=[],c=[],uv=[];
 function face(a,b,d,color){
  const u=b.map((x,i)=>x-a[i]),v=d.map((x,i)=>x-a[i]),w=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
  const l=Math.hypot(...w)||1;for(const q of [a,b,d]){p.push(...q);n.push(...w.map(x=>x/l));c.push(...color);uv.push(0,0);}
 }
 function finish(){
  const m=renderer.mesh({p,n,c,uv});p=[];n=[];c=[];uv=[];return m;
 }
 function blob(x,y,z,sx,sy,sz,col,rot=0){
  const d=10,rings=6, s=Math.sin(rot),k=Math.cos(rot);
  const q=(i,j)=>{
   const v=i*Math.PI/rings,t=j*TAU/d;
   const yy=Math.cos(v)*sy,xx=Math.sin(v)*Math.cos(t)*sx;
   return [x+xx*k-yy*s,y+yy*k+xx*s,z+Math.sin(v)*Math.sin(t)*sz];
  };
  for(let i=0;i<rings;i++)for(let j=0;j<d;j++){
   const ab=q(i,j),ba=q(i,j+1),a=q(i+1,j), b=q(i+1,j+1), c0=col.map(v=>v*(.89+.11*Math.sin((j+i*.7)*2.8)**2));
   if(i>0)face(ab,ba,a,c0);if(i<rings-1)face(a,ba,b,c0);
  }
 }
 function box(x,y,z,sx,sy,sz,col){
  const q=[[x-sx,y-sy,z-sz],[x+sx,y-sy,z-sz],[x+sx,y+sy,z-sz],[x-sx,y+sy,z-sz],[x-sx,y-sy,z+sz],[x+sx,y-sy,z+sz],[x+sx,y+sy,z+sz],[x-sx,y+sy,z+sz]];
  for(const [i,j,k,l] of [[0,3,2,1],[4,5,6,7],[0,4,7,3],[1,2,6,5],[3,7,6,2],[0,1,5,4]]){face(q[i],q[j],q[k],col);face(q[i],q[k],q[l],col);}
 }
 const models={};
 for(const a of people){
  const cloth=a.palette,tag=a.accent, dark=cloth.map(x=>x*.64),skin=[.75,.48,.32],brown=[.27,.18,.14],ink=[.052,.04,.04],ivory=[.96,.89,.73];
  blob(0,.62,0,.31,.42,.20,cloth);
  blob(0,.83,.03,.31,.15,.21,dark);
  blob(0,1.27,.015,.25,.24,.202,skin);
  blob(0,1.15,.19,.075,.034,.023,tag);
  for(const k of [-1,1]){
   blob(k*.29,.66,.035,.099,.24,.105,dark,k*.29);
   blob(k*.355,.47,.07,.083,.092,.09,skin,k*.38);
   blob(k*.139,.22,0,.112,.23,.12,dark);
   blob(k*.14,.073,.055,.13,.076,.175,brown);
   blob(k*.104,1.295,.196,.041,.038,.023,ivory);
   blob(k*.102,1.295,.216,.019,.031,.012,ink);
   blob(k*.236,1.244,.017,.048,.078,.06,skin);
  }
  blob(0,1.25,.214,.038,.037,.043,skin);
  blob(.12,.78,.205,.038,.052,.025,tag);
  for(let i=0;i<5;i++)blob(-.13+i*.065,.43,.169,.014,.021,.013,tag);
  const strap=[.37,.23,.11];blob(.02,.66,.202,.035,.286,.025,strap,-.54);
  if(a.style==='cap'){
   blob(0,1.45,0,.36,.095,.28,tag);blob(-.05,1.54,-.02,.29,.16,.24,cloth,.18);
   blob(.24,1.57,.015,.035,.136,.036,[.72,.91,.53],-.60);
  }else if(a.style==='hat'){
   blob(0,1.46,.018,.37,.06,.31,brown);blob(0,1.55,.01,.264,.16,.245,tag);
   blob(-.18,1.47,.255,.057,.056,.048,[.82,.52,.67]);
  }else if(a.style==='apron'){
   blob(0,.60,.191,.255,.26,.045,tag);box(0,.51,.234,.107,.059,.02,brown);
   blob(0,1.45,.005,.252,.14,.24,dark);blob(0,1.39,.11,.263,.05,.14,tag);
   box(.415,.48,.10,.026,.15,.027,brown);box(.415,.60,.11,.087,.047,.053,[.55,.55,.55]);
  }else{
   blob(0,1.48,-.018,.29,.22,.255,cloth);blob(.15,1.57,-.019,.14,.16,.104,dark,-.31);
   blob(0,.99,.09,.29,.10,.20,tag);blob(.37,.48,.13,.072,.13,.065,tag,-.22);
  }
  models[a.id]=finish();
 }
 const wood=[.37,.25,.16],woodEdge=[.58,.40,.23], light=[.92,.79,.54];
 box(-.55,.65,0,.055,.65,.073,wood);box(.55,.65,0,.055,.65,.073,wood);
 box(0,1.13,0,.64,.44,.076,wood);box(0,1.56,.015,.74,.065,.108,woodEdge);
 for(const [j,x] of [-.40,0,.40].entries()){
  box(x,1.17+j*.03,.089,.153,.272,.006,light.map(v=>v*(1-j*.07)));
  box(x,1.33+j*.03,.097,.109,.022,.009,[.57,.27,.19]);
  for(let i=0;i<3;i++)box(x,1.22+j*.03-i*.061,.098,.096-i*.016,.011,.005,[.45,.36,.23]);
 }
 models.mural=finish();
 for(const x of [-.55,.55])for(const z of [-.24,.24])box(x,.31,z,.076,.31,.069,wood);
 box(0,.68,0,.72,.088,.377,woodEdge);
 box(.39,.81,.05,.22,.066,.13,[.30,.34,.37]);box(.39,.91,.05,.32,.049,.09,[.42,.48,.51]);
 box(-.39,.81,.07,.025,.043,.18,wood);box(-.39,.85,.205,.10,.059,.031,[.42,.48,.51]);
 blob(-.18,.80,-.17,.095,.06,.083,[.78,.37,.21]);
 models.bancada=finish();
 box(0,.055,0,.19,.045,.16,[.41,.26,.21]);box(0,.114,0,.161,.019,.128,[.32,.79,.76]);
 blob(0,.146,0,.067,.017,.058,[.81,.92,.87]);models.placa=finish();
 blob(0,.13,0,.16,.14,.14,[.63,.84,.55]);
 blob(0,.26,0,.035,.13,.036,[.38,.69,.41]);
 blob(.09,.32,0,.108,.041,.063,[.53,.87,.45],.32);
 blob(-.09,.29,0,.11,.038,.064,[.55,.88,.52],-.21);
 models.gather=finish();
 box(0,.20,0,.28,.20,.25,[.47,.40,.62]);box(0,.42,0,.3,.056,.26,[.70,.62,.80]);
 blob(0,.64,0,.139,.21,.106,[.67,.73,1]);
 models.survey=finish();
 blob(0,.07,0,.081,.08,.06,[1,.83,.38]);blob(0,.245,0,.064,.10,.057,[1,.83,.38]);models.flag=finish();
 return models;
}

const beacon=['N','NE','L','SE','S','SO','O','NO'];
function uiBearing(a,b){return beacon[(Math.round(Math.atan2(b.x-a.x,a.z-b.z)/(TAU/8))+8)%8];}
function journal(doc,core,onOpen,player,blocked){
 const el=(type,t='',props={})=>{const a=doc.createElement(type);a.textContent=t;for(const [k,v] of Object.entries(props))a.setAttribute(k,v);return a;};
 const d=el('dialog','',{id:'vale-contract-dialog','aria-labelledby':'vale-contract-title'});
 const pane=el('section'), close=el('button','Fechar',{type:'button','data-close':''}), head=el('h2','',{id:'vale-contract-title'}), lead=el('p'), cards=el('div');pane.append(close,head,lead,cards);d.append(pane);
 const css=el('style',`
 #vale-contract-dialog{width:min(570px,92vw);max-height:84dvh;border:1px solid #b19a66;border-radius:16px;background:#24372d url('./assets/ui/quest-clay-krea.webp?v=vale-vivo2') center/100% 100% no-repeat;color:#fff0cf;padding:0;box-shadow:0 20px 90px #000c}
 #vale-contract-dialog::backdrop{background:#110b13aa}#vale-contract-dialog>section{padding:clamp(15px,4vw,25px)}
 #vale-contract-dialog [data-close]{float:right}#vale-contract-dialog h2{font-size:24px;margin:0 0 8px}
 #vale-contract-dialog p{font-size:14px;line-height:1.4;margin:8px 0}#vale-contract-dialog h3{margin:2px 0 5px;font-size:16px}
 #vale-contract-dialog article{background:#333e34e8;border-radius:10px;border:1px solid #746079;margin:10px 0;padding:10px}
 #vale-contract-dialog button{min-height:42px;padding:6px 12px;margin:4px 5px 0 0;border-radius:8px;border:1px solid #aa8b61;background:#463420;color:#fff0cf;font-weight:bold}
 #vale-contract-dialog b{display:block;font-size:13px;color:#eace9d;margin:5px 0}
 #vale-contract-hud{display:block;color:#ffe1a9;font-size:clamp(10px,1.8vw,12px);margin-top:6px;line-height:1.22}
 #vale-contract-hud[hidden]{display:none}
 `);
 const hud=el('small','',{id:'vale-contract-hud',hidden:''});
 doc.head.append(css);doc.body.append(d);doc.getElementById('quest-body')?.append(hud);
 let station=null,last='',stamp=0;
 function render(){
  const s=station, all=core.status().contracts;
  head.textContent=s.name;
  lead.textContent=s.bio||(s.kind==='board'?'Escolha um ofício. Outros moradores pagam ao receber o trabalho em mãos.':'Separe a escória e use a bancada para fabricar a placa de teste.');
  cards.replaceChildren();
  for(const q of all){
   if(s.kind==='npc'&&s.id!==q.npc||s.kind==='bench'&&!q.bench)continue;
   const item=el('article'),h=el('h3',q.name),desc=el('p',q.desc);
   const rewards=el('b',q.coins+' moedas · '+q.xp+' XP');
   item.append(h,desc,rewards);
   const text={offer:'Disponível · '+q.npcName,active:q.progress+'/'+q.goal+' · em andamento',ready:'Pronto para entrega · '+(q.bench?'Bancada da Bruna':q.npcName),done:'Já entregue',wait:'Nova patrulha em '+q.wait+' s',missing:'Slimes indisponíveis nesta sessão',protected:'Progresso protegido: contrato indisponível'};
   item.append(el('p',text[q.stage]));
   if(q.stage==='offer'&&(q.npc===s.id||q.npc==='ivo'&&s.kind==='board')){
    const b=el('button','Aceitar contrato',{type:'button'});
    b.onclick=()=>{if(core.perform(q.id,'accept',s.id,player()))d.close();else render();};item.append(b);
   }else if(q.stage==='ready'&&(q.bench?s.kind==='bench':s.id===q.npc)){
    const b=el('button',q.bench?'Fabricar e entregar':'Entregar e receber',{type:'button'});
    b.onclick=()=>{if(core.perform(q.id,'claim',s.id,player()))d.close();else render();};item.append(b);
   }else if(!['done','missing','protected','wait'].includes(q.stage)){
    const b=el('button','Marcar no HUD',{type:'button'});b.onclick=()=>{core.pin(q.id);d.close();};item.append(b);
   }
   cards.append(item);
  }
 }
 function show(site){
  if(d.open||blocked?.())return;
  station=site;render();onOpen?.();d.showModal();close.focus();
 }
 close.onclick=()=>d.close();d.addEventListener('click',e=>{if(e.target===d)d.close();});
 function update(p){
  const t=performance.now();if(t-stamp<160)return;stamp=t;
  const s=core.status(),q=s.contracts.find(n=>n.id===s.pinned),spot=core.target(p);
  if(!q||!spot){hud.hidden=true;last='';return;}
  const next=q.name+' · '+(q.stage==='ready'?'Entregar':q.stage==='offer'?'Visitar':q.progress+'/'+q.goal)+' · '+uiBearing(p,spot)+' '+Math.round(dist(p,spot))+' m';
  hud.hidden=false;if(last!==next){hud.textContent=next;last=next;}
 }
 return {get open(){return d.open;},show,hud:update,close:()=>d.open&&d.close()};
}
export function makeValeNpcs({world,renderer,progression,expeditionSites=[],notice,player,blocked,onOpen,slimeAvailable,document=globalThis.document}){
 const layout=buildNpcLayout(world,expeditionSites);
 const core=createContracts(layout,{progression,notice,slimeAvailable});
 const models=buildShapes(renderer);
 const gui=document?journal(document,core,onOpen,player,blocked):null;
 const solids=layout.points.filter(n=>['npc','bench','board'].includes(n.kind)).map(n=>({n,collider:[n.x,n.z,n.kind==='npc'?.35:.73,'quest-static']}));
 function collide(x,z,r=.29,y){
  for(const {n,collider:o} of solids){
   const top=n.kind==='bench'?.82:n.kind==='board'?1.56:1.5;
   if(Number.isFinite(y)&&y>n.y+top)continue;
   if((x-o[0])**2+(z-o[1])**2<(o[2]+r)**2)return o;
  }
  return null;
 }
 function draw(p,t,visible=()=>true){
  const status=core.status().contracts;
  for(const n of layout.points){
   if(!visible(n.x,n.z,59,5)||n.contract&&!core.activeSite(n))continue;
   const y=world.groundHeight?.(n.x,n.z)??n.y;
   const looking=n.kind==='npc'&&dist(n,p)<9?Math.atan2(p.x-n.x,p.z-n.z):n.kind==='gather'?t*.9:.5;
   const lift=n.kind==='gather'?.05+.038*Math.sin(t*2+n.index):0;
   const bob=n.kind==='npc'?1+.012*Math.sin(t*2.5+n.x):1;
   const props=n.kind==='gather'||n.kind==='survey'?{tint:n.tint,tintAmt:.55,glow:.25}:{};
   renderer.draw(models[n.id]??models[n.kind],matTRS(n.x,y+lift,n.z,0,looking,0,1,bob,1),props);
   if(n.kind==='bench'&&status.some(x=>x.id==='esmalte'&&x.completed>0))renderer.draw(models.placa,matTRS(n.x-.15,y+.75,n.z+.03,0,looking,0,1,1,1),{glow:.2});
   const ready=n.kind==='npc'&&status.find(x=>x.npc===n.id&&(x.stage==='offer'||x.stage==='ready'));
   if(ready&&dist(n,p)<31)renderer.draw(models.flag,matTRS(n.x,y+1.9+.035*Math.sin(t*2),n.z,0,looking,0,1,1,1),{glow:.45});
  }
 }
 function interact(p){
  const ctx=core.context(p);if(!ctx)return false;
  if(ctx.site.kind==='gather')return core.pickup(ctx.site);
  gui?.show(ctx.site);return true;
 }
 return {...core,draw,interact,collide,hud:p=>gui?.hud(p),get open(){return gui?.open??false;},close:()=>gui?.close()};
}
