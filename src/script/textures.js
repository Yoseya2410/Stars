import { G } from './shared.js';
import * as THREE from 'three';

/* ============================ 纹理 ============================ */
const manager = new THREE.LoadingManager();
const pct = document.getElementById('loadpct');
const loadbar = document.getElementById('loadbar');
// 进度条平滑推进：显示值缓动追赶真实值，并保证至少约 1.2s 的可见加载过程
var loadTarget = 0, loadShown = 0, loadDone = false, loadT0 = performance.now();
function setLoadPct(p){ loadTarget = p; }
function paintLoad(){
  // 时间驱动保证约 1.4s 平滑爬升，同时跟随真实加载进度（取较大者）
  const elapsed = performance.now() - loadT0;
  const floorPct = Math.min(100, elapsed / 1400 * 100);
  const goal = Math.max(loadTarget, floorPct);
  // 缓动 + 最小步进，避免低帧率下逼近 100% 过慢
  loadShown = Math.min(goal, loadShown + Math.max(0.6, (goal - loadShown) * 0.18));
  const shown = Math.round(loadShown);
  pct.textContent = shown+'%';
  loadbar.style.width = shown+'%';
  if(loadShown >= 99.4){
    pct.textContent='100%'; loadbar.style.width='100%';
    if(loadDone) finishLoad();
    return;
  }
  requestAnimationFrame(paintLoad);
}
function finishLoad(){
  if(finishLoad.done) return; finishLoad.done = true;
  setTimeout(()=>{
    document.getElementById('loader').classList.add('hidden');
    G.introStart();
    // 布局稳定后重新定位+重绘时间轴，避免偶发未加载/定位失效
    requestAnimationFrame(()=>{ if(typeof G.placeTimeRuler==='function') G.placeTimeRuler(); if(typeof G.alignRulerToTime==='function') G.alignRulerToTime(); });
  }, 200);
}
requestAnimationFrame(paintLoad);
manager.onStart = ()=>{ setLoadPct(0); };
manager.onProgress = (_u, loaded, total)=>{ setLoadPct(Math.round(loaded/total*100)); };
manager.onLoad = ()=>{ setLoadPct(100); loadDone = true; };
manager.onError = u => console.warn('纹理加载失败:', u);
const loader = new THREE.TextureLoader(manager);
const TEX = 'earth-textures/';
function loadTex(file, srgb){
  const t = loader.load(TEX+file);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = G.renderer.capabilities.getMaxAnisotropy();
  t.wrapS = THREE.RepeatWrapping;
  return t;
}
const dayMap   = loadTex('earth_day_4k.jpg', true);
const nightMap = loadTex('earth_lights_2048.png', true);
const specMap  = loadTex('earth_specular_2048.jpg', false);
const normMap  = loadTex('earth_normal_2048.jpg', false);
const cloudMap = loadTex('cloud_alpha.png', false);
const moonMap  = loadTex('moon_2k.jpg', true);
const sunMap   = loadTex('planets/sun_hd.jpg', true);
const texCache = new Map();
function fallbackTex(hex){
  const c = document.createElement('canvas'); c.width = c.height = 4;
  const g = c.getContext('2d'); g.fillStyle = '#'+hex.toString(16).padStart(6,'0'); g.fillRect(0,0,4,4);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function planetTex(p){
  if(texCache.has(p.key)) return texCache.get(p.key);
  const t = loader.load(TEX+'planets/'+p.tex, undefined, undefined, ()=>{
    console.warn('使用纯色替代纹理:', p.tex);
    const f = fallbackTex(p.col);
    texCache.set(p.key, f);
    if(G.planetUniforms.map) G.planetUniforms.map.value = f;
  });
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = G.renderer.capabilities.getMaxAnisotropy();
  t.wrapS = THREE.RepeatWrapping;
  texCache.set(p.key, t);
  return t;
}


/* 挂接共享符号 */
Object.assign(G, { TEX, cloudMap, dayMap, loadTex, loader, moonMap, nightMap, normMap, planetTex, specMap, sunMap });
