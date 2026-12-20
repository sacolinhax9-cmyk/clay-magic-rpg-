import {clamp,smooth} from './geometry.mjs?v=cinema90';

const VERT=`#version 300 es
out vec2 uv;
void main(){
 vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));
 uv=p*2.0-1.0;
 gl_Position=vec4(uv,0.0,1.0);
}`;
const FRAG=`#version 300 es
precision mediump float;
in vec2 uv;
out vec4 outColor;
uniform float clock;
uniform float energy;
uniform float squeeze;

void main(){
 // Lens streaks turn around the horizon. Nothing crosses into the matte centre.
 vec2 p=uv*2.85;
 float r=length(p), angle=atan(p.y,p.x);
 float drift=angle-clock*.79+log(max(.21,r))*(5.3+1.4*squeeze);
 float shear=.035*sin(drift*3.0)+.013*sin(drift*8.0+clock*.57);
 float lane=r+shear;
 float rim=exp(-25.0*abs(lane-1.18));
 float lens=exp(-8.5*abs(lane-1.39));
 float outside=smoothstep(1.03,1.17,r)*(1.0-smoothstep(2.09,2.84,r));
 float arc=.32+.68*smoothstep(-.72,.86,sin(drift*2.0)+.18*cos(drift*5.0));
 float gap=1.0-.46*pow(abs(cos(angle+.19)),9.0);
 float fog=exp(-4.9*abs(lane-1.58))*(.46+.54*sin(drift*2.0)*sin(drift*2.0));
 float heat=clamp(.65*rim+.25*lens+.10*fog,0.0,1.0);
 vec3 color=mix(vec3(.68,.16,.43),vec3(1.0,.69,.52),heat);
 outColor=vec4(color,energy*outside*gap*(.45*rim*arc+.24*lens*arc+.095*fog));
}`;

export const lensShaderSource={vertex:VERT,fragment:FRAG};
export function lensEnergy(q,t){
 if(q.open<=0||q.age>=0)return 0;
 return q.open*(.59+.26*smooth(2.2,7.5,t))*(1-smooth(.39,.91,q.squeeze));
}

function makeGPU(){
 const c=document.createElement('canvas'); c.width=256;c.height=256;
 const gl=c.getContext('webgl2',{alpha:true,antialias:false,depth:false,stencil:false,premultipliedAlpha:false,powerPreference:'low-power',preserveDrawingBuffer:false});
 if(!gl)return null;
 const compile=(kind,code)=>{
  const shader=gl.createShader(kind);gl.shaderSource(shader,code);gl.compileShader(shader);
  if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)){gl.deleteShader(shader);return null;}
  return shader;
 };
 const vs=compile(gl.VERTEX_SHADER,VERT),fs=compile(gl.FRAGMENT_SHADER,FRAG);
 if(!vs||!fs){if(vs)gl.deleteShader(vs);if(fs)gl.deleteShader(fs);return null;}
 const program=gl.createProgram();gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);
 gl.deleteShader(vs);gl.deleteShader(fs);
 if(!gl.getProgramParameter(program,gl.LINK_STATUS)){gl.deleteProgram(program);return null;}
 gl.bindVertexArray(gl.createVertexArray());gl.useProgram(program);gl.viewport(0,0,c.width,c.height);
 const at=gl.getUniformLocation(program,'clock'), power=gl.getUniformLocation(program,'energy'), fade=gl.getUniformLocation(program,'squeeze');
 c.addEventListener('webglcontextlost',e=>e.preventDefault());
 c.addEventListener('webglcontextrestored',()=>{gpu=null;attempted=false;},{once:true});
 return {c,gl,draw(t,energy,squeeze){
  gl.uniform1f(at,t);gl.uniform1f(power,energy);gl.uniform1f(fade,squeeze);gl.drawArrays(gl.TRIANGLES,0,3);
 }};
}
function canvasHalo(g,x,y,r,t,e,squeeze){
 const d=r*2.08, shine=g.createRadialGradient(x,y,r*.99,x,y,d);
 shine.addColorStop(0,'#cf315200');
 shine.addColorStop(.17,'rgba(242,72,111,'+e*.18+')');
 shine.addColorStop(.38,'rgba(209,56,112,'+e*.075+')');
 shine.addColorStop(1,'#942e6d00');
 g.fillStyle=shine;g.fillRect(x-d,y-d,d*2,d*2);
 g.save();g.lineCap='round';
 for(let i=0;i<3;i++){
  const a=.79*t+i*2.08;
  g.beginPath();g.arc(x,y,r*(1.235+.063*i),a,a+.35+(i%2)*.22);
  g.strokeStyle='rgba(255,151,154,'+e*(.16-.06*squeeze)+')';
  g.lineWidth=clamp(r*.021,.7,2.7);g.stroke();
 }
 g.restore();
}

let gpu,attempted=false;
export function drawLensing(g,x,y,r,t,q,light=false){
 const energy=lensEnergy(q,t);
 if(energy<.02||r<2)return 'off';
 if(!light&&!attempted){attempted=true;try{gpu=makeGPU();}catch{}}
 if(!light&&gpu&&gpu.gl.isContextLost()===false){
  const radius=r*2.85;
  gpu.draw(t,energy,q.squeeze);g.drawImage(gpu.c,x-radius,y-radius,radius*2,radius*2);
  return 'shader';
 }
 canvasHalo(g,x,y,r,t,energy,q.squeeze);
 return 'canvas';
}
