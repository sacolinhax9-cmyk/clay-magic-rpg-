import {ease} from './gravity.mjs?v=compactacao';
export function fireState(age){
 const a=Math.max(0,age);
 return {cover:age<0?0:ease(.025,.49,a),flash:age<0?0:(1-ease(.012,.098,a)),shock:age<0?0:(1-ease(.09,.51,a)),hot:age<0?0:1-ease(.14,1.34,a)};
}
export const fireVertex=`
attribute vec2 pos;
void main(){gl_Position=vec4(pos,0.,1.);}
`;
export const fireFragment=`
precision mediump float;
uniform float uTime;
uniform vec2 size;
float hash(vec2 p){
 p=fract(p*vec2(.1031,.11369));p+=dot(p,p.yx+19.19);
 return fract((p.x+p.y)*p.x);
}
float noise(vec2 p){
 vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
}
void main(){
 vec2 st=gl_FragCoord.xy/size;
 float slot=floor(st.x*6.);
 float x=fract(st.x*6.)*2.-1.;
 float y=st.y;
 float t=uTime+slot*.618;
 float bend=(noise(vec2(y*4.-t*1.75,slot*11.+2.))-.49)*.88*y + .13*sin(y*6.-t*3.)*y;
 float n=noise(vec2(x*3.+slot*9.,y*5.7-t*3.2))*.69
         +noise(vec2(x*8.+slot*3.,y*12.-t*5.6))*.31;
 float coals=noise(vec2(x*9.+y*7.,y*19.-t*7.));
 float shear=noise(vec2(x*5.+y*3.+slot*2.,y*9.-t*4.3));
 float width=.83*pow(max(0.,1.-y),.74);
 float shape=width-abs(x-bend)+(n-.5)*(.23+.37*y);
 float tip=.9-y+(n-.5)*.46;
 float mask=smoothstep(-.08,.082,min(shape,tip))*smoothstep(0.,.115,y);
 mask*=mix(.54,1.,smoothstep(.17,.52,shear+shape*.28));
 float fuel=(1.-y)*.64 + n*.25 + clamp(shape,0.,.72)*.20 + coals*.21;
 vec3 col=mix(vec3(.89,.065,.018),vec3(1.,.37,.025),smoothstep(.22,.48,fuel));
 col=mix(col,vec3(1.,.79,.22),smoothstep(.48,.69,fuel));
 col=mix(col,vec3(1.,.97,.73),smoothstep(.70,.86,fuel));
 col=mix(col,vec3(.82,.085,.025),smoothstep(.5,.83,y)*smoothstep(.56,.89,coals)*.59);
 gl_FragColor=vec4(col,mask*.92);
}
`;
export function createFlames(doc,fragment=fireFragment){
 const tex=doc.createElement?.('canvas');
 if(!tex)return null;
 tex.width=576;tex.height=120;
 let gl;try{gl=tex.getContext('webgl',{alpha:true,premultipliedAlpha:false,preserveDrawingBuffer:true,antialias:false,depth:false});}catch{}
 if(!gl)return null;
 const compile=(kind,source)=>{const sh=gl.createShader(kind);gl.shaderSource(sh,source);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS)){gl.deleteShader(sh);return null;}return sh;};
 const v=compile(gl.VERTEX_SHADER,fireVertex),f=compile(gl.FRAGMENT_SHADER,fragment);
 if(!v||!f)return null;
 const p=gl.createProgram();
 gl.attachShader(p,v);gl.attachShader(p,f);gl.linkProgram(p);
 if(!gl.getProgramParameter(p,gl.LINK_STATUS))return null;
 gl.useProgram(p);gl.deleteShader(v);gl.deleteShader(f);
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
 gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
 const pos=gl.getAttribLocation(p,'pos'),time=gl.getUniformLocation(p,'uTime');
 gl.enableVertexAttribArray(pos);gl.vertexAttribPointer(pos,2,gl.FLOAT,false,0,0);
 gl.uniform2f(gl.getUniformLocation(p,'size'),tex.width,tex.height);gl.viewport(0,0,tex.width,tex.height);
 return {tex,paint(t){if(gl.isContextLost())return false;gl.uniform1f(time,t%96);gl.drawArrays(gl.TRIANGLES,0,3);return true;}};
}
export function flameSprite(g,atlas,p,q,w,h,phase,opacity){
 if(opacity<.01||p[2]<2)return;
 const dx=q[0]-p[0],dy=q[1]-p[1],dir=Math.atan2(dx,-dy);
 g.save();g.translate(p[0],p[1]);g.rotate(dir);g.globalAlpha=opacity;
 if(atlas){g.drawImage(atlas.tex,96*(phase%6),0,96,120,-w/2,-h*.89,w,h); }
 else{
  const grad=g.createLinearGradient(0,-h,0,h*.05);
  grad.addColorStop(0,'#ef411700');grad.addColorStop(.34,'#ff542d93');grad.addColorStop(.63,'#ff9b2d');grad.addColorStop(.9,'#ffe486');grad.addColorStop(1,'#fff6d100');
  g.fillStyle=grad;g.beginPath();
  g.moveTo(-w*.38,0);g.bezierCurveTo(-w*.55,-h*.25,w*.09,-h*.41,w*(.24+.09*Math.sin(phase)),-h*.94);
  g.bezierCurveTo(w*.18,-h*.49,w*.51,-h*.30,w*.36,0);g.closePath();g.fill();
 }
 g.restore();
}
