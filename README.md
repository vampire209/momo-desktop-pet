# Momo & Yuki 二次元桌宠

A super-cute, fully offline Japanese anime desktop pet for Windows.
The default character is the official **Live2D Rice** model, with the official
**Live2D Mao** model and a hand-painted **Q-version Momo sprite** as the other
two selectable characters. A hand-authored dynamic SVG rig remains as a graceful
fallback. No CDN, no web fonts, no network requests at runtime.

## 启动

- 双击 **`启动桌宠.bat`** 或 **`静默启动桌宠.vbs`**。
- 静默启动不会留下黑色控制台窗口。
- 也可以运行：`npm.cmd start`

首次运行前安装 Electron：

```powershell
npm.cmd install --save-dev electron
```

## 玩法

| 操作 | 效果 |
| --- | --- |
| 鼠标在头顶来回移动 | 摸头杀：爱心、星光、好感度与甜美台词 |
| 快速点击身体 5 次 | 嘟嘴傲娇模式 |
| 左键拖动 | 把她拎起来，腿部会随风摆动 |
| 快速甩出 | 抛物线飞行、屏幕边缘反弹、Q 弹落地 |
| 悬停角色 | 出现投喂 / 游戏 / 专注 / 换装快捷胶囊 |
| 右键角色 | 固定显示快捷胶囊 |
| 系统托盘 | 召唤到屏幕中央、切换角色、鼠标穿透、静音、退出 |

桌面宠物会自动散步、坐下、打盹和听歌，还会按照时间段用中文问好。
鼠标在桌面任何位置移动时，她的眼睛都会追随你。

## 功能

- **三位可切换角色**：
  - **雪乃 Yuki（默认）**：官方 Live2D `Rice`，白毛清冷少女。
  - **粉毛桃桃 Momo**：`assets/sprites/momo_chibi.png` 高清透明 Q 版原画，
    60fps 呼吸、光标倾斜、Q 弹跳跃、拖拽物理与表情粒子。
  - **魔法少女 Mao**：官方 Live2D `Mao`，完整 8 表情与 `TapBody` 动作。
- **Live2D 高精度渲染**：PixiJS 6.5.10 + Cubism 4 插件 + 本地 Cubism Core
  5.1，透明 WebGL 画布；角色在 400×480 窗口内完整显示。
- 真实 Live2D 视线/头部追踪：鼠标在桌面任意位置移动，眼睛和头部会跟随。
- 真实 Live2D 表情与动作：Mao 的 `exp_01`–`exp_08` + `Idle` / `TapBody`；
  Rice 的眼睛参数、头部/手势与 `Idle` / `TapBody` 动作。
- 高精度原画 / Live2D 模式不再叠加任何 SVG 猫耳、蝴蝶结、发夹或闪光图层，
  保持官方美术 100% 干净；爱心、Zzz、星星等互动粒子只出现在 `#effects-layer`。
- 拖拽、甩飞、摸头、戳一戳、投喂、小游戏胜利、番茄钟完成都会触发动作与表情。
- 7 种表情：`idle`、`happy`、`blush`、`surprised`、`sleep`、`starry`、`pout`。
- 投喂草莓蛋糕、抹茶波波、焦糖布丁。
- 3 个小游戏：和她猜拳、接草莓雨、戳泡泡解压（最高分持久保存）。
- 25 分钟 / 5 分钟 / 1 分钟专注番茄钟，完成时彩纸庆祝。
- 好感度 / 等级 / 心情、静音、鼠标穿透、尺寸、位置全部自动保存到
  `%APPDATA%\momo-desktop-pet\momo-pet-save.json`（Electron userData）。
- 快捷胶囊固定在窗口底部（`bottom: 12px`），角色与鞋底之间保留间隙，
  不再被窗口底边裁切。
- 若 WebGL / Live2D 加载失败，自动无异常地回退到原有手工 SVG 角色。

## 文件

```
启动桌宠.bat / 静默启动桌宠.vbs      一键启动
src/main.js                          透明窗口、app:// 协议、托盘、IPC、持久化
src/preload.js                       contextBridge 安全桥
src/shared/pet-math.js               弹簧/抛掷物理（可测试纯逻辑）
src/shared/save-state.js             存档校验与好感度等级
src/shared/game-helpers.js           猜拳/接草莓/泡泡辅助逻辑
renderer/index.html                  浮动 UI + Live2D vendor 脚本 + CSP
renderer/styles.css                  玻璃拟态粉彩 UI + Live2D 舞台
renderer/live2d-character.js         Live2D 主渲染器（加载、框选、表情、动作）
renderer/sprite-character.js         粉毛桃桃高清 PNG 程序化动画渲染器
renderer/live2d-bootstrap.js         window.PIXI 兼容 shim
renderer/character.js                SVG 降级角色
renderer/character.css               SVG 角色动态样式
renderer/pet-engine.js               拖拽/甩飞/摸头/AI/光标追踪
renderer/sound.js                    Web Audio 合成音效
renderer/minigames.js                3 个 Canvas 小游戏
renderer/app.js                      应用总控与渲染器切换/降级
assets/live2d/Mao/                   Mao 官方模型（21 个文件）
assets/live2d/Rice/                  Rice 官方模型（9 个文件）
assets/live2d/vendor/                PixiJS / Cubism Core / Cubism 4 bundle
assets/sprites/momo_chibi.png        粉毛桃桃透明 Q 版原画（620×924）
scripts/preview-server.js            零依赖 127.0.0.1 静态预览服务器
scripts/smoke-test.js                完整验收测试
```

> **Cubism Core 兼容性**：随项目提供的模型使用 moc3 v5，原 v4.2.2 Core 无法加载。
> 因此 `assets/live2d/vendor/live2dcubismcore.min.js` 已替换为官方 Cubism Core
> 5.1.0 Web 版本（仍然完全本地、离线）。Cubism 4 的 `cubism4.min.js` 框架在
> Core 5 上正常运行。

## 浏览器预览

```powershell
npm.cmd run preview
```

然后打开 **http://127.0.0.1:4173/renderer/index.html**。
这会显示粉彩桌面背景和左上角测试工具栏，可切换三位角色、全部 7 种表情、
迷你游戏和番茄钟。预览状态保存在浏览器 localStorage。

> 直接双击 `renderer/index.html` 会因为浏览器禁止 `file://` fetch 而回退到
> SVG；请使用上面的本地 HTTP 预览服务器测试 Live2D。

## 验收测试

```powershell
npm.cmd run test:smoke
```

测试内容：

1. 所有 JS 通过 `node --check`。
2. 物理、存档、好感度、猜拳、接草莓等纯逻辑单元断言。
3. 静态检查窗口透明/置顶/任务栏、托盘菜单、`app://` 处理器、CSP、
   Live2D vendor 顺序、Mao/Rice 模型文件、Momo 原画、SVG 降级等关键接线。
4. 启动真实 Electron 二进制（SwiftShader 软件 WebGL），通过隐藏窗口的
   渲染进程握手确认 **默认雪乃、3 角色阵容、Mao/Rice Live2D 与 Momo 原画均加载成功**
   且无启动异常。

## 备注

- 鼠标穿透模式开启后，窗口会忽略鼠标事件；请从系统托盘菜单再次关闭。
- 全部美术均保存在本地：Live2D 官方模型 + 桃桃透明原画 + 内联 SVG 降级图 / Canvas 小游戏。
- 托盘图标由程序内实时生成 32×32 PNG data URL，不依赖任何外部文件。
- 所有音效均为 Web Audio 实时合成，不包含任何外部素材。
- 运行期间的网络请求为零；`app://` 协议只读取项目目录内的本地文件，并带有
  路径穿越保护。
