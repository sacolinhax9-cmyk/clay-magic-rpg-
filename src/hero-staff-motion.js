import {smooth} from './math.js';

// Seconds to settle and to release. All channels share the same beat.
export const timing={
 cogumela:{strike:[1.25,.49],cast:[1.55,.73]},
 mage:{strike:[1.40,.56],cast:[1.75,.88]},
 nexus:{strike:[1.60,.65],cast:[1.95,.99]}
};
export function staffPose(hero,clip,t,rot){
 const cast=clip==='cast', heavy=hero==='nexus';
 const [end,fire]=timing[hero][clip];
 const start=fire-(cast?.19:.21);
 const ramp=(a,b)=>smooth(a,b,t);
 const gather=ramp(0,start)*(1-ramp(start,fire));
 const drive=ramp(start,fire)*(1-ramp(fire+.055,end-.09));
 const settle=ramp(fire,fire+.16)*(1-ramp(fire+.16,end));
 const lag=ramp(start+.065,fire+.065)*(1-ramp(fire+.14,end));
 const step=ramp(start-.09,fire)*(1-ramp(fire+.22,end));
 const lift=.046*Math.sin(Math.PI*step);
 const side=hero==='mage'?-1:1;
 const pitch=(cast?-.105:-.085)*gather+(cast?.083:.16)*drive-.028*settle;
 const yaw=side*((cast?.1:.22)*gather-(cast?.075:.19)*drive);
 const roll=side*(.056*gather-.075*drive);
 const bob=-(heavy?.065:.045)*gather+(cast?.028:-.027)*drive-.014*settle;
 const reach=(cast?-.32:-.41)*gather+(cast?.36:.49)*drive+.065*lag;
 const sweep=side*((cast?-.21:-.26)*gather+(cast?.08:.24)*lag);
 const counter=cast ? (heavy?-.48:-.29)*gather+(heavy?.19:.37)*drive : .26*gather-.32*drive;
 const arm=(pitch,yaw,roll)=>({pitch,yaw,roll});
 const arms=[arm(counter,-yaw,side*(.2*gather+(cast?.23:0)*drive)),arm(reach, -.68*yaw,sweep)];
 if(side<0)arms.reverse();
 const foot=lead=>({forward:lead?.14*step:0,lateral:0,lift:lead?lift:0,toe:lead?lift*2:0,planted:!lead||lift<.003});
 const knee=.24*gather+.15*drive;
 // Cogumela's staff stays bound to the hand through the existing skin weights.
 const rotations={
  Spine:[pitch,yaw,roll],Head:[-.45*pitch,-.52*yaw,-.52*roll],
  LeftArm:[reach*.81,-yaw*.55,sweep*.68],LeftForeArm:[-.14*gather,.08*drive,.06*lag],
  LeftHand:[.17*lag-.09*gather,0,.10*lag],
  RightArm:[counter,.12*gather,.23*gather-.15*drive],RightForeArm:[-.21*gather,0,0],
  LeftUpLeg:[-.52*knee-.24*step,0,0],LeftLeg:[knee+lift*3,0,0],LeftFoot:[-.48*knee+.24*step-lift*3,0,0],
  RightUpLeg:[-.52*knee,0,0],RightLeg:[knee,0,0],RightFoot:[-.48*knee,0,0]
 };
 return {x:0,y:0,z:0,rot,moving:0,gaitRun:0,gaitAir:false,gaitAirAge:0,land:0,phase:0,
  ninja:{clip,isStaff:true,rotations,arms,spine:[pitch,yaw,roll],fire,
   motion:{left:foot(side>0),right:foot(side<0),run:0,ground:0,air:false,pivot:0,cape:0,rise:0,squash:0,reach:0,spring:0,pitch,yaw,roll,bob}}};
}
