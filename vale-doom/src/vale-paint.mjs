// World art direction sampled from the exploration clip. Only this preview
// uses these palettes; terrain height, encounters and collision are untouched.
export const PAINT={
 core:       [[.48,.74,.91],[.73,.83,.73],[1.15,1.06,.83],[.57,.68,.78],.58,0],
 woods:      [[.43,.73,.88],[.67,.79,.69],[1.13,1.04,.82],[.51,.64,.73],.56,0],
 ridge:      [[.56,.72,.89],[.77,.79,.72],[1.17,1.02,.78],[.56,.64,.77],.48,0],
 arena:      [[.96,.63,.36],[.88,.58,.46],[1.24,.96,.70],[.57,.42,.63],.30,0],
 ruins:      [[.70,.63,.74],[.70,.57,.68],[1.17,1.03,.86],[.55,.53,.84],.17,0],
 swamp:      [[.44,.68,.61],[.48,.62,.53],[1.05,1.13,.76],[.42,.58,.69],0,0],
 desert:     [[1.0,.72,.47],[.96,.71,.59],[1.21,.98,.70],[.61,.46,.75],0,0],
 porcelain: [[.085,.24,.36],[.15,.36,.49],[.72,1.02,1.38],[.27,.48,.76],0,1],
 furnace:    [[.60,.34,.36],[.65,.36,.39],[1.26,.86,.66],[.43,.37,.58],0,0],
 abyss:      [[.41,.39,.68],[.46,.38,.64],[.90,.96,1.24],[.48,.40,.83],0,0],
};
export const LAB_REGIONS=['core','woods','ridge','arena','ruins','swamp','desert','porcelain','furnace','abyss'];
export const paintProfile=id=>PAINT[id]??PAINT.core;
export function mixProfile(previous,target,k){
 if(!previous)return target;
 return target.map((v,i)=>Array.isArray(v)?v.map((x,j)=>previous[i][j]+k*(x-previous[i][j])):previous[i]+k*(v-previous[i]));
}
export function paintMaterial(renderer,p,time,hero,lantern=true){
 const {gl,U}=renderer;
 if(!p){gl.uniform4f(U.uPaint,0,0,0,0); return;}
 gl.uniform4f(U.uPaint,1,p[4],p[5],lantern?1:0);
 gl.uniform3fv(U.uPaintSun,p[2]);
 gl.uniform3fv(U.uPaintShade,p[3]);
 gl.uniform3f(U.uPaintLamp,hero.x,hero.y+1.12,hero.z);
 gl.uniform1f(U.uPaintTime,time);
}
