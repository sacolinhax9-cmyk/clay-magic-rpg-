// The sky is a single triangle behind the playable scene. No post-process buffers.
const palettes={
 core:[1.39,.68,.81,.85], woods:[1.32,.53,.80,.76], ridge:[1.33,.87,.71,.72],
 ruins:[1.34,.72,.65,.91],arena:[1.3,.86,.69,.66],desert:[1.32,.78,.66,.84],
 porcelain:[1.37,.66,.82,.97],furnace:[1.19,.78,.46,.53],swamp:[1.36,.48,.76,.73],abyss:[1.24,.52,.44,.76]
}
export function createInk({gl,U,program},button){
 const slider=document.getElementById('ink-soft'),panel=document.getElementById('ink-options')
 const toggle=document.getElementById('ink-toggle')
 try{const saved=localStorage.getItem('vale.ink.soft');if(saved!==null)slider.value=saved}catch{}
 slider.oninput=()=>{try{localStorage.setItem('vale.ink.soft',slider.value)}catch{}}
 toggle.onclick=()=>{panel.hidden=!panel.hidden;toggle.setAttribute('aria-expanded',String(!panel.hidden))}
 document.getElementById('ink-close').onclick=()=>toggle.click()
 const names=['Original','Leve','Ilustrado']
 let mode=2,atmo=null
 try{const n=localStorage.getItem('vale.ink.v1');if(['0','1','2'].includes(n))mode=Number(n)}catch{}
 const label=()=>{button.textContent='Arte · '+names[mode];button.dataset.mode=mode}
 label()
 button.onclick=()=>{mode=(mode+1)%3;label();try{localStorage.setItem('vale.ink.v1',mode)}catch{}}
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
 varying vec3 ray;uniform vec3 haze;uniform float detail,warm;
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
  gl_FragColor=vec4(c,1.);
 }`)
 gl.bindAttribLocation(sky,0,'a');gl.linkProgram(sky)
 if(!gl.getProgramParameter(sky,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(sky))
 const loc=k=>gl.getUniformLocation(sky,k),rays=loc('rays'),warm=loc('warm'),haze=loc('haze'),detail=loc('detail')
 const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
 gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW)
 const basis=new Float32Array(9)
 return (id,dt,view,projection)=>{
  const target=palettes[id]||palettes.core
  const r=1-Math.exp(-dt*3)
  atmo=atmo?atmo.map((v,i)=>v+(target[i]-v)*r):target.slice()
  if(mode){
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
   gl.drawArrays(gl.TRIANGLES,0,3);gl.useProgram(program)
  }
  gl.uniform4f(U.uInk,mode,atmo[0],.008+.00094*Number(slider.value),0)
  gl.uniform3f(U.uHaze,...atmo.slice(1))
  return mode
 }
}
