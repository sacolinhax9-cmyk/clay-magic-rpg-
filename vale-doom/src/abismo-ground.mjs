// Excavation is gameplay terrain, not a timed decal. Keep the profile zero
// at the lip so the original terrain and the replacement mesh meet cleanly.
export function excavationDelta(x,z,{x:cx,z:cz,r,heading=0,depth}){
  const dx=x-cx,dz=z-cz,d=Math.hypot(dx,dz),a=Math.atan2(dz,dx)-heading;
  const rim=r*(.91+.092*Math.cos(4*a)+.068*Math.sin(7*a)+.044*Math.cos(11*a));
  const t=d/rim;
  if(t>=1)return 0;
  const edge=Math.max(0,Math.min(1,(1-t)*4.8));
  const blend=edge*edge*(3-2*edge);
  return -depth*blend*(1-.39*t+.065*t*Math.sin(8*a+t*13));
}
export function excavationSites(x,z,altitude,ground,allowed,old,max=4){
  const result=[];
  for(let i=0;i<34&&result.length<max;i++){
    const a=.37+i*2.399963, d=4.2+Math.floor(i/6)*2.25+(i%3)*.28;
    const px=x+Math.cos(a)*d,pz=z+Math.sin(a)*d,r=1.08+(i%4)*.15,y=ground(px,pz);
    if(!allowed(px,pz,r)||Math.abs(y-altitude)>6)continue;
    if(Math.abs(ground(px+r,pz)-ground(px-r,pz))>1.3||Math.abs(ground(px,pz+r)-ground(px,pz-r))>1.3)continue;
    if([...old,...result].some(s=>Math.hypot(s.x-px,s.z-pz)<s.r+r+.35))continue;
    result.push({x:px,z:pz,y,r,heading:a,depth:.69+r*.22,type:'scoop'});
  }
  return result;
}
