import { G } from './shared.js';
import * as THREE from 'three';
import { OrbitControls } from '../lib/OrbitControls/OrbitControls.js';

/* ============================ 渲染器 / 场景 ============================ */
const container = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ antialias:true, powerPreference:'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.NoToneMapping;
renderer.outputColorSpace = THREE.SRGBColorSpace;
container.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x000000);
const camera = new THREE.PerspectiveCamera(42, window.innerWidth/window.innerHeight, 0.05, 80000);
camera.position.set(0, 0.55, 4.0);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true; controls.dampingFactor = 0.06;
controls.rotateSpeed = 0.55; controls.zoomSpeed = 0.85;
controls.enablePan = true; controls.minDistance = 1.25; controls.maxDistance = 160;


/* 挂接共享符号 */
Object.assign(G, { camera, controls, renderer, scene });
