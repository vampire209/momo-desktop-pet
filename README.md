# Momo & Yuki 二次元桌宠

一款纯本地离线运行的 Windows 二次元透明桌面宠物（Electron + Live2D / 高清 Q 版原画 + SVG 降级）。

## 三位角色

| 角色 | 渲染方式 | 特点 |
| --- | --- | --- |
| ❄️ **白毛雪乃 (Yuki)** | 官方 Live2D (`Rice Glassfield`, `© Live2D Inc.`) | 银白长发清冷少女，支持眼球/头部追踪鼠标、自然眨眼与物理晃动 |
| 🌸 **粉毛桃桃 (Momo)** | 高清透明 Q 版原画（4 套表情差分） | 樱花粉双马尾 + 毛绒猫耳 + 草莓发卡，支持常态/笑眼/打盹/鼓脸傲娇切换与 60fps 弹性动画 |
| ✨ **魔法少女 Mao** | 官方 Live2D (`Niziiro Mao`, `© Live2D Inc.`) | 8 种 Live2D 表情与 6 段魔法互动动作 |

> 若全新克隆仓库时本地尚未安装可选的 Live2D 模型文件，应用会自动以 **粉毛桃桃 Momo**（高清 Q 版原画）正常启动，不会报错；如需启用 Live2D 角色，请先阅读 [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md) 并运行 `npm.cmd run setup:live2d`。

## 环境要求与启动

- **Node.js ≥ 22.12.0**（Windows PowerShell 建议用 `npm.cmd`）

```powershell
# 1. 安装依赖（首次安装会自动下载 Electron 二进制）
npm.cmd ci

# 2. （可选）阅读 THIRD_PARTY_NOTICES.md 后拉取官方 Live2D 运行库与 Rice/Mao 模型
npm.cmd run setup:live2d

# 3. 启动桌宠
npm.cmd start
```

也可以在 Windows 文件资源管理器中直接双击：
- **`静默启动桌宠.vbs`**：无黑色命令行窗口静默启动
- **`启动桌宠.bat`**：一键启动

## 玩法与交互

| 操作 | 效果 |
| --- | --- |
| 鼠标在头顶来回滑动 | 摸头杀：爱心、星光、好感度升级与甜美反应（桃桃会切成笑眼） |
| 快速点击身体 5 次 | 鼓脸傲娇模式（桃桃会切成鼓脸表情） |
| 左键按住拖动 | 拎起角色，支持跨多显示器拖拽；快速甩出会抛物线反弹并 Q 弹落地 |
| 悬停 / 右键角色 | 呼出底部快捷栏：🍰 投喂 / 🎮 3 个解压小游戏 / ⏱ 番茄钟 / 🎀 换装 |
| 系统托盘 | 召唤到屏幕中央、隐藏/显示桌宠、切换三位角色、鼠标穿透、置顶级别、静音、退出 |

### 内置小游戏与工具
- ✊ **和她猜拳**：实时表情反应、连胜计数与三连胜奖励
- 🍓 **接草莓雨**：15 秒限时接草莓躲闹钟，记录本地最高分
- 🫧 **戳泡泡解压**：五声音阶纯 Web Audio 合成音效
- ⏱ **专注番茄钟**：25 / 5 / 1 分钟，完成时礼花庆祝

## 浏览器预览与验收测试

```powershell
# 启动本地预览服务器（仅监听 127.0.0.1:4173，仅开放运行时白名单目录）
npm.cmd run preview

# 运行完整自动化验收测试
npm.cmd run test:smoke
```

## 许可证与第三方声明

- 本项目原创源码采用 **MIT License**（见 [LICENSE](./LICENSE)）。
- 第三方开源库、项目自制 Q 版立绘以及可选的 Live2D Cubism Core / 官方样例模型（**Rice Glassfield**、**Niziiro Mao**，`© Live2D Inc.`）的版权与使用条款详见 [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md)。
