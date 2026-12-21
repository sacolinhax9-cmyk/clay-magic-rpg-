const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
export function footprint(points){
  const sorted=[...points].sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
  const chain=pts=>{
    const out=[];
    for(const pt of pts){
      if(out.length && pt[0]===out.at(-1)[0] && pt[1]===out.at(-1)[1])continue;
      while(out.length>=2&&cross(out.at(-2),out.at(-1),pt)<=1e-8)out.pop();
      out.push(pt);
    }
    return out.slice(0,-1);
  };
  return chain(sorted).concat(chain(sorted.reverse()));
}

export function createGrassFootprints(){
  const size=6, bins=new Map(), hulls=[], key=(x,z)=>x+':'+z;
  function add(hull){
    if(hull.length<3)return;
    hulls.push(hull);
    const x0=Math.min(...hull.map(p=>p[0]))-.24,x1=Math.max(...hull.map(p=>p[0]))+.24;
    const z0=Math.min(...hull.map(p=>p[1]))-.24,z1=Math.max(...hull.map(p=>p[1]))+.24;
    const edges=hull.map(([x,z],i)=>{
      const [u,v]=hull[(i+1)%hull.length], n=Math.hypot(u-x,v-z), a=(z-v)/n,b=(u-x)/n;
      return [a,b,-a*x-b*z];
    });
    const test={x0,x1,z0,z1,edges};
    for(let z=Math.floor(z0/size);z<=Math.floor(z1/size);z++)
      for(let x=Math.floor(x0/size);x<=Math.floor(x1/size);x++){
        const k=key(x,z);
        if(!bins.has(k))bins.set(k,[]);
        bins.get(k).push(test);
      }
  }
  function blocked(x,z,pad=0){
    const bucket=bins.get(key(Math.floor(x/size),Math.floor(z/size)));
    if(!bucket)return false;
    for(const r of bucket){
      if(x<r.x0||x>r.x1||z<r.z0||z>r.z1)continue;
      if(r.edges.every(([a,b,c])=>a*x+b*z+c>=-pad))return true;
    }
    return false;
  }
  function crosses(x,z,u,v,pad=.11){
    const ox=Math.min(x,u),oz=Math.min(z,v),px=Math.max(x,u),pz=Math.max(z,v);
    for(let j=Math.floor(oz/size);j<=Math.floor(pz/size);j++)for(let i=Math.floor(ox/size);i<=Math.floor(px/size);i++){
      const bucket=bins.get(key(i,j));
      if(!bucket)continue;
      for(const r of bucket){
        if(px<r.x0||ox>r.x1||pz<r.z0||oz>r.z1)continue;
        let lo=0,hi=1;
        for(const [a,b,c] of r.edges){
          const d=a*x+b*z+c+pad,e=a*(u-x)+b*(v-z);
          if(Math.abs(e)<1e-9){if(d<0){lo=2;break;}continue;}
          if(e>0)lo=Math.max(lo,-d/e);else hi=Math.min(hi,-d/e);
          if(lo>hi)break;
        }
        if(lo<=hi)return true;
      }
    }
    return false;
  }
  function overlapsRect(x,z,u,v,pad=.018){
    for(let j=Math.floor(z/size);j<=Math.floor(v/size);j++)for(let i=Math.floor(x/size);i<=Math.floor(u/size);i++){
      for(const r of bins.get(key(i,j))??[]){
        if(u<r.x0+.24-pad||x>r.x1-.24+pad||v<r.z0+.24-pad||z>r.z1-.24+pad)continue;
        if(r.edges.every(([a,b,c])=>a*(a>=0?u:x)+b*(b>=0?v:z)+c>=-pad))return true;
      }
    }
    return false;
  }
  return {add,blocked,crosses,overlapsRect,hulls};
}
