import {writeFileSync} from 'node:fs';
import {valeGround,valeColor} from '../src/vale-game-world.js';
const n=100,b=[];
for(let j=0;j<n;j++)for(let i=0;i<n;i++){
 const x=(i+.5)*500/n-250,z=(j+.5)*500/n-250,y=valeGround(x,z);
 const l=Math.min(1.1,Math.max(.66,.91+(valeGround(x-2,z-2)-valeGround(x+2,z+2))*.028));
 const c=valeColor(x,y,z).map(v=>Math.round(Math.min(1,v*l)*255).toString(16).padStart(2,'0')).join('');
 b.push('<rect x="'+i*5+'" y="'+j*5+'" width="5.04" height="5.04" fill="#'+c+'"/>');
}
writeFileSync(new URL('../assets/vale/atlas.svg',import.meta.url),'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 500 500">'+b.join('')+'</svg>\n');
