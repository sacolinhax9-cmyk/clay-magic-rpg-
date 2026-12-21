import {branch} from './scenery.js';
import {crystal,ellipsoid} from './gl.js';
import {VALE_AREAS,valeRoadDistance,woodlandFieldMask} from './vale-layout.js?v=folhas-3d';

const plans={
 core:{body:'65894a',top:'9aba69',count:10,style:'mounds'},
 arena:{body:'985d42',top:'db9257',count:9,style:'steps'},
 ruins:{body:'6b5975',top:'d5a3ec',count:7,style:'monolith'},
 woods:{body:'696333',top:'8aa850',count:8,style:'mounds'},
 ridge:{body:'9f6650',top:'f0ae64',count:7,style:'fungi'},
 swamp:{body:'3d5951',top:'8bb782',count:16,style:'fungi'},
 desert:{body:'a9653b',top:'e1a965',count:15,style:'steps'},
 porcelain:{body:'8ab2c5',top:'cfedf3',count:13,style:'crystals'},
 furnace:{body:'3b3037',top:'f28d43',count:17,style:'basalt'},
 abyss:{body:'4c365c',top:'c58df0',count:14,style:'monolith'},
};
export function valeDressing(H){
 const shapes=[];
 for(const [id,p] of Object.entries(plans)){
  const a=VALE_AREAS[id];
  for(let i=0;i<p.count;i++){
   const angle=(i+.36)*Math.PI*2/p.count;
   const r=a.r+5+(i%3)*3.9;
   const x=a.x+r*Math.cos(angle),z=a.z+r*Math.sin(angle);
   if(valeRoadDistance(x,z)<10||Math.abs(x)>230||Math.abs(z)>230)continue;
   if(Object.values(VALE_AREAS).some(b=>b!==a&&Math.hypot(x-b.x,z-b.z)<b.r+3))continue;
   const y=H(x,z);
   if(p.style==='fungi'&&!woodlandFieldMask(x,z,y))continue;
   const s=(id==='core'||id==='woods'||id==='ridge'?1.1:1.7)+(i%4)*.48;
   const ball=(b,dy,sx,sy,sz,c)=>ellipsoid(b,x,y+dy,z,sx,sy,sz,c,angle,12,7,.09);
   shapes.push({x,z,range:id==='core'?60:92,build(b){
    switch(p.style){
     case 'mounds':
       ball(b,.08,s*1.08,s*.55,s*.77,p.body);
       ball(b,s*.36,s*.79,s*.38,s*.59,p.top);
       break;
     case 'fungi':
       ball(b,.13,s*.84,.24,s*.65,p.body);
       branch(b,[x,y,z],[x+.18*s,y+1.55*s,z],.23*s,.13*s,p.body,9);
       ellipsoid(b,x+.18*s,y+1.53*s,z,.87*s,.27*s,.71*s,p.top,angle,12,6,.08);
       for(let j=0;j<3;j++){
        const u=angle+j*2.1;
        ellipsoid(b,x+.18*s+.37*s*Math.cos(u),y+1.74*s,z+.36*s*Math.sin(u),.13*s,.065*s,.15*s,id==='swamp'?'d2e8a8':'ffdba3',u,8,4);
       }
       break;
     case 'crystals':
       ball(b,0,s*1.12,s*.49,s*.71,p.body);
       crystal(b,x,y+.34*s,z,s*.76,p.top);
       crystal(b,x-.58*s,y+.20*s,z+.16*s,s*.47,'88c7e3');
       break;
     case 'monolith':
       ball(b,.05,s*.76,s*.24,s*.68,p.body);
       branch(b,[x,y,z],[x+.19*s,y+1.62*s,z],.52*s,.31*s,p.body,7);
       ball(b,1.28*s,.44*s,.08*s,.43*s,p.top);
       crystal(b,x+.19*s,y+1.72*s,z,s*.29,p.top);
       break;
     case 'basalt':
       ball(b,0,s*.95,s*.47,s*.73,p.body);
       for(let j=0;j<4;j++){
        const t=angle+j*1.8, u=x+.59*s*Math.cos(t),v=z+.59*s*Math.sin(t);
        const h=s*(.64+.38*((i+j)%4));
        branch(b,[u,y-.33,v],[u+.10*s,y+h,v],.27*s,.23*s,j%3?'4c3a40':'6d453e',6);
        if(j===1)crystal(b,u,y+h-.03,v,.18*s,p.top);
       }
       break;
     case 'steps':
       for(let j=0;j<4;j++){
        const u=1-j*.17;
        ball(b,(.18+j*.37)*s,s*u,s*.23,s*u*.72,j%2?p.top:p.body);
       }
       break;
    }
   }});
  }
 }
 return shapes;
}
