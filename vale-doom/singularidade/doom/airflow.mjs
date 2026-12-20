import {TAU,clamp,smooth} from './geometry.mjs?v=cinema90';
import {diskView,lensedPoint} from './accretion.mjs?v=disco91';

const fract=x=>x-Math.floor(x);
const hot=[['200,135,129','222,154,145'],['225,112,100','255,134,106'],['250,120,96','255,169,120'],['255,192,141','255,245,216']];

// The inner end accelerates and flattens while the loose dust arrives at
// several heights. This is staged visual motion, not a fluid simulation.
export function flowPoint(i,age,t){
 const u=clamp(age), seed=fract(i*.61803399), height=fract(i*.41421356)*2-1;
 const radial=1.24+(2.65+1.76*seed)*(1-u)**1.84;
 const turn=TAU*seed-2.25*u-3.92*u**3-.24*Math.sin(i*2.13)*u;
 const wave=(.10+.12*seed)*Math.sin(turn*1.34+t*.78+i);
 const y=((1-u)**1.52)*(1.26*height+wave)+(1-u)*.14*Math.sin(turn+i);
 return {radial,turn,y,heat:smooth(.48,.94,u)};
}
export function makeAirflow(P,center,height,r,p,t,calm=false,light=false){
 if(r<2||p.disk<.027)return null;
 const [x,y,depth,s]=center, view=diskView(P,center,height,r,1), unit=r/s, moved=calm?2.5:t;
 const material=p.disk;
 const runs=[[],[]], specks=[[],[]], mirages=[];
 const count=light?32:52, steps=light?8:14;
 function transfer(a,b,heat,opacity,width){
  if(opacity<.035||Math.min(a[2],b[2])<1.1)return;
  const f=a[2]<depth?1:0, g=b[2]<depth?1:0;
  const put=(side,l,m)=>runs[side].push({a:l,b:m,heat,opacity,width});
  if(f===g){put(f,a,b);return;}
  const k=(depth-a[2])/(b[2]-a[2]), cross=[a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k,depth,a[3]+(b[3]-a[3])*k];
  put(f,a,cross);put(g,cross,b);
 }
 for(let i=0;i<count;i++){
  const age=fract(i*.75487766+moved*(.186+(i%8)*.005));
  const length=.084+(i%7)*.018;
  const wind=(i%4===0), fleck=i%3===0;
  let prev=null;
  for(let j=0;j<=steps;j++){
   const v=j/steps, a=age-(1-v)*length;
   if(a<0){prev=null;continue;}
   const q=flowPoint(i,a,moved), rr=q.radial*unit;
   const dest=P(Math.cos(q.turn)*rr,height+q.y*unit,Math.sin(q.turn)*rr);
   const last=q.heat, kind=Math.min(3,Math.floor(last*3.99));
   const fade=smooth(0,.14,a)*(1-smooth(.93,1,a))*smooth(0,.55,v)*material;
   const opacity=fade*(wind?.81:.59)*(.54+last*.50), width=Math.max(.6,r*((wind?.043:.015)*(1-last)+.016+.013*last)*(.42+.58*v));
   if(prev){
    transfer(prev.point,dest,kind,opacity,width);
    // Only the hottest back-side streaks are duplicated by the lens;
    // no closed ellipse or filled ring surrounds the shadow.
    if(kind>=2&&dest[2]>depth&&prev.point[2]>depth&&i%3!==1){
     const side=clamp(.5-view.inclination*2.2);
     for(const below of [false,true]){
      const u=lensedPoint(x,y,r,view,prev.q.turn,prev.q.radial,below);
      const b=lensedPoint(x,y,r,view,q.turn,q.radial,below);
      mirages.push({a:u,b,heat:kind,opacity:opacity*(below?.16+.43*(1-side):.18+.71*side),width:width*(below?.47:.82)});
     }
    }
   }
   if(fleck&&j===steps&&opacity>.11)specks[dest[2]<depth?1:0].push({point:dest,heat:kind,opacity:opacity*1.42,size:Math.max(.65,r*(.008+(i%4)*.0025))});
   prev={point:dest,q};
  }
 }
 return {runs,specks,mirages,x,y,r};
}

export function drawAirflow(g,flow,front){
 if(!flow)return;
 const layer=front?1:0;
 const bucket=(lines,lens=false)=>{
  const bins=new Map();
  for(const item of lines){
   const glow=layer===1&&!lens?1:0;
   const alpha=Math.min(10,Math.round(item.opacity*11)), width=Math.max(1,Math.round(item.width*1.3));
   if(alpha<1)continue;
   const key=[item.heat,glow,alpha,width];
   const id=key.join('/');
   if(!bins.has(id))bins.set(id,[key,[]]);
   bins.get(id)[1].push(item);
  }
  for(const [[heat,glow,alpha,width],list] of bins.values()){
   g.beginPath();for(const {a,b} of list){g.moveTo(a[0],a[1]);g.lineTo(b[0],b[1]);}
   g.strokeStyle='rgba('+hot[heat][glow]+','+alpha/11+')';g.lineWidth=width/1.3;g.stroke();
  }
 };
 g.save();g.lineCap='round';
 if(front){
  g.save();g.beginPath();g.rect(flow.x-flow.r*10,flow.y-flow.r*10,flow.r*20,flow.r*20);
  g.moveTo(flow.x+flow.r*.99,flow.y);g.arc(flow.x,flow.y,flow.r*.99,0,TAU);g.clip('evenodd');
  bucket(flow.mirages,true);g.restore();
 }
 bucket(flow.runs[layer]);
 for(const {point,heat,opacity,size} of flow.specks[layer]){
  g.beginPath();g.arc(point[0],point[1],size,0,TAU);g.fillStyle='rgba('+hot[heat][layer]+','+clamp(opacity)+')';g.fill();
 }
 g.restore();
}
