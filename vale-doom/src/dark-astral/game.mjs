import {faces,sigils} from './espada-sombria/model.mjs?v=rastros-v16';
export {sigils};
export {sampleAstral} from './espada-sombria/astral.mjs?v=ponta-v17';
export {sealAt,sealDust} from './laminas-sombrias/seal.mjs?v=particulas-v7';
export {sealStage,trailWidth} from './vfx/arcane-motion.mjs?v=2';

export const tipY=3.14;
export const modelSpan=tipY-Math.min(...faces.flatMap(f=>f.p.map(p=>p[1])));
export const markColors=new Map(sigils.map(s=>[s,s.color.split(',').map(n=>+n/255)]));
const tri=[];
for(const {p,rgb,emit} of faces){
  const u=p[1].map((v,i)=>v-p[0][i]), v=p[2].map((v,i)=>v-p[0][i]);
  const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=Math.hypot(...n);
  if(l<1e-9)continue;
  const at=p[0].map((_,k)=>p.reduce((a,q)=>a+q[k],0)/p.length);
  const light=.81+.32*Math.abs((n[0]*.37+n[1]*.55+n[2]*.73)/l)+emit*.19;
  const attrs=[...n.map(x=>x/l),...rgb.map(x=>x/255),...at,light];
  for(let j=1;j<p.length-1;j++)for(const q of [p[0],p[j],p[j+1]])tri.push(...q,...attrs);
}
export const astralVertices=new Float32Array(tri);
const vertex=`
attribute vec3 pos, normal, tint, center;
attribute float light;
uniform mat4 vp;
uniform mat3 basis;
uniform vec3 origin, localEye;
uniform float size;
uniform vec4 energy;
varying mediump vec3 color;
varying mediump float y;
varying mediump float facing;
void main(){
  float luma=dot(tint,vec3(.25,.35,.40));
  float ember=pow(.52+.48*sin(center.y*7.1-energy.x*4.25+center.z*8.+center.x*3.4),7.);
  float flash=pow(max(0.,1.-abs(center.y-energy.w)/.72),2.)*energy.z;
  float rim=pow(1.-min(1.,abs(dot(normal,normalize(localEye)))),2.);
  vec2 p=vec2(center.x*6.,(center.y+.982)*5.);
  float gem=exp(-dot(p,p))*min(1.,abs(center.z)*2.6);
  vec3 skin=vec3(.067,.018,.20)+luma*vec3(.35,.17,.39)+tint*vec3(.35,.21,.23);
  skin.b+=.18*dot(tint.rg,vec2(.60,.40));
  skin+=ember*vec3(.18,.059,.25)+rim*(.45+.55*luma)*vec3(.19,.055,.25);
  skin+=gem*(vec3(.22,.075,.28)+energy.y*vec3(.17,.085,.23))+flash*vec3(.39,.16,.41);
  color=min(vec3(1.),light*(min(skin,vec3(.76))+.24*(1.-exp(-max(skin-.76,vec3(0.))*4.17))));
  y=pos.y;
  facing=dot(normal,localEye-center);
  gl_Position=vp*vec4(origin+basis*pos*size,1.);
}`;
const fragment=`
precision mediump float;
uniform float clipY, opacity;
varying vec3 color;
varying float y, facing;
void main(){
  if(y<clipY||facing<=0.)discard;
  gl_FragColor=vec4(color,opacity);
}`;
export function createAstralMesh(gl){
  const pg=gl.createProgram();
  for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
    const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
    gl.attachShader(pg,s);gl.deleteShader(s);
  }
  gl.linkProgram(pg);
  if(!gl.getProgramParameter(pg,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(pg));
  const attrs=['pos','normal','tint','center','light'].map(n=>gl.getAttribLocation(pg,n));
  const uni=Object.fromEntries(['vp','basis','origin','localEye','size','energy','clipY','opacity'].map(n=>[n,gl.getUniformLocation(pg,n)]));
  const buffer=gl.createBuffer(),mat=new Float32Array(9);
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,astralVertices,gl.STATIC_DRAW);
  let eye;
  return {
    begin(vp,e){
      eye=e;gl.useProgram(pg);gl.uniformMatrix4fv(uni.vp,false,vp);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
      attrs.forEach((n,i)=>{gl.enableVertexAttribArray(n);gl.vertexAttribPointer(n,i===4?1:3,gl.FLOAT,false,52,i*12);});
      gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
    },
    draw(o,u,d,v,size,minimum,opacity,fx){
      mat.set(u,0);mat.set(d,3);mat.set(v,6);
      const q=eye.map((p,i)=>(p-o[i])/size);
      const dot=a=>q[0]*a[0]+q[1]*a[1]+q[2]*a[2];
      gl.uniformMatrix3fv(uni.basis,false,mat);gl.uniform3fv(uni.origin,o);
      gl.uniform3f(uni.localEye,dot(u),dot(d),dot(v));
      gl.uniform1f(uni.size,size);gl.uniform1f(uni.clipY,minimum);gl.uniform1f(uni.opacity,opacity);
      gl.uniform4f(uni.energy,fx.seconds,fx.charge,fx.wave,fx.head);
      gl.drawArrays(gl.TRIANGLES,0,astralVertices.length/13);
    },
    end(){attrs.forEach(n=>gl.disableVertexAttribArray(n));gl.disable(gl.BLEND);}
  };
}
