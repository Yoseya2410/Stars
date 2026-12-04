/* 跨模块共享状态容器：避免 ES module 循环依赖 */
export const G = {
  lastEarthAngle: null,
  intro: false,
  introT: 0,
};
