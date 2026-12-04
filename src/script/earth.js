import { G } from './shared.js';
import * as THREE from 'three';
import * as Astro from '../lib/astronomy/astronomy.js';

/* ============================ 地球 ============================ */
const sun0 = G.sunInfo(Astro.Body.Earth, new Date(G.state.simTime));
const earthUniforms = {
  dayMap:{value:G.dayMap}, nightMap:{value:G.nightMap}, specMap:{value:G.specMap}, normMap:{value:G.normMap},
  sunDir:{value:sun0.dir.clone()}, sunPos:{value:sun0.pos.clone()}, moonPos:{value:new THREE.Vector3()},
  sunRadius:{value:G.SUN_R}, moonRadius:{value:G.MOON_R}, cameraPosW:{value:new THREE.Vector3()},
  nightIntensity:{value:G.state.nightIntensity}, lightsOn:{value:1.0}, moonOn:{value:1.0},
};
const earthMat = new THREE.ShaderMaterial({
  uniforms:earthUniforms, vertexShader:G.VERT,
  fragmentShader:G.COLOR_FNS + `
  uniform sampler2D dayMap, nightMap, specMap, normMap;
  uniform vec3 sunDir, sunPos, moonPos, cameraPosW;
  uniform float sunRadius, moonRadius, nightIntensity, lightsOn, moonOn;
  varying vec2 vUv;
  varying vec3 vNormalW, vPosW;
  void main(){
    vec3 N = normalize(vNormalW);
    vec3 V = normalize(cameraPosW - vPosW);
    vec3 L = normalize(sunDir);

    vec3 mapN = texture2D(normMap, vUv).xyz * 2.0 - 1.0;
    vec3 dp1 = dFdx(vPosW), dp2 = dFdy(vPosW);
    vec2 duv1 = dFdx(vUv), duv2 = dFdy(vUv);
    vec3 dp2perp = cross(dp2, N), dp1perp = cross(N, dp1);
    vec3 T = dp2perp*duv1.x + dp1perp*duv2.x;
    vec3 B = dp2perp*duv1.y + dp1perp*duv2.y;
    float inv = inversesqrt(max(max(dot(T,T),dot(B,B)), 1e-8));
    vec3 Nm = normalize(mat3(T*inv, B*inv, N)*mapN);

    float NdL = dot(N, L);
    vec3 dayCol = texture2D(dayMap, vUv).rgb;
    vec3 nightCol = texture2D(nightMap, vUv).rgb;
    float ocean = smoothstep(0.28, 0.62, texture2D(specMap, vUv).r);

    float geoDiff = max(NdL, 0.0);
    float detailDiff = max(dot(Nm, L), 0.0);
    float diff = mix(detailDiff, geoDiff, ocean*0.85);
    float relief = (detailDiff - geoDiff)*(1.0-ocean);
    float ambient = 0.010;
    float lighting = ambient + (1.0-ambient)*diff + relief*0.30;

    float lum = dot(dayCol, vec3(0.2126,0.7152,0.0722));
    vec3 land = mix(vec3(lum), dayCol, 0.62) * vec3(1.10,1.00,0.94);
    vec3 oceanCol = dayCol * vec3(0.58,0.78,1.0) * 0.80;
    vec3 albedo = mix(land, oceanCol, ocean);

    float term = exp(-pow(NdL/0.10, 2.0));
    vec3 litDay = albedo * lighting;
    litDay = mix(litDay, litDay*vec3(1.38,0.86,0.62) + vec3(0.06,0.028,0.010), term*0.28);

    float fresV = pow(1.0 - max(dot(N,V),0.0), 3.0);
    float mu = clamp(NdL, 0.0, 1.0);
    vec3 hazeCol = vec3(0.46,0.64,1.0);
    hazeCol = mix(hazeCol, vec3(0.95,0.60,0.40), term*0.40);
    float hazeAmt = (0.10 + 0.22*fresV + 0.10*(1.0-mu)) * mu;
    litDay = mix(litDay, hazeCol*lighting, hazeAmt);

    // 日食：月球圆盘遮挡太阳圆盘 -> 本影/半影投在地表（无任何高光白斑）
    float cover = 0.0;
    if(moonOn > 0.5){
      vec3 toSun = sunPos - vPosW, toMoon = moonPos - vPosW;
      float dS = length(toSun), dM = length(toMoon);
      vec3 Lp = toSun/dS, Mp = toMoon/dM;
      float inFront = step(dM, dS) * step(0.0, dot(Mp, Lp));
      float aS = asin(clamp(sunRadius/dS, 0.0, 1.0));
      float aM = asin(clamp(moonRadius/dM, 0.0, 1.0));
      cover = diskOverlap(aS, aM, acos(clamp(dot(Lp, Mp),-1.0,1.0))) * inFront;
    }
    litDay *= (1.0 - cover*0.55);

    float night = smoothstep(0.02,-0.15,NdL);
    vec3 lights = nightCol*nightIntensity*lightsOn*night*0.35;
    float dayMask = smoothstep(-0.04, 0.22, NdL);
    vec3 surface = litDay*dayMask + lights;

    float fres = pow(1.0 - max(dot(N,V),0.0), 3.5);
    vec3 rimCol = mix(vec3(0.52,0.68,1.0), vec3(0.34,0.56,1.0), smoothstep(0.0,0.22,NdL));
    vec3 atmo = rimCol*fres*0.62*dayMask*(1.0-cover);

    gl_FragColor = vec4(finalize(surface + atmo), 1.0);
  }`
});
const earthGroup = new THREE.Group(); G.scene.add(earthGroup);
const earth = new THREE.Mesh(new THREE.SphereGeometry(1, 128, 96), earthMat);
earthGroup.add(earth);

const cloudUniforms = {
  cloudMap:{value:G.cloudMap}, sunDir:{value:sun0.dir.clone()}, sunPos:{value:sun0.pos.clone()},
  moonPos:{value:new THREE.Vector3()}, sunRadius:{value:G.SUN_R}, moonRadius:{value:G.MOON_R},
  cameraPosW:{value:new THREE.Vector3()}, amount:{value:G.state.cloudAmount}, moonOn:{value:1.0},
};
const cloudMat = new THREE.ShaderMaterial({
  uniforms:cloudUniforms, vertexShader:G.VERT, transparent:true, depthWrite:false,
  fragmentShader:G.COLOR_FNS + `
  uniform sampler2D cloudMap;
  uniform vec3 sunDir, sunPos, moonPos, cameraPosW;
  uniform float amount, sunRadius, moonRadius, moonOn;
  varying vec2 vUv;
  varying vec3 vNormalW, vPosW;
  void main(){
    float d = texture2D(cloudMap, vUv).r;
    float a = smoothstep(0.015, 0.46, d);
    float alpha = pow(a, 0.85)*amount;
    if(alpha < 0.01) discard;
    vec3 N = normalize(vNormalW);
    vec3 V = normalize(cameraPosW - vPosW);
    float NdL = dot(N, normalize(sunDir));
    float day = smoothstep(-0.06, 0.28, NdL);
    float diff = max(NdL, 0.0);
    vec3 col = vec3(1.0,1.0,1.0)*(0.34+0.88*diff);
    col *= 0.76 + 0.32*d;
    col *= day;
    float term = exp(-pow(NdL/0.16, 2.0));
    col += vec3(0.98,0.62,0.38)*term*0.24*day;
    float cover = 0.0;
    if(moonOn > 0.5){
      vec3 toSun = sunPos - vPosW, toMoon = moonPos - vPosW;
      float dS = length(toSun), dM = length(toMoon);
      vec3 Lp = toSun/dS, Mp = toMoon/dM;
      float inFront = step(dM, dS) * step(0.0, dot(Mp, Lp));
      float aS = asin(clamp(sunRadius/dS,0.0,1.0));
      float aM = asin(clamp(moonRadius/dM,0.0,1.0));
      cover = diskOverlap(aS,aM,acos(clamp(dot(Lp,Mp),-1.0,1.0)))*inFront;
    }
    col *= (1.0-cover*0.55);
    gl_FragColor = vec4(finalize(col), alpha);
  }`
});
// 日食总览用的本影标记：中心暗核 + 宽而柔和的半影衰减，模拟真实月影落在地表
const umbraCanvas = document.createElement('canvas'); umbraCanvas.width = umbraCanvas.height = 256;
const umbraCtx = umbraCanvas.getContext('2d');
const umbraGrad = umbraCtx.createRadialGradient(128,128,0, 128,128,128);
umbraGrad.addColorStop(0.00, 'rgba(2,4,9,0.72)');
umbraGrad.addColorStop(0.10, 'rgba(3,6,12,0.58)');
umbraGrad.addColorStop(0.28, 'rgba(6,10,18,0.30)');
umbraGrad.addColorStop(0.60, 'rgba(10,14,22,0.09)');
umbraGrad.addColorStop(1.00, 'rgba(10,14,22,0)');
umbraCtx.fillStyle = umbraGrad; umbraCtx.fillRect(0,0,256,256);
const umbraMarker = new THREE.Mesh(
  new THREE.PlaneGeometry(0.62, 0.62),
  new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(umbraCanvas), transparent:true, depthTest:false, depthWrite:false, side:THREE.DoubleSide})
);
umbraMarker.visible = false; umbraMarker.renderOrder = 20; G.scene.add(umbraMarker);

const clouds = new THREE.Mesh(new THREE.SphereGeometry(1.006, 96, 64), cloudMat);
earthGroup.add(clouds);

const atmoUniforms = {
  sunDir:{value:sun0.dir.clone()}, cameraPosW:{value:new THREE.Vector3()}, strength:{value:1.0},
};
const atmoMat = new THREE.ShaderMaterial({
  uniforms:atmoUniforms, vertexShader:G.VERT, transparent:true, depthWrite:false,
  side:THREE.BackSide, blending:THREE.AdditiveBlending,
  fragmentShader:G.COLOR_FNS + `
  uniform vec3 sunDir, cameraPosW;
  uniform float strength;
  varying vec3 vNormalW, vPosW;
  const float R_EARTH = 1.0;
  const float R_ATMO  = 1.055;
  void main(){
    vec3 L = normalize(sunDir);
    vec3 rayDir = normalize(vPosW - cameraPosW);
    float b = length(cross(cameraPosW, rayDir));
    float h = clamp((b - R_EARTH)/(R_ATMO - R_EARTH), 0.0, 1.0);
    float density = exp(-h*8.5) - exp(-8.5);
    float rimMask = smoothstep(0.985, 1.006, b);
    vec3 nearPt = cameraPosW + rayDir * max(dot(-cameraPosW, rayDir), 0.0);
    float sun = dot(normalize(nearPt), L);
    float lit = smoothstep(-0.08, 0.35, sun);
    vec3 dayCol = vec3(0.26, 0.52, 1.0);
    vec3 duskCol = vec3(1.0, 0.60, 0.32);
    float dusk = 1.0 - smoothstep(0.0, 0.28, abs(sun));
    vec3 col = mix(dayCol, duskCol, dusk*0.32);
    col = mix(vec3(0.16,0.24,0.45), col, lit);
    float intensity = density * lit * rimMask * strength * 0.52;
    gl_FragColor = vec4(finalize(col*intensity), intensity);
  }`
});
const atmosphere = new THREE.Mesh(new THREE.SphereGeometry(1.13, 128, 96), atmoMat);
earthGroup.add(atmosphere);


/* 挂接共享符号 */
Object.assign(G, { atmoUniforms, cloudUniforms, clouds, earth, earthGroup, earthUniforms, sun0, umbraMarker });
