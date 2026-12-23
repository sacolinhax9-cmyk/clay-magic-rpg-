// The sky is a single triangle behind the playable scene. No post-process buffers.
const palettes={
 core:[1.39,.68,.81,.85], woods:[1.32,.53,.80,.76], ridge:[1.33,.87,.71,.72],
 ruins:[1.34,.72,.65,.91],arena:[1.3,.86,.69,.66],desert:[1.32,.78,.66,.84],
 porcelain:[1.37,.66,.82,.97],furnace:[1.19,.78,.46,.53],swamp:[1.36,.48,.76,.73],abyss:[1.24,.52,.44,.76]
}
export function createInk({gl,U,program},button,lab=false){
 const slider=document.getElementById('ink-soft'),panel=document.getElementById('ink-options')
 const toggle=document.getElementById('ink-toggle')
 try{const saved=localStorage.getItem('vale.ink.soft');if(saved!==null)slider.value=saved}catch{}
 slider.oninput=()=>{try{localStorage.setItem('vale.ink.soft',slider.value)}catch{}}
 toggle.onclick=()=>{panel.hidden=!panel.hidden;toggle.setAttribute('aria-expanded',String(!panel.hidden))}
 document.getElementById('ink-close').onclick=()=>toggle.click()
 const names=['Original','Leve','Ilustrado']
 const key=lab?'vale.paint.base-style':'vale.ink.v1'
 let mode=2,atmo=null
 try{const n=localStorage.getItem(key);if(['0','1','2'].includes(n))mode=Number(n)}catch{}
 const label=()=>{button.textContent='Arte · '+names[mode];button.dataset.mode=mode}
 label()
 button.onclick=()=>{mode=(mode+1)%3;label();try{localStorage.setItem(key,mode)}catch{}}
 const sky=gl.createProgram()
 function shader(type,code){
  const s=gl.createShader(type);gl.shaderSource(s,code);gl.compileShader(s)
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(s))
  gl.attachShader(sky,s);gl.deleteShader(s)
 }
 shader(gl.VERTEX_SHADER,`attribute vec2 a;
 uniform mat3 rays;
 varying mediump vec3 ray;
 void main(){ray=rays*vec3(a,1.);gl_Position=vec4(a,.999,1.);}`)
 shader(gl.FRAGMENT_SHADER,`precision mediump float;
 varying vec3 ray;uniform vec3 haze;uniform float detail,warm;uniform vec4 grade;uniform vec3 paintSky;
 // A scalloped bank with a flat underside and a separate sunlit cap.
 float bank(float az,float height,float count,float phase){
   float x=fract(az*count+phase)-.5;
   float h=height+.008*x;
   vec2 p=vec2(x*.66,h);
   float d=min(length(p-vec2(-.033,.018))-.074,length(p-vec2(.05,.012))-.05);
   d=min(d,min(length(p-vec2(-.119,-.002))-.047,length(p-vec2(.108,-.006))-.036));
   d=min(d,length(p*vec2(.24,1.))-.045);
   return max(d,-h-.014+.003*cos(x*35.));
 }
 void main(){
  vec3 dir=normalize(ray);
  float y=dir.y;
  vec3 c=mix(haze,vec3(.99,.90,.83),smoothstep(-.09,.022,y));
  c=mix(c,mix(vec3(.17,.76,.99),haze,warm),smoothstep(.0,.31,y));
  if(detail>.5 && y>0. && y<.52){
   float u=atan(dir.x,-dir.z)*.159154943;
   float d=min(bank(u,y-.067,9.,.41),bank(u,(y-.213)*.73,6.,.83));
   vec3 cloud=mix(vec3(.78,.81,.96),vec3(1.,.986,.92),smoothstep(.0,.006,y-.086-.009*cos(u*75.398)-step(.15,y)*.144));
   c=mix(c,vec3(.48,.55,.76),.74*(1.-smoothstep(.0,.004,d)));
   c=mix(c,cloud,1.-smoothstep(-.003,.0,d));
  }
  if(grade.x>.5){
   float horiz=smoothstep(-.065,.52,y);
   vec3 autumn=mix(paintSky,paintSky*vec3(.72,.91,1.08),horiz*.68);
   float d=max(0.,dot(dir,normalize(vec3(.60,.34,-.70))));
   autumn=mix(autumn,vec3(1.,.90,.62),pow(d,16.)*.35+pow(d,150.)*.23);
   // The warm bands are world-space directional haze; camera mouse movement
   // does not drag them along the screen.
   float heading=atan(dir.x,-dir.z);
   float glow=pow(d,6.)*(1.-smoothstep(.12,.57,y))*(.48+.52*sin(18.*heading-9.*y+sin(heading*4.)));
   autumn+=vec3(.10,.067,.038)*glow*grade.y;
   if(y>0.&&y<.52){
    float u=heading*.159154943;
    float cloud=min(bank(u,y-.081,7.,.27),bank(u,(y-.230)*.74,5.,.72));
    float cloudAlpha=1.-smoothstep(-.005,.008,cloud);
    float warmCap=smoothstep(.066,.145,y);
    vec3 cloudColor=mix(vec3(.77,.83,.92),vec3(1.,.98,.87),warmCap);
    autumn=mix(autumn,cloudColor,cloudAlpha*.85);
   }
   vec3 winter=mix(paintSky,vec3(.018,.045,.108),horiz);
   float theta=atan(dir.x,-dir.z), pulse=grade.w*.062;
   for(int i=0;i<3;i++){
    float q=float(i), u=theta+q*1.93;
    float ribbon=.16+q*.096+.078*sin(u*2.8+pulse)+.035*sin(u*5.5-pulse*.8);
    float h=y-ribbon;
    float fringe=(.32+.68*pow(.5+.5*sin(30.*u+.50*sin(u*12.)-pulse*1.54),1.2));
    float fold=.34+.66*pow(.5+.5*sin(4.5*u-q*1.6),2.5);
    float floorLight=exp(-abs(h)*56.)*.36+exp(-max(0.,h)*12.)*smoothstep(-.013,.008,h)*.30;
    float band=fringe*fold*floorLight;
    winter+=mix(vec3(.04,.53,.33),vec3(.13,.87,.54),exp(-abs(h)*24.))*band;
   }
   vec2 stars=floor(vec2(theta,y)*145.);
   float v=fract(sin(dot(stars,vec2(127.1,311.7)))*43758.5453);
   winter+=vec3(.15,.20,.29)*step(.997,v)*smoothstep(.2,.55,y);
   c=mix(autumn,winter,grade.z);
  }
  gl_FragColor=vec4(c,1.);
 }`)
 gl.bindAttribLocation(sky,0,'a');gl.linkProgram(sky)
 if(!gl.getProgramParameter(sky,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(sky))
 const loc=k=>gl.getUniformLocation(sky,k),rays=loc('rays'),warm=loc('warm'),haze=loc('haze'),detail=loc('detail'),grade=loc('grade'),paintSky=loc('paintSky')
 const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
 gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW)
 const basis=new Float32Array(9)
 return (id,dt,view,projection,paint=null,time=0,doom=0)=>{
  const target=palettes[id]||palettes.core
  const r=1-Math.exp(-dt*3)
  atmo=atmo?atmo.map((v,i)=>v+(target[i]-v)*r):target.slice()
  if((mode||paint)&&doom<.36){
   gl.useProgram(sky);gl.disable(gl.DEPTH_TEST)
   gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0)
   // Invert perspective and rotate camera rays into world space, ignoring translation.
   for(let i=0;i<3;i++){
    basis[i]=view[4*i]/projection[0]
    basis[i+3]=view[4*i+1]/projection[5]
    basis[i+6]=-view[4*i+2]
   }
   gl.uniformMatrix3fv(rays,false,basis)
   gl.uniform1f(warm,Math.max(0,.72-atmo[2])*2)
   gl.uniform3f(haze,...atmo.slice(1));gl.uniform1f(detail,mode-1)
   gl.uniform4f(grade,paint?1:0,paint?.[4]??0,paint?.[5]??0,time);
   gl.uniform3fv(paintSky,paint?.[0]??[0,0,0]);
   gl.drawArrays(gl.TRIANGLES,0,3);gl.useProgram(program)
  }
  gl.uniform4f(U.uInk,paint?0:mode,atmo[0],.008+.00094*Number(slider.value),0)
  gl.uniform3f(U.uHaze,...atmo.slice(1))
  return paint?0:mode
 }
}
