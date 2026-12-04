import { G } from './shared.js';
import * as THREE from 'three';
import { STARS } from '../lib/star-catalog/star-catalog.js';

/* ============================ 星空（HYG v38 真实恒星） ============================ */
const starGroup = new THREE.Group(); G.scene.add(starGroup);
function buildStars(){
  const n = STARS.length;
  const pos = new Float32Array(n*3), col = new Float32Array(n*3), sz = new Float32Array(n);
  const R = 40000;
  for(let i=0;i<n;i++){
    const [ra, dec, mag, ci] = STARS[i];
    const cd = Math.cos(dec);
    pos[i*3]   = cd*Math.cos(ra)*R;   // 世界 X = 赤道 x
    pos[i*3+1] = Math.sin(dec)*R;     // 世界 Y = 赤道 z（北天极）
    pos[i*3+2] = -cd*Math.sin(ra)*R;  // 世界 Z = -赤道 y
    // B-V 色指数 -> 恒星色温：蓝白 -> 黄白 -> 橙红
    const t = Math.max(0, Math.min(1, (ci+0.35)/1.95));
    let r,g,b;
    if(t < 0.55){ const k=t/0.55; r=0.62+0.38*k; g=0.74+0.23*k; b=1.0-0.12*k; }
    else { const k=(t-0.55)/0.45; r=1.0; g=0.97-0.31*k; b=0.88-0.45*k; }
    const br = Math.max(0.34, Math.min(1, 1.32 - mag*0.07));
    col[i*3]=r*br; col[i*3+1]=g*br; col[i*3+2]=b*br;
    sz[i] = Math.max(1.15, Math.min(4.6, 4.0 - mag*0.42)) * G.renderer.getPixelRatio();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos,3));
  geo.setAttribute('color', new THREE.BufferAttribute(col,3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(sz,1));
  const mat = new THREE.ShaderMaterial({
    vertexShader:`
      attribute float aSize;
      varying vec3 vCol;
      void main(){
        vCol = color;
        gl_PointSize = aSize;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0);
      }`,
    fragmentShader:`
      varying vec3 vCol;
      void main(){
        vec2 p = gl_PointCoord - 0.5;
        float r = length(p);
        if(r>0.5) discard;
        float a = smoothstep(0.5, 0.06, r);
        gl_FragColor = vec4(vCol*a, a);
      }`,
    vertexColors:true, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending,
  });
  starGroup.add(new THREE.Points(geo, mat));
}
buildStars();

/* 银河带：NOIRLab/Gaia 真实全天银河照片（去点星，仅保留弥散带与暗尘埃），按真实银道坐标映射到天球 */
const galaxyBand = (()=>{
  const eq = (raDeg,decDeg)=>{
    const ra=raDeg*Math.PI/180, dec=decDeg*Math.PI/180, cd=Math.cos(dec);
    return new THREE.Vector3(cd*Math.cos(ra), Math.sin(dec), -cd*Math.sin(ra));
  };
  const ngp = eq(192.85948, 27.12825);      // 北银极 (l,b 坐标的 +b 极)
  const gc  = eq(266.40510, -28.936175);    // 银心 (l=0,b=0)
  const perp = new THREE.Vector3().crossVectors(ngp, gc).normalize();  // l 增大方向
  const gtex = G.loader.load('textures/milkyway.jpg');
  gtex.colorSpace = THREE.SRGBColorSpace;
  gtex.anisotropy = G.renderer.capabilities.getMaxAnisotropy();
  const mat = new THREE.ShaderMaterial({
    uniforms:{ uTex:{value:gtex}, uNGP:{value:ngp}, uGC:{value:gc}, uPerp:{value:perp}, uSunDir:{value:new THREE.Vector3(0,0,1)} },
    vertexShader:`
      varying vec3 vDir;
      void main(){
        vDir = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0);
      }`,
    fragmentShader:`
      uniform sampler2D uTex;
      uniform vec3 uNGP, uGC, uPerp, uSunDir;
      varying vec3 vDir;
      void main(){
        vec3 d = normalize(vDir);
        float b = asin(clamp(dot(d, uNGP), -1.0, 1.0));          // 银纬
        float l = atan(dot(d, uPerp), dot(d, uGC));              // 银经，银心 l=0
        vec2 uv = vec2(0.5 + l/6.2831853, 0.5 + b/3.14159265);  // 银心居中、北银极在上
        vec3 c = texture2D(uTex, uv).rgb;
        // 银道面外的点星属于原图噪声（本项目已有真实 HYG 星表），用银纬衰减压掉，只留银河带
        float band = exp(-pow(abs(b)/0.32, 2.0));
        c *= band;
        // 太阳光淹没：离太阳越近银河越淡，远离太阳才清晰
        float sunSep = acos(clamp(dot(d, uSunDir), -1.0, 1.0));   // 与太阳的角距
        float sunFade = smoothstep(0.16, 1.15, sunSep);           // ~9°内几乎不可见，~66°外完全清晰
        c *= sunFade;
        // 作为暗背景：整体压暗，避免喧宾夺主遮挡星体
        c *= 0.42;
        gl_FragColor = vec4(c, 1.0);
      }`,
    side:THREE.BackSide, transparent:true, depthWrite:false, depthTest:true,
    blending:THREE.AdditiveBlending,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(39500, 96, 64), mat);
  mesh.renderOrder = -10;
  mesh.visible = G.state.galaxy;
  G.scene.add(mesh);
  return mesh;
})();


/* 挂接共享符号 */
Object.assign(G, { galaxyBand, starGroup });
