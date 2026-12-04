import { G } from './shared.js';
import * as THREE from 'three';

/* ============================ 月球（真实位置 + 潮汐锁定 + 月食） ============================ */
const moonPivot = new THREE.Group(); G.scene.add(moonPivot);
const moonUniforms = {
  moonMap:{value:G.moonMap}, sunPos:{value:G.sun0.pos.clone()}, sunRadius:{value:G.SUN_R},
  cameraPosW:{value:new THREE.Vector3()}, earthShadow:{value:1.0},
};
const moonMat = new THREE.ShaderMaterial({
  uniforms:moonUniforms, vertexShader:G.VERT,
  fragmentShader:G.COLOR_FNS + `
  uniform sampler2D moonMap;
  uniform vec3 sunPos, cameraPosW;
  uniform float sunRadius, earthShadow;
  varying vec2 vUv;
  varying vec3 vNormalW, vPosW;
  void main(){
    vec3 N = normalize(vNormalW);
    vec3 L = normalize(sunPos - vPosW);
    vec3 albedo = texture2D(moonMap, vUv).rgb;
    float NdL = dot(N, L);
    float diff = max(NdL, 0.0);
    // 月食期间进一步压暗背光面：看不到太阳的半球应接近全黑
    float nightSuppress = 1.0 - step(0.5, earthShadow)*0.95;
    vec3 col = albedo*(diff*1.25 + 0.004*nightSuppress);
    // 夜晚地照（压暗）
    float night = smoothstep(0.05, -0.25, NdL);
    col += albedo*vec3(0.16,0.22,0.34)*night*0.10*nightSuppress;
    // 月食：地球（半径 1 地球半径）遮挡太阳；本影区呈铜红色
    if(earthShadow > 0.5){
      vec3 toSun = sunPos - vPosW;
      vec3 toEarth = -vPosW;
      float dS = length(toSun), dE = length(toEarth);
      float aS = asin(clamp(sunRadius/dS,0.0,1.0));
      float aE = asin(clamp(1.0/dE,0.0,1.0));
      float cov = diskOverlap(aS,aE,acos(clamp(dot(toSun/dS,toEarth/dE),-1.0,1.0)));
      // 月食的铜红色只出现在朝向地球、被地球大气折射光照到的一面；背面保持黑色
      cov *= smoothstep(-0.05, 0.20, dot(N, normalize(toEarth)));
      col *= (1.0 - cov*0.94);
      col += albedo*vec3(0.46,0.11,0.045)*pow(cov,2.0)*0.55;
    }
    gl_FragColor = vec4(finalize(col),1.0);
  }`
});
const moon = new THREE.Mesh(new THREE.SphereGeometry(G.MOON_R, 64, 48), moonMat);
moon.rotation.y = -Math.PI/2;   // 纹理中央经面朝地球
moonPivot.add(moon);


/* 挂接共享符号 */
Object.assign(G, { moon, moonPivot, moonUniforms });
