import { blank, ellipsoid } from './gl.js';

// Shoulder pivot |X|, Y, Z, shell radius, ridge count, clay, relief, inlay.
// Only rigs matching the sculpted biome exports are eligible. Ouriço has
// no arms, so both rows sit on the upper back and follow the torso instead.
const designs = {
  ourico:     [0,.42,0,.15,3,'664130','c76a36','84e4bf'],
  matriarca:  [.28,.52,.05,.18,5,'623047','bc6271','89edd2'],
  xama:       [.22,.56,0,.108,3,'803d29','d27a44','ffe28a'],
  escriba:    [.30,.72,0,.157,5,'814329','df9446','bc91f8'],
  porcelana:  [.25,.72,0,.122,4,'47689a','bed9e2','edac43'],
  gargula:    [.18,.68,-.06,.104,3,'3e536f','809aaf','80e4fb'],
  imperatriz: [.28,.82,0,.144,5,'4d6897','efe9dc','ffba45'],
  fundido:    [.36,.64,0,.218,4,'592c29','a54625','ffb743'],
  brasa:      [.29,.56,0,.105,3,'733529','dd6731','ffec8c'],
  fornalha:   [.40,.72,0,.26,5,'512733','a1432c','ff943c'],
  sombra:     [.27,.72,0,.12,3,'342445','785b96','c1a2ff'],
  artesao:    [.48,.76,.06,.22,5,'63373c','c67345','4fcebc'],
};
const cache = new WeakMap();

function sculpt(design,side) {
  const [,,,r,n,base,ridge,gem]=design;
  const b=blank();
  for (const s of side ? [side] : [-1,1]) {
    const x=side ? s*r*.38 : s*.285;
    const y=side ? .23*r : .23;
    const z=side ? (design===designs.artesao ? .17 : .02) : .09;
    ellipsoid(b,x,y,z,r*1.13,r*.58,r*1.06,base,0,10,5);
    // Overlapping rolls wrap down over the shoulder. Each roll tapers
    // toward the outer edge and angles away from the face.
    for (let i=0;i<n;i++) {
      const u=2*i/(n-1)-1;
      const h=.59-.34*u*u-.15*u;
      ellipsoid(b,x+s*u*r*.85,y+h*r,z+.07*r,r*1.36/n,r*.33,
        r*(1.12-.23*u*u),ridge,s*(u*.14-.1),8,4,.045);
    }
    ellipsoid(b,x,y+.17*r,z+r*1.04,.24*r,.25*r,.13*r,gem,0,7,4);
  }
  return b;
}

export function drawOrnament(renderer,e,part,matrix,options) {
  if (!options.textured || e.farmGolem || e.zone?.tier!=='outer') return;
  const d=designs[e.meshKey];
  if (!d) return;
  const side=part.name==='arm_L' ? -1 : part.name==='arm_R' ? 1 : 0;
  if (d[0] ? !side : part.name!=='torso') return;
  const [x,y,z]=part.pivot;
  if (Math.abs(x-side*d[0])+Math.abs(y-d[1])+Math.abs(z-d[2])>.0001) return;
  let meshes=cache.get(renderer);
  if (!meshes) cache.set(renderer,meshes=new Map());
  const key=e.meshKey+side;
  if (!meshes.has(key)) meshes.set(key,renderer.mesh(sculpt(d,side)));
  renderer.draw(meshes.get(key),matrix,{...options,textured:0});
}
