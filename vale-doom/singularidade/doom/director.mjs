import {smooth,clamp} from './geometry.mjs?v=cinema90';
import {OPEN,BLAST_AT} from './sequence.mjs?v=cinema90';

const bell=(a,b,c,x)=>smooth(a,b,x)*(1-smooth(b,c,x));
export function director(clock,q,mode=true,shake=true){
 const blank={yaw:0,pitch:0,dolly:0,roll:0,rig:null,flyby:0};
 if(!mode)return blank;
 const at=clock-OPEN, end=clock-BLAST_AT;
 // The slow approach is fully settled before compression. Only the two
 // beats get a fast camera impulse, and neither changes the scene clock.
 const passage=smooth(.55,7.15,at), outro=smooth(.47,2.5,end);
 const startup=1-smooth(OPEN-.22,OPEN+.82,clock);
 const active=1-outro;
 const look=smooth(.10,OPEN-.24,clock);
 const opening=bell(0,.088,.74,at), release=bell(0,.079,.94,end);
 const oscillate=end>0&&end<.62?Math.sin(end*25)*Math.exp(-end*6.8)*smooth(0,.05,end)*(1-smooth(.45,.62,end)):0;
 const hit=shake?1:0;
 return {
  yaw:active*(.225*passage-.078*startup)+hit*(.020*opening+.031*oscillate),
  pitch:-.221*startup+hit*(-.026*opening+.045*release),
  dolly:active*(-10.6*startup-2.55*passage)+hit*(3.0*opening+4.25*release),
  roll:active*(-.112*passage)+hit*(-.075*opening+.067*release+.057*oscillate),
  rig:{
   aimY:4.9+startup*(-2.72+4.28*look)+active*.69*passage-.97*outro,
   side:active*(.65*startup+.79*passage), aimSide:startup*.79*(1-look),
   focal:1-active*(.065*passage)+hit*(-.075*opening-.12*release)
  },
  flyby:bell(5.5,6.07,7.88,clock)
 };
}

export function lensStone(clock){
 const a=smooth(5.5,7.83,clock), turn=1.02-4.62*a, r=13.32*(1-a)**1.11+1.45;
 return {x:Math.sin(turn)*r,y:5.15+1.84*a+.47*Math.sin(a*Math.PI)+2.16*bell(5.62,6.11,6.74,clock),z:Math.cos(turn)*r,spin:clock*2.75};
}
