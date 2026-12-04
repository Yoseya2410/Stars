import { G } from './shared.js';
import * as THREE from 'three';

/* ============================ 常数与工具 ============================ */
const DEG = Math.PI / 180;
const RAD = 180 / Math.PI;
const TAU = Math.PI * 2;
const EARTH_R_KM = 6371;
const AU_KM = 149597870.7;
const U_PER_AU = AU_KM / EARTH_R_KM;          // 1 AU = 23481 地球半径
const SUN_R = 695700 / EARTH_R_KM;            // 太阳半径（地球半径为单位）
const MOON_R = 1737.4 / EARTH_R_KM;
const MOON_DIST = 384400 / EARTH_R_KM;
const Y_AXIS = new THREE.Vector3(0, 1, 0);

// Astronomy Engine 使用 J2000 赤道坐标 (x,y,z)；场景用右手系：X=x, Y=z, Z=-y
function eqToWorld(v){
  return new THREE.Vector3(v.x, v.z, -v.y);
}
function fmtClock(d){
  const p = n => String(n).padStart(2, '0');
  return p(d.getUTCHours()) + ':' + p(d.getUTCMinutes()) + ':' + p(d.getUTCSeconds());
}
function fmtDate(d){
  const p = n => String(n).padStart(2, '0');
  return d.getUTCFullYear() + '-' + p(d.getUTCMonth()+1) + '-' + p(d.getUTCDate()) + '  UTC';
}
function fmtDur(h){
  const a = Math.abs(h);
  if(a >= 48) return (h/24).toFixed(2) + ' d';
  const hh = Math.floor(a), mm = Math.round((a-hh)*60);
  return (h<0?'-':'') + String(hh).padStart(2,'0') + 'h ' + String(mm).padStart(2,'0') + 'm';
}
function toError(msg){
  const t = document.getElementById('toast');
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toError._h); toError._h = setTimeout(()=>t.classList.remove('show'), 3200);
}


/* 挂接共享符号 */
Object.assign(G, { DEG, EARTH_R_KM, MOON_R, SUN_R, TAU, U_PER_AU, Y_AXIS, eqToWorld, fmtClock, fmtDate, fmtDur, toError });
