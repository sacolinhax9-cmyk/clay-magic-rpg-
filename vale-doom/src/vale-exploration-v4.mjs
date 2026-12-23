import {matTRS} from './math.js';
import {VALE_AREAS,VALE_START,valeGrade,valeRegionId,valeReserved,valeSetpieceReserved} from './vale-layout.js';
import {sectorAt,valeCoast} from './vale-sectors.mjs';

export const JOURNAL_KEY='valeExploration4';
const near=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const TAU=Math.PI*2;
const compass=['N','NE','L','SE','S','SO','O','NO'];
const direction=(a,b)=>compass[(Math.round(Math.atan2(b.x-a.x,a.z-b.z)/(TAU/8))+8)%8];
const DIST=2.7;
const legends=[
 {id:'raizes',sector:'woodland',region:'woods',title:'O canto das raízes',area:'Bosque Dourado',color:[.42,.91,.56],xp:55,kind:'sequence',center:[-159,156],angles:[1.25,-.55,-2.70,-1.63],range:[10,22,20,20],order:[0,1,2],signs:['Semente','Raiz','Folha'],clue:'Primeiro se planta. Depois ela se firma no chão. Só então alcança a luz.'},
 {id:'brejo',sector:'marsh',region:'swamp',title:'Cartografia das águas',area:'Brejo dos Esporos',color:[.39,.85,.77],xp:80,kind:'survey',center:[-132,-118],angles:[1.77,.5,2.91,3.78],range:[28,45,40,43],signs:['Margem','Eco','Neblina'],clue:'Registre a altitude de três pedras de margem, em qualquer ordem. Volte ao marco para completar a carta.'},
 {id:'brasas',sector:'ember',region:'furnace',title:'Memória da forja',area:'Terras da Fornalha',color:[1,.58,.29],xp:105,kind:'pulse',center:[90,-152],angles:[1.3,2.07,2.83,.42],range:[31,38,38,38],signs:['Fornalha I','Fornalha II','Fornalha III'],clue:'As pedras se apagam depois de 75 segundos de jogo. Acenda as três e volte ao marco antes que apaguem.'},
 {id:'espelhos',sector:'arcane',region:'abyss',title:'A carta do céu partido',area:'Abismo Arcano',color:[.77,.62,1],xp:125,kind:'sequence',center:[133,146],angles:[3.87,3.37,4.41,4.73],range:[29,37,40,35],order:[2,0,1],signs:['Lua','Sol','Estrela'],clue:'Primeiro a luz mais distante. Depois a viajante noturna. Por último, quem anuncia o dia.'},
];
export const EXPEDITION_DEFS=Object.freeze(legends.map(Object.freeze));

function solidAt(x,z,obstacles,margin=1.7){
 return obstacles.some(o=>{
  const ox=Array.isArray(o)?o[0]:o?.x, oz=Array.isArray(o)?o[1]:o?.z;
  const r=Array.isArray(o)?o[2]:o?.r??o?.radius;
  return Number.isFinite(r)&&r>0&&(x-ox)**2+(z-oz)**2<(r+margin)**2;
 });
}
const passesRegion=(q,d)=>d.id==='raizes'
 ? ['woods','core','ridge'].includes(valeRegionId(q.x,q.z))&&sectorAt(q.x,q.z)==='woodland'
 : valeRegionId(q.x,q.z)===d.region&&sectorAt(q.x,q.z)===d.sector;
export function buildExplorationLayout({height=valeGrade,obstacles=[],reserved=()=>false}={}){
 const used=[], routes=[], rejected=[];
 function ok(q,d,spacing){
  const {x,z}=q;
  if(!valeCoast(x,z)||!passesRegion(q,d)||valeReserved(x,z)||valeSetpieceReserved(x,z)||reserved(x,z)||solidAt(x,z,obstacles))return false;
  if(Math.hypot(x-VALE_START.x,z-VALE_START.z)<6||used.some(p=>near(p,q)<spacing))return false;
  for(const a of Object.values(VALE_AREAS))if(a!==VALE_AREAS.core&&Math.hypot(x-a.x,z-a.z)<a.r+7)return false;
  const y=height(x,z);
  if(!Number.isFinite(y))return false;
  let step=0;
  for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1],[.7,.7],[-.7,.7],[.7,-.7],[-.7,-.7]]){
   const v=height(x+dx*.85,z+dz*.85);
   if(!Number.isFinite(v))return false;
   step=Math.max(step,Math.abs(y-v));
  }
  if(step>.45)return false;
  q.y=y;
  return true;
 }
 for(const d of legends){
  const local=[],minBetween=d.kind==='pulse'?10:11;
  for(let k=0;k<4;k++){
   const [cx,cz]=d.center,angle=d.angles[k],r=d.range[k];
   let got=null;
   for(let ring=0;ring<27&&!got;ring++){
    const jitter=ring===0?1:Math.max(12,6*ring);
    for(let j=0;j<jitter;j++){
     const a=j*TAU/jitter+(ring%2)*.27;
     const q={x:cx+Math.cos(angle)*r+Math.cos(a)*ring*1.12,z:cz+Math.sin(angle)*r+Math.sin(a)*ring*1.12};
     q.x=Math.round(q.x*4)/4;q.z=Math.round(q.z*4)/4;
     if(!ok(q,d,minBetween)||local.some(p=>near(p,q)<minBetween))continue;
     if(d.kind==='pulse'&&k&&near(local[0],q)>49)continue;
     got=q;break;
    }
   }
   if(!got){rejected.push(d.id);break;}
   local.push(got);
  }
  if(local.length!==4)continue;
  const sites=local.map((q,i)=>Object.freeze({...q,id:d.id+':'+i,routeId:d.id,mark:i-1,label:i?d.signs[i-1]:'Marco da expedição'}));
  used.push(...sites);routes.push(Object.freeze({...d,sites:Object.freeze(sites)}));
 }
 return {routes,sites:routes.flatMap(r=>r.sites),rejected};
}

const empty=()=>({started:false,steps:[],claimed:false,pinned:false,deadline:0,fails:0});
function sanitize(r,src){
 const a=empty();if(!src||typeof src!=='object')return a;
 a.started=src.started===true;
 a.claimed=src.claimed===true;
 if(r.kind==='pulse'&&!a.claimed)a.started=false;
 // Timed attempts intentionally lapse on refresh, but finished expeditions are retained.
 const values=(Array.isArray(src.steps)?src.steps:[]).filter(n=>Number.isInteger(n)&&n>=0&&n<3);
 if(a.claimed)a.steps=r.order??[0,1,2];
 else if(r.kind==='survey')a.steps=[...new Set(values)];
 else if(r.kind==='sequence'){
   for(let i=0;i<r.order.length&&values[i]===r.order[i];i++)a.steps.push(values[i]);
 }
 return a;
}

export function createExplorationProgress(layout,{read=()=>({}),persist=()=>{},reward=()=>({gained:0}),notice=()=>{}}={}){
 let state=Object.fromEntries(layout.routes.map(r=>[r.id,sanitize(r,read()?.[r.id])]));
 let pinned=layout.routes.find(r=>!state[r.id].claimed)?.id??null;
 let clock=0;
 const save=(write=true)=>persist(Object.fromEntries(layout.routes.map(r=>{const q=state[r.id];return [r.id,{started:q.started,steps:q.steps.slice(),claimed:q.claimed}];})),write);
 const live=id=>layout.routes.find(r=>r.id===id);
 function tick(dt){
  clock+=Math.max(0,Math.min(.25,Number(dt)||0));
  for(const r of layout.routes){
   const a=state[r.id];
   if(r.kind==='pulse'&&a.started&&!a.claimed&&a.deadline&&clock>=a.deadline){
    a.started=false;a.deadline=0;a.steps=[];save();
    if(pinned===r.id)notice('As brasas apagaram. Recomece no marco quando quiser.');
   }
  }
 }
 function context(player){
  let best=null,dist=DIST;
  for(const s of layout.sites){
   const st=state[s.routeId], r=live(s.routeId);
   if(st.claimed||(s.mark>=0&&!st.started))continue;
   if(Number.isFinite(player.y)&&Math.abs(player.y-s.y)>1.9)continue;
   const d=near(s,player);
   if(d<dist){
    dist=d;
    const label=s.mark<0
     ? (!st.started?'Ler expedição':st.steps.length===3?'Resgatar recompensa':'Consultar pista')+' · '+r.title
     : (r.kind==='survey'?'Registrar ':r.kind==='pulse'?'Acender ':'Sintonizar ')+s.label;
    best={action:'vale-exploration',label,site:s};
   }
  }
  return best;
 }
 function interact(player){
  // Never trust an external site id for a reward; recheck proximity at use time.
  const ctx=context(player);if(!ctx)return false;
  const n=ctx.site,r=live(n.routeId),a=state[r.id];
  pinned=r.id;
  if(n.mark===-1){
   if(!a.started){
    a.started=true;a.steps=[];a.deadline=r.kind==='pulse'?clock+75:0;save();
    notice(r.title+' · '+r.clue);
   }else if(a.steps.length===3){
    a.claimed=true;a.deadline=0;save(false);
    const xp=reward(r.xp);
    save();
    notice(r.title+' concluída'+(xp?.gained>0?' · +'+xp.gained+' XP.':'.'));
    pinned=layout.routes.find(q=>!state[q.id].claimed)?.id??null;
   }else{
    notice(r.clue+' '+a.steps.length+'/3.');
   }
  }else if(a.steps.includes(n.mark)){
   notice(n.label+' já registrada. '+a.steps.length+'/3.');
  }else if(r.kind==='sequence'&&r.order[a.steps.length]!==n.mark){
   a.fails++;a.steps=[];save();notice('A sequência se desfez. '+r.clue);
  }else{
   a.steps.push(n.mark);save();
   notice(n.label+' · '+a.steps.length+'/3'+(a.steps.length===3?' — volte ao marco.':'.'));
  }
  return true;
 }
 function target(player,id=pinned){
  const r=live(id);if(!r||state[id].claimed)return null;
  const a=state[id];
  if(!a.started||a.steps.length===3)return r.sites[0];
  const left=r.sites.filter(s=>s.mark>=0&&!a.steps.includes(s.mark));
  // A general bearing to the cluster is given for a riddle, without marking
  // which rune is correct. All signs remain readable by exploring in person.
  return left.sort((s,t)=>near(s,player)-near(t,player))[0]??null;
 }
 function reset(){
  state=Object.fromEntries(layout.routes.map(r=>[r.id,empty()]));pinned=layout.routes[0]?.id??null;clock=0;save();
 }
 const select=id=>{if(live(id)&&!state[id].claimed)pinned=id;};
 const report=()=>({pinned, completed:layout.routes.filter(r=>state[r.id].claimed).length, routes:layout.routes.map(r=>{
  const a=state[r.id];return {id:r.id,name:r.title,clue:r.clue,area:r.area,color:r.color.slice(),xp:r.xp,kind:r.kind,started:a.started,steps:a.steps.length,done:a.claimed,left:a.deadline?Math.max(0,Math.ceil(a.deadline-clock)):null};
 })});
 return {tick,context,interact,target,select,reset,report,stage:id=>state[id],layout};
}

function makeMarker(renderer){
 const p=[],n=[],c=[],uv=[];
 const face=(a,b,d,color)=>{
  const s=b.map((v,i)=>v-a[i]),t=d.map((v,i)=>v-a[i]);
  const l=[s[1]*t[2]-s[2]*t[1],s[2]*t[0]-s[0]*t[2],s[0]*t[1]-s[1]*t[0]],len=Math.hypot(...l)||1;
  for(const q of [a,b,d]){p.push(...q);n.push(...l.map(x=>x/len));c.push(...color);uv.push(0,0);}
 };
 const top=[0,.65,0],bot=[0,-.44,0],sides=Array.from({length:6},(_,i)=>[Math.cos(i*TAU/6)*.38,0,Math.sin(i*TAU/6)*.38]);
 for(let i=0;i<sides.length;i++){let j=(i+1)%sides.length;
  face(top,sides[j],sides[i],[.82,.98,1]);face(bot,sides[i],sides[j],[.38,.48,.56]);
 }
 const ore=renderer.mesh({p,n,c,uv});
 p.length=0;n.length=0;c.length=0;uv.length=0;
 for(let i=0;i<6;i++){
  const j=(i+1)%6, a=sides[i].map(v=>v*1.3), b=sides[j].map(v=>v*1.3), d=[a[0]*.7,.28,a[2]*.7],e=[b[0]*.7,.28,b[2]*.7];
  const col=[.38,.32,.28];
  face(a,e,b,col);face(a,d,e,col);face(d,[0,.28,0],e,[.52,.44,.36]);
 }
 return {ore,plinth:renderer.mesh({p,n,c,uv})};
}
export function makeValeExpeditions({renderer,world,progression,notice,reserved,blocked,onOpen,document:doc=globalThis.document}){
 const layout=buildExplorationLayout({obstacles:world.obstacles,reserved,
  height:(x,z)=>valeGrade(x,z)});
 const state=createExplorationProgress(layout,{
  read:()=>progression.state.quest[JOURNAL_KEY],
  persist:(data,write=true)=>{if(!progression.saveProtected){progression.state.quest[JOURNAL_KEY]=data;if(write)progression.save();}},
  reward:xp=>progression.saveProtected?{gained:0}:progression.awardXP(xp),notice
 });
 const visual=makeMarker(renderer);
 let gui=null;
 function draw(p,time,visible=()=>true){
  for(const r of layout.routes){
   const st=state.stage(r.id);
   for(const s of r.sites){
    if(!visible(s.x,s.z,58,6))continue;
    const entered=s.mark<0,done=entered?st.claimed:st.steps.includes(s.mark);
    const alpha=entered?1:!st.started?.2:done?.48:1;
    const f=entered?1.24:.76;
    const glow=done?.13:alpha*(.45+.17*Math.sin(time*2+s.mark));
    const a=matTRS(s.x,s.y-.035,s.z,0,.35*s.mark,0,f,f,f);
    renderer.draw(visual.plinth,a,{scenery:true});
    const yy=s.y+(entered?.95:.69)+.067*Math.sin(time*2.8+s.mark);
    renderer.draw(visual.ore,matTRS(s.x,yy,s.z,0,time*.6+s.mark,0,f,f,f),{tint:r.color,tintAmt:alpha*.87,glow});
    // Counted sparks distinguish the three runes even in a single-color palette.
    if(st.started&&!done&&!entered&&near(p,s)<21){
     for(let i=0;i<=s.mark;i++){
      const t=time*.85+i*TAU/3;
      renderer.draw(visual.ore,matTRS(s.x+Math.cos(t)*.43,yy+.03+i*.08,s.z+Math.sin(t)*.43,0,t,0,.15,.15,.15),{tint:r.color,tintAmt:.95,glow:.55});
     }
    }
   }
  }
 }
 if(doc&&layout.routes.length)gui=createJournal(doc,state,{notice,blocked,onOpen});
 return {...state,draw,hud:p=>gui?.hud(p),get journalOpen(){return gui?.open??false;},closeJournal:()=>gui?.close(),openJournal:()=>gui?.show(),destroy:()=>gui?.destroy()};
}

function createJournal(doc,progress,{blocked=()=>false,onOpen=()=>{}}){
 const el=(tag,attrs={},text='')=>{
  const n=doc.createElement(tag);
  for(const [a,v] of Object.entries(attrs))n.setAttribute(a,v);
  if(text)n.textContent=text;return n;
 };
 const css=el('style');css.textContent=`
 #cm-expedition-journal{width:min(660px,92vw);max-height:86dvh;padding:0;border:1px solid #b59a66;border-radius:18px;background:#1b271f;color:#fff0cb;box-shadow:0 24px 120px #000c;z-index:3}
 #cm-expedition-journal::backdrop{background:#08110caa}
 #cm-expedition-journal [data-inside]{padding:clamp(14px,3vw,24px)}
 #cm-expedition-journal h2{font-size:clamp(19px,4vw,26px);margin:2px 0 9px}
 #cm-expedition-journal p{margin:6px 0 12px;line-height:1.42}
 #cm-expedition-journal h3{font-size:1rem;margin:0 0 4px} #cm-expedition-journal small{color:#ead9ac}
 #cm-expedition-journal [data-grid]{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
 #cm-expedition-journal article{padding:12px;border:1px solid #75694e;border-radius:12px;background:#302d22}
 #cm-expedition-journal article[data-pinned=true]{border-color:#ecbd72;background:#373426}
 #cm-expedition-journal button{cursor:pointer;min-height:40px;color:#fff0cb;background:#4b3b24;border:1px solid #a98f60;border-radius:8px;padding:5px 12px;font-weight:600}
 #cm-expedition-journal button:disabled{cursor:default;opacity:.65}
 #cm-expedition-journal button[data-close]{float:right;font-size:20px;min-width:42px;font-weight:normal}
 #cm-expedition-button{display:grid;gap:2px;white-space:normal;text-align:left;pointer-events:auto}
 #cm-expedition-button small{display:block;color:#ffdea5;font-size:.76em}
 @media(max-width:560px){#cm-expedition-journal [data-grid]{grid-template-columns:1fr;gap:7px}#cm-expedition-journal article{padding:9px}#cm-expedition-journal p{margin:5px 0 7px}}
 `;
 const dialog=el('dialog',{id:'cm-expedition-journal','aria-labelledby':'cm-expedition-title'});
 const inside=el('section',{'data-inside':''}), headline=el('h2',{id:'cm-expedition-title'},'Caderno de Expedições');
 const closeBtn=el('button',{type:'button','aria-label':'Fechar caderno','data-close':''},'×');
 const intro=el('p',{},'Explore os marcos coloridos do Vale. No celular, toque no aviso de interação perto da pedra; no teclado, use T.');
 const grid=el('div',{'data-grid':''});inside.append(closeBtn,headline,intro,grid);dialog.append(inside);
 const launch=el('button',{id:'cm-expedition-button',class:'tool-btn',type:'button','aria-controls':dialog.id,'aria-haspopup':'dialog','aria-expanded':'false'});
 const counter=el('span',{},'Expedições'), meter=el('small');launch.append(counter,meter);
 doc.head.append(css);
 doc.body.append(dialog);
 const link=doc.getElementById('open-explorer-map');
 if(link)link.after(launch);else doc.querySelector('#hud .hud-right')?.append(launch);
 let last=null,was=0;
 const close=()=>{if(dialog.open)dialog.close();};
 function show(){
  if(dialog.open||blocked())return;
  drawCards();onOpen();
  dialog.showModal();launch.setAttribute('aria-expanded','true');closeBtn.focus();
 }
 function drawCards(){
  const info=progress.report();grid.replaceChildren();
  for(const row of info.routes){
   const box=el('article',{'data-pinned':String(info.pinned===row.id)});
   const h=el('h3',{},row.name), area=el('small',{},row.area+' · '+row.xp+' XP');
   const hint=el('p',{},row.clue);
   const go=el('button',{type:'button'},row.done?'Concluída':row.started?row.steps+'/3 · Continuar':'Seguir marco');
   if(row.done)go.disabled=true;
   else go.onclick=()=>{progress.select(row.id);close();};
   box.append(h,area,hint,go);grid.append(box);
  }
 }
 function hud(player){
  const now=performance.now();
  if(now-was<170)return;
  was=now;
  const r=progress.report(),target=progress.target(player);
  const active=r.routes.find(z=>z.id===r.pinned);
  const label=target?direction(player,target)+' · '+Math.round(near(player,target))+' m'+(active?.left==null?'':' · '+active.left+' s'):r.completed+'/'+r.routes.length+' concluídas';
  if(label!==last){
   counter.textContent='Expedições · '+r.completed+'/'+r.routes.length;
   meter.textContent=label;last=label;
  }
 }
 launch.onclick=show;
 closeBtn.onclick=close;
 dialog.addEventListener('close',()=>{launch.setAttribute('aria-expanded','false');launch.focus({preventScroll:true});});
 dialog.addEventListener('click',e=>{if(e.target===dialog)close();});
 return {get open(){return dialog.open;},show,close,hud,destroy(){launch.remove();dialog.remove();css.remove();}};
}
