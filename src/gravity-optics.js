import {expand} from './atlas.js';
import { HORIZON_RELEASE } from './nexus-pose.js';
import { clamp, smooth } from './math.js';
import { H } from './world.js?v=029';

const V = `
attribute vec2 corner;
uniform vec3 center;
uniform vec2 extent;
varying mediump vec2 p;
void main(){ p=corner; gl_Position=vec4(center.xy+corner*extent, center.z, 1.); }
`;

const F = `
precision highp float;
varying mediump vec2 p;
uniform sampler2D scene;
uniform vec4 crop;
uniform vec2 extentPx;
uniform float t, power, kind, collapse, tilt;
float soft(float d,float width){ return exp(-d*d/(width*width)); }
vec3 thermal(float heat){
  return mix(vec3(.55,.115,.24),mix(vec3(1.,.49,.14),vec3(1.,.96,.78),smoothstep(.49,1.,heat)),smoothstep(.04,.67,heat));
}
vec3 sampleScene(vec2 pixel){
  return texture2D(scene,clamp((pixel-crop.xy)/crop.zw,vec2(.002),vec2(.998))).rgb;
}
// Approximate the front of the disk, its lensed far side, and the photon
// ring independently. The foreground disk alone can cross the black core.
// Procedural, qualitative model inspired by NASA SVS's disk visualizations.
// Back/underside optical images are separate from the thin direct image.
float diskFlow(float rr,float aa,float reach){
  float x=(rr-.28)/.56;
  float drift=aa-t*(1.38+2.8*pow(max(rr,.24),-1.35)*.18);
  float curls=.51*sin(drift*3.+x*9.)+.30*cos(drift*7.-x*19.)+.15*sin(drift*11.+x*32.);
  float streak=sin(x*91.+curls*2.2+sin(drift*5.-x*28.));
  float grain=sin(x*176.+drift*16.+curls*3.);
  float filament=pow(.5+.5*streak,3.)*.38+pow(.5+.5*grain,2.)*.11;
  // A few bright knots shear into longer lanes towards the inner rim.
  float knot=max(0.,cos(4.*drift+x*14.+curls));
  float gas=.19+.13*curls+1.45*filament+.38*knot*knot*knot;
  float fillet=smoothstep(.255,.345,rr)*(1.-smoothstep(reach-.16,reach,rr));
  return max(0.,gas)*fillet;
}
vec3 plasma(float heat){
  vec3 low=vec3(.71,.125,.020), mid=vec3(1.,.52,.135), hot=vec3(1.,.96,.82);
  return mix(mix(low,mid,smoothstep(.07,.57,heat)),hot,smoothstep(.50,1.,heat));
}
vec4 horizonPixel(vec2 q,float r){
  float edge=1.-smoothstep(.87,1.,r);
  float h=mix(.305,.211,collapse);
  vec2 radial=q/max(r,.016);
  vec2 tangent=vec2(-radial.y,radial.x);
  float lens=power*edge*.090*exp(-max(r-h,0.)*2.4)/(r+.17);
  vec2 warp=radial*lens+tangent*(lens*.062*sin(r*9.-t*1.5));
  vec3 back=sampleScene(gl_FragCoord.xy+warp*extentPx);
  float shadow=1.-smoothstep(h-.006,h+.006,r);
  back=mix(back,vec3(.0015,.0014,.0020),shadow);
  float angle=tilt;
  vec2 d=vec2(q.x*cos(angle)-q.y*sin(angle),q.x*sin(angle)+q.y*cos(angle));
  // Thin direct image, foreshortened like a flat spinning disk.
  float flatness=.153+.024*sin(tilt*2.);
  vec2 direct=vec2(d.x,(d.y+.026)/flatness);
  float dr=length(direct), da=atan(direct.y,direct.x);
  float nearSide=smoothstep(-.015,.024,-d.y-.026);
  float approach=clamp(.50-.50*d.x/.66,0.,1.);
  float boost=.27+1.95*pow(approach,1.7);
  float outer=mix(.94,.57,collapse);
  float directGas=diskFlow(dr,da,outer)*mix(1.-shadow,1.,nearSide);
  // More compressed, curved images of the same disk on the far side.
  float az=atan(d.y,d.x);
  float around=abs(sin(az)), frontX=.5-.5*cos(az);
  float arcBright=.28+1.48*pow(frontX,1.42);
  float upper=smoothstep(.03,.26,d.y), lower=smoothstep(.015,.28,-d.y);
  float bendR=h+.039+.102*pow(around,1.45);
  float bent=(r-bendR)/( .082+.024*around );
  float mirroredR=.35+bent*.29;
  float gasBent = diskFlow(mirroredR,az+1.55,outer)*upper*.97*arcBright*soft(bent-.22,.78);
  float lowerR=h+.036+.043*pow(around,1.6);
  float under=(r-lowerR)/.047;
  float gasUnder=diskFlow(.36+under*.15,-az+.30,outer)*lower*.72*arcBright*soft(under-.28,.72);
  float heat=clamp(.89-(dr-.29)*1.36+.12*approach,0.,1.);
  vec3 directLight=plasma(heat)*directGas*boost*1.73;
  vec3 folded=(plasma(.64-.22*bent)*gasBent+plasma(.51-.18*under)*gasUnder)*1.58;
  // Keep the photon ring thin and asymmetric, rather than a neon outline.
  float photon=soft(r-h-.010,.0065)*(.19+.68*approach)*(.61+.39*around);
  vec3 haze=vec3(.59,.22,.045)*soft(r-h-.22,.22)*(.05+.034*approach)*(1.-shadow);
  vec3 emission=directLight+folded+plasma(.97)*photon*.73+haze;
  // Absorb bright scenery behind dense gas so the disk reads in daylight.
  float corona=(upper*soft(bent,.95)+lower*soft(under,.82))*(1.-shadow);
  float density=directGas+gasBent+gasUnder+1.26*corona;
  emission+=vec3(.58,.13,.018)*corona*(.52+.52*arcBright);
  vec3 dst=back*exp(-density*1.9)+(1.-exp(-emission*(1.19+2.4*collapse)));
  float opacity=edge*clamp(power*1.64,0.,1.)*mix(.90,1.,shadow);
  return vec4(dst,opacity);
}
void main(){
  float rad=length(p);
  if(rad>1.)discard;
  if(kind>.5&&kind<1.5){gl_FragColor=horizonPixel(p,rad);return;}
  float edge=1.-smoothstep(.73,1.,rad);
  vec2 dir=p/max(rad,.012);
  float mainHole=step(kind,1.5);
  float horizon=mix(.275,.328,clamp(kind,0.,1.))*mix(1.,.62,collapse);
  float field=exp(-rad*3.9);
  vec2 warp=(dir*.13/(.14+rad)+vec2(-dir.y,dir.x)*(.06+.09*cos(rad*14.-t*5.)))*power*edge;
  if(kind>2.5)warp*=vec2(.67,1.22);
  vec2 pixel=gl_FragCoord.xy;
  vec3 dst=sampleScene(pixel+warp*extentPx);
  float shadow=mainHole*(1.-smoothstep(horizon-.011,horizon+.005,rad));
  dst=mix(dst,vec3(.016,.006,.021),shadow);
  vec2 d=vec2(p.x*cos(tilt)-p.y*sin(tilt),p.x*sin(tilt)+p.y*cos(tilt));
  float er=length(d*vec2(1.,3.21));
  float angle=atan(d.y*3.21,d.x);
  float beaming=.61+.38*cos(angle+.4);
  float turbulence=.49+.27*sin((er*49.)+angle*5.-t*13.)+.18*cos(er*30.-angle*8.+t*17.);
  float front=smoothstep(-.013,.058,-d.y);
  float band1=soft(er-(.53-.08*collapse+turbulence*.042),.154);
  float band2=soft(er-(.675-.06*collapse),.075)*.42;
  float cutoff=smoothstep(horizon*.73,horizon*1.32,er);
  float flow=(band1+band2)*cutoff*mix(1.-shadow,1.,front)*beaming;
  float caustic=soft(rad-horizon-.039,.016)*(.30+.57*max(0.,p.y/max(.012,rad)));
  float arc=soft(rad-horizon-.071,.044)*smoothstep(-.29,.19,d.y)*(.72+.19*cos(angle*2.3+t*4.));
  vec3 heat=thermal(.48+.36*beaming+.12*turbulence);
  vec3 disk=thermal(.36+.34*beaming+.18*turbulence)*flow*(1.08+power*.72);
  vec3 reflected=heat*(1.09*caustic+.65*arc);
  vec3 glow=vec3(.31,.095,.51)*field*.58+vec3(.42,.10,.17)*soft(er-.63,.27)*.28;
  if(mainHole>.5){
    vec3 emission=disk+reflected+glow;
    // Keep the amber disk readable without painting out nearby enemies.
    dst+=1.-exp(-emission*(.50+collapse*1.20));
  }else{
    float wave=kind>2.5 ? .28 : .53;
    float shimmer=soft(rad-wave+sin(angle*3.-t*13.)*.01,.028)*smoothstep(.14,.9,power);
    float fringe=soft(rad-wave-.053,.065)*.36;
    dst+=vec3(.69,.49,1.)*(.79*shimmer+fringe)*power;
  }
  float opacity=mix(.73+.27*collapse,1.,shadow);
  float a=clamp(edge*min(1.,power*1.48)*opacity,0.,1.);
  gl_FragColor=vec4(dst,a);
}`;

function point(m,x,y,z){
  const w=m[3]*x+m[7]*y+m[11]*z+m[15];
  if(w<=.12)return null;
  return [(m[0]*x+m[4]*y+m[8]*z+m[12])/w,(m[1]*x+m[5]*y+m[9]*z+m[13])/w,
    (m[2]*x+m[6]*y+m[10]*z+m[14])/w];
}
export const HORIZON_CENTER_HEIGHT=3.55;
const configs={
  ultimate:[HORIZON_CENTER_HEIGHT,4.58,1],
  spell:[.80,1.46,0],
  dash:[.95,.79,2],
  exile:[1.35,1.29,3]
};
export const horizonStage=f=>{
  const [height,span,kind]=configs[f.id];
  if(f.id==='ultimate'){
    const build=smooth(HORIZON_RELEASE,HORIZON_RELEASE+.30,f.t);
    const collapse=smooth(f.life-.52,f.life,f.t);
    return {height,kind,build,collapse,span:span*(.16+.84*build)*(1-.86*collapse*collapse)};
  }
  const build=smooth(0,f.id==='dash'?.076:.40,f.t);
  const collapse=smooth(f.life-(f.id==='dash'?.11:.36),f.life,f.t);
  return {height,span:span*(.45+.55*build)*(1+.13*collapse),kind,build,collapse};
};

export function createGravityOptics(renderer,mobile){
  const gl=renderer.gl, fallback={render(){return 0;},get copiedPixels(){return 0;}};
  function shader(kind,code){
    const s=gl.createShader(kind);gl.shaderSource(s,code);gl.compileShader(s);
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
    return s;
  }
  let program;
  try{
    const high=gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER,gl.HIGH_FLOAT)?.precision>0;
    if(!high)return fallback;
    const v=shader(gl.VERTEX_SHADER,V),f=shader(gl.FRAGMENT_SHADER,F);
    program=gl.createProgram();gl.attachShader(program,v);gl.attachShader(program,f);gl.linkProgram(program);
    gl.deleteShader(v);gl.deleteShader(f);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))return fallback;
  }catch(e){console.warn('Óptica de gravidade indisponível.',e.message);return fallback;}
  const tex=gl.createTexture(), quad=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,quad);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
  const corner=gl.getAttribLocation(program,'corner');
  const U=Object.fromEntries(['center','extent','extentPx','crop','scene','t','power','kind','collapse','tilt'].map(k=>[k,gl.getUniformLocation(program,k)]));
  let allocated=[0,0],copied=0;
  function render(vp,eye,target,fields,time){
    copied=0;
    if(!fields?.length)return 0;
    const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;
    const dx=eye[0]-target[0],dz=eye[2]-target[2],norm=Math.hypot(dx,dz)||1;
    const right=[dz/norm,-dx/norm];
    const selected=[...fields].sort((a,b)=>Number(b.id==='ultimate')-Number(a.id==='ultimate'));
    const visible=[];
    for(const f of selected){
      if(visible.length>=(mobile?2:3)||!configs[f.id])break;
      const s=horizonStage(f), y=H(f.x,f.z)+s.height;
      const [x,z]=expand(f.x,f.z);
      const center=point(vp,x,y,z), side=point(vp,x+right[0]*s.span,y,z+right[1]*s.span);
      if(!center||!side||Math.abs(center[2])>1.03||s.build<.04)continue;
      const maxExtent=s.kind===1?(mobile?.46:.49)*(1-.80*s.collapse*s.collapse):.39;
      const pixels=clamp(Math.abs(side[0]-center[0])*w*.5,12,Math.min(w,h)*maxExtent);
      const px=(center[0]*.5+.5)*w,py=(center[1]*.5+.5)*h;
      const ey=pixels*(f.id==='exile'?1.36:1);
      if(px+pixels<0||px-pixels>w||py+ey<0||py-ey>h)continue;
      visible.push({center,px,py,r:pixels,ey,s,f});
    }
    if(!visible.length)return 0;
    // Do not copy a nearly full phone framebuffer to lens two distant effects;
    // the secondary field still has its independent ring and particles.
    if(mobile&&visible.length===2){
      const [a,b]=visible;
      if(Math.abs(a.px-b.px)>w*.44||Math.abs(a.py-b.py)>h*.36)visible.pop();
    }
    const step=40;
    const x0=clamp(Math.floor(Math.min(...visible.map(l=>l.px-l.r*1.14))/step)*step,0,w);
    const y0=clamp(Math.floor(Math.min(...visible.map(l=>l.py-l.ey*1.14))/step)*step,0,h);
    const x1=clamp(Math.ceil(Math.max(...visible.map(l=>l.px+l.r*1.14))/step)*step,0,w);
    const y1=clamp(Math.ceil(Math.max(...visible.map(l=>l.py+l.ey*1.14))/step)*step,0,h);
    const cw=x1-x0,ch=y1-y0;if(cw<3||ch<3)return 0;
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D,tex);
    if(allocated[0]!==cw||allocated[1]!==ch){
      const format = gl.getContextAttributes().alpha ? gl.RGBA : gl.RGB;
      gl.texImage2D(gl.TEXTURE_2D,0,format,cw,ch,0,format,gl.UNSIGNED_BYTE,null);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      allocated=[cw,ch];
    }
    gl.copyTexSubImage2D(gl.TEXTURE_2D,0,0,0,x0,y0,cw,ch);
    copied=cw*ch;
    gl.activeTexture(gl.TEXTURE0);gl.useProgram(program);
    gl.uniform1i(U.scene,3);
    gl.uniform4f(U.crop,x0,y0,cw,ch);
    gl.bindBuffer(gl.ARRAY_BUFFER,quad);
    gl.enableVertexAttribArray(corner);gl.vertexAttribPointer(corner,2,gl.FLOAT,false,0,0);
    gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);
    for(const l of visible){
      gl.uniform3fv(U.center,l.center);gl.uniform2f(U.extent,l.r*2/w,l.ey*2/h);
      gl.uniform2f(U.extentPx,l.r,l.ey);
      gl.uniform1f(U.t,l.f.t);
      gl.uniform1f(U.kind,l.s.kind);
      gl.uniform1f(U.power,l.s.build*(l.f.boost>1?1.05:.88));
      gl.uniform1f(U.collapse,l.s.collapse);
      gl.uniform1f(U.tilt,l.f.id==='ultimate'?(.106+ .14*Math.sin(Math.atan2(dx,dz)+l.f.z*.05)):.32+.16*Math.sin(time*.7+l.f.z));
      gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
    }
    gl.depthMask(true);gl.disable(gl.BLEND);
    gl.disableVertexAttribArray(corner);gl.useProgram(renderer.program);
    return visible.length;
  }
  return {render,get copiedPixels(){return copied;}};
}
