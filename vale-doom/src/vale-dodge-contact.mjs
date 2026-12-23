// Real Tripo staff profile measured in 40 bins of the imported mesh; used only during dodge.
const radii=[.0282,.0199,.0202,.0215,.0278,.0283,.0207,.0207,.0172,.0170,.0170,.0170,.0170,.0170,.0173,.0202,.0222,.0253,.0337,.0314,.0214,.0274,.0347,.0302,.0297,.0370,.0372,.0384,.0447,.0545,.0666,.0928,.0920,.0912,.0916,.0873,.0830,.0763,.0542,.0215];
const grip=[-.0005,.288,-.0006];
export function dodgeMeshFloor(positions,scale=1){let min=Infinity;for(let i=1;i<positions.length;i+=3)min=Math.min(min,positions[i]);return min-.009/Math.max(scale,.001);}
// Tilt shaft about the actual hand grip, never changing the grip position or staff scale.
export function dodgeStaffClearance(model,ground){
 if(!model||!Number.isFinite(ground))return model;
 const m=model,scale=Math.hypot(m[4],m[5],m[6]);if(scale<1e-6)return model;
 const anchor=[12,13,14].map((j,i)=>m[j]+m[i]*grip[0]+m[4+i]*grip[1]+m[8+i]*grip[2]);
 const axis=[m[4]/scale,m[5]/scale,m[6]/scale], old=Math.asin(Math.max(-1,Math.min(1,axis[1]))), horizontal=Math.hypot(axis[0],axis[2]);
 const limit=e=>{const sy=Math.sin(e),cos=Math.max(0,Math.cos(e));let lower=Infinity;for(let i=0;i<40;i++){const y=(sy>0?i:i+1)/40-grip[1];lower=Math.min(lower,anchor[1]+scale*(sy*y-cos*radii[i])-ground);}return lower;};
 if(limit(old)>=.015)return model;
 let target=old, best=-Infinity;
 // Search elevation only, preserving original azimuth. Use smallest departure with full support clearance.
 for(let i=0;i<=180;i++){const v=(-90+i)*Math.PI/180,l=limit(v);if(l>=.015){if(best<1||Math.abs(v-old)<Math.abs(target-old)){target=v;best=1;}}else if(best<1&&l>best){target=v;best=l;}}
 if(Math.abs(target-old)<1e-5)return model;
 const hz=horizontal>1e-5?[axis[0]/horizontal,0,axis[2]/horizontal]:[1,0,0];
 const n=[hz[0]*Math.cos(target),Math.sin(target),hz[2]*Math.cos(target)];
 const cross=[axis[1]*n[2]-axis[2]*n[1],axis[2]*n[0]-axis[0]*n[2],axis[0]*n[1]-axis[1]*n[0]], sn=Math.hypot(...cross),dot=axis.reduce((s,x,i)=>s+x*n[i],0);
 if(sn<1e-7)return model;
 const k=cross.map(v=>v/sn), out=new Float32Array(m);
 for(const c of [0,4,8]){const v=[m[c],m[c+1],m[c+2]],kd=k.reduce((s,x,i)=>s+x*v[i],0),kv=[k[1]*v[2]-k[2]*v[1],k[2]*v[0]-k[0]*v[2],k[0]*v[1]-k[1]*v[0]];for(let i=0;i<3;i++)out[c+i]=v[i]*dot+kv[i]*sn+k[i]*kd*(1-dot);}
 for(let i=0;i<3;i++)out[12+i]=anchor[i]-out[i]*grip[0]-out[4+i]*grip[1]-out[8+i]*grip[2];return out;
}
