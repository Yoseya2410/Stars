import { G } from './shared.js';
import * as THREE from 'three';
import * as Astro from '../lib/astronomy/astronomy.js';

/* ============================ 日月食搜索 ============================ */
// 日食本影锥与地表的交点方向（食甚点）
function shadowHitDir(date){
  const S = G.sunInfo(Astro.Body.Earth, date).pos;
  const M = G.moonPosAt(date);
  const axis = M.clone().sub(S).normalize();
  const b = S.dot(axis), c = S.lengthSq() - 1;
  const disc = b*b - c;
  const t = disc > 0 ? (-b - Math.sqrt(disc)) : -b;
  return S.clone().addScaledVector(axis, t).normalize();
}
function eclipseJump(kind, opts){
  try{
    let date = new Date(G.state.simTime);
    let info;
    // 地面视角需要日全食：跳过环食/偏食，向前查找下一次全食（含混合食）
    for(let i=0; i<12; i++){
      info = kind==='solar' ? Astro.SearchGlobalSolarEclipse(date) : Astro.SearchLunarEclipse(date);
      if(kind!=='solar' || !(opts && opts.totalOnly) || info.kind==='total' || info.kind==='hybrid') break;
      date = new Date(info.peak.date.getTime()+86400000);
    }
    G.state.simTime = info.peak.date.getTime();
    G.applySpeed(0);
    const d = info.peak.date;
    const when = d.getUTCFullYear()+'-'+String(d.getUTCMonth()+1).padStart(2,'0')+'-'+String(d.getUTCDate()).padStart(2,'0')+' '+G.fmtClock(d)+' UTC';
    const kinds = {total:'全食', annular:'环食', partial:'偏食', penumbral:'半影月食'};
    const type = kinds[info.kind] || info.kind;
    document.getElementById('eventKind').textContent = kind==='solar' ? '日'+type : (type.endsWith('月食') ? type : '月'+type);
    if(kind==='solar'){
      let extra = '';
      if(Number.isFinite(info.latitude) && Number.isFinite(info.longitude)){
        const ns = info.latitude>=0?'N':'S', ew = info.longitude>=0?'E':'W';
        extra = `影心 ${Math.abs(info.latitude).toFixed(1)}°${ns} ${Math.abs(info.longitude).toFixed(1)}°${ew}`;
        // 相机对准地影锥与地表的交点（日环食时取距影轴最近的地表点）
        const S = G.sunInfo(Astro.Body.Earth, d).pos;
        const M = G.moonPosAt(d);
        const axis = M.clone().sub(S).normalize();
        const b = S.dot(axis), c = S.lengthSq() - 1;
        const disc = b*b - c;
        const tHit = disc > 0 ? (-b - Math.sqrt(disc)) : -b;
        const hit = S.clone().addScaledVector(axis, tHit).normalize();
        G.setPlanet('earth'); G.setView('close',true);
        // 从地球背阳侧斜上方远眺：地球暗面在下方，月球在太阳圆面之前
        const sd = G.sunInfo(Astro.Body.Earth, d).dir;
        const up = new THREE.Vector3(0,1,0);
        let side = up.clone().addScaledVector(sd, -up.dot(sd));
        if(side.lengthSq() < 1e-4) side.set(1,0,0);
        side.normalize();
        // 从背阳侧斜上方看地球：地球暗面为主体，太阳与月球同框
        G.camera.position.copy(sd).multiplyScalar(-3.0).addScaledVector(side, 1.6);
        G.state.eclipseOverview = true;
        G.controls.target.set(0,0,0);
        G.controls.minDistance = 1; G.controls.maxDistance = 200;
        G.camera.fov = 90; G.camera.updateProjectionMatrix();
        G.sunBall.visible = true; G.corona.visible = true;
        G.sunUniforms.flatGlow.value = 1;   // 日食总览同样使用均匀发光日面
      }
      document.getElementById('eventInfo').innerHTML = `<b>${when}</b><br/>${type}${extra?' · '+extra:''} · 从向阳侧远眺：地表可见月球本影暗斑<br/>提示：拖拽环绕，滚轮变焦。`;
    }else{
      if(G.state.planet!=='earth') G.setPlanet('earth');
      G.setView('moon',true);
      document.getElementById('eventInfo').innerHTML = `<b>${when}</b><br/>${type} · 已切换到月球视角<br/>月面进入地球本影时将呈现暗铜红色。`;
    }
    G.toError((kind==='solar'?'日食':'月食')+'已定位：'+when);
  }catch(e){
    console.error(e); G.toError('历表搜索失败：'+e);
  }
}
document.getElementById('solarBtn').addEventListener('click',()=>eclipseJump('solar',{totalOnly:true}));
document.getElementById('lunarBtn').addEventListener('click',()=>eclipseJump('lunar'));
document.getElementById('groundBtn').addEventListener('click',()=>{
  eclipseJump('solar', {totalOnly:true});
  const d = new Date(G.state.simTime);
  // 必须回到本影锥与地表的交点（向阳面），否则会被地球挡住视线
  const dir = shadowHitDir(d);
  G.camera.position.copy(dir).multiplyScalar(1.14);   // 升到大气层之上，避免大气壳层的红色边缘
  G.state.eclipseMode = true;
  G.controls.enabled = true;
  G.controls.enablePan = false;                       // 始终以月球为中心环绕
  G.controls.minDistance = 1; G.controls.maxDistance = 200;
  const moonTarget = G.moonPosAt(d);
  G.controls.target.copy(moonTarget);
  G.controls.update();   // 立即同步控制器内部球坐标，避免下一帧相机被拉偏
  G.camera.fov = 5; G.camera.updateProjectionMatrix();  // 长焦视角，模拟望远镜直视日面
  G.sunBall.visible = true;
  G.sunUniforms.flatGlow.value = 1;   // 均匀白炽发光，无纹理/临边昏暗，避免看起来在闪
  G.corona.visible = true;
  G.starUniforms.uPower.value = 0.04;   // 压暗太阳光晕，避免长焦下模糊光斑盖住日面
  G.state.galaxy = false; G.galaxyBand.visible = false;   // 长焦下银河带贴图放大数十倍会糊成大色块
  document.querySelector('.tg[data-k="galaxy"]').classList.remove('on');
  document.querySelector('.tg[data-k="galaxy"]').closest('.sw-item').classList.remove('on');
  G.toError('地面视角：以月球为中心拖动环绕，滚轮变焦');
});


/* 挂接共享符号 */
Object.assign(G, { shadowHitDir });
