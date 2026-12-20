const sat=x=>Math.max(0,Math.min(1,x));
const smooth=(a,b,x)=>{const u=sat((x-a)/(b-a));return u*u*(3-2*u);};

// The authored frames share the first-contact clock with the sound and the crater.
// Hold each pose long enough to survive 30 fps; reduced motion uses only the soft pass.
export function impactLook(age,reduced=false){
 if(!Number.isFinite(age)||age<0||age>=1.12)return null;
 const exposure=reduced?.33:1;
 return {pose:reduced?'soft':age<.034?'contact':age<.085?'ink':age<.139?'break':'after',
  power:exposure*(1-smooth(.10,.96,age)),range:.27+1.22*smooth(0,.78,age),age};
}

function ray(ctx,cx,cy,angle,inner,outer,width,lean){
 const ux=Math.cos(angle),uy=Math.sin(angle), x=cx+ux*inner,y=cy+uy*inner;
 ctx.beginPath();ctx.moveTo(x-uy*width,y+ux*width);
 ctx.lineTo(cx+ux*outer-uy*lean,cy+uy*outer+ux*lean);
 ctx.lineTo(x+uy*width*.33,y-ux*width*.33);ctx.closePath();ctx.fill();
}
export function drawImpactFrame(ctx,x,y,r,look){
 const p=look.pose;if(!['contact','ink','break'].includes(p))return;
 const at=p==='contact',ink=p==='ink';
 ctx.save();
 // Ink and silhouette are local to the contact, not a full-screen strobe.
 const wash=ctx.createRadialGradient(x,y,0,x,y,r*1.75);
 wash.addColorStop(0,ink?'rgba(21,10,29,.86)':'rgba(255,167,91,.20)');
 wash.addColorStop(.48,ink?'rgba(24,12,32,.59)':'rgba(255,133,79,.12)');
 wash.addColorStop(1,'rgba(25,11,33,0)');ctx.fillStyle=wash;
 ctx.fillRect(x-r*1.75,y-r*1.75,r*3.5,r*3.5);
 for(let i=0;i<(at?9:13);i++){
  const j=(i*17%13)/13,a=i*.483+.17+j*.31;
  const d=at?.19:ink?.25:.48;
  ctx.fillStyle=ink?(i%3===0?'#ffb569':'#f8e0bd'):at?(i%3===0?'#f9a063':'#fff3d7'):(i%3===0?'#f6dfb2':'#ed8053');
  ray(ctx,x,y,a,r*d,r*((at?.62:ink?.98:1.43)+j*.62),r*(.008+j*.05),r*(j-.5)*.22);
 }
 ctx.fillStyle=ink?'#ffe6b0':at?'#fff6da':'#ffc67d';
 for(let i=0;i<7;i++){
  const a=i*.897+.21;
  ray(ctx,x,y,a,0,r*((at?.55:ink?.26:.18)+.37*(i*5%7)/7),r*(at?.072:.037),0);
 }
 ctx.restore();
}

export const IMPACT_FRAGMENT=`
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec2 uSize;
uniform float uAge,uPower,uRange;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*4371.53);}
float noise(vec2 p){
 vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
}
void main(){
 vec2 p=2.*(gl_FragCoord.xy/uSize)-1.;
 vec2 b=vec2(p.x,p.y+.27); // anchor near the lower edge, above the terrain first
 float a=uAge;
 float t=atan(b.y,b.x+0.0001);
 float r=length(b*vec2(.92,mix(1.60,1.20,clamp(a,0.,1.))));
 vec2 strand=vec2(cos(t),sin(t));
 float n=.66*noise(strand*5.+r*7.-a*vec2(3.,4.))+.34*noise(b*20.-a*vec2(5.,13.));
 float shape=r-(n-.5)*(.10+a*.30);
 float rise=smoothstep(-.47,-.02,b.y+.16*n);
 float cloud=(1.-smoothstep(.05,uRange*.78,shape))*rise;
 float core=(1.-smoothstep(.02,max(.035,uRange*.45-.24*a),shape))*rise;
 float rim=(1.-smoothstep(.022,.114,abs(shape-(.13+.49*smoothstep(0.,.56,a)))))*rise;
 float breakup=smoothstep(.16,.67,n);
 float heat=clamp(core*.9+rim*.52,0.,1.)*(1.-smoothstep(.074,.58,a));
 float plume=cloud*(.31+.62*breakup)*(1.-.45*smoothstep(.21,1.,a));
 float halo=(1.-smoothstep(.15,.94,length(p)))*core*.57;
 float border=1.-smoothstep(.76,.987,max(abs(p.x),abs(p.y)));
 vec3 orange=mix(vec3(.72,.23,.16),vec3(1.,.57,.23),breakup);
 vec3 hot=mix(orange,vec3(1.,.95,.75),heat);
 vec3 dust=mix(vec3(.29,.14,.25),vec3(.69,.37,.29),breakup);
 vec3 color=mix(dust,hot,smoothstep(.035,.40,heat+halo));
 float alpha=clamp(.71*heat+.40*plume+.21*rim*breakup,0.,.91)*uPower*border;
 gl_FragColor=vec4(color,alpha);
}`;

export function createImpactShader(doc){
 const c=doc.createElement?.('canvas');
 if(!c)return null;
 const gl=c.getContext('webgl',{alpha:true,antialias:false,premultipliedAlpha:false,preserveDrawingBuffer:true});
 if(!gl||typeof gl.createShader!=='function')return null;
 c.width=256;c.height=192;
 function compile(type,src){
  const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){gl.deleteShader(s);return null;}
  return s;
 }
 const vs=compile(gl.VERTEX_SHADER,'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}');
 const fs=compile(gl.FRAGMENT_SHADER,IMPACT_FRAGMENT);
 if(!vs||!fs)return null;
 const pr=gl.createProgram();gl.attachShader(pr,vs);gl.attachShader(pr,fs);gl.linkProgram(pr);
 gl.deleteShader(vs);gl.deleteShader(fs);
 if(!gl.getProgramParameter(pr,gl.LINK_STATUS))return null;
 const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);
 gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
 gl.useProgram(pr);const slot=gl.getAttribLocation(pr,'p');
 gl.enableVertexAttribArray(slot);gl.vertexAttribPointer(slot,2,gl.FLOAT,false,0,0);
 const vars=Object.fromEntries(['uSize','uAge','uPower','uRange'].map(k=>[k,gl.getUniformLocation(pr,k)]));
 gl.viewport(0,0,c.width,c.height);gl.uniform2f(vars.uSize,c.width,c.height);
 const draw=(age,power,range)=>{
  gl.uniform1f(vars.uAge,age);gl.uniform1f(vars.uPower,power);gl.uniform1f(vars.uRange,range);
  gl.drawArrays(gl.TRIANGLES,0,3);
 };
 draw(0,0,.27); // warm the pipeline before the actual contact
 return (ctx,x,y,r,look)=>{
  if(gl.isContextLost?.()||look.power<.01)return false;
  draw(look.age,look.power,look.range);
  ctx.drawImage(c,x-r*1.76,y-r*1.56,r*3.52,r*2.47);
  return true;
 };
}
