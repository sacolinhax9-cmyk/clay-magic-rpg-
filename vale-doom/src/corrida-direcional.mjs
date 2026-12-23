// Mesh forward is +Z. Its local +X denotes the model's anatomical left.
export function cameraMoveVector(ix,iz,orbitYaw){
 const c=Math.cos(orbitYaw),s=Math.sin(orbitYaw);
 return {x:ix*c-iz*s,z:-ix*s-iz*c};
}
export function cameraForwardFacing(orbitYaw){
 return Math.atan2(-Math.sin(orbitYaw),-Math.cos(orbitYaw));
}
export function runFacing(sprint,amount,orbitYaw,desiredYaw){
 return desiredYaw; // Non-lateral movement preserves the original actor-facing behavior.
}
export function classifyDirectionalRun(dx,dz,facing,last){
 const c=Math.cos(facing),s=Math.sin(facing);
 const x=c*dx-s*dz,z=s*dx+c*dz;
 // Tiny hysteresis prevents flicker on a diagonal thumb-stick edge.
 if(Math.abs(Math.abs(x)-Math.abs(z))<.10*Math.hypot(x,z)
   && (last==='left'&&x>0||last==='right'&&x<0||last==='forward'&&z>0||last==='back'&&z<0))return last;
 return Math.abs(x)>Math.abs(z)?(x>0?'left':'right'):(z>=0?'forward':'back');
}
