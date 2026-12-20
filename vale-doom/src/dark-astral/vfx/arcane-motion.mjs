export const TAU=2*Math.PI;
export const clamp=x=>Math.max(0,Math.min(1,x));
export const ease=(a,b,x)=>{const u=clamp((x-a)/(b-a));return u*u*(3-2*u);};
export const hash=i=>{const x=Math.sin(i*37.92+10)*12345.67;return x-Math.floor(x);};
export const SEAL_OFF=2.76;

export function sealStage(t,band,theta,release=1.84,end=SEAL_OFF){
 const q=((theta/TAU)%1+1)%1, start=.047*band+q*.36;
 const close=release+.035*(2-band)+(1-q)*.22;
 const body=ease(start,start+.115,t)*(1-ease(close,Math.min(end,close+.20),t));
 const hot=ease(start-.025,start+.038,t)*(1-ease(start+.066,start+.22,t))*body;
 const draw=ease(0,.50,t);
 const fade=ease(release,end,t);
 return {body,hot,scale:(.81+.19*draw)*(1-.34*fade),
   z:(band-1)*(.42*(1-draw)-.45*fade)};
}

export function sealSparks(t,release=1.84,count=24){
 const bits=[];
 for(let i=0;i<count;i++){
  const k=hash(i+4),a=i*2.39996;
  const spawn=.018+k*.22, death=release+.04+k*.24;
  const opening=t<release, u=(t-(opening?spawn:death))/(opening?.57:.48);
  if(u<=0||u>=1)continue;
  const r=opening?2.59-u*(.67+k*.53):1.48+u*(.56+k*.63);
  const ang=a+(opening?1:-1)*u*(.45+k*.52);
  const z=(opening?1-u:u)*(hash(i+91)-.5)*1.27;
  const power=Math.sin(Math.PI*u)**.76, delta=.07+.09*power;
  const pos=[r*Math.cos(ang),r*Math.sin(ang),z];
  const tail=[(r+(opening?delta:-delta))*Math.cos(ang-.032),(r+(opening?delta:-delta))*Math.sin(ang-.032),z-.07*(k-.5)];
  bits.push({pos,tail,power,i});
 }
 return bits;
}

export const trailWidth=(u)=>Math.sin(Math.PI*clamp(u))**.72*(.38+.62*clamp(u));
