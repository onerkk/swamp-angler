/* ===== 第 1 段 · 渲染核心：天空、樹林遠景、水面、光照、時間 ===== */
const SH = {};
SH.common = `
#define EYE_Y 2.4
uniform float uTime;
uniform vec3 uSunDir;
uniform float uSunVis;
uniform vec3 uLightCol;
uniform vec3 uSunDisk;
uniform vec3 uSunCol;
uniform vec3 uMoonDir;
uniform vec3 uMoonCol;
uniform vec3 uZenith;
uniform vec3 uHorizon;
uniform vec3 uGlow;
uniform vec3 uFogCol;
uniform float uFogDen;
uniform float uMist;
uniform float uDay;
uniform float uCloud;
uniform vec3 uEye;
uniform float uRain;
uniform float uDetail;
uniform vec3 uWind;
uniform vec2 uCloudOff;
uniform float uCShadow;
uniform sampler2D uBandA;
uniform sampler2D uBandB;
uniform sampler2D uHzA;
uniform sampler2D uHzB;
uniform sampler2D uFullA;
uniform sampler2D uFullB;

uniform sampler2D uCloudPlate;
uniform float uCloudReady;
uniform sampler2D uOvcA;
uniform sampler2D uOvcB;
uniform float uOvcK;
uniform float uPMix;
uniform float uPhoto;
uniform float uYaw;
uniform float uExpo;
uniform float uNight;
uniform float uNightDeep;
uniform sampler2D uLakeRelief;
uniform float uHasRelief;
uniform vec3 uPhotoDayDir;
uniform vec3 uPanoOffset; // phase A, phase B, exposure used for relief
uniform vec3 uPhotoPhase; // lake, daytime photo blend, night photo blend
uniform float uMoonK;
uniform vec4 uReel; // story, sunrise, storm, lightning
uniform vec3 uReelSun;
uniform float uBio;
uniform sampler2D uRefl;
uniform mat4 uReflMat;
uniform float uReflOn;
uniform float uSea;
uniform vec3 uSeaCol;
uniform float uReef;
uniform float uLightK;
float hash11(float p){ p = fract(p*0.1031); p *= p + 33.33; p *= p + p; return fract(p); }
float hash21(vec2 p){ vec3 p3 = fract(vec3(p.xyx)*0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y)*p3.z); }
float hash31(vec3 p3){ p3 = fract(p3*0.1031); p3 += dot(p3, p3.zyx + 31.32); return fract((p3.x + p3.y)*p3.z); }
float noise1(float x){ float i = floor(x); float f = fract(x); return mix(hash11(i), hash11(i + 1.0), f*f*(3.0 - 2.0*f)); }
float noise2(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); vec2 u = f*f*(3.0 - 2.0*f);
  return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x), mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x), u.y); }
float fbm3(vec2 p){ float v = 0.0; float a = 0.5; for(int i = 0; i < 3; i++){ v += a*noise2(p); p = p*2.03 + vec2(11.7, 5.3); a *= 0.5; } return v/0.875; }
float fbm5(vec2 p){ float v = 0.0; float a = 0.5; for(int i = 0; i < 5; i++){ v += a*noise2(p); p = p*2.03 + vec2(11.7, 5.3); a *= 0.5; } return v/0.96875; }
float shoreR(float az){ float d = (az - 0.12)/0.30; return 2.8*(54.0 + 9.0*sin(az*2.3 + 1.1) + 6.0*sin(az*5.1 + 0.3) + 3.0*sin(az*11.7 + 2.0) + 45.0*exp(-d*d)); }   /* 湖放大 2.8 倍（2026-11-15）：JS 的 shoreR0 要同步 */
float cloudSh(vec2 xz){ return uCShadow*smoothstep(0.45, 0.75, noise2(xz*0.011 - uCloudOff*1.6)); }
float fogF(float d){ return 1.0 - exp(-d*uFogDen); }
vec3 fogColor(vec3 rd){ float sd = max(dot(rd, uSunDir), 0.0); return uFogCol + uGlow*(pow(sd, 6.0)*0.5 + pow(sd, 48.0)*0.7)*uDay; }

vec3 skyBase(vec3 rd, bool disks, bool lite){
  float e = rd.y;
  float eu = max(e, 0.0);
  vec3 col = mix(uHorizon, uZenith, pow(smoothstep(-0.03, 0.85, eu), 0.6));
  float sd = max(dot(rd, uSunDir), 0.0);
  col += uGlow*(pow(sd, 5.0)*0.5 + pow(sd, 1.6)*0.10)*(1.0 - 0.6*eu);
  if(uDay < 0.45 && e > 0.0){
    vec3 sp = rd*360.0; vec3 cell = floor(sp); float h = hash31(cell);
    if(h > 0.9972){ vec3 f = fract(sp) - 0.5; col += vec3(0.75, 0.82, 1.0)*exp(-dot(f, f)*36.0)*(h - 0.9972)*520.0*(0.45 - uDay)*smoothstep(0.02, 0.25, e); }
  }
  if(disks){
    float d1 = dot(rd, uSunDisk);
    col += uSunCol*(smoothstep(0.99988, 0.99995, d1)*28.0 + pow(max(d1, 0.0), 1200.0)*1.2);
    float d2 = dot(rd, uMoonDir);
    col += uMoonCol*smoothstep(0.99982, 0.99988, d2)*7.0;
  }
  if(e > 0.0){
    vec2 cuv = rd.xz/(e + 0.10)*0.6 - uCloudOff;
    float n = lite ? fbm3(cuv) : fbm5(cuv);
    float cov = smoothstep(0.66 - uCloud*0.38, 0.95 - uCloud*0.30, n);
    float n2 = fbm3(cuv + uSunDir.xz*0.08);
    float lit = clamp(0.55 + (n - n2)*2.8, 0.0, 1.0);
    vec3 cDark = mix(uZenith, uHorizon, 0.65)*0.6;
    vec3 cLit = mix(uHorizon*1.05, uLightCol*0.32, 0.4) + uGlow*pow(sd, 3.0)*0.7;
    col = mix(col, mix(cDark, cLit, lit), cov*smoothstep(0.0, 0.16, e)*0.94);
  }
  return col;
}

vec4 nearLayer(float s, float y, float dist, vec3 rd, bool lite){
  if(y > 30.0) return vec4(0.0);
  vec3 amb = mix(uHorizon, uZenith, 0.45)*0.4 + uFogCol*0.15;
  vec3 sunc = uLightCol*0.24*(1.0 - 0.75*uCShadow*smoothstep(0.45, 0.75, noise1(s*0.02 + uCloudOff.x*40.0)));
  vec3 col; float a;
  if(y < 0.25){
    col = vec3(0.022, 0.024, 0.014)*(amb*2.4 + sunc*0.3);
    a = 1.0;
  } else {
    float n = lite ? noise2(vec2(s*0.55, y*0.55)) : fbm3(vec2(s*0.55, y*0.55));
    float n2 = noise2(vec2(s*2.3, y*2.3));
    float lc = lite ? n2 : noise2(vec2(s*5.5 + sin(uTime*1.7 + s)*uWind.z*0.2, y*5.5));
    float sideS = sign(rd.x*uSunDir.z - rd.z*uSunDir.x + 1e-4);
    float cw = 4.6; float ci = floor(s/cw);
    float crown = 0.0; float shade = 0.5; float trunk = 0.0; float hue = 0.5; float cbot = 30.0;
    for(int k = -1; k <= 1; k++){
      float c = ci + float(k);
      float h1 = hash11(c*1.37 + 0.5); float h2 = hash11(c*7.13); float h3 = hash11(c*3.31); float h4 = hash11(c*9.7 + 2.0);
      float cx = (c + 0.15 + 0.7*h2)*cw;
      float H = 8.0 + 10.0*h1;
      float rw = 2.2 + 2.0*h3;
      float rh = H*0.4;
      float cy = H - rh;
      vec2 d = vec2((s - cx)/rw, (y - cy)/rh);
      float r = length(d) + (n - 0.5)*0.7 + (n2 - 0.5)*0.18 + (lc - 0.5)*0.22;
      float m = 1.0 - smoothstep(0.82, 1.0, r);
      if(m > crown){ crown = m; shade = clamp(0.5 + 0.35*d.y + 0.3*d.x*sideS + (n - 0.5)*0.9, 0.0, 1.0); hue = h4; cbot = cy - rh*0.7; }
      float tw = 0.16 + 0.22*h4; float fl = 1.0 + 1.5*exp(-y*0.9);
      float dx = abs(s - cx - (h4 - 0.5)*0.25*y);
      trunk = max(trunk, (1.0 - smoothstep(tw*fl - 0.04, tw*fl + 0.04, dx))*step(y, cy));
    }
    float uTop = 2.2 + 3.2*noise1(s*0.13 + 7.7) + 1.3*noise1(s*0.7);
    float bush = clamp((uTop - y)*0.9 + (n - 0.5)*2.4 + (n2 - 0.5)*0.6, 0.0, 1.0);
    float ms = noise1(s*2.6 + 3.0);
    float moss = smoothstep(0.58, 0.66, ms)*smoothstep(cbot - 3.5*ms, cbot + 1.0, y)*step(y, cbot + 3.0)*(1.0 - crown);
    vec3 g1 = mix(vec3(0.020, 0.050, 0.016), vec3(0.042, 0.062, 0.018), hue);
    vec3 cc = g1*(amb*2.2 + sunc*(0.25 + 1.3*shade))*(0.45 + 0.75*n2)*(0.5 + 0.8*smoothstep(0.2, 0.8, lc));
    vec2 sh2 = uSunDir.xz + vec2(1e-5);
    float sdh = max(dot(normalize(rd.xz + vec2(1e-5)), normalize(sh2)), 0.0);
    cc += uGlow*pow(sdh, 8.0)*crown*(1.0 - crown)*1.4*uDay;
    vec3 tc = vec3(0.045, 0.04, 0.034)*(amb*2.0 + sunc*0.5)*(0.6 + 0.7*n2);
    vec3 bc = vec3(0.018, 0.04, 0.014)*(amb*2.3 + sunc*0.55*(0.3 + n))*(0.6 + 0.8*n2);
    vec3 mc = vec3(0.07, 0.08, 0.062)*(amb*2.3 + sunc*0.6)*(0.7 + 0.5*n2);
    col = tc; a = trunk;
    col = mix(col, mc, moss*0.8); a = max(a, moss*0.8);
    col = mix(col, cc, crown); a = max(a, crown);
    col = mix(col, bc, bush); a = max(a, bush);
  }
  float f = fogF(dist);
  float mist = uMist*exp(-max(y, 0.0)*0.25)*smoothstep(8.0, 70.0, dist);
  col = mix(col, fogColor(rd), clamp(f + mist*0.45, 0.0, 0.97));
  return vec4(col, a);
}

vec4 farLayer(float s, float y, float dist, vec3 rd){
  float top = 9.0 + 6.0*noise1(s*0.03 + 2.0) + 3.5*noise1(s*0.14) + 1.6*noise1(s*0.55) + 0.7*noise1(s*2.1);
  float a = clamp((top - y)*1.2, 0.0, 1.0);
  vec3 amb = mix(uHorizon, uZenith, 0.5)*0.5;
  vec3 col = vec3(0.024, 0.045, 0.022)*(amb*2.0 + uLightCol*0.08);
  col = mix(col, fogColor(rd), clamp(fogF(dist)*1.1 + uMist*0.3, 0.0, 0.985));
  return vec4(col, a);
}

vec3 envRayProc(vec3 P, vec3 dir, bool disks, bool lite){
  vec3 col = skyBase(dir, disks, lite);
  float hl = length(dir.xz);
  if(hl < 1e-4) return col;
  vec2 rh = dir.xz/hl;
  float tanE = dir.y/hl;
  float b = dot(P.xz, rh);
  float c = dot(P.xz, P.xz);
  float R = shoreR(atan(rh.x, -rh.y));
  float t = -b + sqrt(max(b*b - c + R*R, 0.0));
  vec2 H = P.xz + rh*t;
  float az = atan(H.x, -H.y);
  R = shoreR(az);
  t = -b + sqrt(max(b*b - c + R*R, 0.0));
  H = P.xz + rh*t; az = atan(H.x, -H.y);
  float y = P.y + tanE*t;
  if(tanE > 0.0 && y > 28.0) return col;
  float R2 = R + 160.0;
  float t2 = -b + sqrt(max(b*b - c + R2*R2, 0.0));
  vec2 H2 = P.xz + rh*t2;
  float y2 = P.y + tanE*t2;
  vec4 fl = farLayer(atan(H2.x, -H2.y)*R2, y2, length(vec3(H2.x - uEye.x, y2 - uEye.y, H2.y - uEye.z)), dir);
  col = mix(col, fl.rgb, fl.a);
  vec4 nl = nearLayer(az*R, y, length(vec3(H.x - uEye.x, y - uEye.y, H.y - uEye.z)), dir, lite);
  col = mix(col, nl.rgb, nl.a);
  return col;
}
float envSoft = 0.0;   // 水面反射：取低解析全景，不走分支取樣（分支裡的 mipmap 導數未定義，會出現一塊塊硬邊）
vec3 photoS(sampler2D band, sampler2D full, vec3 d, float offset){
  float u = fract(atan(d.x, -d.z)*0.15915494 + uYaw + offset);
  float e = asin(clamp(d.y, -1.0, 1.0));
  float vb = (e + 0.2094395)/1.0471976;
  if(envSoft > .5){
    // 真實海面每個波面上還有更細的毛細波，雲的倒影是一團柔光，不是一塊塊有硬邊的雲。依粗糙度取模糊層級
    #if __VERSION__ >= 300
    return pow(textureLod(full, vec2(u, e*0.31830989 + 0.5), envSoft).rgb, vec3(2.2));
    #else
    return pow(texture2D(full, vec2(u, e*0.31830989 + 0.5)).rgb, vec3(2.2));
    #endif
  }
  vec3 c = (vb > 0.003 && vb < 0.997) ? texture2D(band, vec2(u, vb)).rgb : texture2D(full, vec2(u, e*0.31830989 + 0.5)).rgb;
  return pow(c, vec3(2.2));
}
vec3 photoPost(vec3 c, vec3 d);
vec3 photoRelight(vec3 c, vec3 d);
// The panorama was taken a few steps from a cliff. Use its opposite
// mountain range behind the actual woods, for both sky and reflections.
// Elevation is eased along the ridge. The light sources stay in world space.
float woodedBank(vec3 d){return uPhotoPhase.x*smoothstep(-.24,.02,d.z);}
float ridgeAzimuth(float a){return 1.52+.207*a;}
vec3 ridgeRay(vec3 d){
  float a=atan(d.x,d.z),bearing=ridgeAzimuth(a);
  float height=.92+.13*sin(6.*a+.8)+.046*sin(17.*a)+.017*sin(53.*a);
  return normalize(vec3(sin(bearing),d.y*height/max(.001,length(d.xz)),-cos(bearing)));
}
// Long day and night intervals use the very same panorama for A and B.
// Zero interpolation needs one sample, including the high-resolution band.
vec3 photoPlate(vec3 d){
  vec3 a=photoS(uBandA,uFullA,d,uPanoOffset.x);
  if(uPMix==0.)return a;
  return mix(a,photoS(uBandB,uFullB,d,uPanoOffset.y),uPMix);
}
vec3 photoEnv(vec3 dir){
  vec3 d=normalize(dir);
  float bank=woodedBank(d);
  vec3 sampleDir=bank>.001?ridgeRay(d):d;
  vec3 c=photoPlate(sampleDir);
  if(bank>.001&&bank<.999){
    vec3 openLake=photoPlate(d);
    c=mix(openLake,c,bank);
  }
  float veil=bank*(1.-smoothstep(.09,.24,d.y))*uPhotoPhase.y;
  c=mix(c,c*vec3(.46,.63,.72)+vec3(.08,.105,.146),veil);
  return photoPost(photoRelight(c,d), d);
}
// 遠處水面的霧色：取實拍全景地平線上方一段、左右大範圍模糊過的平均色（h.js 載入照片時算好的一條 256 格色帶）。
// 以前直接取照片地平線那一格：照片裡遠山、樹叢的剪影在某個方位突然結束，水面的霧色就跟著在那個方位一刀變色，畫面上出現一條直的接縫
vec3 photoHaze(vec3 dir){
  vec3 d = normalize(dir);
  float u = fract(atan(d.x, -d.z)*0.15915494 + uYaw);
  float bank=woodedBank(d);
  if(bank>.001){
    float ridge=ridgeAzimuth(atan(d.x,d.z))*.15915494+uYaw;
    u=mix(u,ridge,bank);
  }
  vec3 c = texture2D(uHzA, vec2(u+uPanoOffset.x, 0.5)).rgb;
  if(uPMix!=0.)c=mix(c,texture2D(uHzB, vec2(u+uPanoOffset.y, 0.5)).rgb,uPMix);
  return photoPost(photoRelight(pow(c, vec3(2.2)),d), d);
}
// Density from a real cloud field, lit in the current time of day. Clouds
// remain fixed to the world on every reflected facet.
vec2 cirrus(vec3 d){
  vec2 flow=sin(uCloudOff*.38);
  vec3 r=normalize(d-vec3(flow.x,0.,flow.y)*max(d.y,0.)*.36);
  vec2 uv=vec2(fract(atan(r.x,-r.z)*.15915494+.526),asin(clamp(r.y,0.,1.))*.31830989+.5);
  vec3 raw=texture2D(uCloudPlate,uv).rgb;
  float bright=smoothstep(.54,.97,raw.r);
  float thickness=1.-smoothstep(.028,.185,raw.b-raw.r);
  // Clip the glare around the original source. The field is periodic.
  float halo=1.-smoothstep(.017,.088,length((uv-vec2(.345,.766))*vec2(1.3,1.)));
  return vec2(thickness*bright*(1.-halo)*smoothstep(.023,.142,r.y),bright);
}
vec3 photoRelight(vec3 c, vec3 d){
  float g = dot(c, vec3(0.3, 0.59, 0.11));
  // Separate the lake's baked sunrise from its shoreline. Use the day's sky palette
  // for scattered light, retaining silhouettes and texture from the panorama.
  if(uPhotoPhase.x>.5){
    float day=uPhotoPhase.y, night=uPhotoPhase.z;
    // No flare recovery, replacement sky or daytime tint contributes here.
    if(day==0. && night==1.)return c*vec3(.68,.69,.73);
    // The brightest patch in the day photo is yellow light scattered across
    // the mountain, just below the white sky. Separate those in the green channel.
    float baked=day*smoothstep(.83,.993,dot(d,uPhotoDayDir))*(1.0-smoothstep(.12,.235,d.y));
    float core=smoothstep(.975,.998,dot(d,uPhotoDayDir));
    float sky=mix(smoothstep(.14,.52,g),smoothstep(.78+.115*core,.91+.032*core,c.g),baked)*smoothstep(-.04,.016,d.y);
    // Ochre soil and sunlit foliage can be as bright as the sky. Preserve
    // the red-blue contrast of land outside the baked sunrise.
    float ochre=smoothstep(.065,.29,c.r-c.b)*(1.0-smoothstep(.44,.76,c.b));
    float land=ochre*(1.0-smoothstep(.68,.82,d.y))*(1.0-baked);
    sky*=1.0-land*day;
    float alt=max(0.0,d.y);
    float facing=clamp(dot(d,uSunDisk),0.0,1.0);
    float noon=day*smoothstep(.15,.73,uSunDisk.y);
    float warm=(1.-smoothstep(.09,.60,uSunDisk.y))*(1.-night);
    float axis=facing*facing; axis=axis*axis*axis;
    vec3 horizon=mix(uHorizon*vec3(1.18,.95,1.),vec3(.60,.78,.92),noon);
    // 晨昏的地平線不是一圈同樣的顏色：太陽那側是金橘，背對太陽那側是地球影子的藍灰
    float az2=dot(normalize(d.xz+1e-4),normalize(uSunDisk.xz+1e-4)),hl=dot(horizon,vec3(.3,.59,.11));
    horizon=mix(horizon,mix(hl*vec3(.70,.80,1.16),horizon*vec3(1.10,1.02,.80)+uGlow*.10,smoothstep(-.50,.92,az2)),warm*.88);
    vec3 zenith=mix(uZenith,vec3(.088,.270,.575),noon);
    vec3 air=mix(horizon,zenith,1.-exp(-mix(4.1,2.7,noon)*alt));
    float sun=uSunVis*(1.0-.94*uOvcK);
    float occ=0.;
    if(uCloudReady>.5 && uDetail>.5 && alt>.02 && sky>.01 && night<.99 && uOvcK<.99){
      vec2 cloud=cirrus(d);
      float shadow=1.-cloud.y;
      vec3 shade=mix(zenith*.58+horizon*.24,horizon*1.08+vec3(.21,.215,.22),cloud.y);
      shade=mix(shade,mix(vec3(.166,.143,.186),vec3(1.,.56,.315),.38+.62*axis)*(.43+.57*cloud.y),warm*.81);
      occ=cloud.x*(1.-.84*uOvcK);
      air=mix(air,shade+sun*uGlow*axis*(.23+.58*shadow),occ*.89);
    }
    float direct=sun*(1.-.76*occ);
    air+=uGlow*direct*(.11*axis+.30*pow(facing,78.)+.74*pow(facing,1100.));
    air+=vec3(1.0,.91,.74)*direct*smoothstep(.99991,.99999,facing);
    // Reduce glare on the banks while preserving their local contrast.
    c*=mix(vec3(.68,.69,.73),vec3(.68,.78,.86),day);
    vec3 shade=mix(vec3(.45,.64,.88),vec3(.76,.96,1.03),smoothstep(.13,.68,g));
    c=mix(c,c*shade+vec3(.016,.028,.044),land*day);
    // Recover the same mountains from the unflared exposure. The day photo
    // supplies the silhouette and a small amount of warm grazing light.
    if(baked>.001){
      vec3 rock=c*vec3(.46,.63,.9);
      if(uHasRelief>.5){
        vec2 uv=vec2(fract(atan(d.x,-d.z)*.15915494+uYaw+uPanoOffset.z),asin(clamp(d.y,-1.0,1.0))*.31830989+.5);
        vec3 detail=pow(texture2D(uLakeRelief,uv).rgb,vec3(2.2));
        float tone=dot(detail,vec3(.3,.59,.11));
        rock=max(vec3(.012,.018,.034),vec3(-.035,-.009,.018)+detail*vec3(1.03,1.34,1.39));
        // Keep the sharply resolved branches from the high-resolution band.
        vec3 canopy=mix(c*vec3(.60,.79,.96),air,smoothstep(.46,.79,g));
        rock=mix(rock,canopy,smoothstep(.32,.57,tone));
        // The flare bleaches the sky just over the ridgeline. Use the
        // aligned, lower exposure to recover the silhouette and fine limbs.
        float clearAir=smoothstep(.35,.65,tone)*smoothstep(.40,.76,c.g);
        sky=mix(sky,clearAir,baked*smoothstep(.003,.02,d.y));
      }
      c=mix(c,rock,baked);
    }
    // Above the ridge the original sun leaves a broad green-yellow lens flare.
    float flare=day*smoothstep(.89,.978,dot(d,uPhotoDayDir))*smoothstep(.086,.15,d.y);
    c=mix(c,air*(.85+.17*g),max(flare,sky)*(1.0-night)*.98);
  }else if(uSea>.5){
    // Keep the photographed maritime cloud detail while warming its illuminated
    // faces in low sun. The same directional sky is sampled by the waves.
    float late=smoothstep(.04,.38,uHorizon.r-uHorizon.b);
    float low=max(.62*late,1.0-smoothstep(.05,.69,uSunDisk.y))*(1.0-uPhotoPhase.z);
    float glow=max(0.,dot(d,uSunDisk));
    float haze=exp(-abs(d.y)*4.4);
    c*=mix(vec3(.93,.99,1.025),vec3(1.04,.91,.83),low*(.28+.72*haze));
    c+=vec3(.18,.072,.024)*glow*glow*haze*low*uSunVis;
  }
  return c;
}
vec3 photoPost(vec3 c, vec3 d){
  float g=dot(c,vec3(.3,.59,.11));
  // 陰天／下雨：天空部分換成實拍的陰天雲層照片（Poly Haven，CC0）；遠山、岸邊等地景保留原照片
  if(uOvcK > 0.01 && d.y > -0.02){
    // Reproject the overcast dome onto a moving cloud deck. Keep the shore and sun registered.
    vec2 flow=uCloudOff*1.05;
    vec3 skyRay=normalize(vec3(d.x-sin(flow.x)*d.y,d.y,d.z-sin(flow.y)*d.y));
    float ou=fract(atan(skyRay.x,-skyRay.z)*0.15915494+0.37);
    float ov=asin(clamp(skyRay.y,-1.0,1.0))*0.31830989+0.5;
    vec3 oc = mix(pow(texture2D(uOvcA, vec2(ou, ov)).rgb, vec3(2.2)), pow(texture2D(uOvcB, vec2(ou, ov)).rgb, vec3(2.2)), clamp(uRain*1.4, 0.0, 1.0));
    float skyK = smoothstep(-0.01, 0.06, d.y)*smoothstep(0.10, 0.26, g);
    float om = dot(oc, vec3(0.3, 0.59, 0.11)); oc = max(vec3(0.0), vec3(om) + (oc - vec3(om))*1.5); oc = mix(vec3(om), oc, 1.0)*mix(1.0, 1.35, smoothstep(0.0, 0.3, d.y));   // 加強雲層明暗層次
    { vec3 tint = c/max(g, 1e-3); tint = clamp(tint, vec3(0.6), vec3(1.6)); oc *= mix(vec3(1.0), tint, 0.4); }   // 帶上當下時段的色調（黃昏陰天偏橘、夜裡偏藍）
    c = mix(c, oc, skyK*uOvcK); g = mix(g, om, skyK*uOvcK);
  }
  float keepSky = 1.0 - 0.8*uOvcK*step(0.0, d.y);   // 天空已是實拍陰天照片，不再整片灰化壓暗
  c = mix(c, vec3(g)*vec3(0.94, 0.97, 1.02), clamp(uCloud - 0.3, 0.0, 1.0)*0.75*keepSky);
  c *= 1.0 - (0.35*clamp(uCloud - 0.4, 0.0, 1.0) + 0.25*uRain)*mix(1.0, 0.45, 1.0 - keepSky);
  // Develop dusk from the sky colours at this hour instead of retaining a
  // second bright sun in an exposure made under different conditions.
  float afterglow=(1.-uSunVis)*(1.-smoothstep(.24,.6,uDay));
  if(uPhotoPhase.x<.5 && afterglow>.001){
    float h=exp(-max(d.y,0.)*6.5);
    float mask=uSea>.5?1.:smoothstep(.003,.047,d.y);
    vec3 dye=mix(uZenith,uHorizon,h);
    // Residual twilight is a low horizontal band. Keep the cloud faces and
    // the reflected colour without reviving the photographic sun disc.
    float arc=max(0.,dot(d.xz,uPhotoDayDir.xz));
    float dusk=4.*uNight*(1.-uNight)*(1.-uOvcK)*uSea;
    dye+=dusk*(vec3(.024,.050,.120)*(.38+.62*h)
             +vec3(.245,.087,.039)*h*h*(.28+.72*arc*arc));
    c=mix(c,dye*(.58+.65*min(g,.7)),afterglow*mask);
  }
  float k=uNight;
  if(k>.0001 || uPhotoPhase.z>0.){
    vec3 twilight=mix(c,vec3(dot(c,vec3(.3,.59,.11))),.57);
    c=mix(c,twilight*vec3(.21,.35,.61),uPhotoPhase.z*(1.-.7*afterglow));
    c*=mix(1.,uNightDeep,k);
    float angle=max(0.,d.y);
    vec3 airglow=mix(vec3(.016,.032,.056),vec3(.0014,.0036,.011),1.-exp(-5.*angle));
    float ridge=smoothstep(.07,.38,g);
    float mask=uSea>.5?1.:mix(.135+.865*ridge,1.,smoothstep(.012,.115,angle));
    float lunar=clamp(dot(d,uMoonDir),0.,1.);
    float halo=uMoonK*pow(lunar,24.);
    if(uCloudReady>.5 && uDetail>.5 && angle>.023 && uOvcK<.99){
      vec2 cloud=cirrus(d);
      airglow+=vec3(.022,.034,.049)*cloud.x*(.18+cloud.y*.36+halo*1.25)*(1.-.82*uOvcK);
    }
    airglow+=vec3(.057,.074,.10)*halo;
    c=mix(c,airglow,k*mask*.96);
  }
  g=dot(c,vec3(.3,.59,.11));
  if(d.y > 0.0 && uCloud > 0.35){
    vec2 cuv = d.xz/(d.y + 0.10)*0.6 - uCloudOff;
    float blur = step(.5, envSoft);   // 海面倒影裡的雲也要柔：只取大塊，邊緣放寬
    float n = blur>.5 ? fbm3(cuv*.6) : fbm5(cuv);
    float cov = smoothstep(0.66 - uCloud*0.38 - .22*blur, 0.95 - uCloud*0.3 + .22*blur, n)*clamp((uCloud - 0.35)*1.8, 0.0, 1.0)*(1.0 - 0.85*uOvcK);   // 已換成實拍雲層時，程式雲幾乎不疊
    if(cov>0.){
      float n2 = blur>.5 ? n-.08 : fbm3(cuv + uSunDir.xz*0.08);
      float lit = clamp(0.55 + (n - n2)*2.8, 0.0, 1.0);
      c = mix(c, mix(vec3(g*0.55), vec3(g*1.15), lit), cov*smoothstep(0.0, 0.16, d.y)*0.92);
    }
  }
  float hz = exp(-abs(d.y)*10.0);
  c = mix(c, vec3(g)*0.9 + uFogCol*0.15, clamp(hz*(uMist*0.35 + max(uFogDen - 0.006, 0.0)*35.0), 0.0, 0.8)*(1.0 - 0.6*uOvcK*step(0.0, d.y)));   // 有實拍雲層時，地平線霧氣不再把雲層蓋掉
  // 下雨、起霧時，遠山一定比眼前的樹更淡：照片裡的山也要被同一份霧蓋過去（以前山還是黑的，樹反而先發白）
  float wetAir = 1.0 - exp(-max(uFogDen - 0.0085, 0.0)*210.0);
  if(wetAir > .01) c = mix(c, fogColor(d), wetAir*(1.0 - smoothstep(.22, .62, d.y)));
  return c;
}
vec3 envRay(vec3 P, vec3 dir, bool disks, bool lite){
  if(uPhoto > 0.5) return photoEnv(dir);
  return envRayProc(P, dir, disks, lite);
}
`;
SH.skyVS = `
varying vec3 vDir;
void main(){ vec4 wp = modelMatrix*vec4(position, 1.0); vDir = wp.xyz - cameraPosition; gl_Position = projectionMatrix*viewMatrix*wp; gl_Position.z = gl_Position.w; }   // 固定在最遠的深度
`;
SH.skyFS = `
varying vec3 vDir;
uniform sampler2D uReelMoon;
// Panoramic cloud plates with angular, moving silver linings and a spherical moon.
vec3 reelSky(vec3 rd,vec3 env){
  float h=max(0.,rd.y), dawn=uReel.y, storm=uReel.z;
  vec3 l=uReelSun;
  float arc=length(rd-l);
  vec2 st=vec2(atan(rd.x,-rd.z)*.159155+.496,asin(clamp(h,0.,1.))*.31831+.50);
  st.x=fract(st.x+uTime*.00081);
  float heavy=texture2D(uOvcB,st).g;
  float linen=texture2D(uOvcA,vec2(fract(st.x*1.4-uTime*.0014),st.y)).g;
  float puff=fbm3(rd.xz*(2.7/(h+.21))+vec2(-.017,.003)*uTime);
  float opacity=smoothstep(.33,.76,.35*puff+.68*heavy+.15*(linen-.55));
  float rim=(1.-smoothstep(.07,.34,abs(heavy-.56)))*puff;
  float haze=exp(-6.7*h), axis=exp(-3.2*arc);
  vec3 cold=mix(vec3(.003,.011,.036),vec3(.039,.092,.147),haze);
  vec3 warm=mix(vec3(.07,.17,.29),vec3(.83,.371,.159),haze);
  vec3 clear=mix(cold,warm,dawn);
  vec3 silver=vec3(.29,.52,.83), gold=vec3(1.,.53,.181);
  vec3 tint=mix(silver,gold,dawn);
  vec3 clouds=mix(vec3(.019,.044,.085),vec3(.46,.275,.222),dawn)*(.21+.96*linen);
  clouds+=tint*rim*(.034+.64*axis+1.2*dawn*axis);
  vec3 sky=mix(clear,clouds,opacity*.87);
  sky+=tint*(.16*axis+.66*exp(-arc*17.))*(1.-.69*opacity)*(1.+dawn*1.7);
  sky+=env*(.016+.14*dawn);
  float lace=fbm3(rd.xz*(16./(h+.16))+vec2(-.083,.013)*uTime);
  sky*=mix(.50,1.23,smoothstep(.22,.86,.55*lace+.45*linen))*(.83+.28*dawn);
  float radius=mix(.033,.026,dawn);
  if(arc<radius+.003){
    vec3 tangent=normalize(cross(l,vec3(0.,1.,0.)));
    vec2 xy=vec2(dot(rd,tangent),dot(rd,cross(tangent,l)))/radius;
    float k=sqrt(max(0.,1.-dot(xy,xy)));
    float lunar=texture2D(uReelMoon,vec2(.48+atan(xy.x,k+.00001)*.159155,.5+asin(clamp(xy.y,-1.,1.))*.31831)).r;
    vec3 disk=mix(vec3(.74,.9,1.)*(.45+1.9*lunar*lunar),vec3(4.,3.,1.52),dawn);
    sky=mix(sky,disk,(1.-smoothstep(radius-.001,radius+.0004,arc))*(1.-.51*opacity));
  }
  sky=mix(sky,vec3(.014,.024,.05)*(.62+.92*heavy)+vec3(.07,.114,.16)*pow(heavy,4.)+haze*.032,storm);
  sky+=vec3(.45,.63,.87)*uReel.w*heavy;
  float az=atan(rd.x,-rd.z);
  // Three receding ridge lines on the lake. Keep the ocean horizon open.
  if(uSea<.5){
    for(int j=0;j<3;j++){
      float layer=float(j);
      float m=fbm5(vec2(az*5.+13.*layer,layer*2.1));
      float ridge=.007+(.109-.026*layer)*m;
      vec3 land=mix(vec3(.024,.047,.076),vec3(.323,.239,.209),dawn);
      land*=1.-.22*layer; land+=tint*axis*(.064+.32*dawn);
      sky=mix(land,sky,smoothstep(ridge-.0017,ridge+.0017,rd.y));
    }
  }
  return sky;
}
void main(){
  vec3 rd = normalize(vDir);
  vec3 col = envRay(cameraPosition, rd, true, false);
  if(uReel.x>.5) col=reelSky(rd,col);
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <encodings_fragment>
}
`;
SH.waterVS = `
varying vec3 vW;
void main(){ vec4 wp = modelMatrix*vec4(position, 1.0); vW = wp.xyz; gl_Position = projectionMatrix*viewMatrix*wp; }
`;
SH.seaVS = `
uniform float uTime;
uniform vec3 uWind;
uniform float uSea;
varying vec3 vW;
varying vec3 vNs;
varying float vH;
${waterWaveGLSL()}
void main(){
  vec4 wp=modelMatrix*vec4(position,1.0);
  vec3 surfaceValue=waterSample(wp.xz,uTime,uWind,uSea);
  float edge=1.0-smoothstep(118.0,149.0,length(position.xz));
  wp.y+=surfaceValue.y*edge;
  vW=wp.xyz;vNs=normalize(vec3(-surfaceValue.x,1.0,-surfaceValue.z));vH=surfaceValue.y;
  gl_Position=projectionMatrix*viewMatrix*wp;
}
`;
SH.waterFS = `
#ifdef SEAGRID
varying vec3 vNs;
varying float vH;
#endif
uniform vec4 uRip[12]; uniform float uRipCount; uniform vec4 uBoat;
uniform float uMoonTide;
uniform vec4 uStoryFlow;
uniform sampler2D uCoveField;
uniform vec4 uCoveUV;
uniform vec3 uDeep;
uniform sampler2D uLakeBed;
uniform sampler2D uSubmerged;
uniform vec2 uSubmergedSize;
uniform float uSubmergedOn;
uniform vec3 uScatter;
uniform float uWave;
uniform float uWaterLOD;
uniform sampler2D uWaveTex; // R、G＝細波斜率，B＝泡沫。合成一張是因為手機每支著色器最多 16 張貼圖
uniform sampler2D uIsleTex;
uniform vec4 uIsle;      // 中心 x、z，1/邊長，開關
uniform vec3 uIsleGlow;  // 水下發光色（藍洞、熔岩）
uniform vec4 uIsleBed;   // 海床顏色、清澈度
uniform vec4 uLamp;      // 船燈位置與強度
uniform float uGlowTide; // 藍眼淚
vec2 waveSlope(vec2 uv,float turn){ float c=cos(turn),s=sin(turn); vec2 t=(texture2D(uWaveTex,mat2(c,s,-s,c)*uv).xy-.5)*2.; return mat2(c,-s,s,c)*t; }
varying vec3 vW;
vec3 TM(vec3 x){ if(uPhoto < 0.5) return x; x *= uExpo; return clamp((x*(2.51*x + 0.03))/(x*(2.43*x + 0.59) + 0.14), 0.0, 1.0); }
float gFoot=.01;   // 一個像素涵蓋幾公尺
float causF(vec2 p, float t){
  // 光網是離線讓陽光真的穿過波面折射算出來的（tools/wonders/caustic.py），放在水底貼圖的透明度通道。
  // 兩層往不同方向漂、取較暗的那個，亮線就會像真的一樣斷開、接上、游動
  vec2 u=p*.21+vec2(t*.021,t*.013),v=mat2(.8,.6,-.6,.8)*p*.163+vec2(-t*.017,t*.019);
  #if __VERSION__ >= 300
  float l=log2(max(gFoot*88.,1.)),a=textureLod(uLakeBed,u,l).a,b=textureLod(uLakeBed,v,l).a;
  #else
  float a=texture2D(uLakeBed,u).a,b=texture2D(uLakeBed,v).a;
  #endif
  float c=min(a,b)*1.75;return c*c*.95+.06*c;
}
${waterWaveGLSL()}
vec3 noised(vec2 x){
  vec2 i = floor(x); vec2 f = fract(x); vec2 u = f*f*(3.0 - 2.0*f); vec2 du = 6.0*f*(1.0 - f);
  float a = hash21(i); float b = hash21(i + vec2(1.0, 0.0)); float c = hash21(i + vec2(0.0, 1.0)); float d = hash21(i + vec2(1.0, 1.0));
  return vec3(a + (b - a)*u.x + (c - a)*u.y + (a - b - c + d)*u.x*u.y, du*(vec2(b - a, c - a) + (a - b - c + d)*u.yx));
}
void main(){
  vec3 Vv = cameraPosition - vW; float dist = length(Vv); vec3 V = Vv/dist;
  #ifndef SEAGRID
  if(length(vW.xz - cameraPosition.xz) < 139.0) discard;
  #endif
  // Shore occlusion comes from the depth buffer. A panorama mask is valid
  // only from its original tripod and punched holes in water behind the boat.
  vec2 p = vW.xz;
  // 深度遮罩已貼合船舷，額外的剔除只限木船艙底。實測船首水線在原點前方 2 公尺，
  // 先前 3.8 公尺的橢圓切穿了尖端前方的水面，露出黑色船底。
  if(uBoat.w > .5){
    vec2 d=p-uBoat.xy;
    float c=cos(uBoat.z),s=sin(uBoat.z);
    vec2 l=vec2(d.x*c-d.y*s,d.x*s+d.y*c);
    if(l.y<1.31 && abs(l.x)<min(.32,(l.y+1.83)*.34))discard;
  }
  float rp = length(p); float Rs = shoreR(atan(p.x, -p.y));
  float nearShore = 1.0 - smoothstep(2.0, 20.0, Rs - rp);
  float nearDock = 1.0 - smoothstep(2.5, 7.0, length(vec2(p.x*0.8, p.y - 0.5)));
  // One pixel can cover several capillary waves at grazing angles.
  // Filter the surface in world space, so distant crests do not sparkle at random.
  vec2 span=fwidth(p);
  float footprint=max(span.x,span.y);gFoot=footprint;
  // 不再畫程式產生的浮萍：真實路線下它看起來像一片假綠毯，也省下每個像素好幾次雜訊計算
  float dw=0.0;
  vec2 wd = length(uWind.xy)>.001 ? normalize(uWind.xy) : vec2(1.0,0.0);
  float gust = smoothstep(0.35, 0.75, noise2(p*0.035 - uCloudOff*9.0)*0.7 + noise2(p*0.11 - uCloudOff*20.0)*0.3);
  float csh = uDetail>.5?1.0-0.85*cloudSh(p):1.0;
  float ruff = mix(0.15, 1.0, smoothstep(0.35, 0.7, noise2(p*0.03 + vec2(uTime*0.015, -uTime*0.01))))*(0.35 + 0.65*uWind.z) + gust*uWind.z*1.4;
  float amp = uWave*ruff*(1.0 - 0.85*dw);
  vec3 waveSample=waterSample(p,uTime,uWind,uSea);
  // At grazing angles a pixel spans several wave periods. Attenuate the
  // unresolved normal before reflection to avoid horizontal black or white bars.
  float unresolved=smoothstep(.14,1.55,footprint)*(1.0-.64*uSea);
  vec2 g=waveSample.xz*(1.0-.70*unresolved);
  float agitation=0.0;
  // 秘境附近：岸距、水深、天空可見度、發光（同一張圖的左右兩半）
  float isleK=0.0,shore=60.0,isleDepth=20.0,openSky=1.0,isleGlow=0.0;
  if(uIsle.w>.001){
    vec2 iuv=(p-uIsle.xy)*uIsle.z+.5;
    vec2 rim=min(iuv,1.0-iuv);
    isleK=uIsle.w*smoothstep(.004,.07,min(rim.x,rim.y));
    if(isleK>0.0){
      vec2 h=vec2(iuv.x*.5,iuv.y);
      vec3 a=texture2D(uIsleTex,vec2(clamp(h.x,.0006,.4994),h.y)).rgb,b=texture2D(uIsleTex,vec2(clamp(h.x+.5,.5006,.9994),h.y)).rgb;
      shore=mix(60.0,a.r*32.0-8.0,isleK);isleDepth=mix(20.0,a.g*20.0,isleK);openSky=mix(1.0,a.b*a.b,isleK);isleGlow=b.g*isleK;
    }
  }
  float seaRough=.1;
  #ifdef SEAGRID
  // Keep lure, paddle and fish impacts even when automatic quality drops.
  // Leading gravity wave and a shorter trailing wave lose energy at different rates.
  for(int i=0;i<12;i++){
    if(float(i)>=uRipCount) break;
    vec4 r=uRip[i];
    vec2 dv=p-r.xy;
    float age=r.z, energy=min(1.0,r.w);
    float radius=age*(.59+.43*energy)+.035;
    float d2=dot(dv,dv), reach=radius+.48;
    if(d2<reach*reach){
      float d=sqrt(d2+.00001), x=d-radius;
      // Resolve a distant splash as one broad front. Its radial footprint
      // can be many times wider than its lateral footprint on a phone.
      float blur=smoothstep(.04,.46,dot(abs(dv/d),span));
      float band=.17+.09*energy+.055*age+.12*blur;
      float f=x/band;
      float lead=exp(-f*f)*sin(f*3.75);
      float tail=f+.8+age*.55;
      float wake=lead-.52*(1.0-blur)*exp(-tail*tail)*sin(tail*5.2);
      float fade=exp(-age*(.56+.42*uWind.z))/(1.0+age*.85);
      float strength=(.67*r.w/(1.0+.68*r.w))*fade*(1.0-.54*blur);
      g+=dv*(wake*strength/d);
      agitation+=abs(wake)*strength;
    }
  }
  #endif
  if(uSea>.5){
    // 三層不同尺度、不同方向的實際波譜。解析不到的坡度交給粗糙度，遠方不閃爍
    vec2 cr=vec2(-wd.y,wd.x),q=vec2(dot(p,wd),dot(p,cr));
    float force=mix(.42,1.28,clamp(uWind.z,0.,1.))*(.74+.52*gust)*(1.-.3*uRain);
    vec2 s=waveSlope(q/19.-vec2(uTime*.052,0.),.0)*.30;
    s+=waveSlope(q/6.3-vec2(uTime*.13,-uTime*.021),.62)*.30*(1.-smoothstep(.35,1.6,footprint));
    if(uWaterLOD<1.5)s+=waveSlope(q/2.3-vec2(uTime*.27,uTime*.04),-.41)*.28*(1.-smoothstep(.09,.5,footprint));
    s+=waveSlope(q/.83-vec2(uTime*.46,-uTime*.05),.27)*.20*(1.-smoothstep(.03,.17,footprint));
    s*=force;g+=s.x*wd+s.y*cr;
    seaRough=clamp((.055+.12*force)*(.55+.45*smoothstep(.02,.9,footprint)),.05,.26);
  }
  float lakeRough=0.;
  if(uSea<.5){
    // 湖面的風紋：同一張波譜貼圖取三個尺度、三個方向。有的地方被風吹皺、有的地方平靜（ruff），像真的湖一樣一片一片
    #ifdef SPECTRUM
    // 每道波各走各的：風向轉動只改強弱，水面不會整片側滑
    float rr,k=uWave*mix(.52,1.28,smoothstep(.12,.95,ruff))*(1.-.85*dw);vec2 e1=dFdx(p),e2=dFdy(p);
    g+=rippleSlope(p,footprint,abs(e1.x*e2.y-e1.y*e2.x)/max(footprint,1e-5),k,rr);lakeRough=sqrt(rr)*.8;
    #else
    vec2 cr=vec2(-wd.y,wd.x),q=vec2(dot(p,wd),dot(p,cr));
    float a=smoothstep(.45,1.8,footprint),b=smoothstep(.15,.75,footprint),c=smoothstep(.045,.26,footprint);
    vec2 s=waveSlope(q/6.9-vec2(uTime*.080,uTime*.006),.25)*.22*(1.-a)+waveSlope(q/2.3-vec2(uTime*.20,-uTime*.03),-.55)*.27*(1.-b);
    if(uWaterLOD<1.5)s+=waveSlope(q/.79-vec2(uTime*.40,uTime*.07),.9)*.23*(1.-c);
    float k=amp*(.55+.75*uWind.z);g+=(s.x*wd+s.y*cr)*k;
    // 太遠、解析不到的小波不丟掉：變成粗糙度，讓倒影散開、反光變寬
    lakeRough=k*(.065*a+.079*b+.068*c);
    #endif
  }
  if(uDetail>.5){
  if(uRain > 0.01){
    // 雨打在水面：湖上是一圈圈擴散的漣漪；海上有風有浪，雨點只留下密密麻麻的小凹點，漣漪還沒擴散就被浪打散
    float rf = uRain*(1.0 - smoothstep(mix(8.0, 4.0, uSea), mix(30.0, 16.0, uSea), dist))*(1.0 - 0.8*dw)*(1.0 - 0.45*uSea);
    for(int k = 0; k < 2; k++){
      float sc = (k == 0 ? 2.2 : 3.4)*mix(1.0, 5.5, uSea);
      vec2 q = p*sc + float(k)*7.31;
      vec2 ci = floor(q); vec2 cf = fract(q) - 0.5;
      float h = hash21(ci + float(k)*13.1);
      float cycle = uTime*(0.8 + h*0.7) + h*7.0;
      float ph = fract(cycle);
      // Each successive impact lands in a new place within the cell.
      vec2 seed=ci+floor(cycle)*vec2(.71,2.3);
      vec2 o = vec2(hash21(seed + 3.1), hash21(seed + 7.7)) - 0.5;
      vec2 dv = cf - o*0.4; float d = length(dv) + 1e-4;
      float x = d - ph*mix(0.42, 0.22, uSea);
      float edge=1.0-smoothstep(.39,.50,max(abs(cf.x),abs(cf.y)));
      float visible=1.0-smoothstep(.05,.19,sc*footprint);
      g += (dv/d)*sin(x*55.0)*exp(-x*x*700.0)*(1.0 - ph)*rf*.62*edge*visible;
    }
    // 海上下雨：整片海面被雨點打出細密的凹凸（像磨砂），遠處也看得到——海面失去鏡面光澤、變得霧霧的
    if(uSea > 0.5){ float pf = uRain*(1.0 - smoothstep(25.0, 140.0, dist))*0.9;
      vec2 pq = p*9.0 + vec2(uTime*0.7, -uTime*0.5);
      float e = 0.07, n0 = noise2(pq), nx = noise2(pq + vec2(e, 0.0)), nz = noise2(pq + vec2(0.0, e));
      vec2 pq2 = p*23.0 - vec2(uTime*1.3, uTime*0.9);
      float m0 = noise2(pq2), mx = noise2(pq2 + vec2(e, 0.0)), mz = noise2(pq2 + vec2(0.0, e));
      g += (vec2(nx - n0, nz - n0)*0.55 + vec2(mx - m0, mz - m0)*0.45)/e*0.06*pf; }
  }
  }
  // Keep one low-cost layer on mobile even when the larger noise stack is disabled.
  if(uSea>.5 && uWaterLOD>1.5 && footprint<.31){
    vec2 f=vec2(dot(p,wd),dot(p,vec2(-wd.y,wd.x)))*vec2(5.4,2.1);
    vec2 ng=noised(f-vec2(.55,.08)*uTime+waveSample.xz*2.0).yz;
    g+=(ng.x*wd+.45*ng.y*vec2(-wd.y,wd.x))*(.024+.052*uWind.z)*(.7+gust)*(1.0-smoothstep(.05,.31,footprint));
  }
  vec3 N = normalize(vec3(-g.x, 1.0, -g.y));
  // 透過水面看海床：小波紋只輕輕晃動影像，不把海床切成碎邊
  vec2 gl=mix(g,waveSample.xz,.72);vec3 Nl=normalize(vec3(-gl.x,1.0,-gl.y));
  float NdV = max(dot(N, V), 0.0);
  float F = (0.02 + 0.98*pow(1.0 - NdV, 5.0))*(1.0 - 0.3*uRain*uSea);   // 雨中的海面粗糙，鏡面反光變弱，浪坡不會反出一條條亮線
  if(uSea>.5){
    // 粗糙海面的平均菲涅耳：低角度不會變成整片鏡子，遠海才會比天空深
    F=(.02+.98*pow(1.-NdV,5.*exp(-2.69*seaRough)))/(1.+22.7*pow(seaRough,1.5));
    F*=1.-.3*uRain;
  }else F=(.02+.98*pow(1.-NdV,5.*exp(-2.69*lakeRough)))/(1.+22.7*pow(lakeRough,1.5))*(1.-.12*uRain);
  vec3 R = reflect(-V, N); R.y = abs(R.y)*.9+.015+seaRough*uSea*(.35+.9*smoothstep(20.,240.,dist))+lakeRough*.9; R = normalize(R);
  #ifdef SPECTRUM
  // 天空與遠山的倒影取自預先畫好的小圖（ocean.js），不再每個像素重算整片天空；少用七張貼圖，湖面與村子都輕很多
  vec3 refl=skyMap(R,clamp(log2(max(lakeRough*300.,1.)),.4,6.));
  #else
  envSoft=uSea>.5?mix(5.4,6.4,smoothstep(.05,.24,seaRough)):1.2+26.*lakeRough;
  vec3 refl = envRay(vW, R, false, true);
  #endif
  envSoft=0.;
  refl*=openSky;
  refl = mix(refl, vec3(dot(refl, vec3(0.3, 0.59, 0.11))), 0.35*uRain*uSea);   // 雨打花的海面把天空反得糊而灰
  if(uReflOn > 0.5){
    // Reflected hulls meet the displaced surface at the waterline, while
    // distant trees and shores belong to the mean-height reflection plane.
    float hullBand=0.;
    if(uBoat.w>.5 || uSea>.5){
      vec2 localWater=p-uBoat.xy;
      hullBand=1.-smoothstep(mix(3.,5.,uSea),mix(7.,12.,uSea),dot(localWater,localWater));
    }
    vec2 look=V.xz/max(.001,length(V.xz)),side=vec2(look.y,-look.x);
    float low=clamp(V.y,.012,1.),far=mix(46.,150.,uSea);far/=far+dist;                 // 越靠近對岸的水面，倒影越清楚
    vec2 tilt=mix(N.xz,-gl,mix(.35*smoothstep(10.,60.,dist),.78,uSea));   // 大的起伏決定倒影往哪裡偏，細波只負責把它抹開，邊緣才不會變成碎點
    float rise=max(2.*dot(tilt,look),-low*.94)*far,turn=2.*dot(tilt,side)*low*far;
    float spread=((.9*lakeRough+.10*length(N.xz+gl)*smoothstep(10.,60.,dist))*(1.-uSea)+.62*seaRough*uSea)*far;                         // 解析不到的小波：上下散開
    vec4 here=uReflMat*vec4(vW.x,vW.y*hullBand,vW.z,1.),lift=uReflMat*vec4(0.,dist,0.,0.),slide=uReflMat*vec4(side.x*dist,0.,side.y*dist,0.);
    vec4 displaced=here+lift*(rise+spread*.55)+slide*turn;vec2 ruv=displaced.xy/max(displaced.w,.001);
    vec4 blurAt=here+lift*(rise+spread*1.75)+slide*turn;vec2 streak=blurAt.xy/max(blurAt.w,.001)-ruv;
    // 波面把取樣點推出畫面邊緣時沿用最邊上的倒影，否則畫面左右會出現一條鋸齒亮邊
    vec2 over=max(vec2(0.),abs(ruv-.5)-.5);
    float inReflection=(1.-smoothstep(.10,.24,max(over.x,over.y)))*step(.001,displaced.w);
    vec4 rc = texture2D(uRefl, clamp(ruv, 0.002, 0.998));
    { // 沿著拉長的方向取五點
      float st=length(streak);streak*=st>.0?min(1.,.16/st):0.;
      if(st>.0012){
        vec4 sum=rc*.30+.235*(texture2D(uRefl,clamp(ruv+streak*.55,.002,.998))+texture2D(uRefl,clamp(ruv-streak*.45,.002,.998)))+.115*(texture2D(uRefl,clamp(ruv+streak*1.25,.002,.998))+texture2D(uRefl,clamp(ruv-streak*.95,.002,.998)));
        sum.rgb/=max(sum.a,.001)*step(.001,sum.a)+step(sum.a,.001);rc=sum;
      }
    } rc.rgb = pow(max(rc.rgb, vec3(0.0)), vec3(2.2));
    float reflectedObject=clamp(rc.a,0.,1.)*inReflection*(1.-.35*uRain);
    refl = mix(refl,TM(rc.rgb)*.92,reflectedObject);
    // Only strengthen reflected geometry close to an actual hull. Preserve
    // the existing sky Fresnel term in open water and on low graphics.
    F+=(1.-F)*reflectedObject*hullBand*(.105+.13*(1.-NdV));
  }else if(isleK>0.){
    // 低畫質沒有平面倒影：沿反射方向查航行圖，前方是岩壁就反射岩石的暗色，不再整片映出天空
    vec2 rd=normalize(R.xz+1e-4);float hit=0.;
    for(int i=0;i<4;i++){float L=5.+float(i*i)*10.;vec2 mu=((vW.xz+rd*L-uIsle.xy)*uIsle.z+.5);if(mu.x>.002&&mu.x<.998&&mu.y>.002&&mu.y<.998)hit=max(hit,max(smoothstep(.27,.23,texture2D(uIsleTex,vec2(mu.x*.5,mu.y)).r),smoothstep(.96,.80,texture2D(uIsleTex,vec2(mu.x*.5+.5,mu.y)).r))*(1.-smoothstep(.35,1.1,R.y/max(length(R.xz),.05)*L/40.)));}
    refl=mix(refl,TM(mix(uHorizon,uZenith,.5)*vec3(.30,.28,.24)*mix(.35,1.,openSky)),hit*.85*isleK);
  }
  // Broaden the glint as unresolved slopes and rain scatter the reflected light.
  float sd = clamp(dot(R, normalize(uSunDir)), 0.0, 1.0);
  float scatter=clamp(.42*uWind.z+.56*uRain+.28*gust*uWind.z+.32*smoothstep(.02,.42,footprint),0.0,1.0);
  float sharpness=mix(1900.0,180.0,scatter);
  vec3 glint = uLightCol*(pow(sd,sharpness)*(.0035*sharpness)+pow(sd,105.0)*.12)*uSunVis*csh*(1.0-.72*uRain);
  vec3 amb = mix(uHorizon, uZenith, 0.5);
  float ndl = max(uSunDir.y, 0.0);
  vec3 body = uDeep*(amb*0.7 + uLightCol*ndl*uSunVis*0.22*csh)
            + uScatter*(amb*0.25 + uLightCol*0.12*uSunVis)*(0.5 + 0.5*clamp(dot(N, normalize(uSunDir + vec3(0.0, 0.5, 0.0))), 0.0, 1.0));
  #ifdef SEAGRID
  body += uScatter*(amb*0.5 + uLightCol*0.3*uSunVis)*smoothstep(-0.2, 0.8, vH)*0.9;
  #endif
  vec3 bodyD = TM(body);
  // The bed contribution fades to exactly zero at 30 m. Leave a guard band for derivatives.
  if(uSea < .5&&uDetail>.5&&dist<31.){
    vec3 underRay=refract(-V,N,.75);
    float bankDepth=mix(1.15,3.8,smoothstep(2.0,22.0,Rs-rp));
    // A shallow shelf by the dock, not across the entire southern half of the lake.
    bankDepth=mix(bankDepth,min(bankDepth,1.25+.35*noise2(p*.17)),nearDock);
    float waterDepth=bankDepth+.22*noise2(p*.23);
    float travel=waterDepth/max(.22,-underRay.y);
    vec2 bedPoint=p+underRay.xz*travel;
    // 湖底卵石：同一張 512 小圖若只用一種尺寸重複鋪，遠看會排成規則的黑點格子。改成兩種尺寸、轉一個角度的取樣，依雜訊混合打散重複感，越遠越接近平均色
    vec2 bedQ=bedPoint*.68, bedR=mat2(.8,-.6,.6,.8)*bedPoint*.27+vec2(.37,.11);
    vec3 gravel=mix(texture2D(uLakeBed,bedQ).rgb,texture2D(uLakeBed,bedR).rgb,smoothstep(.32,.68,noise2(bedPoint*.19)));
    gravel=mix(gravel,vec3(.40,.38,.31),smoothstep(3.0,12.0,dist)*.65);
    gravel=pow(max(gravel,vec3(.001)),vec3(2.2));
    float silt=noise2(bedPoint*.37)*.62+noise2(bedPoint*1.9)*.38;
    gravel=mix(gravel,vec3(.085,.105,.046),smoothstep(.46,.7,silt)*.55);
    float caustic=0.0;if(uSunVis>0.0)caustic=causF(bedPoint,uTime)*.28+causF(bedPoint*1.73+4.1,uTime*.79)*.12;
    vec3 transmittance=exp(-vec3(.56,.37,.50)*travel);
    vec3 bedLight=gravel*(.38+uLightK*.65+caustic*uSunVis*csh)*(1.0-.65*uRain);
    vec3 transmitted=TM(bedLight*transmittance+body*(1.0-transmittance));
    float clearWater=(1.0-smoothstep(6.0,30.0,dist))*(1.0-.55*uRain)*(1.0-dw);
    bodyD=mix(bodyD,transmitted,clearWater*.92);
  }
  if(uSea > 0.5){
    // Off-shore light is dominated by sky scattering at grazing angles, with
    // a much darker blue-green return from below in the troughs.
    float solar=max(0.,uSunDir.y)*uSunVis*csh;
    float lk=(.14+.86*uLightK)*(.64+.36*solar);
    float exposure=lk*(1.0-.42*uRain);
    float slope=dot(N,normalize(vec3(uSunDir.x,.42,uSunDir.z)));
    float currentBand=noise2(p*.047+wd*uTime*.012);
    float swell=clamp(.48+waveSample.y*.68+.34*(slope-.48)+.32*(currentBand-.5),0.,1.);
    float clarity=.74+.40*swell+.12*gust;
    vec3 offshore=uSeaCol*vec3(.46,.76,.92);
    vec3 deepC=mix(offshore,vec3(.009,.080,.115),uReef)*exposure*clarity;
    deepC+=vec3(.006,.036,.040)*swell*swell*solar;
    { // 逆光時光線穿過浪尖：翠綠色透光
      float back=pow(max(0.,dot(-V,normalize(vec3(uSunDir.x,.12,uSunDir.z)))),3.);
      float thin=smoothstep(.02,.55,waveSample.y+dot(N.xz,-V.xz)*1.1);
      deepC+=vec3(.012,.155,.125)*thin*(.16+1.1*back)*uSunVis*uLightK*mix(1.,.55,uReef);
    }
    float grey=dot(deepC,vec3(.26,.59,.15));
    deepC=mix(deepC,grey*vec3(.83,.96,1.10),clamp(.5*uRain+.3*(1.-uSunVis),0.,.85));
    bodyD=deepC;
    if(uReef>.01 && dist<125.0){
      // A coarse bathymetry lookup locates channels in world space, even on
      // mobile. A second refracted ray resolves sand, weed and coral rubble.
      vec3 ray=refract(-V,Nl,.75);
      float invCos=1.0/max(-ray.y,.35);
      vec2 probe=p+ray.xz*4.8*invCos;
      float shelf=.67*noise2(probe*.072+7.3)+.33*noise2(probe*.23+vec2(1.7,-.8));
      float bank=.62*noise2(probe*.31)+.38*noise2(probe*.97+3.1);
      float coral=smoothstep(.46,.69,bank);
      float depth=mix(2.35,9.6,smoothstep(.30,.76,shelf))-.94*coral;
      float path=depth*invCos;
      vec2 bedPoint=p+ray.xz*path;
      float grass=smoothstep(.33,.60,bank)*(1.0-coral);
      vec3 bed=mix(vec3(.68,.63,.49),vec3(.17,.19,.091),grass);
      bed=mix(bed,vec3(.084,.073,.058),coral);
      float ripple=0.0;
      if(uDetail>.5 && dist<36.0){
        vec3 rubble=texture2D(uLakeBed,bedPoint*.38).rgb;
        vec3 coarse=texture2D(uLakeBed,mat2(.21,-.14,.14,.21)*bedPoint).rgb;
        float grain=dot(mix(rubble,coarse,currentBand),vec3(.33,.38,.29));
        bed*=mix(1.,clamp(.06+2.13*grain,.50,1.44),1.-smoothstep(12.,36.,dist));
        // Caustics are focused incident light, attenuated on both paths.
        vec2 focus=bedPoint+depth*uSunDir.xz*.69;
        float caustic=causF(focus*.82,uTime)+.54*causF(focus*1.6+9.,uTime*1.12);
        ripple=(caustic-.12)*solar*(1.-smoothstep(.04,.21,footprint))*(1.-smoothstep(12.,36.,dist));
      }
      vec3 transmittance=exp(-vec3(.47,.139,.127)*(path+depth*.70));
      vec3 floorLight=bed*exposure*(.45+.47*solar+.73*ripple);
      vec3 scatter=mix(vec3(.012,.191,.179),deepC/max(exposure,.02),smoothstep(2.8,10.,depth))*exposure;
      vec3 shallow=transmittance*floorLight+(1.-transmittance)*scatter;
      bodyD=mix(deepC,shallow,uReef*(1.0-smoothstep(28.,125.,dist)));
    }
    #ifdef SEAGRID
    bodyD += vec3(0.04, 0.24, 0.26)*smoothstep(-0.1, 0.9, vH)*uLightK*(0.4 + 0.6*clamp(dot(N, normalize(vec3(uSunDir.x, 0.25, uSunDir.z))), 0.0, 1.0));
    // 浪頭白沫：風越大、浪越高越多；碎成一塊一塊、隨時間消散
    { float wcN = noise2(vW.xz*0.35 + vec2(uTime*0.05, uTime*0.03))*0.6 + noise2(vW.xz*1.3 - uTime*0.08)*0.4;
      float wc = smoothstep(.26,.64,vH+wcN*.12)*clamp((uWind.z-.28)*1.35,0.0,1.0)*(1.0 - smoothstep(60.0, 260.0, dist));
      wc *= smoothstep(0.45, 0.8, noise2(vW.xz*0.06 + vec2(uTime*0.02, 0.0)))*smoothstep(0.3, 0.7, noise2(vW.xz*1.7 + vec2(uTime*.15,-uTime*.11)));   // 白沫零星成塊，不會沿著浪的等高線連成一條條白線
      float lace=texture2D(uWaveTex,p*.17+waveSample.xz*.06).b;
      wc=smoothstep(1.02-wc,1.32-wc,lace*1.1)*step(.02,wc);
      bodyD = mix(bodyD, vec3(0.86, 0.90, 0.92)*(0.35 + 0.65*uLightK), wc*0.8);F*=1.-wc*.8; }
    #endif
    refl*=mix(vec3(.80,.92,1.),vec3(1.),1.-uPhotoPhase.y);
    // Unresolved facets broaden the sky return across wind-ruffled crests.
    F=clamp(F+.02*gust*swell,0.,.98);
    bodyD *= mix(1.0, 0.1, uNight);
  }
  if(isleK>.001){
    float solarI=max(0.,uSunDir.y)*uSunVis*csh;
    vec3 ray=refract(-V,Nl,.75);float invC=1./max(-ray.y,.38);
    float dep=min(isleDepth,max(.05,shore*1.15+.12))+.18*waveSample.y;dep=max(dep,.03);
    vec2 bp=p+ray.xz*dep*invC;
    // 海床：大片沙地與成塊的礁石、海草，近處才看得到沙紋和碎石；越深越柔和
    float seaBedA=noise2(bp*.052+3.1),seaBedB=noise2(bp*.17-1.7),patchy=smoothstep(.50,.68,seaBedA*.62+seaBedB*.38);
    float soft=exp(-dep*.30);vec3 bed=uIsleBed.rgb*(.84+.30*seaBedB);bed=mix(bed,bed*vec3(.30,.36,.30),patchy*.85);
    if(soft>.12&&dist<45.){float grit=dot(texture2D(uLakeBed,bp*.33).rgb,vec3(.33,.38,.29)),rip=sin(dot(bp,vec2(4.1,1.7))+3.2*noise2(bp*.6)+1.3*noise2(bp*1.7));
      bed*=mix(1.,clamp(.45+1.25*grit,.5,1.35),soft*(1.-smoothstep(20.,45.,dist)));bed*=1.+.10*rip*soft*(1.-patchy)*(1.-smoothstep(12.,30.,dist));}
    float caus=(causF(bp*.62,uTime)+.6*causF(bp*1.31+7.,uTime*1.15))*solarI*exp(-dep*.22)*smoothstep(.0,1.2,dep)*.8;
    vec3 trans=exp(-mix(vec3(.46,.27,.36),vec3(.42,.115,.085),uSea)*uIsleBed.w*(dep*invC+dep*.6));
    float lit=(.10+.90*uLightK)*openSky*mix(1.,.34,uNight);
    vec3 inscat=uSea>.5?mix(vec3(.008,.098,.112),uSeaCol*vec3(.5,.72,.95),smoothstep(1.5,12.,dep)):mix(vec3(.022,.046,.030),vec3(.010,.024,.019),smoothstep(1.,7.,dep));
    vec3 shallow=TM(bed*trans*lit*(.42+.6*solarI+mix(.6,1.5,uSea)*caus))+inscat*(1.-trans)*lit*(.6+.4*solarI);
    // 船燈照進水裡
    vec3 toL=uLamp.xyz-vec3(p.x,0.,p.y);float ld=dot(toL,toL);
    shallow+=(bed*trans*trans+inscat*.30*(1.-trans))*vec3(1.,.74,.46)*uLamp.w*(.62/(1.+ld*.055));
    bodyD=mix(bodyD*mix(1.,openSky,isleK),shallow,isleK*smoothstep(21.,13.,dep));
    if(isleGlow>.004){
      // 光從水下洞口折射進來：水越深越藍、浪坡朝向鏡頭的那面透出更多光；洞頂的暗影仍然倒映在水面上
      float shimmer=.62+.34*causF(bp*.5,uTime*.8)+.30*noise2(p*.23+uTime*.05);
      float up=.25+.75*pow(max(0.,V.y),.55),lean=clamp(1.+2.6*dot(N.xz,V.xz),.45,1.7);
      vec3 deepBlue=mix(uIsleGlow,uIsleGlow*vec3(.4,.62,1.),smoothstep(1.5,9.,dep));
      bodyD+=deepBlue*pow(isleGlow,2.1)*shimmer*up*lean*.98;F*=1.-.22*isleGlow;
    }
  }
  if(uSea<.5 && uCoveUV.z>0.){
    vec2 q=(p+uCoveUV.xy)*uCoveUV.zw;
    vec3 shore=texture2D(uCoveField,q).rgb;
    if(shore.g>.01){
      float depth=max(0.,vW.y-(shore.r-.5)*2.5);
      float clay=shore.b*.65+.35*noise2(p*2.2+waveSample.xz);
      vec3 sand=mix(vec3(.034,.023,.012),vec3(.139,.107,.056),clay);
      float light=.32*uLightK+.68*uSunVis*csh*ndl;
      float wash=(1.-smoothstep(.01,.75,depth))*smoothstep(.06,.76,shore.g);
      bodyD=mix(bodyD,sand*light,clamp(wash*.86,0.,1.));
      bodyD*=1.-shore.g*(.19+.14*clay);
    }
  }
  if(uSubmergedOn>.5){
    // Resolve the cross-wave and down-wave slopes relative to the viewer.
    vec2 look=V.xz/max(.001,length(V.xz));
    vec2 bend=vec2(dot(N.xz,vec2(look.y,-look.x)),dot(N.xz,look));
    vec2 subUV=gl_FragCoord.xy/uSubmergedSize+bend*vec2(uSubmergedSize.y/uSubmergedSize.x,1.0)*.014;
    vec4 subColor=texture2D(uSubmerged,clamp(subUV,vec2(.001),vec2(.999))); subColor.rgb=pow(max(subColor.rgb,vec3(0.0)),vec3(2.2));
    if(subColor.a>.001){ // 清澈的淺水裡，魚隔著一層水：帶上水色、邊緣柔和
      vec3 seen=TM(subColor.rgb/max(subColor.a,.001));bodyD=mix(bodyD,mix(seen,bodyD*.55+seen*.35,.24*isleK),subColor.a*(1.0-dw)*mix(1.,.86,isleK)); }
  }
  float surfaceRough=clamp(.12+.3*uWind.z+.2*uRain,.12,.65);
  F*=1.0-surfaceRough*.42;
  float slopeLight=clamp(.8+.32*dot(N,normalize(vec3(uSunDir.x,.7,uSunDir.z))),.52,1.15);
  vec3 body_=bodyD*slopeLight,col=mix(body_,refl,F);
  // 天空的反射本來就比水色亮很多。在顯示色彩裡直接混合會把它壓沒，波紋就看不見、水面像一塊布；改在線性光裡混合
  if(uSea>.5||isleK>0.){vec3 lin=sqrt(mix(body_*body_,refl*refl,F));col=mix(col,lin,max(uSea,isleK));}
  col+=max(vec3(0.0),vec3(1.0)-col)*TM(glint*(.15+.85*F));
  float crestLight=smoothstep(.04,.2,length(waveSample.xz))*(.02+.045*uWind.z);
  col+=TM(mix(uHorizon,vec3(.32,.48,.5),.6)*crestLight)*(1.0-F*.7)*mix(1.,openSky,isleK);
  if(uMoonK > 0.01){ float md = max(dot(R, uMoonDir), 0.0);
    col += vec3(0.78, 0.84, 1.0)*(pow(md, 700.0)*.66 + pow(md, 40.0)*0.022)*uMoonK*(0.3 + 0.7*F); }
  // 通關後的滿月銀光和湖水共用浪面、深度與船艙遮罩。遠處濾掉細小亮點。
  // 堤防到碼頭的波前跟著水面法線與深度起伏，不另外畫會穿過角色的水面。
  if(uStoryFlow.y+uStoryFlow.z+uStoryFlow.w>.001){
    vec2 axis=normalize(vec2(-12.,93.)),local=p-vec2(12.,-99.);
    float run=dot(axis,local),crossing=dot(vec2(-axis.y,axis.x),local);
    float churn=noise2(p*.72-axis*uTime*.57);
    float foam=noise2(p*2.35-N.xz*6.-axis*uTime*1.4);
    float head=run-uStoryFlow.x+2.*churn+foam;
    float bank=1.-smoothstep(1.1,5.6+max(0.,run)*.034+churn*2.,abs(crossing));
    float surge=uStoryFlow.y*bank*smoothstep(-2.,1.,run)*(1.-smoothstep(-.8,.85,head));
    float eddy=smoothstep(.37,.91,foam*.58+churn*.42);
    float front=exp(-.68*abs(head+.6));
    float spill=uStoryFlow.z*(1.-smoothstep(18.,44.,length(p-vec2(-8.,-28.))));
    float facet=smoothstep(.018,.096,length(N.xz))*(1.-smoothstep(.12,.55,footprint));
    float track=pow(max(0.,dot(R,uReelSun)),43.)*uStoryFlow.w;
    col+=vec3(.46,.75,.97)*(surge*(.024+eddy*(.19+.39*front)+.09*front)
         +spill*(.008+eddy*(.046+facet*.1))+track*(.03+.33*facet));
  }
  if(uMoonTide>.001 && uSea<.5){
    float reach=1.0-smoothstep(22.0,43.0,length(p-vec2(-8.,-28.)));
    float patchLight=noise2(p*.76-wd*uTime*.09);
    float facet=smoothstep(.018,.115,length(N.xz))*(1.0-smoothstep(.04,.25,footprint));
    float silver=smoothstep(.50,.92,patchLight)*facet;
    float path=smoothstep(.62,.995,dot(R,uMoonDir))*uMoonK;
    col+=vec3(.50,.72,1.)*uMoonTide*reach*(.006+.041*silver+.022*path);
  }
  if(uBio > 0.01 && uSea<.5){ float bn = noise2(p*4.2 + vec2(uTime*0.23, -uTime*0.19))*noise2(p*1.1 - uTime*0.05);
    float bs = smoothstep(0.55, 0.8, bn)*(0.5 + 0.5*sin(uTime*3.1 + p.x*5.7 + p.y*3.3));
    float disturbed=min(1.0,agitation*5.0)*(.55+.65*bn);
    col += vec3(0.05, 0.42, 0.8)*(bs*.45+disturbed)*uBio*(1.0 - smoothstep(4.0, 50.0, dist)); }
  float foamS=0.0;
  if(isleK>.001 && shore<9.){
    // 一波波湧上岸又退下的浪花；洞穴裡風平浪靜，只留一圈水線
    float sheltered=smoothstep(.15,.75,openSky);
    float puls=noise2(p*.045+3.)*6.28;
    float run=(.5+.5*sin(uTime*.62+puls))*(1.2+1.9*uWind.z)*sheltered;
    float lace=texture2D(uWaveTex,p*.115+vec2(uTime*.006,-uTime*.004)).b;
    float lace2=texture2D(uWaveTex,p*.33-vec2(uTime*.011,uTime*.008)).b;
    float edge=exp(-pow(max(0.,abs(shore-run*.55)-.15)*mix(3.2,1.25,sheltered),1.4));
    float trail=smoothstep(4.6+2.4*uWind.z,.2,shore)*(.28+.42*uWind.z)*sheltered;
    float cover=clamp(edge*mix(.35,.95,sheltered)+trail,0.,1.);
    float f=smoothstep(1.02-cover,1.42-cover,lace*.86+lace2*.54)*step(.01,cover)*isleK;
    foamS=max(foamS,f*mix(.35,1.35,sheltered)*mix(.25,1.,openSky));
  }
  if(uSea<.5&&nearShore>.01&&isleK<.02){
    float shelf=Rs-rp+waveSample.y*6.0;
    float lace=noise2(p*1.7-wd*uTime*.11);
    float wash=1.0-smoothstep(.05,1.12+1.4*uWind.z,abs(shelf-.36+lace*.6));
    foamS=wash*smoothstep(.22,.77,lace)*(.32+.68*uWind.z);
  }
  float cap = smoothstep(0.16, 0.3, length(g))*clamp((uWind.z - 0.45)*2.2, 0.0, 1.0)*(0.5 + 0.5*noise2(p*2.0 - uCloudOff*30.0));
  #ifdef SEAGRID
  cap += smoothstep(0.55, 0.95, vH)*clamp(uWind.z*1.5 - 0.2, 0.0, 1.0)*(0.4 + 0.6*noise2(p*1.7 - uCloudOff*25.0));
  #endif
  float froth=smoothstep(.105,.38,agitation);
  float foam=clamp(foamS*.55+cap*.8+froth*.42,0.0,.9)*(1.0-dw);
  { float fk=mix(1.,openSky,isleK);col = mix(col, TM((amb*0.9 + uLightCol*ndl*0.5*csh)*mix(0.55,.95,isleK))*fk, foam); }
  if(uGlowTide>.004){
    // 藍眼淚：夜光藻受到擾動才發光——浪尖、岸邊、船尾
    float bn=noise2(p*1.9+vec2(uTime*.21,-uTime*.17))*noise2(p*.31-uTime*.04);
    float crest=smoothstep(.10,.55,vec2(dot(g,wd),0.).x+waveSample.y*.8);
    float disturbed=min(1.,agitation*6.)+smoothstep(2.6,.1,abs(shore-.6))*.8*isleK+crest*.45;
    float spark=smoothstep(.62,.9,noise2(p*13.+uTime*.6))*.5;
    col+=vec3(.03,.42,1.0)*(disturbed*(.35+1.1*bn)+spark*disturbed+smoothstep(.34,.6,bn)*.10)*uGlowTide*(1.-smoothstep(30.,170.,dist)); }
  float mist = uMist*mix(.4,.17,uDay*(1.-uRain)*smoothstep(.1,.5,uSunDir.y))*smoothstep(12.0, 90.0, dist);
  #ifdef SPECTRUM
  vec3 fogC=skyMap(normalize(vec3(-V.x,.030,-V.z)),5.2);
  #else
  vec3 fogC = uPhoto > 0.5 ? photoHaze(vec3(-V.x, 0.015, -V.z)) : fogColor(-V);
  #endif
  // The unresolved part scatters the horizon radiance, leaving the near
  // reflection and local ripple contrast intact.
  col = mix(col,fogC,unresolved*F*.34*mix(1.,openSky,isleK));
  col = mix(col, fogC, clamp((fogF(dist)*0.9 + mist)*(1.0 - 0.6*uSea)*mix(1.,openSky,isleK), 0.0, 0.95));
  if(uReel.x>.5){
    // Only facets reflecting the low lunar/solar disc sparkle. Fade subpixel facets with distance.
    float day=uReel.y;
    vec3 radiance=mix(vec3(.38,.65,.98),vec3(1.,.546,.208),day);
    float spec=clamp(dot(R,uReelSun),0.,1.);
    float path=dot(normalize(R.xz+vec2(.00001)),normalize(uReelSun.xz));
    float longGlint=pow(max(0.,path),112.)*(1.-smoothstep(.11,.82,R.y));
    float crest=noise2(p*6.+N.xz*13.-uTime*.5);
    float broken=smoothstep(.28,.87,crest)*longGlint;
    float farK=smoothstep(8.,115.,dist);
    vec3 lake=mix(vec3(.007,.046,.065),vec3(.066,.135,.142),day);
    vec3 farTint=mix(vec3(.044,.089,.14),vec3(.21,.169,.157),day);
    float lit=.62+.38*smoothstep(.15,.93,dot(N,V));
    col=mix(col,mix(lake*lit,farTint,farK),mix(.19,.6,farK));
    col+=radiance*(pow(spec,1220.)*1.17+pow(spec,74.)*.103+broken*(.29+day*.3)+longGlint*.07)*(1.-uReel.z*.88);
    col+=vec3(.23,.38,.61)*uReel.w*(.33+.87*F);
  }
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <encodings_fragment>
}
`;
SH.ptsVS = `
attribute float aLife;
attribute float aSize;
uniform float uScale;
varying float vA;
void main(){ vec4 mv = modelViewMatrix*vec4(position, 1.0); gl_PointSize = max(1.0, aSize*uScale/max(-mv.z, 0.05)); gl_Position = projectionMatrix*mv; vA = aLife; }
`;
SH.ptsFS = `
uniform vec3 uCol;
varying float vA;
void main(){
  if(vA <= 0.0) discard;
  vec2 c = gl_PointCoord - 0.5; float d = length(c);
  float a = (1.0 - smoothstep(0.15, 0.5, d))*sqrt(vA)*0.85;
  if(a < 0.01) discard;
  gl_FragColor = vec4(uCol, a);
}
`;

function createWorld(opts){
'use strict';
const T = THREE, EYE_Y = 2.4, DEG = Math.PI/180;
const clamp=(x,a,b)=>x<a?a:x>b?b:x, lerp=(a,b,t)=>a+(b-a)*t;
const sstep=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
let seaMode=false;
function shoreR(az){ return seaMode?2100:shoreR0(az); }   /* 外海活動半徑：秘境海域擴大到 2.1 公里 */
const LAKE_SCALE=2.8;   /* 湖的半徑倍率：原本以碼頭為圓心只有約 54 公尺，四周很快就碰到岸。著色器裡的 shoreR 要用同一個數字 */
function shoreR0(az){ const d=(az-0.12)/0.30; return LAKE_SCALE*(54+9*Math.sin(az*2.3+1.1)+6*Math.sin(az*5.1+0.3)+3*Math.sin(az*11.7+2.0)+45*Math.exp(-d*d)); }

const renderer = new T.WebGLRenderer({canvas:opts.canvas, antialias:!window.__resourcePolicy?.mobile, powerPreference:'high-performance'});
installCaptureExposure(T);
renderer.outputEncoding = T.sRGBEncoding;
renderer.toneMapping = T.ACESFilmicToneMapping;

const scene = new T.Scene();
const camera = new T.PerspectiveCamera(70, 1, 0.04, 2500);
const player = new T.Group(); player.position.set(0, EYE_Y, 0); scene.add(player);
const head = new T.Group(); head.rotation.x = -0.16; player.add(head); head.add(camera);

const V = () => new T.Vector3();
const U = { uFill:{value:new T.Vector3()},uTime:{value:0}, uSunDir:{value:new T.Vector3(0,1,0)}, uLightCol:{value:V()}, uSunDisk:{value:new T.Vector3(0,1,0)},
  uSunCol:{value:V()}, uMoonDir:{value:new T.Vector3(0,1,0)}, uMoonCol:{value:V()}, uZenith:{value:V()}, uHorizon:{value:V()},
  uGlow:{value:V()}, uFogCol:{value:V()}, uFogDen:{value:0.01}, uMist:{value:0.5}, uDay:{value:1}, uCloud:{value:0.45}, uCloudPlate:{value:null},uCloudReady:{value:0},uOvcA:{value:null}, uOvcB:{value:null}, uOvcK:{value:0}, uSunVis:{value:1}, uEye:{value:new T.Vector3(0,2.4,0)}, uRain:{value:0},uDetail:{value:1},uWaterLOD:{value:0},uBoat:{value:new T.Vector4(0,0,0,0)}, uWind:{value:new T.Vector3(1,0,.15)}, uCloudOff:{value:new T.Vector2()}, uCShadow:{value:0}, uBandA:{value:null}, uBandB:{value:null}, uHzA:{value:null}, uHzB:{value:null}, uFullA:{value:null}, uFullB:{value:null}, uCoveField:{value:null}, uCoveUV:{value:new T.Vector4()}, uPMix:{value:0}, uPhoto:{value:0}, uYaw:{value:.25}, uExpo:{value:1}, uSea:{value:0}, uSeaCol:{value:new T.Vector3(.012,.075,.13)}, uReef:{value:0}, uNight:{value:0}, uNightDeep:{value:.1}, uLakeRelief:{value:null}, uHasRelief:{value:0}, uPhotoDayDir:{value:V()}, uPhotoPhase:{value:V()}, uPanoOffset:{value:V()}, uMoonK:{value:0}, uBio:{value:0}, uMoonTide:{value:0},uReel:{value:new T.Vector4(0,0,0,0)},uReelSun:{value:V()},uReelMoon:{value:null},uStoryFlow:{value:new T.Vector4(0,0,0,0)}, uLightK:{value:1} };

// 天空球（含樹林遠景）
const skyMat = new T.ShaderMaterial({uniforms:U, vertexShader:SH.skyVS, fragmentShader:SH.common+SH.skyFS, side:T.BackSide, depthWrite:false, depthTest:false});
const sky = new T.Mesh(new T.SphereGeometry(900, 48, 24), skyMat);
sky.renderOrder = -10; sky.frustumCulled = false; sky.position.set(0, EYE_Y, 0); scene.add(sky);

function flatTex(r,g,b){const t=new T.DataTexture(new Uint8Array([r,g,b,255]),1,1,T.RGBAFormat);t.needsUpdate=true;return t;}
// 水面：形狀貼合岸線的圓盤
const rip = []; for(let i=0;i<12;i++) rip.push(new T.Vector4(0,0,0,0));
/* 水底：石頭貼圖＋光網合成一張（光網放透明度），不多佔貼圖 */
let causticIm=null;const beds=[];
function bedTexture(file,aniso){const N=512,d=new Uint8Array(N*N*4).fill(120),t=new T.DataTexture(d,N,N,T.RGBAFormat);for(let i=3;i<d.length;i+=4)d[i]=0;
  t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=Math.min(aniso,renderer.capabilities.getMaxAnisotropy());t.needsUpdate=true;
  const px=im=>{const cv=document.createElement('canvas');cv.width=cv.height=N;const g=cv.getContext('2d',{willReadFrequently:true});g.drawImage(im,0,0,N,N);return g.getImageData(0,0,N,N).data;};
  const b={light(im){const q=px(im);for(let i=0;i<q.length;i+=4)d[i+3]=q[i];t.needsUpdate=true;}};beds.push(b);if(causticIm)b.light(causticIm);
  new T.ImageLoader().load(file,im=>{const q=px(im);for(let i=0;i<q.length;i+=4){d[i]=q[i];d[i+1]=q[i+1];d[i+2]=q[i+2];}t.needsUpdate=true;});return t;}
new T.ImageLoader().load('models/wonders/tex/caustic.webp',im=>{causticIm=im;beds.forEach(b=>b.light(im));});
const bedTex=bedTexture('models/home/clean_pebbles_Diffuse.jpg',8);
let reefBedTex=null;
const WU = Object.assign({}, U, {uLakeBed:{value:bedTex}, uRip:{value:rip}, uRipCount:{value:0}, uDeep:{value:new T.Vector3(.013,.018,.011)}, uScatter:{value:new T.Vector3(.030,.044,.026)}, uWave:{value:1.0},
  uWaveTex:{value:flatTex(128,128,0)},uIsleTex:{value:flatTex(255,255,255)},uIsle:{value:new T.Vector4(0,0,0,0)},uIsleGlow:{value:V()},uIsleBed:{value:new T.Vector4(.6,.55,.42,1)},uLamp:{value:new T.Vector4(0,0,0,0)},uGlowTide:{value:0} });
let waterRelief=false;
/* 水面用到三十多次雜訊，每次現算要六十幾個運算。改成查表：把 512×512 的亂數放進波浪貼圖沒用到的透明度通道，不多佔一張貼圖。
   圖還沒下載到以前，先用只有亂數的同尺寸貼圖頂著 */
const waveData=(()=>{const N=512,d=new Uint8Array(N*N*4);let s=20261225;for(let i=0;i<N*N;i++){s=(Math.imul(s,1103515245)+12345)>>>0;d[i*4]=d[i*4+1]=128;d[i*4+3]=s>>>16&255;}return d;})();
function waveTexture(im){const N=512,d=waveData;if(im){const cv=document.createElement('canvas');cv.width=cv.height=N;const g=cv.getContext('2d',{willReadFrequently:true});g.drawImage(im,0,0,N,N);const q=g.getImageData(0,0,N,N).data;
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){const i=(y*N+x)*4,j=((N-1-y)*N+x)*4;d[i]=q[j];d[i+1]=q[j+1];d[i+2]=q[j+2];}}
  const t=new T.DataTexture(d,N,N,T.RGBAFormat);t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());t.needsUpdate=true;return t;}
WU.uWaveTex.value=waveTexture();
/* 細浪與外海水面（ocean.js）：每格一張真的波譜，湖和海共用；外海另有自己的著色器 */
const ocean=renderer.capabilities.isWebGL2?createOcean({T,renderer,U,WU,common:SH.common}):null;
new T.ImageLoader().load('models/wonders/tex/water.webp',im=>{const old=WU.uWaveTex.value;WU.uWaveTex.value=waveTexture(im);old.dispose();waterRelief=true;});
const NOISE2=/float noise2\(vec2 p\)\{[^}]*\}/;
const waterFS=renderer.capabilities.isWebGL2?SH.common.replace(NOISE2,`uniform sampler2D uWaveTex;
float noise2(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return textureLod(uWaveTex,(i+f+.5)*.001953125,0.).a;}`)+SH.waterFS.replace(/uniform sampler2D uWaveTex;[^\n]*\n/,'').replace('vec2 waveSlope(','#define SPECTRUM\n'+RIPPLE_GLSL+SKYMAP_GLSL+'\nvec2 waveSlope('):SH.common+SH.waterFS;
const waterMat = new T.ShaderMaterial({uniforms:WU, vertexShader:SH.waterVS, fragmentShader:waterFS, extensions:{derivatives:true}, depthWrite:false});
// The near grid owns everything inside 139 m. Leave a narrow overlap
// for the exact radial test instead of rasterising two full water surfaces.
const SEG = 256, wpos = [], widx = [];
for(let i=0;i<=SEG;i++){
  const az=-Math.PI+2*Math.PI*i/SEG, x=Math.sin(az), z=-Math.cos(az);
  wpos.push(x*138.75,0,z*138.75,x*1500,0,z*1500);
  if(i<SEG){const a=2*i;widx.push(a,a+2,a+1,a+1,a+2,a+3);}
}
const wgeo = new T.BufferGeometry(); wgeo.setAttribute('position', new T.Float32BufferAttribute(wpos,3)); wgeo.setIndex(widx);
const water = new T.Mesh(wgeo, waterMat); water.frustumCulled = false; scene.add(water);
const seaMat = new T.ShaderMaterial({uniforms:WU, vertexShader:SH.seaVS, fragmentShader:waterFS, defines:{SEAGRID:1}, extensions:{derivatives:true}, depthWrite:false});
const seaGrid = new T.Mesh(makeWaterGrid(T), seaMat); seaGrid.visible=true; seaGrid.frustumCulled=false; scene.add(seaGrid);

// 光源
const sunLight = new T.DirectionalLight(0xffffff, 0.9); scene.add(sunLight); scene.add(sunLight.target);
renderer.shadowMap.type=T.PCFSoftShadowMap;sunLight.castShadow=true;sunLight.shadow.bias=-.00018;sunLight.shadow.normalBias=.012;sunLight.shadow.radius=2;
Object.assign(sunLight.shadow.camera,{left:-24,right:24,top:24,bottom:-24,near:.2,far:130});sunLight.shadow.camera.updateProjectionMatrix();
function setShadows(q){
  const enabled=q!=='off';
  renderer.shadowMap.enabled=enabled;
  const size=q==='ultra'?Math.min(window.__resourcePolicy?.mobile?2048:4096,renderer.capabilities.maxTextureSize):q==='high'?2048:q==='auto'||q==='mid'?1024:512;
  if(!enabled||sunLight.shadow.mapSize.x!==size){
    if(sunLight.shadow.map){sunLight.shadow.map.dispose();sunLight.shadow.map=null;}
    sunLight.shadow.mapSize.set(size,size);
  }
}
const hemi = new T.HemisphereLight(0xffffff, 0x223322, 0.55); scene.add(hemi);

const materialQuality=createMaterialQuality();let materialScanTimes=new WeakMap();
function setEffects(level,tier){
  const budget=materialQuality.set(level,tier),key=[tier,budget.environment,budget.cullStatic].join(':');
  U.uWaterLOD.value=level<2?2:tier==='high'?0:tier==='mid'?1:2;
  U.uDetail.value=budget.waterDetail?1:0;
  materialQuality.tier=tier;
  if(materialQuality.key!==key){
    materialQuality.key=key;materialScanTimes=new WeakMap();
    prepareScene(scene);if(window.__HOME_SCENE)prepareScene(window.__HOME_SCENE);
  }
}
function prepareScene(root){const now=performance.now();if(now<(materialScanTimes.get(root)||0))return;materialScanTimes.set(root,now+1000);materialQuality.apply(root);}
function qualityTextures(root){materialQuality.apply(root);const max=Math.min(renderer.capabilities.getMaxAnisotropy(),window.__resourcePolicy?.anisotropy||16);root.traverse(m=>{if(!m.isMesh)return;for(const mat of(Array.isArray(m.material)?m.material:[m.material]))if(mat)for(const key of['map','normalMap','roughnessMap','metalnessMap','bumpMap','emissiveMap'])tuneTextureSampling(T,mat[key],max,!!(mat.userData&&mat.userData.packedAtlas));});}
let waterDetail='mid';function setWaterDetail(q){if(q===waterDetail)return;let [rings,segments]=waterDetailSettings(q);if(rings*segments>65535&&!renderer.capabilities.isWebGL2&&!renderer.extensions.get('OES_element_index_uint'))[rings,segments]=waterDetailSettings('high');const old=seaGrid.geometry;seaGrid.geometry=makeWaterGrid(T,150,rings,segments);old.dispose();waterDetail=q;}

// 環境光照貼圖（由同一套天空/樹林產生）
const envScene = new T.Scene();Object.assign(U,{uRadianceA:{value:null},uRadianceB:{value:null},uRadianceReady:{value:0}});
envScene.add(new T.Mesh(new T.SphereGeometry(40,32,16), new T.ShaderMaterial({uniforms:U, vertexShader:SH.skyVS, fragmentShader:photoProbeFragment(SH), side:T.BackSide, depthWrite:false, depthTest:false})));
let envRT = null, envHour = -99;
const envJobs=createProgressiveEnvironment(T,renderer,envScene,rt=>{const old=envRT;envRT=rt;scene.environment=rt.texture;if(old)old.dispose();});
function regenEnv(){envJobs.request();}

const lin = hex => { const c = new T.Color(hex).convertSRGBToLinear(); return new T.Vector3(c.r,c.g,c.b); };
const KEYS = [
 {h:0,    zen:'#03060d',hor:'#0e1622',glow:'#18243a',sun:'#ffb070',si:0,  fog:'#0b121a',fd:0.0072, mist:0.33,day:0,  exp:1.3, cl:.35},
 {h:4.8,  zen:'#060b17',hor:'#1a2230',glow:'#2a3248',sun:'#ff9a60',si:0,  fog:'#151d27',fd:0.0072, mist:0.42, day:.03,exp:1.3, cl:.35},
 {h:6.0,  zen:'#2c4064',hor:'#c89a86',glow:'#ffa868',sun:'#ffaa70',si:1.4,fog:'#6e6a5e',fd:0.0084, mist:0.60,day:.45,exp:1.05,cl:.4},
 {h:7.6,  zen:'#45699a',hor:'#b2bcac',glow:'#ffd6a0',sun:'#ffdcb4',si:2.6,fog:'#7d8a76',fd:0.0066, mist:0.48, day:.85,exp:.95, cl:.45},
 {h:11.5, zen:'#3a69a6',hor:'#b4c4c8',glow:'#fff2dc',sun:'#fff3e4',si:3.1,fog:'#86968a',fd:0.0042, mist:0.18, day:1,  exp:.9,  cl:.5},
 {h:15.5, zen:'#3f6aa2',hor:'#bcc6c0',glow:'#ffe8c8',sun:'#ffeedc',si:3.0,fog:'#8a9482',fd:0.0045,mist:0.18, day:1,  exp:.9,  cl:.5},
 {h:17.6, zen:'#3a5788',hor:'#e6bc8c',glow:'#ffb060',sun:'#ffc48a',si:2.6,fog:'#9a8a6e',fd:0.0057,mist:0.27,day:.9, exp:.95, cl:.45},
 {h:18.5, zen:'#2a3c68',hor:'#e8925a',glow:'#ff7830',sun:'#ff9450',si:1.6,fog:'#8e6c54',fd:0.0066, mist:0.36, day:.55,exp:1.05,cl:.45},
 {h:19.3, zen:'#121a34',hor:'#5a4250',glow:'#7a3a32',sun:'#ff7040',si:.3, fog:'#2e2836',fd:0.0072, mist:0.36, day:.18,exp:1.2, cl:.4},
 {h:20.6, zen:'#04080f',hor:'#111a26',glow:'#1c283e',sun:'#ff7040',si:0,  fog:'#0d141c',fd:0.0072, mist:0.33,day:.02,exp:1.3, cl:.35},
 {h:24,   zen:'#03060d',hor:'#0e1622',glow:'#18243a',sun:'#ffb070',si:0,  fog:'#0b121a',fd:0.0072, mist:0.33,day:0,  exp:1.3, cl:.35},
].map(k=>({h:k.h, zen:lin(k.zen), hor:lin(k.hor), glow:lin(k.glow), sun:lin(k.sun), si:k.si, fog:lin(k.fog), fd:k.fd, mist:k.mist, day:k.day, exp:k.exp, cl:k.cl}));
const MOON = lin('#a9bde6');
const dirFrom = (el, az) => new T.Vector3(Math.sin(az)*Math.cos(el), Math.sin(el), -Math.cos(az)*Math.cos(el));
const moonDir = dirFrom(32*DEG, -0.45);
const tv = V();
const info = {day:1, light:1};

const wx={cloud:0,rain:0,fog:0}; let wxDirty=false, wxLast=0;
function setWeather(c,r,fo){ wx.cloud=c; wx.rain=r; wx.fog=fo; const s=c+r*.6+fo*.6; if(Math.abs(s-wxLast)>.12){ wxDirty=true; wxLast=s; } }
function setTime(hour, force){
  const h = ((hour%24)+24)%24;
  let i = 0; while(i < KEYS.length-2 && KEYS[i+1].h <= h) i++;
  const a = KEYS[i], b = KEYS[i+1], f = sstep(0, 1, (h-a.h)/(b.h-a.h));
  U.uZenith.value.copy(a.zen).lerp(b.zen, f);
  U.uHorizon.value.copy(a.hor).lerp(b.hor, f);
  U.uGlow.value.copy(a.glow).lerp(b.glow, f);
  U.uFogCol.value.copy(a.fog).lerp(b.fog, f);
  U.uFogDen.value = lerp(a.fd, b.fd, f);
  U.uMist.value = lerp(a.mist, b.mist, f);
  U.uDay.value = lerp(a.day, b.day, f);
  U.uCloud.value = lerp(a.cl, b.cl, f);
  { const cK=wx.cloud, rK=wx.rain, fK=wx.fog; U.uCloud.value=Math.max(U.uCloud.value,cK*.98); U.uRain.value=rK;
    for(const v of [U.uZenith.value,U.uHorizon.value,U.uFogCol.value]){ const g=(v.x+v.y+v.z)/3; v.lerp(tv.set(g,g,g*1.03),cK*.75).multiplyScalar(1-.36*cK-.25*rK); }
    U.uGlow.value.multiplyScalar(1-.8*cK); U.uFogDen.value*=1+fK*4+rK*1.6; U.uMist.value=Math.min(1.4,U.uMist.value+fK*.9+rK*.45); U.uCShadow.value=cK*(1-cK)*3.2*Math.min(1,U.uDay.value*2); }
  const si = lerp(a.si, b.si, f);
  const sunCol = tv.copy(a.sun).lerp(b.sun, f).clone();
  const el = 62*DEG*Math.sin(Math.PI*(h-6)/12.4);
  const az = -1.2 + 1.4*clamp((h-6)/12.4, -0.3, 1.3);
  const sd = dirFrom(el, az);
  U.uSunDisk.value.copy(sd);
  const sinEl = Math.sin(el);
  const eTop = Math.atan((12.5-EYE_Y)/shoreR(az));
  const vis = sstep(eTop-0.025, eTop+0.03, el);
  const wS = si*sstep(-0.03, 0.04, sinEl);
  const direct = wS*(0.12+0.88*vis)*(1-0.85*wx.cloud);
  const night = 1 - sstep(-0.14, 0.0, sinEl);
  const wM = 0.42*night;
  U.uSunCol.value.copy(sunCol).multiplyScalar(wS*(1-wx.cloud*.95));
  U.uLightCol.value.copy(sunCol).multiplyScalar(direct).addScaledVector(MOON, wM);
  const ld = sd.clone().multiplyScalar(direct+1e-4).addScaledVector(moonDir, wM).normalize();
  U.uSunDir.value.copy(ld);
  U.uMoonDir.value.copy(moonDir);
  U.uMoonCol.value.copy(MOON).multiplyScalar(night*0.9);
  U.uSunVis.value = vis*sstep(-.03, .04, sinEl)*(1-.85*wx.cloud);
  renderer.toneMappingExposure = lerp(a.exp, b.exp, f)*(1+.1*wx.cloud);
  const lc = U.uLightCol.value;
  sunLight.color.setRGB(lc.x, lc.y, lc.z); sunLight.intensity = 0.85;hemi.intensity=.55;
  sunLight.position.copy(ld).multiplyScalar(60);
  const z = U.uZenith.value, hz = U.uHorizon.value;
  hemi.color.setRGB((z.x+hz.x)*0.6, (z.y+hz.y)*0.6, (z.z+hz.z)*0.6);
  hemi.groundColor.setRGB(0.012, 0.022, 0.014);
  info.day = U.uDay.value; info.light = Math.min(1.2, 0.08 + (lc.x+lc.y+lc.z)/3*0.35 + (hz.x+hz.y+hz.z)/3*0.5);
  if(photoHook){ const o=photoHook(h,wx); if(o){
    U.uSunDir.value.copy(o.dir); U.uSunDisk.value.copy(o.dir); U.uLightCol.value.set(o.lc[0],o.lc[1],o.lc[2]); U.uSunVis.value=(o.sunVisibility??1)*(1-wx.cloud*.85);
    // Apply eye adaptation to outdoor models. Sky and
    // water already have their own photographic curves.
    renderer.toneMappingExposure=o.exp*(1+U.uNight.value*(1.65*U.uPhotoPhase.value.x+1.12*U.uSea.value)); U.uExpo.value=o.exp; sunLight.color.setRGB(o.lc[0],o.lc[1],o.lc[2]); sunLight.intensity=.7*(1-wx.cloud*.5);
    sunLight.position.copy(o.dir).multiplyScalar(60);hemi.color.setRGB(.18+.35*U.uDay.value,.23+.35*U.uDay.value,.32+.35*U.uDay.value);// Preserve detail on the shadow side of bark, gloves and the reel on non-IBL profiles.
    const bounce=.06+o.light*.23;
    hemi.groundColor.setRGB(bounce*.90,bounce,bounce*.97);
    /* 黃昏前後：太陽低，照不到的地方靠整片亮著的天空補光。少了這一份，村子和樹蔭會黑成一片（實景裡陰影約是亮處的一半，不是五分之一） */
    const gold=sstep(15.2,16.9,h)*(1-sstep(18.0,19.1,h))+sstep(5.2,6.3,h)*(1-sstep(7.2,8.6,h))*.7;
    {const f=gold*(1-.5*wx.rain);U.uFill?.value.set(.30*f,.235*f,.175*f);}   // 自己寫著色器的地面與樹用同一份補光
    hemi.color.r*=1+.22*gold;hemi.color.g*=1+.06*gold;hemi.groundColor.multiplyScalar(1+.9*gold);
    hemi.intensity=(.34+.48*o.light)*(1+wx.cloud*.28)*(1+1.05*gold)*(globalThis.window?.__effectBudget?.environment===false?1.65:1.0);
    info.light=o.light; } }
  let dh = Math.abs(h - envHour); if(dh > 12) dh = 24 - dh;
  if(force || envHour<0 || dh > 0.35 || wxDirty){ wxDirty = false; envHour = h; regenEnv(); }
  return info;
}

const ripS = createWaterImpacts(12);
function addRipple(x,z,amp){ ripS.add(x,z,amp); }
function seaH(x,z,t){ return sampleWater(x,z,t,U.uWind.value,true).height; }
function swell(x,z,t){return sampleWaterHeight(x,z,t,U.uWind.value,seaMode);}

// 環境光探針依畫質放慢更新頻率（不關閉），把每秒的工作量壓低
let envAcc=0;function envTick(dt){const hz=window.__effectBudget?.probeHz??15;if(!hz)return;envAcc+=dt;if(envAcc<1/hz)return;envAcc=0;envJobs.update(dt);}
function updateEnvironment(dt,t){U.uTime.value=t;U.uLightK.value=Math.min(1,Math.max(0,info.light));envTick(window.__frameSeconds||dt);const w=U.uWind.value,k=(.002+.01*w.z)*dt;U.uCloudOff.value.x+=w.x*k;U.uCloudOff.value.y+=w.y*k;}
// Tie both water meshes and the panorama to the final lens position.
// At sea the playable radius exceeds the radius of the sky dome.
function syncOutdoorCamera(){
  const eye=U.uEye.value;
  eye.setFromMatrixPosition(camera.matrixWorld);
  sky.position.copy(eye);
  water.position.set(eye.x,0,eye.z);
  seaGrid.position.copy(water.position);
}
function update(dt, t){
  {const target=sunLight.target.position;camera.getWorldPosition(target);target.y=0;sunLight.position.copy(target).addScaledVector(U.uSunDir.value,60);sunLight.target.updateMatrixWorld();}
  envTick(window.__frameSeconds||dt);optics.update();U.uTime.value = t; camera.getWorldPosition(U.uEye.value); U.uLightK.value = Math.min(1, Math.max(0, info.light));
  syncOutdoorCamera();
  { const w=U.uWind.value, k=(.002+.01*w.z)*dt; U.uCloudOff.value.x+=w.x*k; U.uCloudOff.value.y+=w.y*k; }
  WU.uRipCount.value=ripS.tick(dt,rip,U.uDetail.value>.5?12:4);
  ocean?.update(dt,t,seaMode);
}

let pr = window.__resourcePolicy?.mobile?1:Math.min(window.devicePixelRatio || 1, 2), lw = 0, lh = 0;renderer.setPixelRatio(pr);
function resize(w, h){if(w===lw&&h===lh)return;lw = w; lh = h; camera.aspect = w/h; camera.fov = w < h ? FISHING_VIEW.fovPortrait : FISHING_VIEW.fovLandscape; camera.updateProjectionMatrix(); renderer.setSize(w, h); }
function setPR(v){if(Math.abs(v-pr)<.001)return; pr = v; renderer.setPixelRatio(pr); }
/* 水面倒影：鏡像相機只拍物體（不含天空、水面），水面依波紋扭曲取樣 */
const reflRT=new T.WebGLRenderTarget(4,4,{minFilter:T.LinearFilter,magFilter:T.LinearFilter,format:T.RGBAFormat,depthBuffer:true,encoding:T.sRGBEncoding});
const drawVisibility=createDrawVisibility(T);
drawVisibility.water(seaGrid,U);
const reflCam=new T.PerspectiveCamera(), reflTM=new T.Matrix4();
WU.uRefl={value:reflRT.texture}; WU.uReflMat={value:reflTM}; WU.uReflOn={value:0};
const _rp=new T.Vector3(), _cp=new T.Vector3(), _rm=new T.Matrix4(), _la=new T.Vector3(), _tg=new T.Vector3(), _n=new T.Vector3(0,1,0), _vw=new T.Vector3();
const _pl=new T.Plane(), _cpl=new T.Vector4(), _q=new T.Vector4(), _sz=new T.Vector2(); let reflScale=.35, reflEnabled=true, reflHide=[];
function setRefl(on,scale){
  if(reflEnabled===on&&reflScale===scale)return;
  reflEnabled=on;reflScale=scale;WU.uReflOn.value=0;lastRefl=-Infinity;
  if(!on&&(reflRT.width>4||reflRT.height>4))reflRT.setSize(4,4);
}
const api={};let lastRefl=-Infinity;
const reflPose=new Int32Array(6);
// 倒影只畫水面以上的東西：整個在水面以下或平貼水面的物件（荷葉、碎葉、沉在水裡的東西、魚）在倒影裡看不到，卻佔掉大量繪製；每 1.5 秒重新整理一次名單
let lowList=[], lowScan=-1e9; const _lowBS=new T.Sphere();
function lowReflObjects(){ const now=performance.now(); if(now-lowScan>1500){ lowScan=now; lowList=[]; scene.traverse(o=>{ if(!o.isMesh||!o.visible||o===water||o===seaGrid||o===sky) return; if(o.userData.flatOnWater){ lowList.push(o); return; } if(o.isInstancedMesh||o.isSkinnedMesh||!o.geometry) return; const g=o.geometry; if(!g.boundingSphere) g.computeBoundingSphere(); if(!g.boundingSphere) return; _lowBS.copy(g.boundingSphere).applyMatrix4(o.matrixWorld); if(_lowBS.center.y+_lowBS.radius<.1) lowList.push(o); }); } return lowList; }
function renderRefl(){
  camera.updateMatrixWorld(); _cp.setFromMatrixPosition(camera.matrixWorld);
  if(_cp.y<.05){ WU.uReflOn.value=0; lastRefl=-Infinity; return; }
  // 倒影依畫質用較低頻率更新：水面本來就有波紋，20～30 次／秒肉眼看不出差別，卻省下整整一次全場景繪製；鏡頭大幅移動時立刻補畫
  { const e=camera.matrixWorld.elements,hz=window.__effectBudget?.reflectionHz||60,now=U.uTime.value;
    let moved=false;
    for(let i=0;i<6;i++){
      const coordinate=Math.round(e[i+(i<3?8:9)]*8);
      if(reflPose[i]!==coordinate){moved=true;reflPose[i]=coordinate;}
    }
    if(!moved&&now-lastRefl<1/hz&&now>=lastRefl&&WU.uReflOn.value===1)return;
    lastRefl=now;
  }
  renderer.getDrawingBufferSize(_sz); const mobile=!!window.__resourcePolicy?.mobile,cap=mobile?(window.__gfxStatus&&window.__gfxStatus.level>=6?768:window.__GFX==='high'?640:512):(window.__gfxStatus&&window.__gfxStatus.level===7?1536:window.__GFX==='high'?1024:640),k=Math.min(reflScale,cap/Math.max(_sz.x,_sz.y)),w=Math.max(64,Math.round(_sz.x*k)), h=Math.max(64,Math.round(_sz.y*k));
  if(reflRT.width!==w||reflRT.height!==h) reflRT.setSize(w,h);
  _rp.set(_cp.x,0,_cp.z); _vw.subVectors(_rp,_cp).reflect(_n).negate().add(_rp);
  _rm.extractRotation(camera.matrixWorld); _la.set(0,0,-1).applyMatrix4(_rm).add(_cp);
  _tg.subVectors(_rp,_la).reflect(_n).negate().add(_rp);
  reflCam.position.copy(_vw); reflCam.up.set(0,1,0).applyMatrix4(_rm).reflect(_n); reflCam.lookAt(_tg);
  reflCam.far=camera.far; reflCam.near=camera.near; reflCam.updateMatrixWorld(); reflCam.projectionMatrix.copy(camera.projectionMatrix);
  reflTM.set(.5,0,0,.5, 0,.5,0,.5, 0,0,.5,.5, 0,0,0,1).multiply(reflCam.projectionMatrix).multiply(reflCam.matrixWorldInverse);
  _pl.setFromNormalAndCoplanarPoint(_n,_rp).applyMatrix4(reflCam.matrixWorldInverse);
  _cpl.set(_pl.normal.x,_pl.normal.y,_pl.normal.z,_pl.constant);
  const pm=reflCam.projectionMatrix;
  _q.x=(Math.sign(_cpl.x)+pm.elements[8])/pm.elements[0]; _q.y=(Math.sign(_cpl.y)+pm.elements[9])/pm.elements[5]; _q.z=-1; _q.w=(1+pm.elements[10])/pm.elements[14];
  _cpl.multiplyScalar(2/_cpl.dot(_q)); pm.elements[2]=_cpl.x; pm.elements[6]=_cpl.y; pm.elements[10]=_cpl.z+1-.003; pm.elements[14]=_cpl.w;
  const hid=[water,seaGrid,sky,...reflHide,...lowReflObjects()].filter(o=>o&&o.visible); hid.forEach(o=>o.visible=false);
  const requestedShadow=renderer.shadowMap.needsUpdate;renderer.shadowMap.needsUpdate=false;api.onReflection?.(true);
  const oc=renderer.getClearColor(new T.Color()), oa=renderer.getClearAlpha(), ort=renderer.getRenderTarget(), bg=scene.background, sh=renderer.shadowMap.autoUpdate, exposure=renderer.toneMappingExposure;
  scene.background=null; renderer.shadowMap.autoUpdate=false;
  try{
    // Capture radiance in an sRGB target, before exposure and the film curve.
    renderer.toneMappingExposure=-1;
    renderer.setRenderTarget(reflRT);renderer.setClearColor(0x000000,0);renderer.clear();{const restore=window.__GEOLOD&&window.__GEOLOD.swapFar?window.__GEOLOD.swapFar():null;try{drawVisibility.draw(reflCam,()=>submerged.drawFish(reflCam,()=>renderer.render(scene,reflCam)));}finally{if(restore)restore();}}
    WU.uReflOn.value=1;
  }finally{
    renderer.setRenderTarget(ort);renderer.setClearColor(oc,oa);scene.background=bg;renderer.shadowMap.autoUpdate=sh;
    renderer.shadowMap.needsUpdate=requestedShadow;renderer.toneMappingExposure=exposure;hid.forEach(o=>o.visible=true);api.onReflection?.(false);
  }
}

const optics=createWaterOptics(U);
const submerged=createSubmergedRenderer({renderer,scene,camera,U,WU});
const godRays=createGodRays({renderer,camera,U,grab:()=>frameGrab.get()}), lensRain=createLensRain({renderer}),film=createFilm({renderer,U,lens:lensRain,grab:()=>{frameGrab.next();return frameGrab.get();}}), _grCol=new T.Color(), _grDir=new T.Vector3();
/* 光束的強度：白天看太陽高度（晨昏最明顯、正午很淡）、雲量；夜裡改用月光，弱很多。只在高畫質畫 */
/* 畫面複製共用：時間抗鋸齒與光束都要先把畫好的畫面複製成貼圖。以前各複製一次（整張畫面兩次），現在同一幀只複製一次、兩邊共用 */
const frameGrab=(()=>{ let tex=null,w=0,h=0,stamp=-1,no=0; const size=new T.Vector2(), zero=new T.Vector2(0,0);
  return { next(){ no++; }, get(){ renderer.getDrawingBufferSize(size); const W=Math.floor(size.x),H=Math.floor(size.y);
      if(!tex||W!==w||H!==h){ if(tex) tex.dispose(); w=W; h=H; const fmt=(renderer.getContext().getContextAttributes()||{}).alpha===false?T.RGBFormat:T.RGBAFormat; tex=new T.DataTexture(null,w,h,fmt); tex.minFilter=tex.magFilter=T.LinearFilter; tex.generateMipmaps=false; stamp=-1; }
      if(stamp!==no){ renderer.copyFramebufferToTexture(zero,tex); stamp=no; frameGrab.copies++; } return tex; },
    release(){ if(tex){ tex.dispose(); tex=null; } w=h=0; stamp=-1; }, copies:0 }; })();
const introEl=document.getElementById('intro'); const introOn=()=>!!(introEl&&!introEl.hasAttribute('data-entering')&&!introEl.classList.contains('hidden'));   /* 開始畫面還蓋著的時候，後處理效果看不出來，不用算 */
const taa=createTAA({renderer,grab:()=>frameGrab.get()});
function taaOn(){ return materialQuality.tier==='high'&&(window.__gfxStatus?.level??7)>=4&&!window.__noTAA&&!(window.__SAVE&&window.__SAVE.taa===false)&&!introOn(); }
function raysOn(){ return materialQuality.tier==='high'&&(window.__gfxStatus?.level??7)>=4&&!window.__noRays&&!(window.__SAVE&&window.__SAVE.rays===false)&&!introOn(); }
function filmOn(){ return materialQuality.tier!=='low'&&(window.__gfxStatus?.level??7)>=2&&!window.__noFilm&&!(window.__SAVE&&window.__SAVE.film===false)&&!introOn(); }
function raysParams(){ if(!raysOn()) return null; const sd=U.uSunDir.value, vis=U.uSunVis?U.uSunVis.value:1;
  if(sd.y>-.04&&vis>.05){ const low=1-Math.min(1,Math.max(0,(sd.y-.08)/.5)); _grDir.copy(sd).normalize(); _grCol.setRGB(1,.86,.64); if(U.uLightCol) _grCol.lerp(new T.Color(U.uLightCol.value.x,U.uLightCol.value.y,U.uLightCol.value.z).multiplyScalar(.6),.35); const st=Math.min(.24,vis*(.04+.2*low*low)); if(st<.1) return null;   /* 弱到看不出來（太陽仰角高於約 30 度、或陰天）就不算 */ return {dir:_grDir,color:_grCol,strength:st,thresh:.7}; }
  const mk=U.uMoonK?U.uMoonK.value:0; if(mk>.05&&U.uMoonDir){ _grDir.copy(U.uMoonDir.value).normalize(); _grCol.setRGB(.62,.72,.95); if(mk*.45<.1) return null; return {dir:_grDir,color:_grCol,strength:mk*.45,thresh:.16}; }
  return null; }
const radiance=createSceneRadiance(T,renderer,prepareScene),interiorReflection=createInteriorReflection(T,renderer);let lastShadow=-Infinity;
// The light's orthographic camera follows the angler, not the direction
// they look. A pure turn can reuse depth when the same casters are stationary.
const shadowView=createShadowView(T);
/* The rod and hands always draw in front of the boat. A held catch joins
   this pass for presentation and keeps its world and underwater layers. */
const VM=2; let vmTick=0,heldCatch=null;
function markViewModel(){
  for(const parent of [head,scene])for(const root of parent.children){
    if(root.userData.viewmodel)root.traverse(o=>{if(o.isMesh||o.isLine||o.isPoints)o.layers.set(VM);});
  }
  scene.traverse(o=>{if(o.isLight)o.layers.enable(VM);});
}
function renderViewModel(){ if(window.__noVM) return;
  const bg=scene.background, ac=renderer.autoClear, tone=renderer.toneMapping, enc=renderer.outputEncoding,subPass=submerged.pass.value;
  try{ scene.background=null; renderer.autoClear=false; renderer.setRenderTarget(null); renderer.clearDepth(); camera.layers.set(VM); submerged.pass.value=-1; radiance.render(scene,camera); }
  catch(e){ window.__noVM=true; console.warn('viewmodel off',e); }
  finally{ submerged.pass.value=subPass; camera.layers.set(0); scene.background=bg; renderer.autoClear=ac; renderer.toneMapping=tone; renderer.outputEncoding=enc; } }
const catchLayers=new Map();
let stage=null;
function storyStage(mode){
  stage?.dispose();
  stage=createMoonStage({T,renderer,scene,camera,U,sunLight,hemi,mode,finish:()=>{stage=null; invalidateEnvironment();}});
  return stage;
}
let cover=null;function setCover(c){cover=c;}
/* 著色器在背景編、貼圖分批傳（vendor/three.min.js 的改版，說明在 tools/three/patch.cjs）。
   黑幕後面放手去做；玩家看得到時每格只做一點，還沒好的東西晚幾格出現，不讓整個畫面停下來。 */
function lazyPass(fn,covered,prime){
  if(!renderer.beginBudget)return fn();
  renderer.beginBudget(covered?48:2,covered?60e6:5e6);renderer.asyncShaders=true;if(prime!==false)primeHidden=covered?900:40;
  try{return fn();}finally{renderer.asyncShaders=false;primeHidden=0;}
}
let primeHidden=0;
function render(covered){return lazyPass(draw,covered);}
/* 封面底下暖機：真的畫一次主畫面，但每次只准編幾支、傳一點 */
function warmFrame(){
  if(!renderer.beginBudget)return;renderer.beginBudget(6,24e6);renderer.asyncShaders=true;primeHidden=400;
  try{draw();}finally{renderer.asyncShaders=false;primeHidden=0;}
}
function draw(){if(ocean)pickWater();prepareScene(scene);const updateWorld=scene.autoUpdate;const oldEnv=scene.environment;if(window.__effectBudget?.environment===false)scene.environment=null;const auto=renderer.shadowMap.autoUpdate,request=renderer.shadowMap.needsUpdate;
 try{
  /* Assign the rod before any pass. Otherwise the first reflection and main
     view compile and draw it as world scenery, then draw it again in hand. */
  if(!window.__noVM&&vmTick--<=0){vmTick=30;markViewModel();}
  if(heldCatch&&!window.__noVM)heldCatch.traverseVisible(o=>{
    if(o.isMesh||o.isSprite){catchLayers.set(o,o.layers.mask);o.layers.set(VM);}
  });
  // Simulation and input have already advanced. All passes in this frame
  // share world transforms. Story staging can still move actors between passes.
  if(!stage && updateWorld){scene.updateMatrixWorld();scene.autoUpdate=false;}
  cover?.begin();
  const now=U.uTime.value,hz=window.__effectBudget?.shadowHz??20;
  renderer.shadowMap.autoUpdate=false;
  renderer.shadowMap.needsUpdate=renderer.shadowMap.enabled&&hz>0&&
    (!sunLight.shadow.map||renderer.shadowIncomplete||now-lastShadow>=1/hz&&
      (now-lastShadow>=.5||shadowView.changed(camera,U.uSunDir.value,scene,!!stage)));
  if(renderer.shadowMap.needsUpdate){
    renderer.shadowIncomplete=false;lastShadow=now;
    shadowView.capture(camera,U.uSunDir.value,scene);
  }
  const shadowNow=renderer.shadowMap.needsUpdate;
  gpuTimer.begin();
  if(water.visible||seaGrid.visible){
    gpuTimer.mark('水下');pass('sub',()=>submerged.render());
    gpuTimer.mark('倒影');if(reflEnabled){try{pass('refl',renderRefl);}catch(e){reflEnabled=false;WU.uReflOn.value=0;console.warn('refl off',e);}}
  }else{
    // Ice owns its hole and surface. No material reads the open-water targets.
    WU.uSubmergedOn.value=WU.uReflOn.value=0;
    lastRefl=-Infinity;
    const a=passStats.sub,b=passStats.refl;
    a.calls=a.tris=a.ms=b.calls=b.tris=b.ms=0;
  }
  gpuTimer.mark('其他');frameGrab.next();
  if(stage)pass('main',()=>stage.render(()=>radiance.render(scene,camera)));
  else{
  { const on=taaOn(); try{ taa.begin(camera,on); }catch(e){ window.__noTAA=true; } }
  // The opaque lake covers all downward rays beyond the first ring below
  // the horizon. Only trim the main sky, never a probe, reflection or story.
  const eyeY=camera.matrixWorld.elements[13];
  const clipSky=eyeY>.20&&eyeY<20&&water.visible&&seaGrid.visible;
  if(clipSky)sky.geometry.setDrawRange(0,48*(3+12*6));
  // 岩壁常擋掉大半天空：外海與洞裡先畫岩壁和樹，天空只補剩下露出來的地方，同一個像素不必算兩次
  const skyLate=clipSky&&(U.uSea.value>.5||api.caveDark>.3);if(skyLate){sky.renderOrder=-1.6;skyMat.depthTest=true;}
  gpuTimer.mark('實體');
  if(primeHidden)renderer.primeScene(primeHidden);
  try{pass('main',()=>drawVisibility.draw(camera,()=>submerged.drawFish(camera,()=>radiance.render(scene,camera))));}
  finally{if(clipSky)sky.geometry.setDrawRange(0,Infinity);if(skyLate){sky.renderOrder=-10;skyMat.depthTest=false;}}
  gpuTimer.mark('後製');
  { const on=taaOn(); try{ taa.resolve(camera,on); }catch(e){ window.__noTAA=true; console.warn('taa off',e); } }
  { const rp=raysParams(); if(rp){ try{ godRays.render(rp); }catch(e){ window.__noRays=true; console.warn('rays off',e); } } }
  }
  // In exterior navigation the game has hidden both hands and tackle.
  // Don't clear depth or traverse the whole lake for an empty overlay.
  if(stage||heldCatch||!window.__G?.third&&(!window.__G?.boatExterior||window.__G.state!=='idle')){gpuTimer.mark('手持');renderViewModel();}
  if(filmOn()){gpuTimer.mark('後製');try{film.render();}catch(e){window.__noFilm=true;console.warn('film off',e);}}
  gpuTimer.end();
  passStats.main.shadow=shadowNow;passStats.main.shadowSize=renderer.shadowMap.enabled?sunLight.shadow.mapSize.x:0;passStats.refl.w=reflRT.width;passStats.refl.h=reflRT.height;passStats.sub.w=submerged.target.width;passStats.sub.h=submerged.target.height;passStats.sub.on=WU.uSubmergedOn.value>0;passStats.refl.on=WU.uReflOn.value>0;
 }finally{gpuTimer.end();cover?.end();scene.autoUpdate=updateWorld;for(const [o,mask] of catchLayers)o.layers.mask=mask;catchLayers.clear();scene.environment=oldEnv;renderer.shadowMap.autoUpdate=auto;renderer.shadowMap.needsUpdate=request;}
}
// 每個繪製階段的提交時間與繪製次數，給診斷報告判斷瓶頸在哪一個階段（倒影、水下、主畫面＋陰影）
const gpuTimer=window.__gpuTimer=createGpuTimer(renderer.getContext());
sky.onBeforeRender=()=>gpuTimer.mark('天空');sky.onAfterRender=()=>gpuTimer.mark('實體');water.onBeforeRender=seaGrid.onBeforeRender=()=>gpuTimer.mark('水面');water.onAfterRender=seaGrid.onAfterRender=()=>gpuTimer.mark('特效');
const passStats=window.__passStats={sub:{ms:0,calls:0,tris:0},refl:{ms:0,calls:0,tris:0},main:{ms:0,calls:0,tris:0,shadow:false,shadowSize:0}};
function pass(name,fn){const info=renderer.info,c0=info.render.calls,t0=info.render.triangles,n0=performance.now();fn();const st=passStats[name];st.ms=+(performance.now()-n0).toFixed(2);st.calls=info.render.calls-c0;st.tris=info.render.triangles-t0;}

function suspendEffects(){if(typeof godRays!=='undefined')godRays.release();if(typeof film!=='undefined')film.release();if(typeof taa!=='undefined')taa.release();if(typeof frameGrab!=='undefined')frameGrab.release();releaseSceneGPU(scene);if(sunLight.shadow.map){sunLight.shadow.map.dispose();sunLight.shadow.map=null;}lastShadow=-Infinity;reflRT.setSize(4,4);WU.uReflOn.value=0;submerged.target.setSize(4,4);WU.uSubmergedOn.value=0;radiance.release();}
function resetGraphics(){suspendEffects();ocean?.reset();if(envRT){envRT.dispose();envRT=null;scene.environment=null;}envJobs.reset();invalidateEnvironment();}
function setIce(on){if(on)ripS.clear();water.visible=!on;seaGrid.visible=!on;}
function setSea(on){
  if(on&&!reefBedTex){
    reefBedTex=bedTexture('models/home/coral_gravel_Diffuse.jpg',4);
  }
  WU.uLakeBed.value=on?reefBedTex:bedTex;
  if(!!on!==!!seaMode)ripS.clear(); seaMode=on; U.uSea.value=on?1:0; seaGrid.visible=water.visible; if(on){ WU.uDeep.value.set(.006,.03,.06); WU.uScatter.value.set(.02,.10,.12); } else { WU.uDeep.value.set(.013,.018,.011); WU.uScatter.value.set(.030,.044,.026); }
  if(ocean){pickWater();if(on)ocean.sky.update(U.uTime.value,true);} }
/* 外海用自己的水面；劇情影片（uReel）的水面效果寫在原本那支著色器裡 */
function pickWater(){const own=ocean&&seaMode&&!(U.uReel?.value.x>.5);water.material=own?ocean.far:waterMat;seaGrid.material=own?ocean.near:seaMat;}
let photoHook=null;
function invalidateEnvironment(){wxDirty=true;}
function setPhotoHook(f){ photoHook=f;wxDirty=true; }
function setPhotoActive(){ wxDirty=true;envHour=-99;U.uPhoto.value=1; skyMat.toneMapped=false; skyMat.needsUpdate=true; waterMat.toneMapped=false; waterMat.needsUpdate=true; seaMat.toneMapped=false; seaMat.needsUpdate=true; ocean?.photo(); }
/* 風力同時決定浪高。避風處（峽灣、溶洞）把有效風力往下壓，海面、浮標與船身仍取樣同一組波。 */
let shelter=0;function setShelter(k){shelter=k;}
function setWind(x,z,s){ const calm=seaMode?-.34:0; U.uWind.value.set(x,z,s+(calm-s)*shelter); }
// 水色：每個水域的水本身顏色不同（浮萍灣藻綠、倒木區單寧茶色、深水中央墨綠藍…），換釣點時慢慢轉過去
const WT={d:new T.Vector3(.013,.018,.011),s:new T.Vector3(.030,.044,.026)};
function setWaterTint(d,s){ WT.d.set(d[0],d[1],d[2]); WT.s.set(s[0],s[1],s[2]); }
function tintTick(dt){ const k=Math.min(1,dt*.6); WU.uDeep.value.lerp(WT.d,k); WU.uScatter.value.lerp(WT.s,k); }
return Object.assign(api,{ WU,ocean,warm:warmFrame,handLayer:VM,waterReady:()=>waterRelief,setShelter,setCover,sunLight,hemi,drawVisibility,storyStage, syncOutdoorCamera,godRays,lensRain,raysOn,setEffects,prepareScene,updateEnvironment,resetGraphics,suspendEffects,invalidateEnvironment,interiorReflection,radiance,qualityTextures,setWaterDetail,optics,setShadows,submerged,setWaterTint, tintTick, setIce, setRefl, reflHide:o=>reflHide.push(o), setSea, isSea:()=>seaMode, setPhotoHook, setPhotoActive, setWind, setWeather, renderer, scene, camera, player, head, U, EYE_Y, shoreR, lakeRadius:shoreR0, setTime, update, addRipple, swell, resize, setPR, getPR:()=>pr, setHeldCatch:o=>{heldCatch=o;}, render, info });
}
