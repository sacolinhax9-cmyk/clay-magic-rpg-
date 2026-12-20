export const FRAMES=12, CELL=512, FPS=12;
const atlas=new Image();
atlas.src=new URL('./disco-quadros.webp?v=quadros77',import.meta.url).href;
export function onCosmicReady(fn){if(atlas.complete&&atlas.naturalWidth)fn();else atlas.addEventListener('load',fn,{once:true});}
export function frameIndex(t,reduce=false){return ((Math.floor(t*FPS*(reduce?.5:1))%FRAMES)+FRAMES)%FRAMES;}
function ink(p,r,stops){
 const g=p.createRadialGradient(0,0,0,0,0,r);
 for(const [s,v] of stops)g.addColorStop(s,v);
 p.fillStyle=g;p.fillRect(-r,-r,r*2,r*2);
}
export function drawCosmic(g,x,y,base,t,p,reduce=false,selected=null){
 const r=base*p.body;
 if(r<.4||!atlas.complete||atlas.naturalWidth!==2048)return;
 const squash=.92+.043*Math.sin(t*.63);
 g.save();g.translate(x,y);g.rotate(-.13);g.scale(r,r*squash);
 ink(g,4.15,[[0,'#c0556e35'],[.44,'#e9816b28'],[.69,'#e9816b31'],[1,'#e9816b00']]);
 const frame=selected??frameIndex(t,reduce);
 const d=6.92;
 g.drawImage(atlas,(frame%4)*CELL,Math.floor(frame/4)*CELL,CELL,CELL,-d/2,-d/2,d,d);
 g.restore();
}
