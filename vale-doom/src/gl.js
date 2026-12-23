import {renderScale,qualityMode} from './vale-quality.mjs?v=vale-vivo2';
import { PI, TAU, color, cross, mul, norm, sub } from './math.js';

import { waistShader } from './locomotion.js';

const VERT_SRC = `
attribute vec3 aPos, aNorm, aColor;
attribute vec2 aUV;
attribute vec4 aTreeRoot,aTreeRotation;
uniform float uTreeInstanced;
uniform mat4 uVP, uModel;
uniform vec4 uHeroBody, uMageHem;
uniform vec3 uNinjaArmL,uNinjaArmR;
uniform vec4 uHeroWalkBody;
uniform float uHeroShoulder,uStaffPose;
uniform float uTitanSkin;
uniform vec2 uMeadowWind;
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
  if(uMeadowWind.x>.5){
    float bend=.072*sin(aPos.x*.22+aPos.z*.19-uMeadowWind.y*1.6)+.027*sin(aPos.z*.37-uMeadowWind.y*2.15);
    p.x+=bend*aUV.y*aUV.y;
    p.z+=bend*aUV.y*aUV.y*.32;
  }
  vec4 world = uModel * vec4(p, 1.0);
  vec3 nn = normalize(mat3(uModel) * n);
  if(uTreeInstanced>.5){
    vec2 r=aTreeRotation.xy;
    world=vec4(aTreeRoot.xyz+aTreeRoot.w*vec3(r.x*p.x+r.y*p.z,p.y,-r.y*p.x+r.x*p.z),1.);
    nn=normalize(vec3(r.x*n.x+r.y*n.z,n.y,-r.y*n.x+r.x*n.z));
  }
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
uniform float uTextured, uShadow, uGlow, uTintAmt, uCrack, uAlpha, uJelly, uFinish, uHeroToon;
uniform highp vec3 uEye;
uniform vec3 uTint, uFogColor,uHaze;
uniform float uDoomNight;
uniform highp vec4 uAbismoGround;
uniform highp vec3 uAbismoScars[24];
uniform int uAbismoCount;
uniform vec4 uPaint;
uniform vec3 uPaintSun,uPaintShade;
uniform highp vec3 uPaintLamp;
uniform float uPaintTime;
uniform vec4 uInk;
uniform float uBosqueTree;
uniform float uBosqueFade;
uniform vec2 uMageLegClip;
uniform highp vec4 uClayCut;
uniform highp vec3 uClayCutOffset;
uniform highp vec4 uScenerySlice, uSceneryDepth, uScenerySideA, uScenerySideB;
uniform highp vec4 uSceneryCut; // depth start, depth front, strength, half-width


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
      base *= (0.90 + 0.18 * pressed);
      if (uValeCrownOn > 0.5) {
        vec3 nWeight = pow(abs(normalize(vN)), vec3(2.0));
        nWeight /= max(0.001, nWeight.x + nWeight.y + nWeight.z);
        vec3 p = vW * 0.38;
        vec3 clayC = texture2D(uValeCrown, fract(p.zy)).rgb * nWeight.x
                   + texture2D(uValeCrown, fract(p.xz)).rgb * nWeight.y
                   + texture2D(uValeCrown, fract(p.xy)).rgb * nWeight.z;
        base = mix(base, clayC * (0.88 + 0.24 * pressed), 0.89);
      }
    }
  }
  if (uTintAmt > 0.001) {
    base = mix(base, uTint, uTintAmt);
  }

  const vec3 sunDirection=vec3(-.52,.79,.34);
  highp vec3 eyeDelta=uEye-vW;
  highp float distanceToEye=length(eyeDelta);
  highp vec3 eyeDir=eyeDelta/max(distanceToEye,.0001);
  float sunDot=dot(n,sunDirection);
  float diffuse=smoothstep(-.06,.80,sunDot);
  float fill=.09*max(dot(n,normalize(vec3(.6,.4,-.5))),0.);
  float skyLift=smoothstep(-.65,.85,n.y);
  float rim=pow(1.-max(dot(n,eyeDir),0.),4.);
  // Soft hemispherical bounce and warm directional highlights, never a
  // high-frequency pseudo-random film grain. Preserve the source textures.
  float amb=mix(.48,.45,uTextured)+.105*skyLift;
  float difK=mix(.53,.60,uTextured);

  // Let bright saturated emissive accents (glowing eyes, molten cracks, amethyst crystals) stay vivid!
  float maxC = max(base.r, max(base.g, base.b));
  float minC = min(base.r, min(base.g, base.b));
  float emitPop = uTextured * smoothstep(0.76, 0.96, maxC) * smoothstep(0.32, 0.62, maxC - minC);

  vec3 lightTint=mix(vec3(.89,.95,1.055),vec3(1.075,1.025,.955),diffuse);
  vec3 lit=base*(amb+difK*diffuse+fill)*lightTint+vec3(.036,.042,.044)*rim;
  vec3 col = mix(lit, base * 1.32, emitPop * 0.78) + base * uGlow;
  // Sculpted solid colours retain broad handmade material tone, not
  // fingerprint/screen-door grain. Tripo trees use their own surface art.
  if(uFinish>.5&&uInk.x!=1.&&uBosqueTree<.5){
    vec3 p=uFinish>1.5?vLocal*2.:vW;
    float nearDetail=1.-smoothstep(9.,33.,distanceToEye);
    float daub=sin(p.x*.82+p.z*.53+sin(p.y*.71));
    vec3 wash=vec3(.024*n.y,.009,-.013*n.y)+nearDetail*.012*daub;
    col+=base*wash*(1.-emitPop);
  }
  if(uBosqueTree>.5&&uAlpha>.99&&uGlow<.075){
    float penumbra=smoothstep(-.16,.20,sunDot);
    float sunlight=smoothstep(.43,.77,sunDot);
    float diffuseTone=.53+.23*penumbra+.29*sunlight+.07*skyLift;
    vec3 treeLight=mix(vec3(.82,.91,1.02),vec3(1.08,1.025,.92),penumbra);
    float leaf=step(1.5,uBosqueTree);
    // Warm backscatter through foliage adds depth without changing leaf hue.
    float leafBounce=leaf*.08*smoothstep(.0,.72,-sunDot)*skyLift;
    col=base*(diffuseTone+leafBounce)*treeLight+base*.055*rim;
  }
  if (uJelly > .5) {
    vec3 V=eyeDir;
    vec3 h=normalize(V+normalize(vec3(-.55,1.,.45)));
    float shine=pow(max(dot(n,h),0.),48.);
    float broad=pow(max(dot(n,h),0.),11.);
    float scatter=pow(1.-max(dot(n,V),0.),2.75);
    col+=vec3(1.,.88,.75)*(.40*shine+.105*broad)+base*scatter*.16;
  }


  // Protect translucent effects, hit flashes and emissive telegraphs.
  if((uInk.x>.5 || uHeroToon>.5) && uBosqueTree<.5 && uAlpha>.99 && uGlow<.08 && uTintAmt<.04 && uCrack<.01){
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
    float width=max(.045,uInk.z);
    float penumbra=smoothstep(.07-width,.07+width,sun);
    float bright=smoothstep(.64-width,.64+width,sun);
    float stepLight=.46+.325*penumbra+.377*bright;
    vec3 cel=dye*stepLight*mix(vec3(.86,.79,1.16),vec3(1.05,1.01,.96),penumbra);
    cel+=vec3(.064,.042,.088)*(1.-smoothstep(.0,.33,sun));
    float facing=abs(dot(n,eyeDir));
    // Soft reflected sky light, separate from the optional narrow ink silhouette.
    float fresnel=(1.-facing)*(1.-facing);
    float bounce=fresnel*fresnel*smoothstep(-.52,.38,n.y)*(.42+.58*penumbra);
    cel+=mix(vec3(.31,.40,.61),vec3(.63,.42,.27),sand)*bounce*.38;
    if(uInk.x>1.5 || uHeroToon>.5){
      float edge=(1.-smoothstep(.045,.19,facing))*(1.-smoothstep(18.,72.,distanceToEye));
      cel=mix(cel,vec3(.16,.085,.18),edge*.60*(1.-smoothstep(.68,.91,abs(n.y))));

      if(sand>.015 && abs(n.y)<.72 && vUV.x<-.5){
        float bed=vW.y*1.43+.24*sin(vW.x*.47+vW.z*.18)+.082*sin(vW.z*1.44);
        float seam=1.-smoothstep(.012,.068,abs(fract(bed)-.5));
        cel*=1.+sand*(.078*sin(floor(bed+.5)*2.1)-.31*seam);
      }
    }
    col=mix(col,cel,mix(.90,.96,scenery)*(1.-emitPop*.63));
  }
  if(uPaint.x>.5 && uHeroToon<.5 && uBosqueTree<.5 && uAlpha>.99 && uGlow<.075 && uCrack<.015){
    float scene=max(uValeSurface,step(.5,uFinish)*(1.-step(1.5,uFinish)));
    float sun=sunDot;
    float wash=smoothstep(-.23,.64,sun);
    float foliage=smoothstep(.025,.13,base.g-base.r)*smoothstep(.05,.21,base.g-base.b);
    float lum=dot(base,vec3(.28,.60,.12));
    highp vec3 p=vW;
    float daub=sin(p.x*.72+p.z*.62+p.y*.35+.4*sin(p.z*.37-p.y*.31));
    float textureWash=.012*daub*(1.-smoothstep(22.,65.,distanceToEye));
    vec3 dye=mix(vec3(lum),base,1.08);
    vec3 spice=mix(vec3(.50,.30,.14),vec3(1.,.73,.26),smoothstep(.16,.68,lum));
    // Retain the green palette; golden highlights never recolour every leaf.
    dye=mix(dye,spice,scene*foliage*uPaint.y*.18);
    vec3 washCol=dye*mix(uPaintShade,uPaintSun,wash)*mix(.90,1.07,wash);
    washCol+=(vec3(.022,.018,.013)+textureWash)*(scene*.72+.25)*(1.-uPaint.z*.72);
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

  // Aerial perspective creates depth, but must not erase the real far
  // trees or flatten the terrain into a solid wall of painted haze.
  float isTree=step(.5,uBosqueTree);
  float hazeTerrain=.08*smoothstep(65.,145.,distanceToEye)+.38*smoothstep(150.,690.,distanceToEye);
  float hazeTree=.025*smoothstep(85.,180.,distanceToEye)+.095*smoothstep(170.,760.,distanceToEye);
  float aerial=mix(hazeTerrain,hazeTree,isTree)*(1.-min(.6,uGlow));
  vec3 air=uInk.x>.5?mix(uHaze,uFogColor,.38):uFogColor;
  col=mix(col,air,aerial);
  float cutEdge = step(.5, dot(uClayCut.xyz,uClayCut.xyz)) * (1. - smoothstep(0.,.065,float(cutDistance)));
  col = mix(col, mix(vec3(.65,.30,.16),vec3(1.,.88,.56),smoothstep(.12,.9,uSceneryCut.z)), sceneryRim*.92);
  if(uBosqueTree>.5){
    float facing=abs(dot(n,eyeDir));
    float contour=(1.-smoothstep(.035,.18,facing))*(1.-smoothstep(20.,85.,distanceToEye));
    // A thin stable cartoon silhouette, not dithered individual speckles.
    col=mix(col,vec3(.075,.095,.058),contour*.59);
  }
  col=mix(col, col*vec3(.64,.29,.42)+vec3(.075,.009,.025),uDoomNight);
  gl_FragColor = vec4(mix(col,vec3(.75,.91,1.),cutEdge*.88), uAlpha);
}
`;

export function createRenderer(canvas, {onContextLost=()=>location.reload()}={}) {
  const mobile=typeof matchMedia==='function'&&matchMedia('(pointer: coarse)').matches;
  const gl =
    canvas.getContext('webgl', { alpha: false, antialias: !mobile, powerPreference: 'high-performance' }) ||
    canvas.getContext('experimental-webgl', { alpha: false, antialias: !mobile }) ||
    canvas.getContext('webgl', { alpha: false, antialias: false });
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
  gl.disable(gl.DITHER);
  const treeInst=gl.getExtension?.("ANGLE_instanced_arrays");
  const treeBuffer=treeInst?gl.createBuffer():null;

  const A = {};
  for (const k of ['aPos', 'aNorm', 'aColor', 'aUV','aTreeRoot','aTreeRotation']) {
    A[k] = gl.getAttribLocation(prog, k);
  }
  const U = {};
  for (const k of [
    'uVP', 'uModel', 'uTreeInstanced', 'uMeadowWind', 'uHeroBody', 'uMageHem', 'uHeroWalkBody', 'uHeroShoulder','uStaffPose','uNinjaArmL','uNinjaArmR', 'uAnim', 'uMove', 'uPlayer', 'uAttack', 'uStrike', 'uHurt', 'uStun',
    'uTex', 'uValeClay', 'uValeCrown', 'uValeSurface', 'uValeCrownOn', 'uValeAlpha', 'uTextured', 'uShadow', 'uGlow',
    'uInk','uBosqueTree','uBosqueFade','uHaze','uDoomNight','uAbismoGround','uAbismoCount','uAbismoScars[0]','uPaint','uPaintSun','uPaintShade','uPaintLamp','uPaintTime','uEye', 'uTint', 'uFogColor', 'uTintAmt', 'uCrack', 'uAlpha', 'uJelly', 'uFinish', 'uHeroToon', 'uMageLegClip', 'uClayCut', 'uClayCutOffset', 'uTitanSkin', 'uTitanBones[0]',
    'uScenerySlice', 'uSceneryDepth', 'uScenerySideA', 'uScenerySideB', 'uSceneryCut',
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

  // Terrain LODs share the exact same vertex buffers (positions, colours
  // and normals), reducing memory. Only the distant index buffer differs.
  function meshLOD(source,indices){
    const i=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,i);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices instanceof Uint16Array?indices:new Uint16Array(indices),gl.STATIC_DRAW);
    return {...source,i,count:indices.length};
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
    const instances=opts.treeInstances;
    gl.uniform1f(U.uTreeInstanced,instances?.length&&treeInst?1:0);
    gl.uniform1f(U.uBosqueTree,Number(opts.bosqueTree)||0);
    gl.uniform1f(U.uBosqueFade,opts.bosqueFade||0);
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
    gl.uniform1f(U.uHeroToon, opts.heroToon?1:0);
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

    if(instances?.length&&treeInst&&m.i){
      // Dynamic buffer contains only visible intact trees for this draw.
      // All ordinary object and separate grass attributes are reset below.
      gl.bindBuffer(gl.ARRAY_BUFFER,treeBuffer);gl.bufferData(gl.ARRAY_BUFFER,instances,gl.DYNAMIC_DRAW);
      for(const [a,off] of [[A.aTreeRoot,0],[A.aTreeRotation,16]]){
        gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,4,gl.FLOAT,false,32,off);treeInst.vertexAttribDivisorANGLE(a,1);
      }
      try{
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.i);
        treeInst.drawElementsInstancedANGLE(gl.TRIANGLES,m.count,gl.UNSIGNED_SHORT,0,instances.length/8);
      }finally{
        for(const a of [A.aTreeRoot,A.aTreeRotation]){treeInst.vertexAttribDivisorANGLE(a,0);gl.disableVertexAttribArray(a);}
        gl.uniform1f(U.uTreeInstanced,0);
      }
      return;
    }
    if (m.i) {
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.i);
      gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_SHORT, 0);
    } else {
      if(opts.ranges){for(const [start,count] of opts.ranges)gl.drawArrays(gl.TRIANGLES,start,count);}
      else gl.drawArrays(gl.TRIANGLES, 0, m.count);
    }
  }

  function drawTreeBatch(mesh,matrix,instances,options){
    if(!treeInst||!mesh.i||!instances?.length)return false;
    draw(mesh,matrix,{...options,treeInstances:instances});return true;
  }

  // On Android browser chrome and slow frame-time feedback can cause a new
  // drawing buffer every frame. Only allocate after a stable size, inside the render frame.
  let pendingSize='', pendingSince=0, firstResize=true;
  let lastFrame=0,adjustedAt=0,slowFrames=0,fastFrames=0,quality=1;
  let qualityPreset='alta';
  function setQualityPreset(mode){qualityPreset=qualityMode(mode);quality=1;slowFrames=fastFrames=0;adjustedAt=performance.now();return qualityPreset;}
  function resize(factor=1, now=performance.now()) {
    if(!Number.isFinite(factor))factor=1;
    // Start in clean high quality, then adapt cautiously only to sustained
    // slow frames. Resize hysteresis prevents Android browser chrome flicker.
    const dt=now-lastFrame;lastFrame=now;
    if(mobile&&factor===1&&dt>5&&dt<2000){
      if(dt>35){slowFrames++;fastFrames=Math.max(0,fastFrames-2);}
      else if(dt<21){fastFrames++;slowFrames=Math.max(0,slowFrames-2);}
      else {slowFrames=Math.max(0,slowFrames-1);fastFrames=Math.max(0,fastFrames-1);}
      if(now-adjustedAt>1800){
        if(slowFrames>24){quality=Math.max(.72,quality-.08);adjustedAt=now;slowFrames=fastFrames=0;}
        else if(fastFrames>100&&quality<1){quality=Math.min(1,quality+.04);adjustedAt=now;slowFrames=fastFrames=0;}
      }
    }
    const cssW=window.innerWidth, cssH=window.innerHeight;
    const scale=renderScale({mode:qualityPreset,mobile,dpr:window.devicePixelRatio||1,width:cssW,height:cssH,adaptive:quality,factor});
    const w=Math.max(1,Math.round(cssW*scale)),h=Math.max(1,Math.round(cssH*scale));
    if(canvas.width===w&&canvas.height===h){pendingSize='';firstResize=false;return false;}
    const key=w+':'+h;
    if(key!==pendingSize){pendingSize=key;pendingSince=now;}
    if(!firstResize&&now-pendingSince<200)return false;
    canvas.width=w;canvas.height=h;gl.viewport(0,0,w,h);
    pendingSize='';firstResize=false;return true;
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
  return { gl, U, mesh, meshLOD, draw, drawTreeBatch, withModelTransform, clayHalf, beginSceneryCut, endSceneryCut, resize, setQualityPreset, get qualityPreset(){return qualityPreset;}, program: prog };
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

