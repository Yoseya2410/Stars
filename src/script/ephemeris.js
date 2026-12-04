import { G } from './shared.js';
import * as THREE from 'three';
import * as Astro from '../lib/astronomy/astronomy.js';

/* ============================ 历表计算 ============================ */
function sunInfo(body, date){
  if(body === Astro.Body.Sun){
    const dir = new THREE.Vector3(0, 0, 1);
    return { dir, dist:0, pos:new THREE.Vector3() };
  }
  const h = Astro.HelioVector(body, date, false);          // 太阳 -> 行星，AU，J2000 赤道坐标
  const dist = Math.hypot(h.x, h.y, h.z);
  const dir = G.eqToWorld({x:-h.x, y:-h.y, z:-h.z}).normalize();  // 行星 -> 太阳
  return { dir, dist, pos: dir.clone().multiplyScalar(G.U_PER_AU * dist) };
}
function moonPosAt(date){
  const m = Astro.GeoVector(Astro.Body.Moon, date, false);  // 地心 -> 月心，AU
  return G.eqToWorld(m).multiplyScalar(G.U_PER_AU);              // 场景单位
}
// 地球自转角：J2000 参考系下 = 岁差角 + GAST，保证与 J2000 恒星背景严格对齐
function earthAngleAt(date){
  const r = Astro.Rotation_EQJ_EQD(date);
  const inv = Astro.InverseRotation(r);
  const ex = Astro.RotateVector(inv, {x:1, y:0, z:0});
  return Math.atan2(ex.y, ex.x) + Astro.SiderealTime(date) * 15 * G.DEG;
}
function planetAngleAt(p, date){
  if(p === 'earth') return earthAngleAt(date);
  const days = date.getTime()/86400000 + 2440587.5 - 2451545.0;
  const periodD = G.PLANETS[p].rotH / 24;
  return (days / periodD) * G.TAU;
}
// 日面纹理经度漂移与真实太阳自转同步（卡灵顿自转约 25.38 天一周）
function solarSpinTime(date){
  const days = date.getTime()/86400000 + 2440587.5 - 2451545.0;
  return days / 25.38 * 250;
}
const moonPhaseName = t => {
  const a = ((Astro.MoonPhase(t) % 360) + 360) % 360;
  if(a < 8 || a >= 352) return '新月';
  if(a < 82) return '娥眉月';
  if(a < 98) return '上弦月';
  if(a < 172) return '盈凸月';
  if(a < 188) return '满月';
  if(a < 262) return '亏凸月';
  if(a < 278) return '下弦月';
  return '残月';
};


/* 挂接共享符号 */
Object.assign(G, { earthAngleAt, moonPhaseName, moonPosAt, planetAngleAt, solarSpinTime, sunInfo });
