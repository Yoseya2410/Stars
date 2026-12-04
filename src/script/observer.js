import { G } from './shared.js';
import * as THREE from 'three';

/* ============================ 中心观测：月球 / 太阳 ============================ */
const specialGroup = new THREE.Group(); G.scene.add(specialGroup);
const moonCentralPivot = new THREE.Group(); specialGroup.add(moonCentralPivot);
const centralMoonUniforms = {
  moonMap:{value:G.moonMap}, sunDir:{value:G.sun0.dir.clone()}, cameraPosW:{value:new THREE.Vector3()},
  toEarth:{value:new THREE.Vector3(0,0,1)}, sunAng:{value:0.005}, earthAng:{value:0.017},
  eclipsed:{value:0},
};
const centralMoonMat = new THREE.ShaderMaterial({
  uniforms:centralMoonUniforms, vertexShader:G.VERT,
  fragmentShader:G.COLOR_FNS + `
  uniform sampler2D moonMap;
  uniform vec3 sunDir, cameraPosW, toEarth;
  uniform float sunAng, earthAng, eclipsed;
  varying vec2 vUv;
  varying vec3 vNormalW, vPosW;
  void main(){
    vec3 N = normalize(vNormalW), L = normalize(sunDir);
    float NdL = dot(N, L);
    vec3 albedo = texture2D(moonMap, vUv).rgb;
    // 月食期间进一步压暗背光面，铜红只由下面的月食项提供
    float nightSuppress = 1.0 - step(0.5, eclipsed)*0.95;
    vec3 col = albedo*(max(NdL,0.0)*1.22 + 0.003*nightSuppress);
    float night = smoothstep(0.05,-0.25,NdL);
    col += albedo*vec3(0.16,0.22,0.34)*night*0.05*nightSuppress;
    // 月食：仅朝向地球的一面被地球大气折射光染成铜红色
    float sep = acos(clamp(dot(L, normalize(toEarth)),-1.0,1.0));
    float cov = diskOverlap(sunAng, earthAng, sep);
    cov *= smoothstep(-0.05, 0.20, dot(N, normalize(toEarth)));
    col *= (1.0 - cov*0.94);
    col += albedo*vec3(0.46,0.11,0.045)*pow(cov,2.0)*0.55;
    gl_FragColor = vec4(finalize(col),1.0);
  }`
});
const moonCentral = new THREE.Mesh(new THREE.SphereGeometry(1,96,64), centralMoonMat);
moonCentral.rotation.y = -Math.PI/2;   // 正面朝向地球
moonCentral.scale.setScalar(G.MOON_R);
moonCentralPivot.add(moonCentral);
const sunCentral = new THREE.Mesh(new THREE.SphereGeometry(1,96,64), G.sunMat);
sunCentral.scale.setScalar(G.SUN_R);
specialGroup.add(sunCentral);
// 盘外光晕：只在日面边缘之外发光，不会在纹理前形成白雾
const sunHalo = new THREE.Mesh(new THREE.PlaneGeometry(1,1), G.coronaMat);
sunHalo.visible = false;
specialGroup.add(sunHalo);
specialGroup.visible = false;


/* 挂接共享符号 */
Object.assign(G, { centralMoonUniforms, moonCentralPivot, specialGroup, sunCentral, sunHalo });
