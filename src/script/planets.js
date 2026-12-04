import { G } from './shared.js';
import * as THREE from 'three';

/* ============================ 其他行星 ============================ */
const planetUniforms = {
  map:{value:G.dayMap}, sunDir:{value:G.sun0.dir.clone()}, cameraPosW:{value:new THREE.Vector3()},
  ambient:{value:0.012}, atmoColor:{value:new THREE.Color(0x4da3ff)}, atmoStrength:{value:0.3}, gas:{value:0},
};
const planetMat = new THREE.ShaderMaterial({
  uniforms:planetUniforms, vertexShader:G.VERT, side:THREE.FrontSide,
  fragmentShader:G.COLOR_FNS + `
  uniform sampler2D map;
  uniform vec3 sunDir, cameraPosW, atmoColor;
  uniform float ambient, atmoStrength, gas;
  varying vec2 vUv;
  varying vec3 vNormalW, vPosW;
  void main(){
    vec3 N = normalize(vNormalW), V = normalize(cameraPosW - vPosW), L = normalize(sunDir);
    float NdL = dot(N, L);
    float day = smoothstep(-0.08, 0.20, NdL);
    float diff = max(NdL, 0.0);
    float mu = max(dot(N,V), 0.0);
    float limb = mix(1.0, 0.62+0.38*pow(mu,0.55), gas);
    vec3 albedo = texture2D(map, vUv).rgb;
    vec3 col = albedo*(ambient + diff*1.16)*day*limb;
    float term = exp(-pow(NdL/0.12,2.0));
    col += col*vec3(0.28,0.10,0.02)*term;
    float fres = pow(1.0-mu,3.2);
    col += atmoColor*fres*max(NdL,0.0)*atmoStrength;
    gl_FragColor = vec4(finalize(col),1.0);
  }`
});
const planetTilt = new THREE.Group(); G.scene.add(planetTilt);
const planetSpin = new THREE.Group(); planetTilt.add(planetSpin);
const planetMesh = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 64), planetMat);
planetSpin.add(planetMesh);
planetTilt.visible = false;

// 真实土星环带纹理：横向为半径（内->外），RGBA 的 alpha 通道包含卡西尼缝等细节
const ringTex = G.loadTex('planets/saturn_ring_alpha.jpg', true);
ringTex.wrapS = THREE.ClampToEdgeWrapping;
ringTex.wrapT = THREE.ClampToEdgeWrapping;
const ringUniforms = { ringMap:{value:ringTex}, inner:{value:1.2}, outer:{value:2.3}, sunDir:{value:G.sun0.dir.clone()} };
const ringMat = new THREE.ShaderMaterial({
  uniforms:ringUniforms, vertexShader:`
    uniform float inner, outer;
    varying float vR;
    varying vec3 vNormalW, vPosW;
    void main(){
      float r = length(position.xy);
      vR = clamp((r-inner)/(outer-inner), 0.0, 1.0);
      vec4 wp = modelMatrix * vec4(position,1.0);
      vPosW = wp.xyz;
      vNormalW = normalize(mat3(modelMatrix)*normal);
      gl_Position = projectionMatrix * viewMatrix * wp;
    }`,
  transparent:true, depthWrite:false, side:THREE.DoubleSide,
  fragmentShader:G.COLOR_FNS + `
    uniform sampler2D ringMap;
    uniform vec3 sunDir;
    varying float vR;
    varying vec3 vNormalW, vPosW;
    void main(){
      vec4 t = texture2D(ringMap, vec2(vR,0.5));
      float a = t.a * smoothstep(0.0,0.015,vR) * (1.0-smoothstep(0.985,1.0,vR));
      if(a < 0.015) discard;
      float lit = 0.52 + 0.48*abs(dot(normalize(vNormalW),normalize(sunDir)));
      gl_FragColor = vec4(finalize(t.rgb*lit*1.35), a);
    }`
});
const saturnRing = new THREE.Mesh(new THREE.RingGeometry(1.2, 2.3, 160, 1), ringMat);
saturnRing.rotation.x = -Math.PI/2;
saturnRing.visible = false;
planetTilt.add(saturnRing);


/* 挂接共享符号 */
Object.assign(G, { planetMesh, planetSpin, planetTilt, planetUniforms, ringUniforms, saturnRing });
