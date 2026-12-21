const vertex=`
attribute vec2 aClip;
varying vec2 vClip;
void main(){vClip=aClip;gl_Position=vec4(aClip,0.999,1.);}
`;
const fragment=`
precision mediump float;
varying vec2 vClip;
uniform vec3 uRight,uUp,uForward,uDoom;
uniform vec2 uLens;
uniform vec3 uAtmo;
uniform sampler2D uCloud;
void main(){
 vec3 ray=normalize(uForward+uRight*vClip.x*uLens.x+uUp*vClip.y*uLens.y);
 float h=clamp(ray.y,0.,1.);
 vec3 horizon=vec3(.73,.91,.99), middle=vec3(.18,.57,.92), zenith=vec3(.055,.27,.66);
 vec3 day=mix(horizon,middle,smoothstep(-.015,.37,ray.y));
 day=mix(day,zenith,smoothstep(.16,.98,h));
 vec3 sun=normalize(vec3(-.72,.45,.53));
 float s=clamp(dot(sun,ray),0.,1.);
 day+=vec3(.50,.41,.21)*pow(s,24.)+vec3(.55,.49,.32)*pow(s,220.);
 float az=atan(ray.x,ray.z)*.15915494+.5;
 float y=asin(clamp(ray.y,-1.,1.))*1.035;
 vec4 cloud=texture2D(uCloud,vec2(fract(az+uAtmo.z),1.-clamp(y,0.,1.)));
 float mask=cloud.a*smoothstep(.010,.085,ray.y);
 vec3 sunlit=cloud.rgb*vec3(1.04,1.02,1.)+vec3(.18,.13,.045)*pow(s,13.);
 vec3 clouds=mix(clamp(sunlit,0.,1.),vec3(.75,.89,.96),.47*(1.-smoothstep(.08,.3,h)));
 day=mix(day,clouds,mask*.97);
 day=mix(day,vec3(1.,.975,.82),smoothstep(.99835,.99965,s)*(1.-mask*.85));
 day=mix(day,horizon,smoothstep(.0,.30,-ray.y)*.82);
 day=mix(day,uDoom,uAtmo.y*.96);
 gl_FragColor=vec4(clamp(day,0.,1.),uAtmo.x);
}
`;
export const solarSkyShaders={vertex,fragment};
export function clearingSun(x,z){
 const q=Math.max(0,Math.min(1,(84-Math.hypot(x+132,z-151))/49));
 return q*q*(3-2*q);
}
export function setupClareiraSky(renderer){
 const {gl,program:main}=renderer;
 const p=gl.createProgram();
 for(const [type,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
  const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
  gl.attachShader(p,s);gl.deleteShader(s);
 }
 gl.linkProgram(p);
 if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
 const A=gl.getAttribLocation(p,'aClip'), U=Object.fromEntries(['uRight','uUp','uForward','uLens','uAtmo','uCloud','uDoom'].map(k=>[k,gl.getUniformLocation(p,k)]));
 const buf=gl.createBuffer(),tex=gl.createTexture();
 gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
 gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);
 const install=()=>{
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
 };
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([255,255,255,0]));install();
 let art=null, uploaded=false;
 const pic=new Image();pic.onload=()=>{art=pic};
 pic.src=new URL('../assets/ceu-clareira.webp?v=solar1',import.meta.url).href;
 return (view,projection,time,blend,doom,night)=>{
  if(blend<.004)return;
  const dep=gl.isEnabled(gl.DEPTH_TEST), cull=gl.isEnabled(gl.CULL_FACE);
  gl.disable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);gl.depthMask(false);
  if(blend<.995){gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);}
  gl.useProgram(p);
  gl.bindBuffer(gl.ARRAY_BUFFER,buf);
  gl.enableVertexAttribArray(A);gl.vertexAttribPointer(A,2,gl.FLOAT,false,0,0);
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);
  if(art&&!uploaded){
   const flip=gl.getParameter(gl.UNPACK_FLIP_Y_WEBGL);
   gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,art);
   gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,flip);uploaded=true;
  }
  gl.uniform1i(U.uCloud,0);
  gl.uniform3f(U.uRight,view[0],view[4],view[8]);gl.uniform3f(U.uUp,view[1],view[5],view[9]);gl.uniform3f(U.uForward,-view[2],-view[6],-view[10]);
  gl.uniform2f(U.uLens,1/projection[0],1/projection[5]);
  gl.uniform3f(U.uAtmo,blend,doom,(time*.00042)%1);
  gl.uniform3fv(U.uDoom,night);
  gl.drawArrays(gl.TRIANGLES,0,3);
  if(blend<.995)gl.disable(gl.BLEND);
  gl.depthMask(true);if(dep)gl.enable(gl.DEPTH_TEST);if(cull)gl.enable(gl.CULL_FACE);
  gl.useProgram(main);
 };
}
