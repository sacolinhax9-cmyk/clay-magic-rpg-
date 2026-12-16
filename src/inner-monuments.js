// Art attached only to the existing paired posts. All spans begin above 2.4 m.
import { branch, ellipsoid as clay } from './scenery.js';
import { branch as tube, crystal } from './gl.js';
import { tuft } from './biome-decoration.js';
import { TAU } from './math.js';

function grove(b,x,y,z) {
  // Two climbing roots twist round the trunk and meet above the trail.
  const side=z<5 ? 1 : -1;
  const spine=t=>[x+.15*t*side-.43*Math.sin(t*Math.PI),
    y+2.48+1.75*Math.sin(t*Math.PI/2), z+side*2.95*(1-Math.cos(t*Math.PI/2))];
  branch(b,[x,y-.09,z],[x,y+2.65,z],.339,.267,'754138',10);
  for(let k=0;k<3;k++){
    const a=k*TAU/3;
    const wind=t=>[x+.24*Math.sin(a+t*4),y+2.56*t,z+.23*Math.cos(a+t*4)];
    for(let j=0;j<7;j++) tube(b,wind(j/7),wind((j+1)/7),.098,.098,'a86941',6);
  }
  for(let j=0;j<12;j++){
    const p=spine(j/12),q=spine((j+1)/12);
    tube(b,p,q,.32,.32,j%4?'905334':'9c5f37',10);
    clay(b,...p,.325,.33,.325,'905334',0,7,4);
    if(j%3===0){
      const [px,py,pz]=p;
      const tip=[px+.38*side,py+.63,pz+.12];
      branch(b,p,tip,.16,.072,'754138',6);
      clay(b,...tip,.97,.56,.87,['256853','408653','599e59','317766'][j/3],j,10,6);
      clay(b,tip[0]+.24,tip[1]+.33,tip[2],.64,.43,.61,'79a744',j,8,5);
      if(j>3){
        const end=[px+.19,py-.91,pz+.07];
        tube(b,p,end,.038,.014,'537544',5);
        clay(b,...end,.1,.16,.1,'ffc95c',0,6,4);
      }
    }
  }
  tuft(b,x,y,z,.61,'swamp');
}

function lookout(b,x,y,z,h) {
  const tall=h>3;
  const s=tall?1:.62, top=y+h;
  branch(b,[x,y-.08,z],[x,top,z],.34,.23,'d59a56',10);
  for(let i=0;i<12;i++){
    const a=i*TAU/12,c=Math.cos(a),d=Math.sin(a);
    const point=(r,v)=>[x+s*c*r,top+s*v,z+s*d*r];
    tube(b,point(.17,-.54),point(1.22,.06),s*.095,s*.059,'edb660',6);
    clay(b,...point(1.06,.08),.45*s,.24*s,.46*s,i%2?'ffae29':'ed8729',a,7,4);
  }
  clay(b,x,top+.34*s,z,1.44*s,.57*s,1.42*s,'dc9d4f',x,18,9);
  for(let i=0;i<8;i++){
    const t=TAU*i/8;
    clay(b,x+.88*s*Math.sin(t),top+.71*s,z+.88*s*Math.cos(t),.18*s,.09*s,.17*s,'fff190',t,6,4);
  }
  if(!tall) return;
  clay(b,x,top+.9,z,.96,.14,.96,'844a2a',0,14,4);
  for(let i=0;i<6;i++){
    const a=i*TAU/6,px=x+.71*Math.cos(a),pz=z+.71*Math.sin(a);
    tube(b,[px,top+.9,pz],[px,top+1.96,pz],.066,.064,'804328',7);
    clay(b,px,top+1.7,pz,.104,.16,.104,'fff28d',a,6,4);
  }
  clay(b,x,top+2,z,1.12,.36,1.12,'dc9d4f',0,14,6);
  clay(b,x,top+2.27,z,.64,.22,.64,'ffbd2c',0,12,5);
  tube(b,[x,top+2.38,z],[x,top+3.45,z],.055,.036,'7e4429',6);
  for(let i=0;i<6;i++){
    const at=j=>[x+.22*j,top+3.29+.09*Math.sin(j),z+.12*Math.sin(j)];
    tube(b,at(i),at(i+1),.15-i*.023,.127-i*.023,'ff922a',7);
  }
}

function ruin(b,x,y,z,h,hex) {
  const stone=['705479','9c7e9e','c19fad'];
  const rise=h/5;
  for(let i=0;i<5;i++){
    const tint=stone[(i+Math.floor(x))%3];
    clay(b,x,y+rise*(i+.5),z,.34,rise*.67,.34,tint,i,9,5);
    if(i===0 || i===4) clay(b,x,y+rise*(i+.8),z,.37,.103,.37,'d9b395',i,9,4);
  }
  crystal(b,x,y+h,z,.27,hex);
  tuft(b,x+.14,y,z,.72,'swamp');
  tuft(b,x-.14,y+h-.12,z,.48,'abyss');
  if(z>-7) return;
  const side=x<26?1:-1;
  // Interlocking voussoirs stop short of the missing central keystone.
  for(let j=0;j<(side>0?6:5);j++){
    const a=j*.215;
    const px=x+side*2.2*(1-Math.cos(a)), py=y+2.86+1.87*Math.sin(a);
    const pz=z+side*.1*(1-Math.cos(a));
    clay(b,px,py,pz,.415,.415,.44,stone[j%3],a,10,6);
    clay(b,px,py,pz+.39,.19,.16,.07,j%2?'bc78a2':'e7ba88',a,7,4);
    if(j%2===0){
      const end=[px-.16,py-.55-.16*Math.cos(j),pz+.43];
      branch(b,[px,py+.11,pz+.39],end,.05,.026,'615778',6);
      clay(b,...end,.105,.18,.11,'e889ca',0,6,4);
    }
  }
}

export function decoratePost(b,x,y,z,size,hex) {
  if(x===-24.1 || x===-23.8) grove(b,x,y,z);
  else if(Math.abs(x)===1.8 && z>27) lookout(b,x,y,z,size);
  else if(x>24 && z<0 && z>=-8) ruin(b,x,y,z,size,hex);
  else return false;
  return true;
}
