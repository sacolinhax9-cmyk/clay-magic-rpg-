// Composite the hand-drawn core at its actual camera-space depth, not on a HUD.
// One small texture; no second scene render or GPU readback.
export function projectDoomDepth(vp,x,y,z){
 const w=vp[3]*x+vp[7]*y+vp[11]*z+vp[15];
 if(w<=.65)return null;
 const d=(vp[2]*x+vp[6]*y+vp[10]*z+vp[14])/w;
 return Number.isFinite(d)&&d>=-1&&d<=1?d:null;
}
export function createDoomDepth(renderer){
 const gl=renderer.gl;
 const shader=(type,src)=>{const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;};
 const v=shader(gl.VERTEX_SHADER,`attribute vec2 a;uniform vec4 rect;uniform float z;varying vec2 uv;void main(){uv=vec2(a.x,1.-a.y);gl_Position=vec4(mix(rect.xy,rect.zw,a),z,1.);}`);
 const f=shader(gl.FRAGMENT_SHADER,`precision mediump float;uniform sampler2D picture;varying vec2 uv;void main(){vec4 c=texture2D(picture,uv);if(c.a<.008)discard;gl_FragColor=c;}`);
 const program=gl.createProgram();gl.attachShader(program,v);gl.attachShader(program,f);gl.linkProgram(program);gl.deleteShader(v);gl.deleteShader(f);
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
 const a=gl.getAttribLocation(program,'a'),rect=gl.getUniformLocation(program,'rect'),z=gl.getUniformLocation(program,'z'),image=gl.getUniformLocation(program,'picture');
 const vbo=gl.createBuffer(),texture=gl.createTexture();gl.bindBuffer(gl.ARRAY_BUFFER,vbo);
 gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([0,0,1,0,0,1,1,1]),gl.STATIC_DRAW);
 gl.activeTexture(gl.TEXTURE0);const previous=gl.getParameter(gl.TEXTURE_BINDING_2D);gl.bindTexture(gl.TEXTURE_2D,texture);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
 gl.bindTexture(gl.TEXTURE_2D,previous);
 let width=0,height=0;
 return (canvas,x,y,w,h,screenW,screenH,depth)=>{
  if(depth===null||!canvas.width||!canvas.height||depth>1||depth< -1)return;
  gl.useProgram(program);gl.bindBuffer(gl.ARRAY_BUFFER,vbo);gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0);
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);
  if(width!==canvas.width||height!==canvas.height){width=canvas.width;height=canvas.height;
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,canvas);
  }else gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,canvas);
  gl.uniform1i(image,0);gl.uniform1f(z,depth);
  gl.uniform4f(rect,2*x/screenW-1,1-2*(y+h)/screenH,2*(x+w)/screenW-1,1-2*y/screenH);
  gl.enable(gl.DEPTH_TEST);gl.depthMask(false);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
  gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
  gl.disableVertexAttribArray(a);gl.disable(gl.BLEND);gl.depthMask(true);gl.useProgram(renderer.program);
 };
}
