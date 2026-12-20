import * as T from 'three';

export const pages=[
 ['bolsa','equipamento'],['atributos','perfil'],['feiticos','estudo'],['artefatos','reserva']
];
let reading={};
export function writeProgress(value){reading=value;refreshSheets();}
export const W=720,H=920;
const ink='#2d231c', olive='#394836', muted='#604533', burgundy='#703c39', accent='#9c662c';
const palette={bolsa:olive,equipamento:olive,atributos:burgundy,perfil:burgundy,feiticos:'#523965',estudo:'#523965',artefatos:olive,reserva:olive};
const boxes={};
function type(ctx,t,x,y,s=22,color=ink,align='left',bold=false){
 ctx.font=(bold?'bold ':'')+s+'px Georgia, serif';ctx.fillStyle=color;ctx.textAlign=align;ctx.textBaseline='alphabetic';ctx.fillText(t,x,y);
}
function line(c,x,y,a,b,col=accent,w=2){c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(a,b);c.stroke();}
function gem(c,x,y,r,col=accent){c.fillStyle=col;c.beginPath();c.moveTo(x,y-r);c.lineTo(x+r*.73,y);c.lineTo(x,y+r);c.lineTo(x-r*.73,y);c.closePath();c.fill();}
function panel(c,x,y,w,h,picked=false,hue=olive){
 const g=c.createLinearGradient(0,y,0,y+h);g.addColorStop(0,picked?'rgba(118,143,89,.30)':'rgba(79,46,20,.26)');g.addColorStop(.52,'rgba(112,73,35,.12)');g.addColorStop(1,'rgba(255,231,168,.21)');
 c.fillStyle=g;c.beginPath();c.roundRect(x,y,w,h,12);c.fill();
 c.strokeStyle=picked?hue:'rgba(105,66,37,.65)';c.lineWidth=picked?5:2.5;c.stroke();
 c.beginPath();c.roundRect(x+5,y+5,w-10,h-10,9);c.strokeStyle='rgba(255,235,176,.57)';c.lineWidth=1.6;c.stroke();
}
function sprig(c,x,y,scale,flip=1,col=olive){
 c.save();c.translate(x,y);c.scale(scale*flip,scale);
 c.strokeStyle=col;c.lineWidth=2.4;c.beginPath();c.moveTo(0,0);c.bezierCurveTo(15,6,51,3,83,-23);c.stroke();
 for(let k=0;k<5;k++){
  const a=11+k*13,b=-.33*k*k;
  for(const side of [-1,1]){
   c.fillStyle=col;c.beginPath();c.moveTo(a,b);c.quadraticCurveTo(a-4,b+13*side,a+12,b+17*side);c.quadraticCurveTo(a+20,b+8*side,a,b);c.fill();
   line(c,a,b,a+11,b+11*side,'rgba(223,186,121,.6)',.9);
  }
 }
 c.restore();
}
function crest(c,x,y,kind='gem',col=accent,size=36){
 c.save();c.translate(x,y);c.scale(size/36,size/36);c.lineWidth=2.6;c.strokeStyle=col;
 for(let i=0;i<2;i++){c.beginPath();c.arc(0,0,30-i*6,0,2*Math.PI);c.stroke();}
 for(let j=0;j<8;j++){let a=j*Math.PI/4;gem(c,Math.cos(a)*35,Math.sin(a)*35,3.5,col);}
 if(kind==='circulo'){
  for(let i=0;i<2;i++){c.beginPath();for(let k=0;k<3;k++){let a=(k/3)*Math.PI*2+i*Math.PI/3-Math.PI/2;const p=[Math.cos(a)*17,Math.sin(a)*17];if(k)c.lineTo(...p);else c.moveTo(...p)}c.closePath();c.stroke()}
 }else if(kind==='raio'){
  c.beginPath();c.moveTo(4,-18);c.lineTo(-12,2);c.lineTo(-2,2);c.lineTo(-5,18);c.lineTo(13,-3);c.lineTo(3,-3);c.closePath();c.stroke();
 }else if(kind==='lamina'){
  for(let d of [-1,1]){line(c,-11*d,14,12*d,-15,col,3);line(c,-13*d,8,-4*d,16,col,2.5);gem(c,12*d,-15,3,col)}
 }else gem(c,0,0,15,col);
 c.restore();
}
function frame(c,id,title,kicker,num){
 const col=palette[id];
 c.save();
 c.beginPath();c.roundRect(58,54,604,812,26);c.strokeStyle='rgba(106,67,36,.56)';c.lineWidth=2;c.stroke();
 c.beginPath();c.roundRect(66,62,588,796,21);c.strokeStyle='rgba(145,102,51,.37)';c.lineWidth=1.6;c.stroke();
 for(const [x,y,f] of [[82,105,1],[638,105,-1],[82,835,1],[638,835,-1]])sprig(c,x,y,.89,f,col);
 type(c,kicker,360,98,18,muted,'center',true);
 type(c,title,360,178,62,col,'center',true);
 line(c,106,203,614,203,col,2);gem(c,360,203,8,col);
 line(c,109,781,611,781,accent,1.5);gem(c,360,781,7,col);
 type(c,num,360,828,22,col,'center',true);
 c.restore();
}
function hit(regs,kind,id,x,y,w,h){regs.push({kind,id,x,y,w,h})}

const headings={
 bolsa:['Inventário','BOLSA DO VIAJANTE','I'],
 equipamento:['Equipamentos','CONJUNTO ATIVO','II'],
 atributos:['Atributos','CADERNO DE TREINAMENTO','III'],
 perfil:['Ficha de campo','CADERNO DE TREINAMENTO','IV'],
 feiticos:['Feitiços','MAGIAS DO PERSONAGEM','V'],
 estudo:['Feitiços extras','COMPRA E EQUIPAMENTO','VI'],
 artefatos:['Artefatos','CAPÍTULO RESERVADO','VII'],
 reserva:['Grimório','CLAY MAGIC','VIII']
};
function draw(c,id){
 const r=[];boxes[id]=r;
 const hue=palette[id];
 frame(c,id,...headings[id]);
 function row(y,label,desc='',target='',symbol='gem'){
  panel(c,96,y,528,88,false,hue);crest(c,150,y+44,symbol,hue,26);
  type(c,label,201,y+38,label.length>25?23:29,ink,'left',true);
  if(desc)type(c,desc,201,y+65,21,muted);
  if(target)hit(r,'focus',target,96,y,528,88);
 }
 switch(id){
  case 'bolsa':
   row(265,'Moedas',String(reading.coins??0),'book-open-spells');
   row(378,'Fragmentos de missão',reading.fragments??'0 / 8','book-quest-items');
   row(491,'Ajustes','Som, visual e câmera','book-game-settings');
   break;
  case 'equipamento':
   row(245,reading.hero??'Personagem','Trocar personagem','characters');
   (reading.equipped??[]).forEach((v,i)=>row(350+i*97,v[0],v[1],'book-open-spells','lamina'));
   break;
  case 'atributos':
   (reading.attributes??[]).forEach((v,i)=>row(236+i*102,v[1],v[2],'ability:'+v[0]));
   break;
  case 'perfil':
   crest(c,360,356,'circulo',hue,104);
   type(c,reading.health??'',360,540,32,ink,'center',true);
   type(c,reading.points??'',360,590,26,muted,'center');
   break;
  case 'feiticos':
   (reading.spells??[]).slice(0,5).forEach((v,i)=>row(225+i*100,v,'Magia própria',v.includes('Rajada')?'energy-level':'','raio'));
   break;
  case 'estudo':
   (reading.extras??[]).forEach((v,i)=>row(278+i*126,v[0],v[1],'extra:'+i,'lamina'));
   type(c,(reading.coins??0)+' moedas',360,620,30,hue,'center',true);
   break;
  case 'artefatos':
   crest(c,360,373,'gem',hue,99);
   type(c,'Ainda não há artefatos no jogo.',360,551,27,ink,'center');
   break;
  default: crest(c,360,415,'gem',hue,88);
 }
}
export function pageHit(id,uv){
 if(!uv||!id)return null;
 const x=(['bolsa','atributos','feiticos','artefatos'].includes(id)?1-uv.x:uv.x)*W,y=uv.y*H;
 return boxes[id]?.find(a=>x>=a.x&&x<=a.x+a.w&&y>=a.y&&y<=a.y+a.h);
}
const maps=new Map();
function sheetMap(id,base,mirror){
 const key=id+'-'+mirror;
 if(maps.has(key))return maps.get(key).tex;
 const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;
 const ctx=canvas.getContext('2d');
 const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.flipY=false;tex.anisotropy=4;
 maps.set(key,{ctx,tex,base,id,mirror});refreshSheet(maps.get(key));return tex;
}
function refreshSheet({ctx,tex,base,id,mirror}){
 ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle='#d9ba83';ctx.fillRect(0,0,W,H);
 if(base)ctx.drawImage(base,0,0,W,H);
 if(mirror)ctx.setTransform(-1,0,0,1,W,0);
 draw(ctx,id);tex.needsUpdate=true;
}
export function refreshSheets(){for(const a of maps.values())refreshSheet(a)}
export function paintSheet(group,id,back){
 const candidates=[];group.traverse(o=>{if(o.isMesh&&!o.userData.impressaoVerso)candidates.push(o)});
 candidates.sort((a,b)=>b.geometry.attributes.position.count-a.geometry.attributes.position.count);
 const mesh=candidates[0];if(!mesh)return;
 if(!mesh.userData.papel){
  mesh.userData.papel=true;mesh.material=mesh.material.clone();
  mesh.userData.paperImage=mesh.material.map?.image;
  // Print against the original planar coordinates instead of stretching each
  // horizontal line with the paper's torn contour. The mesh keeps all folds.
  const pos=mesh.geometry.attributes.position, uv=mesh.geometry.attributes.uv;
  for(let i=0;i<uv.count;i++)uv.setXY(i,Math.abs(pos.getX(i))/2.415,(pos.getZ(i)+1.435)/2.87);
  uv.needsUpdate=true;
 }
 const isLeft=k=>['bolsa','atributos','feiticos','artefatos'].includes(k);
 mesh.userData.folio=id;
 mesh.material.map=sheetMap(id,mesh.userData.paperImage,isLeft(id));
 mesh.material.side=back?T.FrontSide:T.DoubleSide;mesh.material.needsUpdate=true;
 let verso=mesh.children.find(o=>o.userData.impressaoVerso);
 if(back){
  if(!verso){
   verso=new T.Mesh(mesh.geometry,mesh.material.clone());
   verso.userData.impressaoVerso=true;verso.frustumCulled=false;mesh.add(verso);
  }
  verso.visible=true;verso.material.side=T.BackSide;
  verso.material.map=sheetMap(back,mesh.userData.paperImage,true);verso.material.needsUpdate=true;
 }else if(verso)verso.visible=false;
}
export function flatPage(canvas,id){
 canvas.width=W;canvas.height=H;
 const c=canvas.getContext('2d');
 draw(c,id);
}
