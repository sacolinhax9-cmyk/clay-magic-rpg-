// Static scenery only. Reuse latitude rings between instances and omit collapsed
// polar triangles. UV.x carries a finish index on untextured scenery meshes.
import { color, norm, TAU } from './math.js';
import { branch as tube, vertex } from './gl.js?v=vale-vivo2-fix1';

const profiles = new Map();
const foliage = new Set(['256853','408653','79a744','bad65f','96c84e','317766','599e59','9cc85a']);
const caps = new Set(['bc6650','a17aaf','dc9d4f','ca8a67','c57854','b585be','845b7e','5e8c68']);
const bark = new Set(['754138','896449','896143','6e5d4e']);
const power = (v, p) => Math.sign(v) * Math.pow(Math.abs(v), p);

function profile(seg, rings, style) {
  const key = [seg, rings, style].join('/');
  if (profiles.has(key)) return profiles.get(key);
  const points = [];
  const p = style === 'stone' ? .68 : style === 'crown' ? .86 : 1;
  for (let i = 0; i <= rings; i++) {
    const a = Math.PI * i / rings;
    const h = Math.cos(a), w = i && i < rings ? Math.sin(a) : 0;
    for (let j = 0; j < seg; j++) {
      const t = TAU * j / seg, c = Math.cos(t), s = Math.sin(t);
      const lobes = Math.cos(3*t + h) + .4*Math.sin(5*t);
      let radius = power(w,p);
      if (style === 'crown') radius *= 1 + .13*lobes*w - .14*h;
      if (style === 'cap') radius *= 1 - .23*h;
      if (style === 'leaf') radius *= 1 - .44*h;
      if (style === 'stone') radius *= 1 - .12*h + .05*lobes*w;
      const y = power(h,p) + (style === 'crown' ? .11 : .045)*lobes*w;
      points.push([radius*power(c,p), y, radius*power(s,p),
        power(w*c,2-p), power(h,2-p), power(w*s,2-p)]);
    }
  }
  profiles.set(key, points);
  return points;
}

export function ellipsoid(b,x,y,z,sx,sy,sz,hex,rot=0,seg=12,rings=8) {
  if (Math.max(sx,sy,sz)<.36) {
    seg=Math.min(seg,7);
    rings=Math.min(rings,4);
  }
  const style = caps.has(hex) ? 'cap' : foliage.has(hex) ? 'crown' : sy > sx*1.65 && sx < .16 ? 'leaf' :
    sx > .31 && sy < sx*1.18 ? 'stone' : 'bud';
  const paint = typeof hex === 'string' ? color(hex) : hex;
  const cs = Math.cos(rot), sn = Math.sin(rot);
  const uv = [style === 'stone' ? 1 : 2, 0];
  const points = profile(seg,rings,style).map(([u,v,w,nx,ny,nz]) => {
    const dx = sx*u + (style === 'leaf' ? sy*.36*(v+1)**2 : sx*.075*v);
    const dz = sz*w;
    const shade = style === 'crown' ? .89+.22*v : .93+.12*v;
    return [[x+dx*cs+dz*sn,y+sy*v,z-dx*sn+dz*cs],
      norm([nx*cs/sx+nz*sn/sz,ny/sy,-nx*sn/sx+nz*cs]),
      [paint[0]*shade,paint[1]*shade,paint[2]*(shade+.035)]];
  });
  const emit = i => vertex(b,...points[i],uv);
  for (let i=0;i<rings;i++) for(let j=0;j<seg;j++) {
    const a=i*seg+j, f=i*seg+(j+1)%seg;
    if (i<rings-1) { emit(a); emit(a+seg); emit(f+seg); }
    if (i>0) { emit(a); emit(f+seg); emit(f); }
  }
}

export function branch(b,a,end,r,tip,hex,seg=10) {
  const wood = bark.has(hex);
  const layers = r>3 ? 6 : wood || r>.32 ? 3 : 1;
  const paint = typeof hex === 'string' ? color(hex) : hex;
  let prev=a, width=r;
  for(let i=1;i<=layers;i++) {
    const t=i/layers, swell=Math.sin(Math.PI*t);
    const next=a.map((v,k)=>v+(end[k]-v)*t);
    next[0]+=swell*r*(wood ? .38 : .09);
    const radius=(r+(tip-r)*t)*(1+swell*(wood ? -.21 : .06*Math.sin(i*4)));
    const start=b.uv.length;
    const tone = r>3 ? .78+.26*t+.09*Math.sin(i*3) : .78+.24*t;
    tube(b,prev,next,width,radius,paint.map(v=>v*tone),seg);
    for(let k=start;k<b.uv.length;k+=2) b.uv[k]=wood?3:1;
    prev=next;
    width=radius;
  }
}
