// Orbit yaw points from the player toward the camera. The joystick's forward
// (negative screen Y) and W move away from it, along the opposite world vector.
export function cameraMoveVector(ix,iz,orbitYaw){
 const c=Math.cos(orbitYaw),s=Math.sin(orbitYaw);
 return {x:ix*c-iz*s,z:-ix*s-iz*c};
}
export function runFacing(sprint,amount,orbitYaw,desiredYaw){
 // Raildo has one forward run. Turn the actor with the input, not the camera.
 return desiredYaw;
}
