# Snowfield · 雪原玩具

治愈系像素风 × 低多边形 3D × 复古操作系统美学的全屏数字雪地涂画玩具（Vite + Three.js 原生 JS）。

## 目录结构

- `src/main.js` — 入口、主循环、Pointer Events 连续步进插值与事件分发
- `src/snowEngine.js` — 2048×2048 GPU 离屏高度图 FBO、自定义雪面光照/法线/噪点/反光 Shader、天空渐隐与飘雪粒子
- `src/models3D.js` — 低多边形 3D 食指手部模型、低分辨率离屏像素化渲染与右下柔和投影（预留雪塑接口）
- `src/audio.js` — 预留 WebAudio 音效接口
- `src/ui.js` — 预留底部复古工具栏与弹窗接口

## 本地运行

```bash
npm install
npm run dev
```
