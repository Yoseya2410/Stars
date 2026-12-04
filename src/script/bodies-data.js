import { G } from './shared.js';
import * as Astro from '../lib/astronomy/astronomy.js';

/* ============================ 天体数据 ============================ */
const BODIES = {
  earth:   { name:'地球', en:'Earth',   r:6371,   rotH:23.9345,  yearD:365.256, poleDec:90, poleRa:0,     body:Astro.Body.Earth,   tex:'earth_day_4k.jpg',    col:0x6fb0ff, gas:0, atmo:1.0,  kind:'earth' },
  moon:    { name:'月球', en:'Moon',    r:1737.4, rotH:655.728,  yearD:27.3217, poleDec:90, poleRa:0,     body:Astro.Body.Moon,    tex:'moon_2k.jpg',         col:0xc8cbd2, gas:0, atmo:0,    kind:'moon' },
  sun:     { name:'太阳', en:'Sun',     r:695700, rotH:609.12,   yearD:0,       poleDec:90, poleRa:0,     body:Astro.Body.Sun,     tex:'sun_hd.jpg',          col:0xffd27a, gas:0, atmo:0,    kind:'sun' },
  mercury: { name:'水星', en:'Mercury', r:2439.7, rotH:1407.6,   yearD:87.969,  poleDec:61.45, poleRa:281.01, body:Astro.Body.Mercury, tex:'mercury_nasa.jpg',     col:0xa9a49e, gas:0, atmo:0.05 },
  venus:   { name:'金星', en:'Venus',   r:6051.8, rotH:-5832.5,  yearD:224.701, poleDec:67.16, poleRa:272.76, body:Astro.Body.Venus,   tex:'venus_hd.jpg',        col:0xffd9a0, gas:0, atmo:0.9 },
  mars:    { name:'火星', en:'Mars',    r:3389.5, rotH:24.6229,  yearD:686.980, poleDec:52.89, poleRa:317.68, body:Astro.Body.Mars,    tex:'mars_hd.jpg',         col:0xff8c62, gas:0, atmo:0.28 },
  jupiter: { name:'木星', en:'Jupiter', r:69911,  rotH:9.925,    yearD:4332.59, poleDec:64.50, poleRa:268.32, body:Astro.Body.Jupiter, tex:'jupiter_hd.jpg',       col:0xffd9ad, gas:1, atmo:0.55 },
  saturn:  { name:'土星', en:'Saturn',  r:58232,  rotH:10.656,   yearD:10759.2, poleDec:83.54, poleRa:40.59,  body:Astro.Body.Saturn,  tex:'saturn_hd.jpg',       col:0xffe1a8, gas:1, atmo:0.45, ring:true },
  uranus:  { name:'天王星', en:'Uranus', r:25362, rotH:-17.24,   yearD:30685.4, poleDec:-15.10,poleRa:257.43, body:Astro.Body.Uranus,  tex:'uranus_hd.jpg',       col:0x9ce9ee, gas:1, atmo:0.6 },
  neptune: { name:'海王星', en:'Neptune',r:24622, rotH:16.11,    yearD:60189,   poleDec:43.46, poleRa:299.36, body:Astro.Body.Neptune, tex:'neptune_hd.jpg',       col:0x6f8dff, gas:1, atmo:0.65 },
};
const PLANETS = BODIES;   // 兼容后续引用
Object.entries(PLANETS).forEach(([k, p]) => { p.key = k; });
const state = {
  planet: 'earth',
  speed: 1,
  simTime: Date.now(),
  clouds: true, cloudAmount: 0.85, lights: true, nightIntensity: 0,
  moon: true, sun: true, stars: true, galaxy: true,
  view: 'close',
  eclipseMode: false,
  groundFrame: true,   // 地面观测参考系：相机随地球自转，星空绕天极东升西落
};
var lastEarthAngle = null;


/* 挂接共享符号 */
Object.assign(G, { PLANETS, lastEarthAngle, state });
