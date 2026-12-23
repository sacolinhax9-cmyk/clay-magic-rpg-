import { clamp, mix, smooth, TAU } from './math.js';
import { H } from './world.js?v=vale-vivo2-fix1';

const themes={
  energia:{mid:[.48,.31,.96],edge:[.72,.99,1],hot:[1,.88,.52]},
  hostile:{mid:[.84,.21,.31],edge:[1,.80,.62],hot:[1,.49,.22]},
  ninja: {mid:[.45,.24,1],edge:[.83,.97,1],hot:[1,.81,1]},
  mage: {mid:[.21,.59,1], edge:[.77,.95,1], hot:[1,.75,.30]},
  cogumela: {mid:[.20,.92,.47], edge:[.77,1,.65], hot:[1,.72,.25]},
  nexus: {mid:[.67,.24,1], edge:[.89,.71,1], hot:[1,.48,.79]},
};
const times={melee:.31,spell:.88,dash:.50,exile:.94,ultimate:1.15,impact:.66,contact:.31,counter:.52,release:.38};
const seed=(a,b)=>{const f=Math.sin(a*127.1+b*311.7)*43758.5453123;return f-Math.floor(f);};
function param(a,b,t,y=0){return [mix(a[0],b[0],t),mix(a[1],b[1],t)+y,mix(a[2],b[2],t)];}

export function createSpellVFX(renderer, lowQuality=false){
  const gl=renderer.gl;
  function shader(kind,code){
    const sh=gl.createShader(kind);gl.shaderSource(sh,code);gl.compileShader(sh);
    if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh)||'Shader de efeitos');
    return sh;
  }
  const v=shader(gl.VERTEX_SHADER,
    'attribute vec3 xyz; attribute vec4 rgba; uniform mat4 vp; varying mediump vec4 c; void main(){c=rgba; gl_Position=vp*vec4(xyz,1.);}');
  const f=shader(gl.FRAGMENT_SHADER,
    'precision mediump float;varying mediump vec4 c; void main(){gl_FragColor=vec4(c.rgb,c.a); }');
  const program=gl.createProgram();gl.attachShader(program,v);gl.attachShader(program,f);gl.linkProgram(program);
  gl.deleteShader(v);gl.deleteShader(f);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program)||'Programa de efeitos');
  const pos=gl.getAttribLocation(program,'xyz'),col=gl.getAttribLocation(program,'rgba');
  const vpLoc=gl.getUniformLocation(program,'vp'),buffer=gl.createBuffer();
  const bytes=new Float32Array((lowQuality?7000:16000)*7);
  const queue=Array.from({length:14},()=>({age:Infinity,life:0,a:[0,0,0],b:[0,0,0]}));
  let cursor=0, clock=0, head=0, serial=0, lastVertices=0, right=[1,0,0], up=[0,1,0];
  let comic=0;
  function vert(p,c,a){
    if(cursor+7>bytes.length)return;
    bytes[cursor++]=p[0];bytes[cursor++]=p[1];bytes[cursor++]=p[2];
    bytes[cursor++]=c[0];bytes[cursor++]=c[1];bytes[cursor++]=c[2];bytes[cursor++]=clamp(a,0,1);
  }
  function quad(a,b,c,d,color,opacity=1,edge=opacity){
    if(comic && edge<opacity)edge=opacity*(comic===1?.88:.69);
    if(cursor+42>bytes.length)return;
    vert(a,color,opacity);vert(b,color,opacity);vert(c,color,edge);
    vert(a,color,opacity);vert(c,color,edge);vert(d,color,edge);
  }
  function band(o,r,width,color,alpha,offset=0,span=TAU,y=0,tilt=0,n=lowQuality?22:34){
    if(alpha<.018||r<.03)return;
    const point=(a,r)=>[o[0]+Math.cos(a)*r,o[1]+y+Math.sin(a)*tilt,o[2]+Math.sin(a)*r];
    for(let i=0;i<n;i++){
      const a=offset+span*i/n,b=offset+span*(i+1)/n;
      quad(point(a,r),point(b,r),point(b,r+width),point(a,r+width),color,alpha,alpha*.14);
    }
  }
  function ground(o,r,width,color,alpha,offset=0,span=TAU,n=lowQuality?20:32){
    if(alpha<.016||r<.03)return;
    const point=(a,d)=>{
      const x=o[0]+Math.cos(a)*d,z=o[2]+Math.sin(a)*d;
      return [x,H(x,z)+.058,z];
    };
    for(let i=0;i<n;i++){
      const a=offset+span*i/n,b=offset+span*(i+1)/n;
      quad(point(a,r),point(b,r),point(b,r+width),point(a,r+width),color,alpha,alpha*.12);
    }
  }
  function ribbon(a,b,width,color,alpha){
    if(alpha<.02)return;
    const dx=b[0]-a[0],dz=b[2]-a[2], n=Math.hypot(dx,dz)||1;
    const ox=dz/n*width,oz=-dx/n*width;
    quad([a[0]-ox,a[1],a[2]-oz],[b[0]-ox,b[1],b[2]-oz],
      [b[0]+ox,b[1]+width*.55,b[2]+oz],[a[0]+ox,a[1]+width*.55,a[2]+oz],color,alpha,alpha*.22);
  }
  function spark(p,size,color,alpha,diamond=true){
    if(alpha<.03||size<.004)return;
    const x=right[0]*size,z=right[2]*size;
    const u=up.map(v=>v*size*(diamond?1.7:1));
    const pts=[[p[0]-x,p[1],p[2]-z],[p[0]+u[0],p[1]+u[1],p[2]+u[2]],
      [p[0]+x,p[1],p[2]+z],[p[0]-u[0],p[1]-u[1],p[2]-u[2]]];
    if(comic===2 && diamond){
      // Four tapered rays, one shared centre, in the existing batch.
      if(cursor+168>bytes.length)return;
      const inset=pts.map((q,i)=>q.map((v,k)=>p[k]+.23*(v+pts[(i+1)%4][k]-2*p[k])));
      for(let i=0;i<4;i++){
        vert(p,color,alpha);vert(pts[i],color,alpha*.78);vert(inset[i],color,alpha);
        vert(p,color,alpha);vert(inset[i],color,alpha);vert(pts[(i+1)%4],color,alpha*.78);
      }
      return;
    }
    if(cursor+84>bytes.length)return;
    for(let i=0;i<4;i++){vert(p,color,alpha);vert(pts[i],color,0);vert(pts[(i+1)%4],color,0);}
  }
  function burst(o,t,theme,id,count=lowQuality?12:20,width=1.5){
    if(comic===1)count=Math.ceil(count*.4);
    for(let i=0;i<count;i++){
      const a=i*2.399+id*.881,d=seed(i,id),r=width*(.17+(.45+d*.43)*t);
      const h=.10+(Math.sin(Math.PI*t)*(.4+d*.65));
      spark([o[0]+Math.cos(a)*r,o[1]+h,o[2]+Math.sin(a)*r],
        (.027+d*.043)*(1-t*.7),i%3?theme.edge:theme.hot,(1-t)*.92);
    }
  }
  function chain(a,b,t,theme,winding=0,reverse=false){
    let last=a;
    const n=lowQuality?8:13,dx=b[0]-a[0],dz=b[2]-a[2], d=Math.hypot(dx,dz)||1;
    for(let i=1;i<=n;i++){
      const k=i/n, pulse=Math.sin(k*Math.PI);
      const arch=pulse*(.25+winding*.65);
      const r=pulse*winding*Math.sin(k*TAU*1.65-t*8);
      const next=param(a,b,k,arch+((i%2)*.11*pulse));
      next[0]+=dz/d*r;next[2]-=dx/d*r;
      ribbon(last,next,.048+pulse*.03,theme.mid,(1-t)*.52);
      ribbon(last,next,.015,theme.edge,(1-t)*.93);
      if(i%2===0) spark(param(a,b,reverse?1-k*(.7+.3*t):k*(.7+.3*t),arch),
        .072,theme.hot,(1-t)*.83);
      last=next;
    }
  }
  function path(a,b,t,theme){
    const dx=b[0]-a[0],dz=b[2]-a[2],d=Math.hypot(dx,dz)||1;
    for(const side of [-1,1]){
      let last=[a[0],a[1]+.23,a[2]];
      for(let i=1;i<=11;i++){
        const k=i/11,r=side*Math.sin(k*Math.PI)*(.26+(1-t)*.33);
        const next=param(a,b,k,.19+.43*Math.sin(k*Math.PI));
        next[0]+=dz/d*r;next[2]-=dx/d*r;
        ribbon(last,next,.082*(1-t)+.014,side<0?theme.mid:theme.edge,(1-t)*.69);
        if(i%2===0)spark(next,.062,theme.hot,(1-t)*.49);
        last=next;
      }
    }
  }
  function rasuraTrace(a,b,t,serial){
    // A fast luminous wake rather than the old looping tether. The actual
    // target burst belongs to the combat emitter at the confirmed hit point.
    const purple=[.53,.30,1], ice=[.54,.81,1], white=[.92,.97,1];
    const dx=b[0]-a[0], dz=b[2]-a[2], len=Math.hypot(dx,dz);
    if(len<.12)return;
    const alpha=1-smooth(.17,.92,t), head=.18+.82*smooth(0,.36,t);
    const front=param(a,b,head,.98), tail=param(a,b,Math.max(0,head-.51-.19*t),.83);
    if(comic===2)ribbon(tail,front,.104,[.15,.065,.35],alpha*.93);
    ribbon(tail,front,.074,purple,alpha*.42);
    ribbon(tail,front,.022,white,alpha*.82);
    for(let i=0;i<(lowQuality?5:8);i++){
      const n=seed(i,serial), side=i%2?1:-1;
      const k=clamp(head-(i*.09+n*.10),0,1);
      const j=clamp(k-.09-n*.14,0,1);
      if(k-j<.022)continue;
      const out=side*(.13+.39*n+.27*t);
      const lift=.66+n*.66;
      const begin=param(a,b,j,lift-.07), end=param(a,b,k,lift);
      begin[0]+=dz/len*out;
      begin[2]-=dx/len*out;
      end[0]+=dz/len*out*.64;
      end[2]-=dx/len*out*.64;
      ribbon(begin,end,.012+(1-n)*.011,i%3?ice:purple,alpha*(.37+n*.31));
    }
    spark(front,.064*(1-t*.64),white,alpha*.83);
  }
  function admit(hero,id,a,b,angle=0,radius=0){
    const life=hero==='mage'&&id==='spell' ? .36 : times[id];
    if(!life||!themes[hero])return;
    const item=queue[head++%queue.length];item.hero=hero;item.id=id;item.age=0;item.life=life;
    item.rot=angle;item.radius=radius;item.seed=++serial;item.a.splice(0,3,...a);item.b.splice(0,3,...b);
  }
  function update(dt){clock+=dt;for(const e of queue)if(e.age<e.life)e.age+=dt;}
  function drawEvent(e){
    const t=clamp(e.age/e.life,0,1), a=e.a,b=e.b,theme=themes[e.hero];
    const alpha=(1-smooth(.28,1,t))*smooth(0,.12,t);
    if(e.hero==='ninja'&&!comic)return;
    if(e.id==='contact'||e.id==='counter'||e.id==='release'){
      const hard=e.id==='counter', enemy=e.id==='release', radius=e.radius||.8;
      const out=smooth(0,.55,t), lift=smooth(0,.35,t), fade=1-smooth(.16,1,t);
      const ang=Math.PI*.5-e.rot;
      band(b,.15+out*(radius+.38),.095,theme.edge,fade*.86,enemy?ang-.92:0,enemy?1.84:TAU,.32+lift*.3,.21,18);
      ground(b,.15+out*(radius+.65),.10,theme.mid,fade*.84);
      spark([b[0],b[1]+.82,b[2]],(.13+(hard?.28:.16)*fade),theme.edge,fade*.86);
      burst(b,t,theme,e.seed,hard?12:8,radius+.56);
    }else if(e.id==='impact'){
      if(comic && e.age<.13){
        const fade=1-e.age/.13;
        spark([b[0],b[1]+.32,b[2]],.12+.24*fade,theme.edge,fade);
      }
      const radius=e.radius||2.6,front=.24+smooth(0,.86,t)*radius;
      ground(b,front,.24,theme.hot,(1-t)*.92);
      ground(b,front*.78,.12,theme.mid,(1-t)*.85);
      band(b,.17+t*radius*.56,.099,theme.edge,1-t,clock*.8,TAU,.42+t*.29,.4);
      burst(b,t,theme,e.seed,lowQuality?14:23,radius);
    }else if(e.id==='melee'){
      const center=param(a,b,.16,.56),az=Math.PI/2-e.rot;
      if(comic===2)band(center,1.065+.18*t,.295,[.14,.055,.24],alpha*.91,az-1.50+t*1.62,1.98,.27,.23,22);
      band(center,1.12+.18*t,.22,theme.mid,alpha*.77,az-1.50+t*1.62,1.98,.30,.23,22);
      band(center,1.20+.18*t,.055,theme.edge,alpha,az-1.50+t*1.62,1.98,.32,.23,22);
      burst(center,t,theme,e.seed,7,1.0);
    }else if(e.id==='dash'){
      path(a,b,t,theme);
      ground(b,.24+t*1.1,.10,theme.mid,alpha);
      burst(b,t,theme,e.seed,lowQuality?6:10,1.15);
    }else if(e.id==='spell'){
      if(e.hero==='mage'){
        rasuraTrace(a,b,t,e.seed);
        return;
      }else if(e.hero==='cogumela'){
        chain([a[0],a[1]+.63,a[2]],[b[0],b[1]+.75,b[2]],t,theme,1.02,true);
        ground(b,.29+t*.96,.13,theme.mid,alpha);
      }else {
        band(b,.75+t*.48,.11,theme.edge,alpha,-clock*2,TAU,.62,.28);
      }
      burst(b,t,theme,e.seed,undefined,1.55);
    }else if(e.id==='exile'){
      if(e.hero!=='nexus')path(a,b,t,theme);
      for(let i=0;i<3;i++){
        const k=clamp(t+i*.1,0,1);
        band(b,.51+k*1.10,.086,i===0?theme.hot:theme.edge,alpha*.72,clock*2.7+i*2,3.3,.29+i*.34,.38);
      }
      burst(b,t,theme,e.seed,undefined,1.8);
    }else{
      // Horizonte already has a persistent lens and a real damage boundary.
      // Keep its cast cue local; the detonation supplies the big flash.
      if(e.hero==='nexus'){
        band(a,.34+.43*t,.055,theme.edge,alpha*.47,clock*1.3,4.15,.73,.19,16);
        return;
      }
      const r=e.hero==='cogumela'?2.1:3.6;
      for(let i=0;i<3;i++){
        const phase=clamp((t-.08*i)*1.20,0,1);
        ground(b,.2+phase*r,.27-i*.04,i===1?theme.hot:theme.mid,alpha*.90,clock*.3+i,TAU);
        band(b,.43+phase*r*.69,.089,theme.edge,alpha*.72,clock*.85+i*2,3.2,.48+i*.30,.5);
      }
      burst(b,t,theme,e.seed,lowQuality?17:26,r);
      if(e.hero==='mage')for(let i=0;i<4;i++){
        const a=i*TAU/4+1.57, end=[b[0]+Math.cos(a)*r,b[1]+.61,b[2]+Math.sin(a)*r];
        chain([b[0],b[1]+.78,b[2]],end,t,theme,.35);
      }
    }
  }
  function drawNexus(fields){
    const plasma={mid:[.49,.225,.35],edge:[1,.78,.49],hot:[1,.47,.17]};
    const violet=themes.nexus;
    for(const f of fields){
      const r=f.radius;if(r<.05)continue;
      const base=[f.x,H(f.x,f.z),f.z];
      const height=f.id==='ultimate'?2.65:f.id==='exile'?1.35:f.id==='dash'?.95:.80;
      const build=smooth(0,.25,f.t), climax=smooth(f.life*.69,f.life,f.t);
      const stellar=f.id==='ultimate'||f.id==='spell', c=stellar?plasma:violet;
      // Stay on the actual gameplay radius, not the optical lens. The bright
      // arc is a clock: it fills to one revolution when the field detonates.
      const progress=clamp(f.t/Math.max(.001,f.life),0,1);
      if(stellar){
        const cue=c.edge;
        ground(base,r-.048,.058,cue,.38*build);
        ground(base,r-.110,.054,cue,build*(.51+.37*climax),-Math.PI/2,TAU*Math.max(.001,progress),
          Math.max(4,Math.ceil((lowQuality?22:34)*progress)));
      }else ground(base,Math.max(.031,r-.038),.051,c.mid,.49*build);
      if(f.id==='exile'){
        for(let j=0;j<3;j++){
          const angle=clock*(j===1?-2:2.5)+j*TAU/3;
          band(base,.55+.10*j,.037,c.edge,.73*build,angle,4.1,.25+j*.49,.19+j*.09,17);
        }
        for(let i=0;i<(lowQuality?7:12);i++){
          const u=(f.t*1.75+i*.092)%1,a=i*2.399+f.t*3;
          const d=.45+.17*Math.cos(u*6.3);
          const p=[f.x+Math.cos(a)*d,base[1]+.16+u*2.26,f.z+Math.sin(a)*d];
          spark(p,.051,c.edge,build*(1-u)*.73);
          ribbon(p,[p[0],p[1]-.22,p[2]],.021,c.mid,.74*(1-u));
        }
        continue;
      }
      const count = f.id==='ultimate'
        ? Math.round(mix(lowQuality?9:16,lowQuality?16:26,climax))
        : (lowQuality?8:14);
      for(let i=0;i<count;i++){
        const n=seed(i,45), stride=f.id==='dash'?1.9:.57;
        const u=(f.t*(stride+.53*climax)+i/count)%1;
        const radius=mix(r,.16,u**.71)*(.77+n*.23);
        const a=i*2.399+f.t*(1.02+climax*.58)+u*u*3.9;
        const v=stellar?(.12+u*u*(height-.01)):(height*.43+u*height*.61);
        const p=[f.x+Math.cos(a)*radius,base[1]+v+Math.sin(a*2)*.11,f.z+Math.sin(a)*radius];
        const end=[f.x+Math.cos(a-.072-.11*u)*(radius+.23+.34*u),p[1]-.064-u*.088,f.z+Math.sin(a-.072-.11*u)*(radius+.23+.34*u)];
        const shimmer=(.61+n*.35)*build*(1-smooth(.92,1,u))*(stellar?(.43+.52*climax):.77);
        spark(p,.021+u*.049,i%5===0?c.hot:c.edge,shimmer);
        ribbon(p,end,.014+.019*u,c.mid,shimmer*.62);
      }
    }
  }
  function drawGarden(garden){
    if(!garden)return;
    const c=themes.cogumela,center=[garden.x,H(garden.x,garden.z),garden.z],stage=garden.remaining;
    const radius=garden.radius??3.4;
    const charge=clamp((garden.charge||0)/5,0,1);
    ground(center,radius-.13,.14,c.mid,.66);
    for(let i=0;i<7;i++){
      const a=i*TAU/7+clock*.37,w=.55+.11*Math.sin(clock*2+i);
      ground(center,radius-.43,.09,c.edge,.5+charge*.2,a,w,8);
      const h=.21+.41*(.5+.5*Math.sin(clock*3+i));
      spark([garden.x+Math.cos(a)*radius*.83,center[1]+h,garden.z+Math.sin(a)*radius*.83],.09,c.hot,.42+.2*charge);
    }
    if(stage<.65)ground(center,Math.max(.3,radius*stage/.65),.11,c.hot,.59);
  }
  function render(vp,eye,target,fields=[],garden=null,style=0){
    comic=style;
    cursor=0;
    const dx=eye[0]-target[0],dz=eye[2]-target[2],r=Math.hypot(dx,dz)||1;
    const dy=eye[1]-target[1],n=Math.hypot(r,dy)||1;
    right=[dz/r,0,-dx/r];up=[-dx*dy/r/n,r/n,-dz*dy/r/n];
    drawNexus(fields.filter(f=>f.id==='ultimate')); drawGarden(garden);
    for(const f of queue)if(f.age<f.life)drawEvent(f);
    if(comic)for(const f of fields){
      if(f.id!=='spell'||f.t<f.impactAt||f.t>=f.impactAt+.18)continue;
      const t=(f.t-f.impactAt)/.18;
      burst([f.x,H(f.x,f.z),f.z],t,themes.nexus,7,9,f.core);
    }
    lastVertices=cursor/7;
    if(!cursor)return;
    gl.useProgram(program);gl.uniformMatrix4fv(vpLoc,false,vp);
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,bytes.subarray(0,cursor),gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(pos);gl.vertexAttribPointer(pos,3,gl.FLOAT,false,28,0);
    gl.enableVertexAttribArray(col);gl.vertexAttribPointer(col,4,gl.FLOAT,false,28,12);
    gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,comic?gl.ONE_MINUS_SRC_ALPHA:gl.ONE);gl.depthMask(false);
    gl.drawArrays(gl.TRIANGLES,0,lastVertices);
    gl.depthMask(true);gl.disable(gl.BLEND);
    gl.disableVertexAttribArray(pos);gl.disableVertexAttribArray(col);gl.useProgram(renderer.program);
  }
  return {admit,update,render,reset(){for(const e of queue)e.age=Infinity;lastVertices=0;},get vertices(){return lastVertices;}};
}
