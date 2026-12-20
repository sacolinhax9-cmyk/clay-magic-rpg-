// Replace only the raised ornaments. Keep the origin, runes and ring geometry.
const TAU=2*Math.PI;
export const TIP_COUNT=24;
const elevatedTip=([ink,,points])=>ink===0&&points.length===8&&points[0][1]===0&&points.at(-1)[1]===0&&points.some(p=>p[1]>0);
const radius=([x,,z])=>Math.hypot(x,z);
export function symmetricTips(traces){
 const tips=traces.filter(elevatedTip);
 if(!tips.length)return traces;
 const bases=tips.flatMap(([, ,points])=>[points[0],points.at(-1)]);
 const root=bases.reduce((a,p)=>a+radius(p),0)/bases.length;
 const tipHeight=Math.max(...tips.flatMap(([, ,points])=>points.map(p=>p[1])))*.84;
 const halfWidth=root*.054;
 const middle=Array.from({length:TIP_COUNT},(_,i)=>{
  const angle=i*TAU/TIP_COUNT, c=Math.cos(angle),s=Math.sin(angle);
  const p=(r,y,w)=>[r*c-w*s,y,r*s+w*c];
  // Both flanks use the same dimensions on every ornament.
  return [0,tips[0][1],[
   p(root,0,-halfWidth),p(root*1.026,tipHeight*.40,-halfWidth*.62),
   p(root*1.053,tipHeight*.76,-halfWidth*.29),p(root*1.080,tipHeight,0),
   p(root*1.053,tipHeight*.76,halfWidth*.29),p(root*1.026,tipHeight*.40,halfWidth*.62),
   p(root,0,halfWidth),p(root,0,-halfWidth),
  ]];
 });
 return [...traces.filter(trace=>!elevatedTip(trace)),...middle];
}
