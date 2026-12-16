// Scenery has no bones, animation weights or texture samplers. The mesh UV
// stores the clay finish: soil, mineral, leaf or bark.
const vertex = `
attribute vec3 aPos, aNorm, aColor;
attribute vec2 aUV;
attribute vec4 aOffsetScale;
uniform mat4 uModel, uVP;
uniform mediump vec3 uEye;
varying mediump vec3 normal, albedo, p;
varying mediump float finish;
void main() {
  vec4 world = uModel * vec4(aPos*aOffsetScale.w+aOffsetScale.xyz,1.);
  if (aUV.x < -0.5) world.xyz += uEye;
  gl_Position = uVP * world;
  if (aUV.x < -0.5) gl_Position.z = .999999*gl_Position.w;
  p = world.xyz;
  normal = normalize(mat3(uModel)*aNorm);
  albedo = aColor;
  finish = aUV.x;
}
`;

const fragment = `
precision mediump float;
uniform vec3 uEye, uFogColor, uSky;
varying mediump vec3 normal, albedo, p;
varying mediump float finish;
void main() {
  vec3 view = uEye-p;
  if (finish<-.5) {
    vec3 dir=-normalize(view);
    float h=smoothstep(-.1,.52,dir.y);
    vec3 sky=mix(uFogColor*1.07,uSky*vec3(.75,.87,1.12),h);
    float bank=.14+.04*sin(10.*dir.x+4.*dir.z)+.024*sin(24.*dir.z+10.*dir.x);
    float haze=1.-smoothstep(.016,.038,abs(dir.y-bank));
    sky=mix(sky,vec3(1.,.93,.79),.16*haze*length(uSky));
    gl_FragColor=vec4(sky,1.);
    return;
  }
  float d = length(view);
  vec3 n = normalize(normal);
  float rough = .82;
  vec3 wash = vec3(.045*n.y,.012,-.045*n.y);
  float fold;
  if (finish<.5) {
    fold = sin(p.x*1.6+p.z*.85)*sin(p.z*2.15-p.x*.65);
    wash += .037*fold;
    rough = .94;
  } else if (finish>2.5) {
    fold = sin((p.x+p.z)*32.+sin(p.y*5.));
    wash -= vec3(.15,.19,.22)*smoothstep(.35,1.,fold);
    rough = .91;
  } else if (finish>1.5) {
    fold = sin(p.x*8.+p.z*5.+p.y*7.);
    wash += vec3(.08,.045,-.035)*n.y;
    rough = .68;
  } else {
    fold = sin(p.y*14.+p.x*2.+p.z*1.5);
    wash += .038*fold;
  }
  if (d<23.) {
    float fade = 1.-smoothstep(8.,23.,d);
    vec3 cell = fract(floor(mod(p,64.)*65.)*.1031);
    cell += dot(cell,cell.yzx+19.19);
    float grain = fract((cell.x+cell.y)*cell.z)-.5;
    float press = sin(p.x*24.+p.z*12.+sin(p.y*13.)*2.);
    wash += fade*(.015*press+.052*grain);
    n = normalize(n+fade*rough*vec3(.046*press,.043*fold,.057*grain));
    if (d<13.) {
      vec2 uv = vec2(p.x+.57*p.y,p.z+.87*p.y)*1.65;
      vec2 stamp = fract(uv+.15*sin(uv.yx*1.7))-.5;
      float r = length(stamp*vec2(1.25,.86));
      wash += (1.-smoothstep(3.,13.,d))*.023*(1.-smoothstep(.18,.42,r))*sin(r*86.);
    }
  }
  float sun = max(dot(n,normalize(vec3(-.55,1.,.45))),0.);
  float fill = max(dot(n,normalize(vec3(.6,.35,-.5))),0.);
  float rim = 1.-max(dot(n,view/max(d,.001)),0.);
  vec3 lit = albedo*(.64+.44*sun+.14*fill+wash);
  lit += vec3(.08,.065,.04)*rim*rim*rim*(1.8-rough);
  gl_FragColor = vec4(mix(lit,uFogColor,.85*smoothstep(42.,140.,d)),1.);
}
`;

export function landscapeShader(gl, compile, attributes) {
  const program = gl.createProgram();
  gl.attachShader(program, compile(gl.VERTEX_SHADER, vertex));
  gl.attachShader(program, compile(gl.FRAGMENT_SHADER, fragment));
  // Both programs consume the exact same vertex streams.
  for (const [name,index] of Object.entries(attributes)) gl.bindAttribLocation(program,index,name);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  const loc = name => gl.getUniformLocation(program,name);
  return {program, instance:gl.getAttribLocation(program,'aOffsetScale'), vp:loc('uVP'), model:loc('uModel'), eye:loc('uEye'), fog:loc('uFogColor'), sky:loc('uSky')};
}
