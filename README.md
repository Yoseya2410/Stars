# Stars

一个基于 Three.js 的交互式 3D 星空与太阳系实时演化可视化项目。可观测地球、月球、太阳及八大行星，按真实历表推进时间，查看昼夜、月相、日月食与银河带周日视运动。

## 主要功能

- 太阳系天体轨道与自转，支持地球 / 月球 / 各行星视角切换
- 真实历表驱动的时间流速控制（1× 至 1年/秒）与时间轴拖拽
- 云层、城市灯光、星空、银河带、地面参考系开关
- 地面观测视角，模拟真实天空中太阳与银河带的视运动
- 下一次日食 / 月食查询与食甚时刻跳转
- 桌面端与移动端适配

## 本地运行

项目使用原生 ES Module，需通过 HTTP 服务打开（不要直接双击 `index.html`）：

```bash
python -m http.server 8000
```

然后访问 <http://localhost:8000/>。

## 部署

GitHub Pages 已配置为从 `main` 分支根目录发布，线上地址：<https://yoseya2410.github.io/Stars/>

推送到 `main` 分支后，Pages 会自动重新构建。本地运行与线上部署均需通过 HTTP 服务访问，以支持 ES Module。

## 技术与素材

- Three.js（本地内置于 `src/lib/three/`）
- HYG 星表与 astronomy.js 历表库（本地内置于 `src/lib/`）
- 地球、行星、月球与银河带贴图来自 NASA / NOIRLab / Gaia 等公开素材，详见项目内 `textures/` 与 `earth-textures/` 目录
