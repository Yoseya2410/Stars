import { G } from './shared.js';

/* ============================ 共享 GLSL ============================ */
const COLOR_FNS = `
vec3 ACESFilm(vec3 x){
  float a=2.51,b=0.03,c=2.43,d=0.59,e=0.14;
  return clamp((x*(a*x+b))/(x*(c*x+d)+e),0.0,1.0);
}
vec3 linearToSRGB(vec3 c){
  return mix(c*12.92, 1.055*pow(max(c,vec3(0.0)),vec3(1.0/2.4))-0.055, step(vec3(0.0031308),c));
}
vec3 finalize(vec3 c){ return linearToSRGB(ACESFilm(max(c,vec3(0.0)))); }
// 两个圆盘的遮挡面积比（r1 为被遮挡圆盘，如太阳）
float diskOverlap(float r1, float r2, float d){
  if(d >= r1+r2) return 0.0;
  if(d <= abs(r1-r2)) return (min(r1,r2)*min(r1,r2))/(r1*r1);
  float x = clamp((d*d+r1*r1-r2*r2)/(2.0*d*r1),-1.0,1.0);
  float y = clamp((d*d+r2*r2-r1*r1)/(2.0*d*r2),-1.0,1.0);
  float a1 = r1*r1*acos(x);
  float a2 = r2*r2*acos(y);
  float a3 = 0.5*sqrt(max(0.0,(-d+r1+r2)*(d+r1-r2)*(d-r1+r2)*(d+r1+r2)));
  return clamp((a1+a2-a3)/(3.14159265*r1*r1),0.0,1.0);
}
`;
const VERT = `
varying vec2 vUv;
varying vec3 vNormalW;
varying vec3 vPosW;
void main(){
  vUv = uv;
  vec4 wp = modelMatrix * vec4(position,1.0);
  vPosW = wp.xyz;
  vNormalW = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;


/* 挂接共享符号 */
Object.assign(G, { COLOR_FNS, VERT });
