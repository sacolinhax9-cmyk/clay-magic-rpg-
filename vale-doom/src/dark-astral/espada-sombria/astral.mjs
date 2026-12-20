import {trailWidth} from '../vfx/arcane-motion.mjs?v=2';
import {rows} from './model.mjs?v=rastros-v16';
export const castSeconds=2;
const clamp=x=>Math.max(0,Math.min(1,x));
const smooth=(a,b,x)=>{const q=clamp((x-a)/(b-a));return q*q*(3-2*q);};
const rgb=(r,g,b)=>[r,g,b];
const indigo=rgb(110,70,255),violet=rgb(216,71,255),lilac=rgb(229,157,255),white=rgb(253,211,255);
function envelope(y){
  const i=rows.findIndex(row=>row[0]>=y);
  if(i<=0)return i===0?rows[0].slice(1):[0,0];
  const [a,w,z]=rows[i-1], [b,W,Z]=rows[i], f=(y-a)/(b-a);
  return [w+(W-w)*f,z+(Z-z)*f];
}
const bladePoint=(edge,y,depth,drift=0,tipDepth=depth)=>{
  const [w,z]=envelope(y);
  // Turn the last segment into a straight 3D continuation of the cutting edge.
  const settle=smooth(2.30,2.80,y);
  const x=w+.016+drift, straight=.038+(3.14-y)*.14;
  return [edge*(x+(straight-x)*settle),y,
    depth*(z+.096+drift*.5)*(1-settle)+tipDepth*.115*settle];
};
const hash=i=>Math.sin(i*91.719+17.94)*.5+.5;

export function sampleAstral(seconds,elapsed=Infinity,reduced=false){
  const t=reduced?0:seconds;
  const casting=elapsed>=0&&elapsed<castSeconds;
  const charge=casting?smooth(0,.29,elapsed)*(1-smooth(.72,1.67,elapsed)):0;
  const wave=casting?smooth(.28,.43,elapsed)*(1-smooth(1.15,1.82,elapsed)):0;
  const head=-1.26+4.59*smooth(.27,1.31,elapsed);
  const strokes=[];
  const add=(p,width,rgb,alpha,glow=0,taper=false)=>{
    if(alpha>.014)strokes.push({p,width,rgb,alpha,glow,world:true,
      ...(taper?{weights:p.map((_,i)=>Math.min(1,trailWidth(i/(p.length-1))*1.42))}:{})});
  };
  // Detached wisps climb the blade edges. No full turns or crossover loops.
  for(let j=0;j<5;j++){
    const edge=j%2?1:-1;
    const phase=(j*.219+t*(.29+j*.012))%1;
    const life=smooth(0,.16,phase)*(1-smooth(.75,1,phase));
    const tip=-.16+3.16*phase;
    const length=.43+hash(j+13)*.38, az=j*2.26+t*.84;
    const p=Array.from({length:17},(_,i)=>{
      const f=i/16,y=Math.max(-1.02,tip-length*(1-f));
      const curve=Math.sin(Math.PI*f);
      return bladePoint(edge,y,Math.sin(az+f*.80),.031+curve*(.047+charge*.045),Math.sin(az+.4));
    });
    add(p,1.9+charge*.7,j%3===0?indigo:violet,life*.69,life*.18,true);
    add(p.slice(6,16),.76,j%3===0?lilac:white,life*.83,life*.045,true);
  }
  // Fine sparks rise and break away from the moving edge without trailing a helix.
  for(let j=0;j<(reduced?6:14);j++){
    const phase=(hash(j*3+1)+t*(.36+hash(j*11)*.20))%1;
    const life=Math.sin(Math.PI*phase), y=-.95+phase*3.93, edge=j%2?1:-1;
    const d=Math.sin(j*3.13+t*.83);
    const drift=.045+hash(j*7+2)*.12+phase*.035;
    add([bladePoint(edge,y-.075,d,drift-.016),bladePoint(edge,y,d,drift)],.59+life*.47,
      j%4===0?lilac:violet,life*.65,.06*life);
  }
  if(casting&&!reduced){
    const inhale=smooth(0,.09,elapsed)*(1-smooth(.27,.38,elapsed));
    for(let j=0;j<8;j++){
      const a=j*2.399, d=Math.sin(a), x=Math.cos(a);
      const r=.47-.28*smooth(0,.38,elapsed),y=-.982+(hash(j+50)-.5)*(.84-.60*smooth(.04,.37,elapsed));
      add([[x*(r+.10),y-.04,d*(r+.10)],[x*r,y,d*r]],.63,j%3?lilac:indigo,inhale*.69,inhale*.10);
    }
    // When cast, a brighter paired crest shoots up the edges and evaporates at the tip.
    for(const edge of [-1,1]){
      const p=Array.from({length:21},(_,i)=>{
        const f=i/20, y=Math.max(-1.10,head-1.13*(1-f));
        return bladePoint(edge,y,.79*edge,.032+Math.sin(Math.PI*f)*.116);
      });
      add(p,4.4,violet,wave*.88,wave*.25,true);
      add(p.slice(8),1.28,white,wave*.96,wave*.07,true);
      // Each spark breaks forward from the tip; nothing hooks back around it.
      for(let j=0;j<4;j++){
        const dt=(elapsed-1.13-j*.042)/(.41+j*.035);
        if(dt<=0||dt>=1)continue;
        const spread=(.04+j*.017)*dt, y=3.03+dt*(.28+j*.064);
        const x=edge*(.048+spread), z=(j-1.5)*.032*dt+edge*.092;
        add([[x,y-.055-dt*.12,z],[x+edge*.009,y,z]],.8+j*.11,j%2?white:lilac,Math.sin(Math.PI*dt)*.77,.08);
      }
    }
  }
  return {seconds:t,charge,wave,head,strokes};
}

// Scalar mirror of the GPU skin function for non-WebGL browsers.
export function shadeAstral(r,g,b,p,nz,fx){
  const [x,y,z]=p, luma=r*.25+g*.35+b*.40;
  const hue=.52+.48*Math.sin(y*7.1-fx.seconds*4.25+z*8+x*3.4);
  const ember=hue**7;
  const cast=Math.max(0,1-Math.abs(y-fx.head)/.72)**2*fx.wave;
  const rim=(1-Math.min(1,Math.abs(nz)))**2;
  const gem=Math.exp(-(((y+.982)*5.0)**2)-((x*6)**2))*Math.min(1,Math.abs(z)*2.6);
  const relief=.60*r+.40*g;
  const rimGlow=rim*(.45+.55*luma);
  const values=[
    .067+.35*luma+.35*r+.18*ember+.19*rimGlow+gem*(.22+.17*fx.charge)+cast*.39,
    .018+.17*luma+.21*g+.059*ember+.055*rimGlow+gem*(.075+.085*fx.charge)+cast*.16,
    .20+.39*luma+.23*b+.18*relief+.25*ember+.25*rimGlow+gem*(.28+.23*fx.charge)+cast*.41
  ];
  // Soft shoulder keeps the facets visible when the pulse reaches the crystal.
  return values.map(v=>v<=.76?v:.76+.24*(1-Math.exp(-(v-.76)*4.17)));
}
