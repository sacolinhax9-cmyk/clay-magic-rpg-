/** Keep a walking player attached to the slope. Only an intentional jump runs the air arc. */
export function stepValeGround(player, height, dt, {wasGrounded}){
  if(wasGrounded&&player.vy<=0){
    player.y=height;
    player.vy=0;
  } else if(player.y>height+.005||player.vy>0){
    player.vy-=13.8*dt;
    player.y+=player.vy*dt;
    if(player.y<=height){player.y=height;player.vy=0;}
  } else {
    player.y=height;
    player.vy=0;
  }
  player.jump=Math.max(0,player.y-height);
  return player.jump>.006||player.vy>0;
}
