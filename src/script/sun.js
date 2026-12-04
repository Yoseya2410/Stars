import { G } from './shared.js';
import * as THREE from 'three';

/* ============================ 太阳 ============================ */
const sunGroup = new THREE.Group(); G.scene.add(sunGroup);
const sunUniforms = { sunMap:{value:G.sunMap}, time:{value:0}, cameraPosW:{value:new THREE.Vector3()}, flatGlow:{value:0} };
const sunMat = new THREE.ShaderMaterial({
  uniforms:sunUniforms, vertexShader:G.VERT,
  fragmentShader:G.COLOR_FNS + `
  uniform sampler2D sunMap;
  uniform float time, flatGlow;
  uniform vec3 cameraPosW;
  varying vec2 vUv;
  varying vec3 vNormalW, vPosW;
  void main(){
    // 地面日食：日面应为均匀发光的白炽圆盘，不显示纹理与临边昏暗
    if(flatGlow > 0.5){ gl_FragColor = vec4(finalize(vec3(1.0,0.95,0.84)*2.4), 1.0); return; }
    vec3 N = normalize(vNormalW);
    // 只让经度方向缓慢流动；纬度必须固定，否则两极会被采样到贴图边缘并拉伸成条纹
    vec2 uv = vec2(vUv.x + time*0.004, clamp(vUv.y, 0.002, 0.998));
    vec3 tex = texture2D(sunMap, uv).rgb;
    // 等距圆柱贴图在两极会把所有经度挤到一点，形成放射状拉伸；向极区平均色平滑过渡
    float pole = smoothstep(0.88, 0.998, abs(vUv.y-0.5)*2.0);
    tex = mix(tex, vec3(0.99,0.57,0.13), pole*0.92);
    float mu = max(dot(N, normalize(cameraPosW - vPosW)), 0.0);
    float limb = 0.58 + 0.42*pow(mu, 0.65);
    vec3 hot  = vec3(1.0, 0.97, 0.87);
    vec3 warm = vec3(1.0, 0.72, 0.44);
    vec3 tint = mix(warm, hot, pow(mu, 0.55));
    // 不叠加白色中心高光，避免米粒组织被白雾盖住；仅用极轻暖色提亮
    vec3 col = tex * limb * tint * 1.10;
    col += vec3(1.0,0.72,0.38) * pow(mu, 10.0) * 0.05;
    gl_FragColor = vec4(finalize(col), 1.0);
  }`
});
const sunBall = new THREE.Mesh(new THREE.SphereGeometry(G.SUN_R, 64, 48), sunMat);
sunBall.visible = false; sunGroup.add(sunBall);

const starUniforms = { time:{value:0}, uSize:{value:G.SUN_R*22.0}, uPower:{value:1.0} };
const starMat = new THREE.ShaderMaterial({
  uniforms:starUniforms, transparent:true, blending:THREE.AdditiveBlending, depthWrite:false, depthTest:true,
  vertexShader:`
    uniform float uSize;
    varying vec2 vUv;
    void main(){
      vUv = uv;
      vec4 mv = modelViewMatrix * vec4(0.0,0.0,0.0,1.0);
      mv.xy += position.xy * uSize;
      gl_Position = projectionMatrix * mv;
    }`,
  fragmentShader:`
    uniform float time, uPower;
    varying vec2 vUv;
    float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
    float noise(vec2 p){
      vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);
    }
    void main(){
      vec2 p = (vUv - 0.5) * 2.0;
      float r = length(p);
      if(r > 1.0) discard;
      float core = exp(-r*r*14.0);
      float glow = exp(-r*r*4.6);
      float halo = exp(-pow(r*1.95,1.5));
      float n  = noise(p*6.0 + vec2(time*0.03,-time*0.02));
      float n2 = noise(p*2.5 - vec2(time*0.015));
      glow *= 0.92 + 0.12*n;
      halo *= 0.82 + 0.26*n2;
      float pulse = 0.96 + 0.04*sin(time*1.7) + 0.02*sin(time*0.63);
      vec3 col = vec3(1.0,1.0,1.0)*core*3.6 + vec3(1.0,0.97,0.88)*glow*1.75 + vec3(1.0,0.82,0.55)*halo*0.42;
      gl_FragColor = vec4(col*pulse*uPower, 1.0);
    }`
});
const starburst = new THREE.Mesh(new THREE.PlaneGeometry(1,1), starMat);
sunGroup.add(starburst);

// 日面视角的日冕：启用日食观测时显示
const coronaUniforms = { uSize:{value:G.SUN_R*9.0}, time:{value:0} };
const coronaMat = new THREE.ShaderMaterial({
  uniforms:coronaUniforms, transparent:true, blending:THREE.AdditiveBlending, depthWrite:false, depthTest:true,
  vertexShader:`
    uniform float uSize;
    varying vec2 vUv;
    void main(){
      vUv = uv;
      vec4 mv = modelViewMatrix * vec4(0.0,0.0,0.0,1.0);
      mv.xy += position.xy * uSize;
      gl_Position = projectionMatrix * mv;
    }`,
  fragmentShader:`
    uniform float time;
    varying vec2 vUv;
    float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
    float noise(vec2 p){
      vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);
    }
    void main(){
      vec2 p=(vUv-0.5)*2.0;
      float r=length(p);
      if(r>1.0) discard;
      // 光晕起点略落到太阳盘内侧：被球体遮挡的部分不可见，盘缘外无缝衔接，避免黑色轮廓线
      float edge = 0.215;
      float x = max(0.0, r-edge);
      // 纯径向衰减，无方位噪声：光晕完全均匀，不出现弧线或不均匀暗带
      float inten = exp(-x*4.6);
      vec3 c = mix(vec3(1.0,0.95,0.84), vec3(0.82,0.88,1.0), smoothstep(edge,0.72,r)*0.45);
      gl_FragColor = vec4(c*inten*0.95, inten);
    }`
});
const corona = new THREE.Mesh(new THREE.PlaneGeometry(1,1), coronaMat);
corona.visible = false; sunGroup.add(corona);


/* 挂接共享符号 */
Object.assign(G, { corona, coronaMat, coronaUniforms, starUniforms, sunBall, sunGroup, sunMat, sunUniforms });
