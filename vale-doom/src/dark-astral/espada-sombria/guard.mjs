// Each wing is a sculpted, tapered sweep, not a ring with a section removed.
// Stations run from the short inner spur, under the gem, and up the outer horn.
// [outer x, outer y, inner x, inner y, relative depth]
const profile=[
  [.235,-.663,.235,-.663,0],
  [.181,-.754,.269,-.736,.63],
  [.122,-.854,.289,-.816,.95],
  [.115,-.974,.285,-.941,1],
  [.167,-1.096,.308,-1.016,1],
  [.267,-1.164,.393,-1.066,1],
  [.407,-1.244,.474,-1.092,1],
  [.520,-1.429,.537,-1.124,.84],
  [.622,-1.349,.560,-1.057,.94],
  [.710,-1.226,.553,-.964,1],
  [.736,-1.082,.546,-.864,.95],
  [.713,-.938,.546,-.780,.82],
  [.665,-.809,.569,-.717,.61],
  [.625,-.711,.588,-.653,.33],
  [.612,-.569,.612,-.569,0]
];
export const aperture=[.433,-.900];
const lerp=(a,b,t)=>a+(b-a)*t;
const smooth=(a,b,c,d,t)=>b+.5*t*((c-a)+t*((2*a-5*b+4*c-d)+t*(3*b-a-3*c+d)));
const subdivisions=2;
const count=1+(profile.length-1)*subdivisions;
const stations=Array.from({length:count},(_,j)=>{
  if(j===count-1)return profile.at(-1);
  const i=Math.floor(j/subdivisions),t=j/subdivisions-i;
  const b=profile[i],c=profile[i+1];
  const a=profile[i-1]??b.map((v,k)=>2*v-c[k]);
  const d=profile[i+2]??c.map((v,k)=>2*v-b[k]);
  return b.map((v,k)=>smooth(a[k],v,c[k],d[k],t));
});

export function buildGuard(){
  const shell=[], lines=[], wings=[];
  const bevels=[[0,.050],[.13,.109],[.39,.154],
    [.80,.144],[.91,.104],[1,.045]];
  const bands=[
    [[116,59,191],[179,110,244],.57],
    [[106,46,184],[127,64,207],.40],
    [[98,38,162],[70,25,127],.24],
    [[110,45,183],[164,87,240],.48],
    [[92,36,160],[122,52,196],.27]
  ];
  for(const dir of [-1,1]){
    const wing=[];wings.push(wing);
    const make=side=>bevels.map(([mix,depth])=>stations.map(([ox,oy,ix,iy,d],j)=>{
      // Deep ribs broaden near the root and blend away as the horn tapers.
      const relief=lerp(.55,1,Math.min(1,d*1.15));
      return [dir*lerp(ox,ix,mix),lerp(oy,iy,mix),
        side*lerp(.115,depth,relief)*d];
    }));
    const front=make(1),rear=make(-1);
    const last=bevels.length-1;
    const put=(p,rgb,shine)=>{
      if(dir<0)p.reverse();
      const f={p,rgb,emit:0,shine};wing.push(f);shell.push(f);
    };
    function belt(a,b,color,shine,back=false){
      for(let i=0;i<count-1;i++){
        const j=i+1;
        const tone=typeof color==='function'?color(i):color;
        const p=[a[i],a[j],b[j]],q=[a[i],b[j],b[i]];
        // At each end all bevels converge on the same vertex.
        if(j<count-1)put(back?p.reverse():p,tone,shine);
        if(i>0)put(back?q.reverse():q,tone,shine);
      }
    }
    belt(rear[0],front[0],[98,45,165],.32);
    for(const [rings,back] of [[front,false],[rear,true]]){
      bands.forEach(([tip,mid,shine],i)=>belt(rings[i],rings[i+1],j=>{
        const d=Math.min(1,(stations[j][4]+stations[j+1][4])*.57);
        return tip.map((v,k)=>Math.round(lerp(v,mid[k],d)));
      },shine,back));
      const sign=back?-1:1;
      const lift=([x,y,z])=>[x,y,z+sign*.002];
      // Inset ridge follows the sculpted cheek and fades out before either tip.
      const ridge=rings[3];
      for(let j=7;j<25;j++){
        const fade=Math.min(1,(j-6)/4,(26-j)/5);
        lines.push({p:[lift(ridge[j]),lift(ridge[j+1])],
          width:.38+.24*fade,color:"225,133,255",alpha:.62*fade,glow:0});
      }
    }
    belt(front[last],rear[last],[76,28,128],.19);
  }
  return {shell,lines,wings};
}
