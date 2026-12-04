import { G } from './shared.js';
import * as THREE from 'three';
import { OrbitControls } from '../lib/OrbitControls/OrbitControls.js';
import * as Astro from '../lib/astronomy/astronomy.js';

/* ============================ 时间/视角控制 ============================ */
/* 地理坐标 -> 世界方向（与地球贴图/自转保持一致） */
function geoDir(latDeg, lonDeg, date){
  const lat = latDeg*G.DEG, lon = lonDeg*G.DEG;
  const v = new THREE.Vector3(Math.cos(lat)*Math.cos(lon), Math.sin(lat), -Math.cos(lat)*Math.sin(lon));
  const t = Astro.MakeTime(date);
  const inv = Astro.InverseRotation(Astro.Rotation_EQJ_EQD(t));
  const ex = Astro.RotateVector(inv, {x:1,y:0,z:0});
  const ang = Math.atan2(ex.y,ex.x) + Astro.SiderealTime(t)*15*G.DEG;
  return v.applyAxisAngle(G.Y_AXIS, ang).normalize();
}
/* 设备时区 -> 初始镜头对准的地理坐标。
   优先用 IANA 时区名映射到代表城市；未收录的时区按 UTC 偏移估算经度、按区域估算纬度；
   完全取不到时区（或只有 UTC/GMT）时默认中国（35°N, 105°E）。 */
const TZ_COORDS = {
  'Asia/Shanghai':{lat:31.2,lon:121.5}, 'Asia/Chongqing':{lat:29.6,lon:106.5},
  'Asia/Harbin':{lat:45.8,lon:126.5}, 'Asia/Hong_Kong':{lat:22.3,lon:114.2},
  'Asia/Taipei':{lat:25.0,lon:121.5}, 'Asia/Tokyo':{lat:35.7,lon:139.7},
  'Asia/Seoul':{lat:37.6,lon:127.0}, 'Asia/Singapore':{lat:1.35,lon:103.8},
  'Asia/Bangkok':{lat:13.75,lon:100.5}, 'Asia/Jakarta':{lat:-6.2,lon:106.8},
  'Asia/Manila':{lat:14.6,lon:121.0}, 'Asia/Kolkata':{lat:22.6,lon:88.4},
  'Asia/Calcutta':{lat:22.6,lon:88.4}, 'Asia/Karachi':{lat:24.9,lon:67.0},
  'Asia/Dubai':{lat:25.2,lon:55.3}, 'Asia/Tehran':{lat:35.7,lon:51.4},
  'Asia/Riyadh':{lat:24.7,lon:46.7}, 'Asia/Jerusalem':{lat:31.8,lon:35.2},
  'Europe/London':{lat:51.5,lon:-0.13}, 'Europe/Paris':{lat:48.9,lon:2.35},
  'Europe/Berlin':{lat:52.5,lon:13.4}, 'Europe/Madrid':{lat:40.4,lon:-3.7},
  'Europe/Rome':{lat:41.9,lon:12.5}, 'Europe/Amsterdam':{lat:52.4,lon:4.9},
  'Europe/Moscow':{lat:55.8,lon:37.6}, 'Europe/Istanbul':{lat:41.0,lon:29.0},
  'America/New_York':{lat:40.7,lon:-74.0}, 'America/Chicago':{lat:41.9,lon:-87.6},
  'America/Denver':{lat:39.7,lon:-105.0}, 'America/Los_Angeles':{lat:34.0,lon:-118.2},
  'America/Toronto':{lat:43.7,lon:-79.4}, 'America/Vancouver':{lat:49.3,lon:-123.1},
  'America/Mexico_City':{lat:19.4,lon:-99.1}, 'America/Sao_Paulo':{lat:-23.5,lon:-46.6},
  'America/Argentina/Buenos_Aires':{lat:-34.6,lon:-58.4}, 'America/Santiago':{lat:-33.4,lon:-70.7},
  'Australia/Sydney':{lat:-33.9,lon:151.2}, 'Australia/Melbourne':{lat:-37.8,lon:145.0},
  'Australia/Perth':{lat:-32.0,lon:115.9}, 'Australia/Brisbane':{lat:-27.5,lon:153.0},
  'Pacific/Auckland':{lat:-36.9,lon:174.8}, 'Pacific/Honolulu':{lat:21.3,lon:-157.8},
  'Africa/Cairo':{lat:30.0,lon:31.2}, 'Africa/Lagos':{lat:6.5,lon:3.4},
  'Africa/Johannesburg':{lat:-26.2,lon:28.0}, 'Africa/Nairobi':{lat:-1.3,lon:36.8},
};
function homeGeo(){
  const fallback = {lat:35, lon:105};
  let tz = '';
  try{ tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; }catch(e){}
  if(!tz || /^(UTC|GMT|Etc\/UTC|Etc\/GMT)$/i.test(tz)) return fallback;
  if(TZ_COORDS[tz]) return TZ_COORDS[tz];
  // 未收录：由 UTC 偏移估算经度（每小时 15°），按区域估算纬度
  const offset = -new Date().getTimezoneOffset() / 60;
  if(!Number.isFinite(offset)) return fallback;
  const lon = Math.max(-180, Math.min(180, offset*15));
  const region = tz.split('/')[0];
  let lat = 35;
  if(region === 'Europe') lat = 50;
  else if(region === 'Africa') lat = 0;
  else if(region === 'Australia') lat = -25;
  else if(region === 'Pacific') lat = -15;
  else if(region === 'Atlantic') lat = 30;
  else if(region === 'Indian') lat = -20;
  else if(region === 'Antarctica') lat = -75;
  else if(region === 'America') lat = /Argentina|Sao_Paulo|Santiago|Buenos_Aires|Lima|Bogota|Caracas/.test(tz) ? -20 : 40;
  return {lat, lon};
}
const HOME = homeGeo();
function faceChina(){
  if(G.state.planet !== 'earth' || G.state.view !== 'close') return;
  G.camera.position.copy(geoDir(HOME.lat, HOME.lon, new Date(G.state.simTime))).multiplyScalar(G.camera.position.length());
  G.controls.target.set(0,0,0);
}
/* 从某天体中心指向地球的世界方向（用于初始对准朝向地球的一面） */
function earthFacingDir(body, date){
  if(body === Astro.Body.Moon) return G.moonPosAt(date).normalize().negate();
  const hb = Astro.HelioVector(body, date, false);
  const he = Astro.HelioVector(Astro.Body.Earth, date, false);
  return new THREE.Vector3(he.x-hb.x, he.z-hb.z, -(he.y-hb.y)).normalize();
}

function setPlanet(key){
  if(!G.PLANETS[key]) return;
  G.state.planet = key;
  const p = G.PLANETS[key];
  const kind = p.kind || 'planet';
  const isEarth = kind === 'earth';
  const isSpecial = kind === 'moon' || kind === 'sun';
  G.earthGroup.visible = isEarth;
  G.planetTilt.visible = kind === 'planet';
  G.specialGroup.visible = isSpecial;
  G.moonCentralPivot.visible = kind === 'moon';
  G.sunCentral.visible = kind === 'sun';
  G.sunHalo.visible = false;   // 由 setView 之后按天体类型重新开启
  G.moonPivot.visible = isEarth && G.state.moon;
  G.sunGroup.visible = G.state.sun && kind !== 'sun';
  // 观测太阳时太阳光芒淹没银河带，看不到银河 → 隐藏
  G.galaxyBand.visible = G.state.galaxy && kind !== 'sun';
  document.getElementById('bodyLabel').textContent = p.name + ' · ' + p.en;
  document.getElementById('statR').textContent = p.r.toLocaleString('en-US') + ' km';
  document.getElementById('statDay').textContent = G.fmtDur(p.rotH);
  document.getElementById('statYear').textContent = p.yearD === 0 ? '—' :
    (p.yearD >= 1000 ? Math.round(p.yearD).toLocaleString('en-US')+' d' : p.yearD.toFixed(2)+' d');
  document.querySelectorAll('.pbtn').forEach(b => b.classList.toggle('active', b.dataset.k === key));
  document.querySelectorAll('.tg[data-k="clouds"], .tg[data-k="lights"]').forEach(el=>{
    el.style.display = isEarth ? '' : 'none';
  });
  if(typeof syncRangeCtrl === 'function') syncRangeCtrl();
  if(kind === 'planet'){
    G.planetMesh.scale.setScalar(p.r/G.EARTH_R_KM);
    const dec = p.poleDec*G.DEG, ra = p.poleRa*G.DEG;
    const pole = new THREE.Vector3(Math.cos(dec)*Math.cos(ra), Math.sin(dec), -Math.cos(dec)*Math.sin(ra));
    G.planetTilt.quaternion.setFromUnitVectors(G.Y_AXIS, pole);
    G.planetUniforms.map.value = G.planetTex(p);
    const c = new THREE.Color(p.col);
    G.planetUniforms.atmoColor.value.copy(c);
    G.planetUniforms.atmoStrength.value = p.atmo;
    G.planetUniforms.gas.value = p.gas;
    G.ringUniforms.inner.value = p.r/G.EARTH_R_KM*1.24;
    G.ringUniforms.outer.value = p.r/G.EARTH_R_KM*2.28;
    G.saturnRing.geometry.dispose();
    G.saturnRing.geometry = new THREE.RingGeometry(G.ringUniforms.inner.value, G.ringUniforms.outer.value, 192, 1);
    G.saturnRing.visible = !!p.ring;
  }
  if(kind === 'sun' && G.state.view !== 'close') G.state.view = 'close';
  setView(G.state.view, true);
  G.sunHalo.visible = kind === 'sun';
}
var introDist = 4.0;
function setView(mode, force){
  G.intro = false; // 用户切换视角后立即停止入场动画，避免相机被拉回近地距离
  const prev = G.state.view;
  G.state.view = mode;
  G.lastEarthAngle = null;
  // 退出地面日食视角后恢复银河带开关
  if(G.state.eclipseMode && !G.state.galaxy){
    G.state.galaxy = true;
    document.querySelector('.tg[data-k="galaxy"]').classList.add('on');
    document.querySelector('.tg[data-k="galaxy"]').closest('.sw-item').classList.add('on');
  }
  const p = G.PLANETS[G.state.planet];
  const R = p.r / G.EARTH_R_KM;
  // 所有天体使用与地球相同的相对相机距离，因此视角中的视直径一致
  const dist = R * (window.innerWidth <= 640 ? 6.3 : 4.0);
  introDist = dist;
  const reposition = force || prev !== mode;
  if(mode === 'close'){
    G.controls.minDistance = R*1.15;
    G.controls.maxDistance = Math.max(12, R*8);
    G.controls.target.set(0, 0, 0);
    if(reposition){
      if(p.kind === 'earth'){
        G.camera.position.setLength(dist);   // 地球由 faceChina 决定初始朝向
      }else{
        // 其他天体初始对准朝向地球的一面（月球同时保证真实月相）
        G.camera.position.copy(earthFacingDir(p.body, new Date(G.state.simTime))).multiplyScalar(dist);
      }
    }
  }else if(mode === 'sky'){
    // 地面观星：相机固定在地表（35°N,105°E），随地球自转，抬头看天
    G.state.skyYaw = 0; G.state.skyPitch = 0.4;   // 视线初始略高于地平线
    G.state.skyAutoAim = true;                  // 首次自动对准太阳
    G.controls.enabled = false;                // 用自定义拖拽控制视线
    G.camera.fov = 75;                         // 广角，便于同时看到太阳与银河带
  }else if(mode === 'system'){
    G.controls.minDistance = 8; G.controls.maxDistance = 260;
    G.controls.target.set(0,0,0);
    if(reposition) G.camera.position.set(75,40,75);
  }else if(mode === 'moon'){
    G.controls.minDistance = 0.45; G.controls.maxDistance = 12;
    G.controls.target.copy(G.moonPivot.position);
    if(reposition) G.camera.position.copy(G.moonPivot.position).add(new THREE.Vector3(0,0.55,1.6));
  }
  G.state.eclipseMode = false;
  G.state.eclipseOverview = false;
  G.controls.enabled = (mode !== 'sky');
  G.controls.enablePan = true;
  G.controls.minAzimuthAngle = -Infinity; G.controls.maxAzimuthAngle = Infinity;
  G.controls.minPolarAngle = 0; G.controls.maxPolarAngle = Math.PI;
  G.camera.fov = (mode === 'sky') ? 75 : 42; G.camera.updateProjectionMatrix();
  G.corona.visible = false; G.sunBall.visible = false; G.sunHalo.visible = false;
  G.sunUniforms.flatGlow.value = 0;
  G.starUniforms.uSize.value = G.SUN_R*22.0; G.starUniforms.uPower.value = 1.0;
  G.galaxyBand.visible = G.state.galaxy && G.state.planet!=='sun';   // 退出地面日食后恢复银河带（太阳视角除外）
}

/* 地面观星：拖拽改变视线方向，滚轮改变视场角 */
let skyDrag = null;
G.renderer.domElement.addEventListener('pointerdown', e=>{
  if(G.state.view !== 'sky') return;
  skyDrag = { x:e.clientX, y:e.clientY, yaw:G.state.skyYaw||0, pitch:G.state.skyPitch||0.4 };
  G.renderer.domElement.setPointerCapture(e.pointerId);
});
G.renderer.domElement.addEventListener('pointermove', e=>{
  if(!skyDrag || G.state.view !== 'sky') return;
  G.state.skyYaw   = skyDrag.yaw   - (e.clientX - skyDrag.x)*0.003;
  G.state.skyPitch = Math.max(-0.15, Math.min(1.5, skyDrag.pitch + (e.clientY - skyDrag.y)*0.003));
});
G.renderer.domElement.addEventListener('pointerup', ()=>{ skyDrag = null; });
G.renderer.domElement.addEventListener('pointercancel', ()=>{ skyDrag = null; });
// 鼠标滚轮：控制时间轴前后（时间推进/倒退）；触控板双指捏合（ctrlKey）保留给缩放
G.renderer.domElement.addEventListener('wheel', e=>{
  if(e.ctrlKey) return;   // 触控板捏合 → 交给 OrbitControls / 下方 FOV 处理缩放
  e.preventDefault();
  e.stopImmediatePropagation();   // 阻止 OrbitControls 把普通滚轮当缩放
  // 滚轮滚动 → 时间前后，步长随刻度单位
  const step = rulerUnitMs * 3;
  G.state.simTime -= Math.sign(e.deltaY) * step;
  alignRulerToTime();
},{passive:false, capture:true});

// 触控板双指捏合缩放：普通视角调相机距离由 OrbitControls 处理；观星视角调 FOV
G.renderer.domElement.addEventListener('wheel', e=>{
  if(!e.ctrlKey || G.state.view !== 'sky') return;
  e.preventDefault();
  G.camera.fov = Math.max(20, Math.min(100, G.camera.fov + Math.sign(e.deltaY)*4));
  G.camera.updateProjectionMatrix();
},{passive:false});

const planetGrid = document.getElementById('planetGrid');
Object.values(G.PLANETS).forEach(p=>{
  const b = document.createElement('button');
  b.className='pbtn'; b.dataset.k=p.key;
  const img = document.createElement('img');
  img.className='pbtn-img'; img.alt=p.name;
  // 使用抠好图的透明 PNG 图标（土星保留环）
  img.src = G.TEX + 'icons/' + p.key + '.png';
  const name = document.createElement('span'); name.className='pbtn-name'; name.textContent=p.name;
  b.appendChild(img); b.appendChild(name);
  b.addEventListener('click',()=>setPlanet(p.key));
  planetGrid.appendChild(b);
});
const SPEEDS = [1, 10, 60, 600, 3600, 86400, 31536000];
const SPEED_LABELS = ['1× 真实时间', '10×', '1 分钟 / 秒', '10 分钟 / 秒', '1 小时 / 秒', '1 天 / 秒', '1 年 / 秒'];
const speedSlider = document.getElementById('sSpeed');
function applySpeed(i){
  i = Math.max(0, Math.min(SPEEDS.length-1, i|0));
  G.state.speed = SPEEDS[i];
  speedSlider.value = i;
  speedSlider.style.setProperty('--fill', (i/(SPEEDS.length-1)*100)+'%');
  document.getElementById('vSpeed').textContent = SPEED_LABELS[i];
  document.querySelectorAll('#speedTicks span').forEach(s=>s.classList.toggle('active', +s.dataset.i===i));
}
speedSlider.addEventListener('input', ()=>applySpeed(+speedSlider.value));
document.querySelectorAll('#speedTicks span').forEach(s=>s.addEventListener('click', ()=>applySpeed(+s.dataset.i)));
applySpeed(0);
document.getElementById('nowBtn').addEventListener('click',()=>{
  G.state.simTime = Date.now(); G.toError('已回到当前真实时刻（UTC）');
});
function bindRange(id, valId, fmt, apply){
  const el=document.getElementById(id), out=document.getElementById(valId);
  const upd=()=>{
    const v=parseFloat(el.value);
    el.style.setProperty('--fill', ((v-el.min)/(el.max-el.min)*100)+'%');
    out.textContent=fmt(v); apply(v);
  };
  el.addEventListener('input',upd); upd();
}
bindRange('sCloud','vCloud',v=>v+'%', v=>{ G.state.cloudAmount=v/100; G.cloudUniforms.amount.value=G.state.cloudAmount; });
bindRange('sLight','vLight',v=>Math.round(v)+'%', v=>{ G.state.nightIntensity=v/100; G.earthUniforms.nightIntensity.value=G.state.nightIntensity; });
// 云层/灯光拖动条：仅当地球且对应开关打开时显示
function syncRangeCtrl(){
  const isEarth = G.state.planet === 'earth';
  document.getElementById('cloudCtrl').style.display = (isEarth && G.state.clouds) ? '' : 'none';
  document.getElementById('lightCtrl').style.display = (isEarth && G.state.lights) ? '' : 'none';
}
document.querySelectorAll('.tg').forEach(tg=>{
  tg.addEventListener('click',()=>{
    const k=tg.dataset.k; G.state[k]=!G.state[k]; tg.classList.toggle('on',G.state[k]);
    tg.closest('.sw-item').classList.toggle('on',G.state[k]);
    if(k==='clouds'){ G.clouds.visible=G.state.clouds; syncRangeCtrl(); }
    if(k==='stars') G.starGroup.visible=G.state.stars;
    if(k==='galaxy') G.galaxyBand.visible=G.state.galaxy && G.state.planet!=='sun';
    if(k==='groundFrame'){ G.state.groundFrame=G.state[k]; G.lastEarthAngle=null; }
    if(k==='lights'){ G.earthUniforms.lightsOn.value=G.state.lights?1:0; syncRangeCtrl(); }
  });
});
syncRangeCtrl();
const panel=document.getElementById('panel'), toggleUI=document.getElementById('toggleUI');
// 电脑端默认收起面板；移动端保持展开
if(window.innerWidth > 640){ panel.classList.add('collapsed'); toggleUI.classList.add('show'); }
toggleUI.addEventListener('click',()=>{ panel.classList.remove('collapsed'); toggleUI.classList.remove('show'); });
// 电脑端：点击/操作面板以外的内容（3D 场景等）时自动收起面板
document.addEventListener('pointerdown', e=>{
  if(window.innerWidth <= 640) return;                 // 移动端底部抽屉不受影响
  if(panel.classList.contains('collapsed')) return;
  const t=e.target;
  if(t.closest('#panel') || t.closest('#toggleUI')) return; // 面板内与展开按钮不收起
  if(t.closest('#timeRuler')) return;                   // 桌面端时间轴被移到 body，属于面板 UI
  panel.classList.add('collapsed');
  toggleUI.classList.add('show');
});

/* 移动端底部抽屉：拖动顶部把手自由调整高度（上限 90vh） */
const dragHandle = document.getElementById('dragHandle');
let sheetDrag = null;
dragHandle.addEventListener('pointerdown', e=>{
  e.preventDefault();
  sheetDrag = { y:e.clientY, h:panel.getBoundingClientRect().height };
  dragHandle.setPointerCapture(e.pointerId);
  panel.style.transition = 'none';
  panel.style.overflowY = 'hidden';
});
dragHandle.addEventListener('pointermove', e=>{
  if(!sheetDrag) return;
  const max = window.innerHeight*0.9, min = 100;
  const h = Math.max(min, Math.min(max, sheetDrag.h + sheetDrag.y - e.clientY));
  panel.style.setProperty('--sheet-h', h+'px');
  panel.style.height = h+'px';
});
const endDrag = ()=>{ sheetDrag=null; panel.style.transition=''; panel.style.overflowY=''; };
dragHandle.addEventListener('pointerup', endDrag);
dragHandle.addEventListener('pointercancel', endDrag);
function placeTimeRuler(){
  const ruler = document.getElementById('timeRuler'), head = document.getElementById('panelHead');
  if(window.innerWidth > 640 && !window.matchMedia('(pointer:coarse)').matches){
    // 桌面端：移到 body，避免收起面板的 transform 让 fixed 相对面板定位
    if(ruler.parentElement !== document.body) document.body.appendChild(ruler);
  }else{
    if(ruler.parentElement !== head) head.insertBefore(ruler, head.firstChild);
  }
}
placeTimeRuler();
// 页面完全加载后再兜底一次，确保时间轴定位与刻度不遗漏
window.addEventListener('load', ()=>requestAnimationFrame(placeTimeRuler));
window.addEventListener('resize', ()=>{
  placeTimeRuler();
  if(window.innerWidth <= 640){
    const h = Math.min(panel.getBoundingClientRect().height, window.innerHeight*0.9);
    panel.style.setProperty('--sheet-h', h+'px'); panel.style.height = h+'px';
  }
});

/* 移动端时间刻度轴：拖动跳转时间；滚轮 / 双指缩放刻度（1 秒 ~ 1 年） */
const timeRuler = document.getElementById('timeRuler');
const rulerTrack = document.getElementById('rulerTrack');
const rulerUnitEl = document.getElementById('rulerUnit');
const PX_PER_TICK = 48, RULER_HALF = 20;   // 更长的静态刻度条：拖动期间无需重建 DOM
rulerTrack.style.width = ((2*RULER_HALF+1)*PX_PER_TICK)+'px';
rulerTrack.style.marginLeft = (-(2*RULER_HALF+1)*PX_PER_TICK/2)+'px';
const RULER_SUBS = 5;                       // 每两个主刻度间 5 条细刻度，分成 6 等份
const rulerSubMs = () => rulerUnitMs/(RULER_SUBS+1);
// 仅五档：1 秒 / 1 分 / 1 小时 / 1 天 / 1 年
const RULER_UNITS = [1000, 60000, 3600000, 86400000, 31536000000];
const RULER_NAMES = ['1 秒','1 分','1 小时','1 天','1 年'];
var rulerUnitIdx = 2, rulerUnitMs = RULER_UNITS[rulerUnitIdx];
var rulerDragging = false, rulerDrag = null, lastRulerX = 0;
const rulerPointers = new Map();
var rulerPinch = null;
function fmtTick(d, ms){
  const p = n => String(n).padStart(2,'0');
  if(ms < 60000)   return p(d.getUTCHours())+':'+p(d.getUTCMinutes())+':'+p(d.getUTCSeconds());
  if(ms < 86400000) return p(d.getUTCHours())+':'+p(d.getUTCMinutes());
  if(ms < 2592000000) return p(d.getUTCMonth()+1)+'-'+p(d.getUTCDate());
  if(ms < 31536000000) return d.getUTCFullYear()+'-'+p(d.getUTCMonth()+1);
  return String(d.getUTCFullYear());
}
const fmtUnitName = () => RULER_NAMES[rulerUnitIdx];
var rulerRenderedBase = 0;
function renderRuler(baseMs){
  const unit = rulerUnitMs;
  const base = Math.floor(baseMs/unit)*unit;   // 主刻度标签仍对齐整点
  rulerRenderedBase = base;
  let html = '';
  for(let i=-RULER_HALF; i<=RULER_HALF; i++){
    const major = (i+RULER_HALF)%3 === 0;
    let subs = '';
    for(let k=1; k<=RULER_SUBS; k++){
      const h = k===3 ? 7 : (k%2===0 ? 5 : 3);
      subs += '<i style="left:'+(k/(RULER_SUBS+1)*100)+'%;height:'+h+'px"></i>';
    }
    html += '<span class="'+(major?'major':'')+'"><em>'+fmtTick(new Date(base+i*unit),unit)+'</em>'+subs+'</span>';
  }
  rulerTrack.innerHTML = html;
  rulerUnitEl.textContent = fmtUnitName()+'/刻度';
}
// 当前时间相对「已渲染刻度条」的像素偏移。
// 必须基于已渲染的 base，而不是每次重新 floor(t)：否则时间跨过整刻度时
// 基准会突然跳一格、但 DOM 没重建，导致刻度轴在同一位置反复抖动。
function rulerOffsetMs(t){
  return -((t - rulerRenderedBase)/rulerUnitMs)*PX_PER_TICK;
}
// 让中央指针精确指向当前时间（可停在细刻度上）
function alignRulerToTime(){
  rulerTrack.style.transform = 'translateX('+rulerOffsetMs(G.state.simTime)+'px)';
}
var rulerRenderTimer = null;
function scheduleRulerRender(animate){
  // 连续缩放时只在停止后重绘一次刻度，避免逐帧重排造成闪动
  clearTimeout(rulerRenderTimer);
  rulerRenderTimer = setTimeout(()=>{
    rulerRenderTimer = null;
    const oldTransform = rulerTrack.style.transform;
    renderRuler(G.state.simTime);
    if(animate){
      rulerTrack.style.transform = oldTransform;
      rulerTrack.classList.add('zooming');
      void rulerTrack.offsetWidth;   // 强制重排，确保过渡从旧位置开始
    }
    alignRulerToTime();
    if(animate) setTimeout(()=>rulerTrack.classList.remove('zooming'), 300);
    if(rulerDrag){
      rulerDrag.base = rulerRenderedBase;
      rulerDrag.off = rulerOffsetMs(G.state.simTime);
      rulerDrag.x = lastRulerX;
    }
  }, 100);
}
function setRulerUnit(idx){
  idx = Math.max(0, Math.min(RULER_UNITS.length-1, idx));
  if(idx === rulerUnitIdx) return;
  rulerUnitIdx = idx;
  rulerUnitMs = RULER_UNITS[idx];
  rulerUnitEl.textContent = fmtUnitName()+'/刻度';   // 档位文字即时反馈
  scheduleRulerRender(true);
}
renderRuler(G.state.simTime);
alignRulerToTime();
timeRuler.addEventListener('pointerdown', e=>{
  e.preventDefault();
  rulerTrack.classList.remove('zooming');   // 拖动时不带缩放动画，避免拖影
  clearTimeout(rulerRenderTimer); rulerRenderTimer = null;
  timeRuler.setPointerCapture(e.pointerId);
  rulerPointers.set(e.pointerId,{x:e.clientX});
  lastRulerX = e.clientX;
  if(rulerPointers.size === 1){
    rulerDragging = true;
    // 以主刻度为基准记录当前偏移，拖动起点不会跳回大刻度
    rulerDrag = {
      x:e.clientX,
      base:rulerRenderedBase,
      off:rulerOffsetMs(G.state.simTime)
    };
  }else if(rulerPointers.size === 2){
    rulerDragging = false; rulerDrag = null;
    const pts = [...rulerPointers.values()];
    rulerPinch = { dist:Math.max(1,Math.abs(pts[0].x-pts[1].x)), idx:rulerUnitIdx };
    alignRulerToTime();
  }
});
timeRuler.addEventListener('pointermove', e=>{
  if(!rulerPointers.has(e.pointerId)) return;
  rulerPointers.get(e.pointerId).x = e.clientX;
  lastRulerX = e.clientX;
  if(rulerPointers.size >= 2 && rulerPinch){
    const pts = [...rulerPointers.values()];
    const ratio = Math.max(0.05, Math.abs(pts[0].x-pts[1].x)/rulerPinch.dist);
    setRulerUnit(rulerPinch.idx - Math.round(Math.log2(ratio)));   // 双指张开更细致，按档位切换
    return;
  }
  if(!rulerDragging || !rulerDrag) return;
  // 拖动全程连续平移，不做任何按细刻度的回绕，避免轨道跳变抖动
  let total = rulerDrag.off + (e.clientX - rulerDrag.x);
  if(Math.abs(total) > PX_PER_TICK*(RULER_HALF-4)){
    // 仅有拖出刻度条范围时才重建一次，并保持视觉位置连续
    G.state.simTime = rulerDrag.base - total/PX_PER_TICK*rulerUnitMs;
    renderRuler(rulerDrag.base - Math.round(total/PX_PER_TICK)*rulerUnitMs);
    rulerDrag.base = rulerRenderedBase;
    rulerDrag.off = rulerOffsetMs(G.state.simTime);
    rulerDrag.x = e.clientX;
    total = rulerDrag.off;
  }
  G.state.simTime = rulerDrag.base - total/PX_PER_TICK*rulerUnitMs;
  rulerTrack.style.transform = 'translateX('+total+'px)';
});
const endRuler = e=>{
  rulerPointers.delete(e.pointerId);
  if(rulerPointers.size < 2) rulerPinch = null;
  if(rulerPointers.size > 0) return;
  rulerDragging = false; rulerDrag = null;
  // 松手时吸附到最近的细刻度（主刻度的 1/6）
  const sub = rulerSubMs();
  G.state.simTime = Math.round(G.state.simTime/sub)*sub;
  renderRuler(G.state.simTime);
  alignRulerToTime();
};
timeRuler.addEventListener('pointerup', endRuler);
timeRuler.addEventListener('pointercancel', endRuler);
timeRuler.addEventListener('wheel', e=>{
  e.preventDefault();
  if(e.ctrlKey){ setRulerUnit(rulerUnitIdx + (e.deltaY<0 ? -1 : 1)); return; }  // 捏合切刻度
  // 普通滚轮：时间前后（与场景一致）
  G.state.simTime -= Math.sign(e.deltaY) * rulerUnitMs * 3;
  alignRulerToTime();
},{passive:false});

setPlanet('earth');
faceChina();   // 初始视角按设备时区对准所在地（无法判断时区则默认中国）


/* 挂接共享符号 */
Object.assign(G, { HOME, PX_PER_TICK, RULER_HALF, alignRulerToTime, applySpeed, geoDir, introDist, placeTimeRuler, renderRuler, rulerDragging, rulerOffsetMs, rulerPinch, rulerRenderTimer, rulerRenderedBase, rulerTrack, rulerUnitMs, setPlanet, setView });
