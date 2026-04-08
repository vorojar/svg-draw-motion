# SVG Draw Motion

**把 SVG 变成手绘动画视频的科普视频制作工具。**

做科普视频最头疼的不是内容，而是动画。你明明只想画个灯泡解释一下原理，却要花 3 小时学 After Effects。

SVG Draw Motion 解决这个问题：**导入一张 SVG，它自动变成"一笔一笔画出来"的手绘动画**。加上文字、配音、背景音乐，排好时间线，直接导出 MP4。

零依赖，打开浏览器就能用。

![SVG Draw Motion 界面截图](assets/screenshot.png)

## 效果演示

- 每条路径逐段绘制，笔尖实时跟随
- 轮廓先画出来，颜色后填充
- 多场景编排 + 转场 + 文字动画
- 硬件加速导出 MP4（WebCodecs + mp4-muxer）

## 核心能力

| 功能 | 说明 |
|------|------|
| **SVG 手绘动画** | stroke-dasharray 逐段绘制 + 笔尖跟随 + 填充后置 |
| **多场景时间线** | 拖拽排序、时长拖拽调整、场景分隔线 |
| **5 种转场** | 淡入淡出、擦除、滑入、缩放、无 |
| **多文字块** | 每场景不限数量，独立位置/字号/颜色/动画 |
| **4 种文字动画** | 淡入、打字机、上滑入、弹出 |
| **音频支持** | 场景配音 + 全局背景音乐，播放时同步 |
| **MP4 导出** | WebCodecs 硬件 H.264 编码，秒级导出 |
| **项目保存** | JSON 文件导入导出 + localStorage 自动保存 |
| **撤销/重做** | Ctrl+Z / Ctrl+Shift+Z，最多 50 步 |
| **16 个内置素材** | 科学/技术/自然/符号，手绘风格 SVG 图标 |
| **5 套模板** | 概念解释、对比分析、流程讲解、时间线叙事、快速介绍 |
| **关键帧编辑器** | 位置/透明度/缩放/旋转插值 |

## 快速开始

```bash
# 克隆项目
git clone https://github.com/vorojar/svg-draw-motion.git
cd svg-draw-motion

# 启动本地服务器（任选一种）
python3 -m http.server 8765
# 或
npx serve .

# 打开浏览器
open http://localhost:8765
```

不需要安装任何依赖。不需要 Node.js、npm、Webpack。打开就用。

## 使用流程

1. **添加场景** — 点「+ 添加场景」导入 SVG，或从「素材库」选择，或用「模板」一键生成
2. **编辑属性** — 左侧面板调整文字、时长、颜色、动画、转场
3. **预览** — 点「播放」或按空格键，单场景点卡片上的 ▶
4. **导出** — 点「导出 MP4」，选分辨率，几秒钟完成

## 技术栈

**纯前端，零框架，零构建工具。**

- HTML5 + CSS3 + Vanilla JavaScript
- SVG `stroke-dasharray` / `stroke-dashoffset` 动画
- `getPointAtLength()` 笔尖坐标追踪
- WebCodecs API 硬件 H.264 编码
- [mp4-muxer](https://github.com/nichenqin/mp4-muxer) MP4 封装（32KB）
- Web Audio API 音频混合
- MediaRecorder WebM 回退方案

## 为什么不用 ffmpeg.wasm？

我们试过。30MB 的 WASM 下载、Worker 跨域问题、虚拟文件系统报错、软件编码速度慢。

最终方案：**WebCodecs + mp4-muxer**。浏览器直接调用 GPU 硬件编码器，32KB 的 JS 库做封装。导出速度快 10 倍，零配置，零依赖。

## 浏览器兼容

| 功能 | Chrome 94+ | Edge 94+ | Safari 16.4+ | Firefox |
|------|:---:|:---:|:---:|:---:|
| 预览播放 | ✅ | ✅ | ✅ | ✅ |
| MP4 导出 | ✅ | ✅ | ✅ | ❌ (WebM 回退) |

## 项目结构

```
index.html              主页面
css/style.css           样式
js/
  svg-parser.js         SVG 解析（path 提取 + 形状转换）
  animator.js           手绘动画引擎
  timeline.js           多场景时间线管理
  audio-manager.js      音频管理（配音 + BGM）
  history.js            撤销/重做
  project-manager.js    项目保存/加载
  exporter.js           视频导出（WebCodecs + MediaRecorder）
  mp4-muxer.min.js      MP4 封装库
  asset-library.js      内置 SVG 素材库
  templates.js          科普视频模板
  keyframe-editor.js    关键帧动画编辑器
  app.js                主控制器
assets/
  demo.svg              内置灯泡示例
```

## License

MIT
