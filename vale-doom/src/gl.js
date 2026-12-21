import { PI, TAU, color, cross, mul, norm, sub } from './math.js';

import { waistShader } from './locomotion.js';

const VERT_SRC = `
attribute vec3 aPos, aNorm, aColor;
attribute vec2 aUV;
uniform mat4 uVP, uModel;
uniform vec4 uHeroBody, uMageHem;
uniform vec3 uNinjaArmL,uNinjaArmR;
uniform vec4 uHeroWalkBody;
uniform float uHeroShoulder,uStaffPose;
uniform float uTitanSkin;
uniform highp vec2 uMeadowWind;
uniform mat4 uTitanBones[24];
uniform float uAnim, uMove, uPlayer, uAttack, uStrike, uHurt, uStun;
varying mediump vec3 vN, vColor, vLocal;
varying highp vec3 vW;
varying mediump vec2 vUV;

${waistShader}
mat4 titanBone(float i){
  if(i<11.5){
    if(i<5.5){
      if(i<2.5){
        if(i<1.5){
          if(i<0.5){
            return uTitanBones[0];
          }else{
            return uTitanBones[1];
          }
        }else{
          return uTitanBones[2];
        }
      }else{
        if(i<4.5){
          if(i<3.5){
            return uTitanBones[3];
          }else{
            return uTitanBones[4];
          }
        }else{
          return uTitanBones[5];
        }
      }
    }else{
      if(i<8.5){
        if(i<7.5){
          if(i<6.5){
            return uTitanBones[6];
          }else{
            return uTitanBones[7];
          }
        }else{
          return uTitanBones[8];
        }
      }else{
        if(i<10.5){
          if(i<9.5){
            return uTitanBones[9];
          }else{
            return uTitanBones[10];
          }
        }else{
          return uTitanBones[11];
        }
      }
    }
  }else{
    if(i<17.5){
      if(i<14.5){
        if(i<13.5){
          if(i<12.5){
            return uTitanBones[12];
          }else{
            return uTitanBones[13];
          }
        }else{
          return uTitanBones[14];
        }
      }else{
        if(i<16.5){
          if(i<15.5){
            return uTitanBones[15];
          }else{
            return uTitanBones[16];
          }
        }else{
          return uTitanBones[17];
        }
      }
    }else{
      if(i<20.5){
        if(i<19.5){
          if(i<18.5){
            return uTitanBones[18];
          }else{
            return uTitanBones[19];
          }
        }else{
          return uTitanBones[20];
        }
      }else{
        if(i<22.5){
          if(i<21.5){
            return uTitanBones[21];
          }else{
            return uTitanBones[22];
          }
        }else{
          return uTitanBones[23];
        }
      }
    }
  }
}
void main() {
  if(uMeadowWind.x>2.5){
    vec3 grass=aPos*vec3(.01,.004,.01);
    float breeze=.011*sin(grass.x*.31+grass.z*.23-uMeadowWind.y*1.6)+.006*sin(grass.z*.53-uMeadowWind.y*2.2);
    grass.xz+=vec2(breeze,breeze*.35)*aUV.y;
    vW=grass; vN=vec3(0.,1.,0.);vLocal=grass;vColor=aColor;vUV=aUV;
    gl_Position=uVP*vec4(grass,1.);
    return;
  }
  vec3 p = aPos;
  vec3 n = aNorm;

  if (uPlayer > 0.5) {
    float w = sin(uAnim);
    float w2 = cos(uAnim);
    float low = 1.0 - smoothstep(0.05, 0.42, p.y);
    float mid = smoothstep(0.25, 0.72, p.y);
    float hi = smoothstep(0.55, 0.95, p.y);

    if (uPlayer < 1.5) {
      // Style 1: Player / Elder lively stop-motion walk & idle breath
      p.z += low * 0.04 * uMove * sin(uAnim + sign(p.x) * 1.57);
      p.x += 0.015 * uMove * w * p.y;
      p.z += 0.05 * uMove * p.y;
      p.y *= 1.0 + 0.018 * sin(uAnim * 0.5) * (1.0 - uMove * 0.35);
    } else if (uPlayer < 2.5) {
      // Style 2: Moldado Errante heavy gorilla stomp, hunched shoulder heave & arm swing
      float stepL = sin(uAnim + sign(p.x) * 1.57);
      p.z += low * 0.065 * uMove * stepL;
      p.y += max(0.0, stepL) * 0.03 * uMove * low;
      // Wide arm sway & heavy shoulder roll
      p.z += smoothstep(0.24, 0.42, abs(p.x)) * sin(uAnim + sign(p.x) * 1.57) * 0.075 * (0.25 + uMove);
      p.x += w * 0.025 * mid * (0.35 + uMove);
      p.y *= 1.0 + 0.03 * sin(uAnim * 0.7);
    } else if (uPlayer < 3.5) {
      // Style 3: Mago Rachado eerie floating hover, flowing robe & hat sway
      p.y += 0.035 * sin(uAnim * 0.9) + 0.05 * uAttack;
      p.x += sin(uAnim * 0.8 + p.y * 4.0) * 0.024 * (0.4 + mid);
      p.z += cos(uAnim * 0.7 + p.y * 3.0) * 0.022 * low;
      // Hat tip / upper tilt
      p.x += hi * sin(uAnim * 1.1) * 0.035;
    } else if (uPlayer < 4.5) {
      // Style 4: Golem de Terracota seismic stomp, breathing furnace chest & towering smash
      float stomp = abs(sin(uAnim));
      p.y *= 1.0 + 0.035 * sin(uAnim * 0.55) - 0.025 * stomp * uMove;
      p.x *= 1.0 + 0.028 * sin(uAnim * 0.55) * mid;
      p.z += low * 0.055 * uMove * sin(uAnim + sign(p.x) * 1.57);
      p.z += smoothstep(0.35, 0.55, abs(p.x)) * sin(uAnim + sign(p.x) * 1.57) * 0.06 * uMove;
    } else {
      // The cloth trails independently of the boots; the front clears the toe.
      // Bind-space grip, shaft and star share a single pivot.
      float grip=uStaffPose*smoothstep(.144,.195,-aPos.x)*smoothstep(.073,.125,aPos.z);
      float hem=(1.-grip)*(1.-smoothstep(.016,.34,aPos.y));
      float front=smoothstep(-.015,.164,aPos.z);
      float behind=1.-smoothstep(-.125,.105,aPos.z);
      p.z-=hem*uMageHem.x*(.32+.68*behind);
      p.x+=hem*uMageHem.z*(.24+.76*behind);
      p.y+=hem*(front*uMageHem.y+behind*uMageHem.w);
      float armW=smoothstep(.18,.43,abs(p.x))*smoothstep(.21,.34,p.y)*(1.-smoothstep(.63,.80,p.y));
      p.z-= armW * sin(uAnim+.17) * sign(p.x) * .096 * uMove;
      armW=max(grip,armW);
      vec3 arm=mix(uNinjaArmL,uNinjaArmR,step(0.,aPos.x))*armW;
      vec3 armHinge=mix(vec3(sign(aPos.x)*.19,.52,0.),vec3(-.23,.34,.155),grip);
      p=waistRotate(p-armHinge,arm)+armHinge;
      n=normalize(waistRotate(n,arm));
      float upper = mix(smoothstep(.14,.51,p.y),.80,grip);
      n=normalize(waistRotate(n,uHeroBody.xyz*upper));
      p=waistPose(p,uHeroBody,upper);
      if(aPos.y>.30||grip>0.){
        float ribs=smoothstep(.30,.56,aPos.y)*(1.-.26*smoothstep(.72,.96,aPos.y));
        float shoulders=smoothstep(.39,.57,aPos.y)*(1.-smoothstep(.67,.84,aPos.y));
        vec3 hinge=vec3(0.,.42,0.);
        vec3 twist=uHeroWalkBody.xyz*mix(ribs,.52,grip)+vec3(0.,uHeroShoulder*shoulders,0.);
        p=waistRotate(p-hinge,twist)+hinge+vec3(uHeroWalkBody.w*ribs,0.,0.);
        n=normalize(waistRotate(n,twist));
      }

    }

    // Windup telegraph animation: lean back, puff chest & tremble with energy
    if (uAttack > 0.01) {
      p.z -= uAttack * 0.14 * mid;
      p.y *= 1.0 + uAttack * 0.11;
      p.x *= 1.0 + uAttack * 0.07 * mid;
      p.x += sin(uAnim * 7.5 + p.y * 10.0) * 0.016 * uAttack;
    }

    // Active strike / lunge forward punch
    if (uStrike > 0.01) {
      p.z += uStrike * 0.24 * mid;
      p.y *= 1.0 - uStrike * 0.09;
    }

    // Elastic clay recoil when hit
    if (uHurt > 0.01) {
      float recoil = sin(uHurt * 9.42);
      p.z -= uHurt * 0.10 * mid;
      p.x += recoil * 0.055 * mid;
      p.y *= 1.0 - uHurt * 0.14;
      p.x *= 1.0 + uHurt * 0.10;
    }

    // Dizzy circular sway while stunned
    if (uStun > 0.01) {
      p.x += sin(uAnim * 2.2) * 0.075 * hi * uStun;
      p.z += cos(uAnim * 2.2) * 0.055 * hi * uStun;
    }
  }

  if(uTitanSkin>.5){
    float ids=aColor.x, pair=aColor.y;
    vec4 w=vec4(mod(pair,256.),floor(pair/256.),aColor.z,0.)/255.;
    w.w=max(0.,1.-w.x-w.y-w.z);
    mat4 bone=w.x*titanBone(mod(ids,32.));
    if(w.y>.001)bone+=w.y*titanBone(mod(floor(ids/32.),32.));
    if(w.z>.001)bone+=w.z*titanBone(mod(floor(ids/1024.),32.));
    if(w.w>.001)bone+=w.w*titanBone(floor(ids/32768.));
    p=(bone*vec4(p,1.)).xyz;
    n=normalize(mat3(bone)*n);
  }
  if(uMeadowWind.x>.5&&aUV.x>=2.&&aUV.x<3.01){
    float bend=.039*sin(aPos.x*.22+aPos.z*.19-uMeadowWind.y*1.6)+.013*sin(aPos.z*.37-uMeadowWind.y*2.15);
    float sway=uMeadowWind.x>1.5 ? .30*aUV.y : aUV.y*aUV.y;
    p.x+=bend*sway;
    p.z+=bend*sway*.32;
  }
  vec4 world = uModel * vec4(p, 1.0);
  vec3 nn = normalize(mat3(uModel) * n);
  vW = world.xyz;
  vN = normalize(nn);
  vColor = uTitanSkin>.5?vec3(1.0):aColor;
  vUV = aUV;
  vLocal = aPos;
  gl_Position = uVP * world;
}
`;

const FRAG_SRC = `
precision mediump float;
varying mediump vec3 vN, vColor, vLocal;
varying highp vec3 vW;
varying mediump vec2 vUV;
uniform sampler2D uTex, uValeClay, uValeCrown;
uniform float uValeSurface, uValeCrownOn, uValeAlpha;
uniform float uTextured, uShadow, uGlow, uTintAmt, uCrack, uAlpha, uJelly, uFinish;
uniform vec3 uEye, uTint, uFogColor,uHaze;
uniform float uWoodlandAir;
uniform float uDoomNight;
uniform float uClareiraSun;
uniform highp vec4 uAbismoGround;
uniform highp vec3 uAbismoScars[24];
uniform int uAbismoCount;
uniform vec4 uPaint;
uniform vec3 uPaintSun,uPaintShade;
uniform highp vec3 uPaintLamp;
uniform float uPaintTime;
uniform vec4 uInk;
uniform highp vec2 uMeadowWind;
uniform vec2 uMageLegClip;
uniform highp vec4 uClayCut;
uniform highp vec3 uClayCutOffset;
uniform highp vec4 uScenerySlice, uSceneryDepth, uScenerySideA, uScenerySideB;
uniform highp vec4 uSceneryCut; // depth start, depth front, strength, half-width

float hash(vec3 p) {
  vec3 q = mod(p, 64.0);
  return fract(sin(dot(q, vec3(12.9898, 78.233, 37.719))) * 4375.5453);
}

void main() {
  if(uAbismoCount>0){
    for(int j=0;j<24;j++){
      if(j>=uAbismoCount)break;
      highp vec3 b=uAbismoScars[j];
      highp vec2 d=vW.xz-b.xy;
      if(dot(d,d)<b.z*b.z)discard;
    }
  }
  if(uAbismoGround.w!=0.){
    highp vec2 d=vW.xz-uAbismoGround.xy;
    highp float d2=dot(d,d),r2=uAbismoGround.z*uAbismoGround.z;
    if((uAbismoGround.w>0.&&d2<r2)||(uAbismoGround.w<0.&&d2>=r2))discard;
  }

  if(uMeadowWind.x>2.5){
    float d=length(uEye-vW);
    float edge=(1.-smoothstep(.02,.13,min(vUV.x,1.-vUV.x)))*smoothstep(.10,.54,vUV.y);
    float crease=(1.-smoothstep(.019,.13,abs(vUV.x-.43)))*smoothstep(.10,.54,vUV.y);
    float bevel=smoothstep(.12,.49,vUV.x)*(1.-smoothstep(.58,.9,vUV.x));
    float art=1.-smoothstep(9.,44.,d);
    vec3 c=mix(vColor*vec3(.83,.89,.87),vColor*vec3(1.19,1.12,1.10),bevel*.72);
    c=mix(c,vec3(.10,.165,.096),art*(edge*.50+crease*.18));
    c*=mix(vec3(.83,.96,1.01),vec3(1.10,1.06,.84),uClareiraSun);
    c=mix(c,uFogColor,smoothstep(28.,166.,d)*.70);
    c=mix(c,c*vec3(.64,.29,.42)+vec3(.075,.009,.025),uDoomNight);
    gl_FragColor=vec4(c,1.);
    return;
  }
  if (uMageLegClip.y > .5 && vW.y > uMageLegClip.x) discard;
  highp float cutDistance = dot(uClayCut.xyz, vW - uClayCutOffset) + uClayCut.w;
  if(cutDistance < 0.) discard;
  if (uShadow > 0.5) {
    float a = 1.0 - smoothstep(0.12, 1.0, length(vUV * 2.0 - 1.0));
    gl_FragColor = vec4(0.13, 0.20, 0.13, a * 0.36);
    return;
  }
  float sceneryRim = 0.;
  if (uSceneryCut.z > .002) {
    highp vec4 world = vec4(vW, 1.);
    highp float dep = dot(uSceneryDepth, world);
    if (dep > uSceneryCut.x && dep < uSceneryCut.y) {
      highp float side = min(dot(uScenerySideA, world), dot(uScenerySideB, world));
      if (side > 0.) {
        float tips = smoothstep(0., .22, float(side)) *
          smoothstep(0., .35, float(min(dep-uSceneryCut.x,uSceneryCut.y-dep)));
        float d = abs(float(dot(uScenerySlice,world)));
        float chipped = .88 + .12*sin(vW.x*18.1+vW.y*31.3+vW.z*22.7);
        float gap = tips*uSceneryCut.w*uSceneryCut.z*chipped;
        if(d < gap) discard;
        sceneryRim = (1.-smoothstep(0., .11+.045*uSceneryCut.z, d-gap))*tips*uSceneryCut.z;
      }
    }
  }

  vec3 n = normalize(vN);
  vec3 base = vColor;
  if (uTextured > 0.5) {
    vec4 albedo = texture2D(uTex, vUV);
    if (uValeAlpha > 0.0 && albedo.a < uValeAlpha) discard;
    base = albedo.rgb;
    if (uValeSurface > 0.5) {
      vec2 stampUV = fract(vUV * 1.24);
      float pressed = texture2D(uValeClay, stampUV).r;
      base *= (0.72 + 0.52 * pressed);
      if (uValeCrownOn > 0.5) {
        vec3 nWeight = pow(abs(normalize(vN)), vec3(2.0));
        nWeight /= max(0.001, nWeight.x + nWeight.y + nWeight.z);
        vec3 p = vW * 0.38;
        vec3 clayC = texture2D(uValeCrown, fract(p.zy)).rgb * nWeight.x
                   + texture2D(uValeCrown, fract(p.xz)).rgb * nWeight.y
                   + texture2D(uValeCrown, fract(p.xy)).rgb * nWeight.z;
        base = mix(base, clayC * (0.70 + 0.60 * pressed), 0.89);
      }
    }
  }
  if (uTintAmt > 0.001) {
    base = mix(base, uTint, uTintAmt);
  }

  float diffuse = max(dot(n, normalize(vec3(-0.55, 1.0, 0.45))), 0.0);
  float fill = max(dot(n, normalize(vec3(0.6, 0.35, -0.5))), 0.0) * 0.14;
  float rim = pow(1.0 - max(dot(n, normalize(uEye - vW)), 0.0), 3.0);
  vec3 wMod = mod(vW, 128.0);
  float noise = hash(floor(wMod * 65.0));
  float clay = sin(wMod.x * 24.0 + wMod.z * 12.0 + sin(wMod.y * 13.0) * 2.0) * 0.015 + (noise - 0.5) * 0.052;

  // Give Cycles-baked textured characters richer sculptural depth & vivid color punch
  float amb = mix(0.64, 0.52, uTextured);
  float difK = mix(0.44, 0.58, uTextured);

  // Let bright saturated emissive accents (glowing eyes, molten cracks, amethyst crystals) stay vivid!
  float maxC = max(base.r, max(base.g, base.b));
  float minC = min(base.r, min(base.g, base.b));
  float emitPop = uTextured * smoothstep(0.76, 0.96, maxC) * smoothstep(0.32, 0.62, maxC - minC);

  vec3 lit = base * (amb + difK * diffuse + fill + clay) + vec3(0.08, 0.065, 0.04) * rim;
  vec3 col = mix(lit, base * 1.32, emitPop * 0.78) + base * uGlow;
  // Matte clay. The five biome bosses use local coordinates so marks follow
  // the animated pieces. Preserve emissive details and damage feedback.
  if (uFinish > .5 && uInk.x!=1.) {
    vec3 p = uFinish > 1.5 ? vLocal * 2.0 : vW;
    float material = uFinish > 1.5 ? 1.0 : vUV.x;
    float nearFade = 1.0 - smoothstep(3.0, 13.0, distance(vW,uEye));
    float warmth = .045*n.y;
    vec3 wash = vec3(warmth,.012,-warmth);
    if (material < .5) {
      wash += .037*sin(p.x*1.6+p.z*.85)*sin(p.z*2.15-p.x*.65);
    } else if (material > 2.5) {
      wash -= vec3(.15,.19,.22)*smoothstep(.35,1.,sin((p.x+p.z)*32.+sin(p.y*5.)));
    } else if (material > 1.5) {
      wash += vec3(.08,.045,-.035)*n.y;
    } else {
      wash += .038*sin(p.y*14.+p.x*2.+p.z*1.5);
    }
    if (nearFade > .01) {
      vec2 uv = vec2(p.x+.57*p.y,p.z+.87*p.y)*1.65;
      vec2 stamp = fract(uv+.15*sin(uv.yx*1.7))-.5;
      float radius = length(stamp*vec2(1.25,.86));
      wash += nearFade*.023*(1.-smoothstep(.18,.42,radius))*sin(radius*86.);
    }
    col += base*wash*(1.-emitPop);
  }
  if (uJelly > .5) {
    vec3 V=normalize(uEye-vW);
    vec3 h=normalize(V+normalize(vec3(-.55,1.,.45)));
    float shine=pow(max(dot(n,h),0.),48.);
    float broad=pow(max(dot(n,h),0.),11.);
    float scatter=pow(1.-max(dot(n,V),0.),2.75);
    col+=vec3(1.,.88,.75)*(.40*shine+.105*broad)+base*scatter*.16;
  }


  // Protect translucent effects, hit flashes and emissive telegraphs.
  if(uInk.x>.5 && uAlpha>.99 && uGlow<.08 && uTintAmt<.04 && uCrack<.01){
    float scenery=max(uValeSurface,step(.5,uFinish)*(1.-step(1.5,uFinish)));
    float sand=(1.-smoothstep(42.,88.,distance(vW.xz,vec2(144.,-16.))))*scenery;
    float lum=dot(base,vec3(.26,.62,.12));
    float chroma=maxC-minC;
    float strength=mix(1.14,uInk.y,scenery)*mix(1.,.89,smoothstep(.52,.91,chroma));
    vec3 dye=max(vec3(0.),mix(vec3(lum),base,strength));
    float ochre=smoothstep(.025,.21,base.r-base.b);
    dye=mix(dye,vec3(1.,.664,.398)*(.49+.79*lum),sand*ochre*.56);
    float sun=dot(n,normalize(vec3(-.56,.83,.34)));
    // Two soft boundaries give three stable tones without screen-space dithering.
    float width=max(.012,uInk.z);
    float penumbra=smoothstep(.07-width,.07+width,sun);
    float bright=smoothstep(.64-width,.64+width,sun);
    float stepLight=.46+.325*penumbra+.377*bright;
    vec3 cel=dye*stepLight*mix(vec3(.86,.79,1.16),vec3(1.05,1.01,.96),penumbra);
    cel+=vec3(.064,.042,.088)*(1.-smoothstep(.0,.33,sun));
    float facing=abs(dot(n,normalize(uEye-vW)));
    // Soft reflected sky light, separate from the optional narrow ink silhouette.
    float fresnel=(1.-facing)*(1.-facing);
    float bounce=fresnel*fresnel*smoothstep(-.52,.38,n.y)*(.42+.58*penumbra);
    cel+=mix(vec3(.31,.40,.61),vec3(.63,.42,.27),sand)*bounce*.38;
    if(uInk.x>1.5){
      float edge=(1.-smoothstep(.065,.185,facing))*(1.-smoothstep(12.,61.,distance(uEye,vW)));
      cel=mix(cel,vec3(.16,.085,.18),edge*.83*(1.-smoothstep(.68,.91,abs(n.y))));

      if(sand>.015 && abs(n.y)<.72 && vUV.x<-.5){
        float bed=vW.y*1.43+.24*sin(vW.x*.47+vW.z*.18)+.082*sin(vW.z*1.44);
        float seam=1.-smoothstep(.012,.068,abs(fract(bed)-.5));
        cel*=1.+sand*(.078*sin(floor(bed+.5)*2.1)-.31*seam);
      }
    }
    col=mix(col,cel,mix(.90,.96,scenery)*(1.-emitPop*.63));
  }
  if(uPaint.x>.5 && uAlpha>.99 && uGlow<.075 && uCrack<.015){
    float scene=max(uValeSurface,step(.5,uFinish)*(1.-step(1.5,uFinish)));
    float sun=dot(n,normalize(vec3(.60,.39,-.70)));
    float wash=smoothstep(-.23,.64,sun);
    float foliage=smoothstep(.025,.13,base.g-base.r)*smoothstep(.05,.21,base.g-base.b);
    float lum=dot(base,vec3(.28,.60,.12));
    highp vec3 p=vW;
    float daub=sin(p.x*3.1+p.z*4.2+p.y*1.35 + .9*sin(p.z*1.44-p.y*.65));
    float blocks=hash(floor(vec3(p.x*.8+p.z*.55,p.y*.90,p.z*1.45)));
    float textureWash=(.042*daub+.124*(blocks-.5))*(1.-smoothstep(19.,60.,distance(uEye,vW)));
    vec3 dye=mix(vec3(lum),base,1.10);
    vec3 spice=mix(vec3(.48,.20,.10),vec3(1.,.69,.18),smoothstep(.16,.68,lum+textureWash*.56));
    spice=mix(spice,vec3(1.,.55,.095),.44*blocks);
    dye=mix(dye,spice,scene*foliage*uPaint.y*.93);
    vec3 washCol=dye*mix(uPaintShade,uPaintSun,wash)*mix(.86,1.12,wash);
    // Warm light hits selected faces; blue/brown shadows are deliberately not grey.
    washCol+=(vec3(.06,.031,.019)+textureWash*.54)*(scene*.78+.22)*(1.-uPaint.z*.72);
    vec3 lampDelta=uPaintLamp-vW;
    float lampShape=1.-smoothstep(.45,7.6,length(lampDelta));
    float lightOn=max(dot(n,normalize(lampDelta+vec3(.0,.003,.0))),.10);
    vec3 snowCol=dye*mix(vec3(.24,.34,.53),vec3(.43,.74,.98),wash)*.82 + .12*dye*uPaintSun;
    snowCol+=lampShape*lampShape*vec3(1.,.56,.19)*(lightOn*.78+.2)*(1.+.063*sin(uPaintTime*5.3))*uPaint.w;
    washCol=mix(washCol,snowCol,uPaint.z);
    col=mix(col,washCol,mix(.63,.94,scene)*(1.-emitPop*.65));
  }
  // Dynamic glowing Rachadura crack veins when uCrack > 0
  if (uCrack > 0.01) {
    float v1 = abs(sin(vLocal.x * 26.0 + vLocal.y * 18.0 + sin(vLocal.z * 21.0) * 1.8));
    float v2 = abs(cos(vLocal.z * 24.0 - vLocal.y * 15.0 + cos(vLocal.x * 19.0) * 1.6));
    float vein = smoothstep(0.14, 0.02, min(v1, v2));
    vec3 crackCol = mix(vec3(0.95, 0.42, 1.0), vec3(1.0, 0.85, 0.42), uCrack * 0.5);
    col = mix(col, crackCol * 1.35, vein * uCrack * 0.9);
  }

  if(uClareiraSun>.002&&uAlpha>.99&&uGlow<.075&&uTintAmt<.04&&uCrack<.012){
    float area=1.-smoothstep(31.,87.,distance(vW.xz,vec2(-132.,151.)));
    float sun=smoothstep(-.32,.83,dot(n,normalize(vec3(-.72,.45,.53))));
    float field=.54+.26*sin(vW.x*.095+sin(vW.z*.101))+.20*sin(vW.z*.162-vW.x*.056);
    float foliage=smoothstep(.025,.21,base.g-base.r)*smoothstep(.038,.26,base.g-base.b);
    float daylight=area*uClareiraSun;
    float value=dot(col,vec3(.213,.715,.072));
    vec3 colorSun=mix(vec3(.76,.90,1.14),vec3(1.17,1.14,.91),sun);
    vec3 leaf=mix(vec3(.205,.355,.15),vec3(.77,.96,.28),smoothstep(.03,.80,sun*.72+field*.28));
    vec3 solarColor=col*colorSun+vec3(.034,.058,.077)*(1.-sun);
    solarColor=mix(solarColor,leaf*mix(.64,1.06,smoothstep(.16,.71,value)),foliage*.58);
    col=mix(col,solarColor,daylight);
  }
  // Cartoon contours follow leaf geometry, never tint the exposed terrain.
  if(uMeadowWind.x>.5&&vUV.x>=2.&&uAlpha>.99){
    float s=fract(vUV.x-.0001), h=clamp(vUV.y,0.,1.);
    float detail=1.-smoothstep(8.,22.,distance(uEye,vW));
    float halfTone=smoothstep(.425,.575,s);
    vec3 dye=mix(col*vec3(.83,.90,.84),col*vec3(1.12,1.08,.98),halfTone);
    float rim=(1.-smoothstep(.020,.067,min(s,1.-s)))*smoothstep(.07,.32,h);
    float vein=(1.-smoothstep(.011,.040,abs(s-.5)))*smoothstep(.21,.38,h)*(1.-smoothstep(.73,.92,h));
    float glint=(1.-smoothstep(.024,.071,abs(s-.84)))*smoothstep(.41,.63,h);
    col=mix(dye,vec3(.065,.149,.093),detail*(rim*.42+vein*.24));
    col=mix(col,vec3(.73,.83,.44),glint*detail*.23);
    // At a distance keep the same silhouettes but quiet high-frequency edges.
    float distant=smoothstep(21.,77.,distance(uEye,vW));
    float value=dot(col,vec3(.21,.72,.07));
    col=mix(col,mix(col,vec3(value*.80,value, value*.71),.29)*.89,distant);
  }
  if(vUV.x < -1.5 && uFinish>.5 && uAlpha>.99){
    float silhouette=1.-smoothstep(.13,.35,abs(dot(n,normalize(uEye-vW))));
    float nearInk=1.-smoothstep(24.,62.,distance(uEye,vW));
    col=mix(col,col*.37,silhouette*.71*nearInk);
  }
  float fog = smoothstep(42.0, 140.0, distance(uEye, vW));
  if(uInk.x>.5){
    float dist=distance(uEye,vW);
    float veil=.11*smoothstep(16.,54.,dist)+.71*smoothstep(42.,146.,dist);
    // Warm light and cool colored shadows, without a full-screen filter.
    if(uInk.x>1.5 && uAlpha>.99 && uGlow<.08){
      float value=dot(col,vec3(.2126,.7152,.0722));
      float sun=smoothstep(.18,.68,value);
      vec3 painted=mix(vec3(.88,.94,1.12),vec3(1.10,1.04,.90),sun);
      col=max(vec3(0.),mix(vec3(value),col,1.13)*painted);
    }
    vec3 air=mix(uHaze,vec3(.72,.82,1.),uInk.x>1.5?.15:0.);
    col=mix(col,air,veil*mix(1.,.75,uWoodlandAir));
  }else col = mix(col, uFogColor, fog * mix(.85,.61,uWoodlandAir));
  if(uPaint.x>.5){
    float aerial=.07*smoothstep(19.,49.,distance(uEye,vW))+.30*smoothstep(40.,142.,distance(uEye,vW));
    col=mix(col,uFogColor,aerial*(1.-min(.75,uGlow))*mix(1.,.64,uWoodlandAir));
  }
  float cutEdge = step(.5, dot(uClayCut.xyz,uClayCut.xyz)) * (1. - smoothstep(0.,.065,float(cutDistance)));
  col = mix(col, mix(vec3(.65,.30,.16),vec3(1.,.88,.56),smoothstep(.12,.9,uSceneryCut.z)), sceneryRim*.92);
  col=mix(col, col*vec3(.64,.29,.42)+vec3(.075,.009,.025),uDoomNight);
  gl_FragColor = vec4(mix(col,vec3(.75,.91,1.),cutEdge*.88), uAlpha);
}
`;

export function createRenderer(canvas, {onContextLost=()=>location.reload()}={}) {
  const gl =
    canvas.getContext('webgl', { alpha: false, antialias: true, powerPreference: 'high-performance' }) ||
    canvas.getContext('experimental-webgl', { alpha: false, antialias: true });
  if (!gl) {
    throw new Error('WebGL indisponível neste navegador.');
  }
  canvas.addEventListener(
    'webglcontextlost',
    (e) => {
      e.preventDefault();
      onContextLost();
    },
    { once: true }
  );

  function compile(type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      throw new Error(gl.getShaderInfoLog(sh) || 'Erro ao compilar shader WebGL.');
    }
    return sh;
  }

  const prog = gl.createProgram();
  gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT_SRC));
  gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG_SRC));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(prog) || 'Erro ao linkar shader WebGL.');
  }
  gl.useProgram(prog);
  gl.disable(gl.CULL_FACE);

  const A = {};
  for (const k of ['aPos', 'aNorm', 'aColor', 'aUV']) {
    A[k] = gl.getAttribLocation(prog, k);
  }
  const U = {};
  for (const k of [
    'uVP', 'uModel', 'uMeadowWind', 'uHeroBody', 'uMageHem', 'uHeroWalkBody', 'uHeroShoulder','uStaffPose','uNinjaArmL','uNinjaArmR', 'uAnim', 'uMove', 'uPlayer', 'uAttack', 'uStrike', 'uHurt', 'uStun',
    'uTex', 'uValeClay', 'uValeCrown', 'uValeSurface', 'uValeCrownOn', 'uValeAlpha', 'uTextured', 'uShadow', 'uGlow',
    'uInk','uHaze','uWoodlandAir','uDoomNight','uAbismoGround','uAbismoCount','uAbismoScars[0]','uPaint','uPaintSun','uPaintShade','uPaintLamp','uPaintTime','uEye', 'uTint', 'uFogColor', 'uTintAmt', 'uCrack', 'uAlpha', 'uJelly', 'uFinish', 'uMageLegClip', 'uClayCut', 'uClayCutOffset', 'uTitanSkin', 'uTitanBones[0]',
    'uClareiraSun', 'uScenerySlice', 'uSceneryDepth', 'uScenerySideA', 'uScenerySideB', 'uSceneryCut',
  ]) {
    U[k] = gl.getUniformLocation(prog, k);
  }
  gl.uniform3f(U.uFogColor, 0.72, 0.81, 0.69);

  function makeBuffer(data) {
    const b = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    const arr = data instanceof Float32Array ? data : new Float32Array(data);
    gl.bufferData(gl.ARRAY_BUFFER, arr, gl.STATIC_DRAW);
    return b;
  }

  function mesh(data, indices) {
    const m = {
      scenery: !!data.scenery,
      p: makeBuffer(data.p),
      n: makeBuffer(data.n),
      c: makeBuffer(data.c),
      uv: makeBuffer(data.uv),
      count: data.p.length / 3,
      i: null,
    };
    if (indices) {
      m.i = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.i);
      const idxArr = indices instanceof Uint16Array ? indices : new Uint16Array(indices);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idxArr, gl.STATIC_DRAW);
      m.count = idxArr.length;
    }
    return m;
  }

  function grassMesh(buffer,indices,distant){
    const p=gl.createBuffer(),i=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,p);
    gl.bufferData(gl.ARRAY_BUFFER,buffer,gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,i);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW);
    const far=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,far);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,distant,gl.STATIC_DRAW);
    return {p,i,far,farCount:distant.length,grass:true,count:indices.length};
  }

  let lastFinish = 0, lastValeSurface = false;
  let lastMageLegClip = null, lastTitanSkin=false;
  let cutShift=null;
  function clayHalf(plane,sign,shift,drawHalf){
    gl.uniform4f(U.uClayCut,...plane.map(x=>sign*x));
    gl.uniform3fv(U.uClayCutOffset,shift);
    cutShift=shift;
    try { drawHalf(); } finally {
      cutShift=null;
      gl.uniform4f(U.uClayCut,0,0,0,0);
      gl.uniform3f(U.uClayCutOffset,0,0,0);
    }
  }
  let modelTransform=null;
  function withModelTransform(matrix,run){
    const previous=modelTransform;modelTransform=matrix;
    try{return run();}finally{modelTransform=previous;}
  }
  function draw(m, matrix, opts = {}) {
    if(m.grass){
      gl.bindBuffer(gl.ARRAY_BUFFER,m.p);
      gl.enableVertexAttribArray(A.aPos);gl.vertexAttribPointer(A.aPos,3,gl.SHORT,false,12,0);
      gl.disableVertexAttribArray(A.aNorm);gl.vertexAttrib3f(A.aNorm,0,1,0);
      gl.enableVertexAttribArray(A.aColor);gl.vertexAttribPointer(A.aColor,3,gl.UNSIGNED_BYTE,true,12,6);
      gl.enableVertexAttribArray(A.aUV);gl.vertexAttribPointer(A.aUV,2,gl.UNSIGNED_BYTE,true,12,9);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,opts.grassFar?m.far:m.i);
      gl.drawElements(gl.TRIANGLES,opts.grassFar?m.farCount:m.count,gl.UNSIGNED_SHORT,0);
      return;
    }
    if(modelTransform)matrix=mul(modelTransform,matrix);
    if (cutShift) {
      matrix=Float32Array.from(matrix);
      for(let i=0;i<3;i++)matrix[12+i]+=cutShift[i];
    }
    const finish = m.scenery ? 1 : opts.clayBoss ? 2 : 0;
    if (lastFinish !== finish) {
      gl.uniform1f(U.uFinish, finish);
      lastFinish = finish;
    }
    const clip = opts.mageLegClip ?? null;
    if (clip !== lastMageLegClip) {
      gl.uniform2f(U.uMageLegClip, clip ?? 0, clip === null ? 0 : 1);
      lastMageLegClip = clip;
    }
    const skin=!!opts.titanSkin;
    if(skin!==lastTitanSkin){gl.uniform1f(U.uTitanSkin,skin?1:0);lastTitanSkin=skin;}
    if(skin)gl.uniformMatrix4fv(U['uTitanBones[0]'],false,opts.titanSkin);
    gl.uniformMatrix4fv(U.uModel, false, matrix);
    gl.uniform1f(U.uPlayer, opts.player || 0);
    if((opts.player||0)>=4.5){
      const walk=opts.walkBody;
      const hem=opts.mageHem;
      gl.uniform4f(U.uMageHem,hem?.[0]||0,hem?.[1]||0,hem?.[2]||0,hem?.[3]||0);
      gl.uniform4f(U.uHeroWalkBody,walk?.[0]||0,walk?.[1]||0,walk?.[2]||0,walk?.[3]||0);
      gl.uniform1f(U.uHeroShoulder,opts.walkShoulder||0);
      gl.uniform1f(U.uStaffPose,opts.staffPose?1:0);
      for(const [u,a] of [[U.uNinjaArmL,opts.ninjaArms?.[0]],[U.uNinjaArmR,opts.ninjaArms?.[1]]])
        gl.uniform3f(u,a?.pitch??0,a?.yaw??0,a?.roll??0);
    }

    gl.uniform1f(U.uAttack, opts.attack || 0);
    gl.uniform1f(U.uStrike, opts.strike || 0);
    gl.uniform1f(U.uHurt, opts.hurt || 0);
    gl.uniform1f(U.uStun, opts.stun || 0);
    gl.uniform1f(U.uTextured, opts.textured || 0);
    if (opts.clay || lastValeSurface) {
      lastValeSurface=!!opts.clay;
      gl.uniform1f(U.uValeSurface,lastValeSurface?1:0);
      gl.uniform1f(U.uValeAlpha,opts.alphaCut||0);
      gl.uniform1f(U.uValeCrownOn,opts.crown?1:0);
      if(opts.clay){
        gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D,opts.clay); gl.uniform1i(U.uValeClay,1);
        if(opts.crown){gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D,opts.crown); gl.uniform1i(U.uValeCrown,2);}
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,opts.texture);
      }
    }
    gl.uniform1f(U.uShadow, opts.shadow || 0);
    gl.uniform1f(U.uGlow, opts.glow || 0);
    gl.uniform1f(U.uJelly, opts.jelly || 0);
    gl.uniform1f(U.uTintAmt, opts.tintAmt || 0);
    gl.uniform1f(U.uCrack, opts.crack || 0);
    gl.uniform1f(U.uAlpha, opts.alpha !== undefined ? opts.alpha : 1.0);
    if (opts.tint) {
      gl.uniform3fv(U.uTint, opts.tint);
    } else {
      gl.uniform3f(U.uTint, 1, 1, 1);
    }

    gl.bindBuffer(gl.ARRAY_BUFFER, m.p);
    gl.enableVertexAttribArray(A.aPos);
    gl.vertexAttribPointer(A.aPos, 3, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, m.n);
    gl.enableVertexAttribArray(A.aNorm);
    gl.vertexAttribPointer(A.aNorm, 3, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, m.c);
    gl.enableVertexAttribArray(A.aColor);
    gl.vertexAttribPointer(A.aColor, 3, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, m.uv);
    gl.enableVertexAttribArray(A.aUV);
    gl.vertexAttribPointer(A.aUV, 2, gl.FLOAT, false, 0, 0);

    if (m.i) {
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.i);
      gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_SHORT, 0);
    } else {
      if(opts.ranges){for(const [start,count] of opts.ranges)gl.drawArrays(gl.TRIANGLES,start,count);}
      else gl.drawArrays(gl.TRIANGLES, 0, m.count);
    }
  }

  function resize(factor=1) {
    if(!Number.isFinite(factor))factor=1;
    const scale = Math.min(
      window.devicePixelRatio || 1,
      1.2,
      Math.sqrt(1080000 / Math.max(1, window.innerWidth * window.innerHeight))
    )*factor;
    const w = Math.max(1, Math.round(window.innerWidth * scale));
    const h = Math.max(1, Math.round(window.innerHeight * scale));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0, 0, w, h);
    }
  }

  function endSceneryCut() {
    gl.uniform4f(U.uSceneryCut,0,0,0,0);
  }
  function beginSceneryCut(data) {
    if (!data) return endSceneryCut();
    const {plane,depthPlane,sideA,sideB,range,strength=1,width=.085}=data;
    if(![plane,depthPlane,sideA,sideB].every(p=>p?.length===4 && [...p].every(Number.isFinite)) ||
       !range || !(range[1]>range[0]) || ![...range,strength,width].every(Number.isFinite))
      return endSceneryCut();
    function setPlane(location,p,normalise){
      const len=normalise?(Math.hypot(p[0],p[1],p[2])||1):1;
      gl.uniform4f(location,p[0]/len,p[1]/len,p[2]/len,p[3]/len);
    }
    setPlane(U.uScenerySlice,plane,true);
    setPlane(U.uSceneryDepth,depthPlane,false);
    setPlane(U.uScenerySideA,sideA,true);
    setPlane(U.uScenerySideB,sideB,true);
    gl.uniform4f(U.uSceneryCut,range[0],range[1],Math.min(1,Math.max(0,strength)),Math.min(.65,Math.max(.012,width)));
  }
  return { gl, U, mesh, grassMesh, draw, withModelTransform, clayHalf, beginSceneryCut, endSceneryCut, resize, program: prog };
}

export const blank = () => ({ p: [], n: [], c: [], uv: [] });

export function vertex(b, p, n, c, uv = [0, 0]) {
  b.p.push(p[0], p[1], p[2]);
  b.n.push(n[0], n[1], n[2]);
  b.c.push(c[0], c[1], c[2]);
  b.uv.push(uv[0], uv[1]);
}

export function tri(b, p, q, r, c, n1, n2, n3) {
  const n = norm(cross(sub(q, p), sub(r, p)));
  vertex(b, p, n1 || n, c);
  vertex(b, q, n2 || n, c);
  vertex(b, r, n3 || n, c);
}

export function triCols(b, p, q, r, c1, c2, c3, n1, n2, n3) {
  const n = norm(cross(sub(q, p), sub(r, p)));
  vertex(b, p, n1 || n, c1);
  vertex(b, q, n2 || n, c2);
  vertex(b, r, n3 || n, c3);
}

export function ellipsoid(b, x, y, z, sx, sy, sz, hex, rot = 0, seg = 12, rings = 8, rough = 0.035) {
  const c = typeof hex === 'string' ? color(hex) : hex;
  const cs = Math.cos(rot);
  const sn = Math.sin(rot);
  function point(i, j) {
    const a = (i / rings) * PI;
    const t = (j / seg) * TAU;
    const dx = Math.sin(a) * Math.cos(t);
    const dy = Math.cos(a);
    const dz = Math.sin(a) * Math.sin(t);
    const k = 1 + rough * Math.sin(t * 3 + a * 5) * Math.sin(a);
    return [
      [x + (dx * sx * cs + dz * sz * sn) * k, y + dy * sy * k, z + (-dx * sx * sn + dz * sz * cs) * k],
      norm([(dx / sx) * cs + (dz / sz) * sn, dy / sy, (-dx / sx) * sn + (dz / sz) * cs]),
    ];
  }
  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < seg; j++) {
      const a = point(i, j);
      const d = point(i + 1, j);
      const e = point(i + 1, j + 1);
      const f = point(i, j + 1);
      tri(b, a[0], d[0], e[0], c, a[1], d[1], e[1]);
      tri(b, a[0], e[0], f[0], c, a[1], e[1], f[1]);
    }
  }
}

export function branch(b, a, z, r1, r2, h, seg = 10) {
  const c = typeof h === 'string' ? color(h) : h;
  const d = norm(sub(z, a));
  const u = norm(cross(d, Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]));
  const v = cross(d, u);
  for (let j = 0; j < seg; j++) {
    function pt(p, r, k) {
      const t = (k / seg) * TAU;
      const n = [
        u[0] * Math.cos(t) + v[0] * Math.sin(t),
        u[1] * Math.cos(t) + v[1] * Math.sin(t),
        u[2] * Math.cos(t) + v[2] * Math.sin(t),
      ];
      return [[p[0] + n[0] * r, p[1] + n[1] * r, p[2] + n[2] * r], n];
    }
    const p = pt(a, r1, j);
    const q = pt(z, r2, j);
    const r = pt(z, r2, j + 1);
    const s = pt(a, r1, j + 1);
    tri(b, p[0], q[0], r[0], c, p[1], q[1], r[1]);
    tri(b, p[0], r[0], s[0], c, p[1], r[1], s[1]);
  }
}

export function crystal(b, x, y, z, s, hex) {
  const c = typeof hex === 'string' ? color(hex) : hex;
  const tip = c.map((v) => Math.min(1, v * 1.18));
  for (let j = 0; j < 6; j++) {
    const a = (j * TAU) / 6;
    const d = ((j + 1) * TAU) / 6;
    const p = [x + Math.cos(a) * s, y, z + Math.sin(a) * s];
    const q = [x + Math.cos(d) * s, y, z + Math.sin(d) * s];
    const r = [q[0], y + s * 1.7, q[2]];
    const t = [p[0], y + s * 1.7, p[2]];
    tri(b, p, q, r, c);
    tri(b, p, r, t, c);
    tri(b, t, r, [x, y + s * 2.8, z], tip);
  }
}

export function discRing(b, innerR, outerR, hex, seg = 32) {
  const c = typeof hex === 'string' ? color(hex) : hex;
  for (let i = 0; i < seg; i++) {
    const a = (i * TAU) / seg;
    const d = ((i + 1) * TAU) / seg;
    const p1 = [Math.cos(a) * innerR, 0, Math.sin(a) * innerR];
    const p2 = [Math.cos(a) * outerR, 0, Math.sin(a) * outerR];
    const p3 = [Math.cos(d) * outerR, 0, Math.sin(d) * outerR];
    const p4 = [Math.cos(d) * innerR, 0, Math.sin(d) * innerR];
    tri(b, p1, p2, p3, c, [0, 1, 0], [0, 1, 0], [0, 1, 0]);
    tri(b, p1, p3, p4, c, [0, 1, 0], [0, 1, 0], [0, 1, 0]);
  }
}
