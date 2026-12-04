import { G } from './shared.js';
import * as THREE from 'three';
import * as Astro from '../lib/astronomy/astronomy.js';

/* ============================ 主循环 ============================ */
var intro=false, introT=0;   // var 提前声明，供 setView 在初始化阶段调用
function introStart(){ if(G.state.planet === 'earth' && G.state.view === 'close'){ intro=true; introT=0; } }
const clock = new THREE.Clock();
const tmpMoon = new THREE.Vector3();

function animate(){
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.1);
  if(!G.rulerDragging) G.state.simTime += dt * G.state.speed * 1000;
  const date = new Date(G.state.simTime);
  const t = Astro.MakeTime(date);

  const body = G.PLANETS[G.state.planet];
  const kind = body.kind || 'planet';
  const s = G.sunInfo(body.body, date);
  const m = G.moonPosAt(date);
  tmpMoon.copy(m);
  // 外行星处太阳真实距离超出相机远裁面：仅缩放“可见光斑”的显示距离，光照计算仍用真实距离
  const realSunDist = Math.max(s.pos.length(), 1e-6);
  const drawSunDist = kind === 'sun' ? 1 : Math.min(realSunDist, 38000);
  G.sunGroup.position.copy(s.dir).multiplyScalar(drawSunDist);
  const sunScale = kind === 'sun' ? 1 : drawSunDist / realSunDist;
  G.starUniforms.uSize.value = (G.state.eclipseMode ? G.SUN_R*1.1 : G.SUN_R*22.0) * sunScale;
  G.coronaUniforms.uSize.value = G.SUN_R*9.0 * sunScale;

  // 地面观星：站在地表（35°N,105°E）仰望天空。相机位置由 G.geoDir 随地球自转，
  // 视线方向在地表局部坐标系中由 yaw/pitch 决定 → 星空/银河带绕天极东升西落，太阳按历表移动。
  if(G.state.view === 'sky' && kind === 'earth'){
    const up = G.geoDir(35, 105, date);                       // 当地天顶（随地球自转）
    G.camera.position.copy(up).multiplyScalar(1.006);         // 地表上方
    // 当地水平面基底：天顶为 up，北向取靠近天极方向，东向 = 北×天顶
    const north = G.Y_AXIS.clone().addScaledVector(up, -G.Y_AXIS.dot(up)).normalize();
    const east = new THREE.Vector3().crossVectors(north, up).normalize();
    // 首次进入地面观星：自动把视线对准太阳（若在地平线上），便于观察太阳相对银河带的方位
    if(G.state.skyAutoAim){
      const sunDir = s.dir;   // 从地心指向太阳（惯性系）
      const sy = sunDir.dot(east), sn = sunDir.dot(north), su = sunDir.dot(up);
      G.state.skyYaw = Math.atan2(sy, sn);
      G.state.skyPitch = Math.asin(Math.max(-1,Math.min(1,su)));
      G.state.skyAutoAim = false;
    }
    const yaw = G.state.skyYaw||0, pitch = G.state.skyPitch||0.4;
    // 视线：先水平（cos pitch），再抬升（sin pitch）朝天顶
    const look = north.clone().multiplyScalar(Math.cos(pitch)*Math.cos(yaw))
      .addScaledVector(east, Math.cos(pitch)*Math.sin(yaw))
      .addScaledVector(up, Math.sin(pitch));
    G.camera.up.copy(up);                                    // 天顶朝上，真实地平线观感
    G.camera.lookAt(G.camera.position.clone().add(look));
  }

  // 地面观测参考系：相机随地球自转绕地轴同步旋转，使地表相对相机静止，
  // 而惯性系中的恒星/银河带/太阳相对相机绕天极做真实周日视运动（东升西落）。
  if(G.state.groundFrame && kind === 'earth' && G.state.view === 'close' && !G.state.eclipseMode){
    const ea = G.earthAngleAt(date);
    if(G.lastEarthAngle !== null){
      let d = ea - G.lastEarthAngle;
      while(d >  Math.PI) d -= Math.PI*2;   // 跨 ±π 取最短增量，避免跳变
      while(d < -Math.PI) d += Math.PI*2;
      if(d !== 0) G.camera.position.applyAxisAngle(G.Y_AXIS, d);
    }
    G.lastEarthAngle = ea;
  }

  if(kind === 'earth'){
    const ea = G.earthAngleAt(date);
    G.earth.rotation.y = ea;
    const daysSince = G.state.simTime/86400000 - Date.now()/86400000;
    G.clouds.rotation.y = ea + daysSince*G.TAU/5.0;
    G.earthUniforms.sunDir.value.copy(s.dir);
    G.earthUniforms.sunPos.value.copy(s.pos);
    G.earthUniforms.moonPos.value.copy(m);
    G.earthUniforms.moonOn.value = G.state.moon && G.moonPivot.visible ? 1 : 0;
    G.cloudUniforms.sunDir.value.copy(s.dir);
    G.cloudUniforms.sunPos.value.copy(s.pos);
    G.cloudUniforms.moonPos.value.copy(m);
    G.cloudUniforms.moonOn.value = G.earthUniforms.moonOn.value;
    G.atmoUniforms.sunDir.value.copy(s.dir);
  }else if(kind === 'planet'){
    G.planetSpin.rotation.y = G.planetAngleAt(G.state.planet, date);
    G.planetUniforms.sunDir.value.copy(s.dir);
    G.ringUniforms.sunDir.value.copy(s.dir);
  }else if(kind === 'moon'){
    // 中心观测月球：让正面始终朝向真实地球方向（潮汐锁定）
    const earthDir = m.clone().normalize().negate().multiplyScalar(10);
    G.moonCentralPivot.lookAt(earthDir);
    G.centralMoonUniforms.sunDir.value.copy(s.dir);
  }

  G.moonPivot.position.copy(m);
  G.moonPivot.lookAt(0,0,0);   // 潮汐锁定：永远同一面朝地球
  G.moonUniforms.sunPos.value.copy(s.pos);
  // 真实月食判定：从月球看地球是否遮住太阳，只有月食时才给月面染色
  const sm = G.sunInfo(Astro.Body.Moon, date);
  const toEarthW = m.clone().negate().normalize();
  const sep = Math.acos(Math.max(-1, Math.min(1, toEarthW.dot(sm.dir))));
  const earthAng = Math.asin(Math.min(1, 1/m.length()));
  const sunAng = Math.asin(Math.min(1, G.SUN_R/sm.pos.length()));
  G.moonUniforms.earthShadow.value = sep < earthAng + sunAng ? 1 : 0;
  G.centralMoonUniforms.toEarth.value.copy(toEarthW);
  G.centralMoonUniforms.sunAng.value = sunAng;
  G.centralMoonUniforms.earthAng.value = earthAng;
  G.centralMoonUniforms.eclipsed.value = G.moonUniforms.earthShadow.value;

  // 日食总览：在本影落点显示暗斑，让背阳侧视角也能看到被遮挡的区域
  G.umbraMarker.visible = !!G.state.eclipseOverview && kind === 'earth';
  if(G.umbraMarker.visible){
    const hp = G.shadowHitDir(date).multiplyScalar(1.012);
    G.umbraMarker.position.copy(hp);
    G.umbraMarker.lookAt(hp.clone().multiplyScalar(2));
  }

  G.sunUniforms.time.value = G.solarSpinTime(date);   // 太阳自转跟随模拟时间，时间轴拖动后日面纹理同步
  // 日食场景（地面视角 / 下一次日食总览）冻结光晕脉动，避免太阳闪烁
  if(!G.state.eclipseMode && G.sunUniforms.flatGlow.value < 0.5) G.starUniforms.time.value += dt;
  G.coronaUniforms.time.value += dt;

  if(G.state.view === 'moon' && G.state.planet === 'earth' && !G.state.eclipseMode){
    const off = G.camera.position.clone().sub(G.controls.target);
    G.controls.target.copy(m);
    G.camera.position.copy(m).add(off);
  }
  if(intro && introT<1 && G.state.planet==='earth' && G.state.view==='close'){
    introT=Math.min(introT+dt/1.8,1);
    const e=1-Math.pow(1-introT,3);
    G.camera.position.setLength(G.introDist+(1-e)*1.8);
  }

  G.scene.updateMatrixWorld();
  G.earthUniforms.cameraPosW.value.copy(G.camera.position);
  G.cloudUniforms.cameraPosW.value.copy(G.camera.position);
  G.atmoUniforms.cameraPosW.value.copy(G.camera.position);
  G.planetUniforms.cameraPosW.value.copy(G.camera.position);
  G.centralMoonUniforms.cameraPosW.value.copy(G.camera.position);
  G.moonUniforms.cameraPosW.value.copy(G.camera.position);
  G.sunUniforms.cameraPosW.value.copy(G.camera.position);

  const phaseAngle = Astro.MoonPhase(t);
  document.getElementById('phaseInfo').textContent = G.fmtDate(date) + ' ' + G.fmtClock(date) +
    ' · 月相 ' + G.moonPhaseName(t) + ' ' + Math.round((1-Math.cos(phaseAngle*G.DEG))/2*100) + '%';

  // 时间流逝时刻度轴跟随滚动，中央指针始终对应当前时间
  if(!G.rulerDragging && !G.rulerPinch && !G.rulerRenderTimer && !G.rulerTrack.classList.contains('zooming')){
    const off = G.rulerOffsetMs(G.state.simTime);
    if(Math.abs(off) > G.PX_PER_TICK*(G.RULER_HALF-4)){
      // 按整数个主刻度平移基准重建，画面内容不跳变（标签同步前进整数格）
      G.renderRuler(G.rulerRenderedBase - Math.round(off/G.PX_PER_TICK)*G.rulerUnitMs);
    }
    G.alignRulerToTime();
  }

  if(G.state.view !== 'sky'){
    if(G.state.eclipseMode) G.controls.target.copy(G.moonPivot.position);   // 地面日食始终以月球为环绕中心
    G.controls.update();
  }
  G.renderer.render(G.scene,G.camera);
}
animate();


/* 挂接共享符号 */
Object.assign(G, { animate, intro, introStart });
