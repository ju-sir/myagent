# 简化版 uTools 实现计划

> **For agentic workers:** 使用 superpowers:executing-plans 逐任务实现。步骤用 `- [ ]` 追踪。

**Goal:** 做一个 macOS Intel/Monterey 可运行的极简 uTools：Alt+Space 唤起居中搜索框，计算器 + AI 问答两个插件。

**Architecture:** Electron 单窗口两进程（main + renderer + preload）。主进程管快捷键/窗口/IPC(Claude、配置)；渲染进程管搜索框 UI 与插件调度；插件为项目内 JS 文件实现统一接口。

**Tech Stack:** Electron 37 (x64), electron-store, @anthropic-ai/sdk, 原生 HTML/CSS/JS, electron-builder。

## Global Constraints

- 目标环境 macOS 12.7.5 Monterey / Intel x64，**必须可运行**
- **零原生编译模块**（不用 uiohook/get-mac-apps/extract-file-icon 等）
- Electron 版本固定 37.x（支持 macOS 11+，覆盖 Monterey）
- 全局快捷键用 Electron 内置 `globalShortcut`
- API Key 仅存本机 electron-store，绝不硬编码
- Claude 调用只在主进程执行（Key 不进渲染进程）
- 默认快捷键 Alt+Space；默认模型 claude-haiku-4-5-20251001

---

### Task 1: 项目脚手架 + 可启动的空窗口

**Files:** package.json, src/main/index.js, src/renderer/index.html, .gitignore

- [ ] 初始化 package.json，安装 electron@^37, electron-store, @anthropic-ai/sdk, electron-builder（devDep）
- [ ] main/index.js：app.whenReady 创建 BrowserWindow 加载 index.html
- [ ] `npm start` 能弹出窗口
- [ ] git init + commit

### Task 2: 无边框居中窗口 + 显隐控制

**Files:** src/main/window.js, src/main/index.js

- [ ] window.js：无边框、透明、置顶、居中、初始隐藏；show()/hide()/toggle()
- [ ] 失焦(blur) 自动 hide
- [ ] commit

### Task 3: 全局快捷键 Alt+Space

**Files:** src/main/shortcut.js, src/main/index.js

- [ ] shortcut.js：globalShortcut.register('Alt+Space', toggle)；注册失败降级提示
- [ ] app 退出时 unregisterAll
- [ ] 验证：任意界面按 Alt+Space 唤起/隐藏
- [ ] commit

### Task 4: 配置存储 + preload 桥

**Files:** src/shared/config.js, src/preload/index.js, src/main/ipc.js

- [ ] config.js：electron-store 封装 get/set(apiKey, model, shortcut)
- [ ] ipc.js：ipcMain handle config:get / config:set
- [ ] preload：contextBridge 暴露 api.getConfig/setConfig（不暴露 Node）
- [ ] commit

### Task 5: 搜索框 UI + 插件调度

**Files:** src/renderer/index.html, app.js, styles.css, src/plugins/registry.js

- [ ] styles.css：uTools 风格居中搜索框（无边框、圆角、阴影）
- [ ] app.js：输入监听 → 遍历 registry 插件 match() → 渲染结果列表；↑/↓ 选择；回车执行 onEnter；Esc 通知主进程 hide
- [ ] registry.js：导出插件数组（先空）
- [ ] commit

### Task 6: 计算器插件

**Files:** src/plugins/calculator.js, registry.js

- [ ] calculator.js：安全表达式求值（不用 eval，用受限解析/mathjs 轻量或手写四则+括号）；match 返回 `{title: '= 结果', subtitle: '回车复制', onEnter: 复制}`；非法输入返回 []
- [ ] IPC clipboard:write 复制结果
- [ ] 验证 `1+2*3` → `= 7`，回车复制
- [ ] commit

### Task 7: AI 插件 + 内嵌聊天视图

**Files:** src/plugins/ai.js, src/renderer/chat.js, src/main/ipc.js

- [ ] ipc.js：ai:chat handler，用 @anthropic-ai/sdk 流式请求，逐块 event 回渲染进程；无 Key 报友好错误
- [ ] ai.js：prefix `?`，match 返回“向 AI 提问：xxx”入口；openView 挂载 chat 视图
- [ ] chat.js：聊天区渲染、多轮历史、流式追加、错误提示
- [ ] 验证 `? 你好` → 流式回复；可追问
- [ ] commit

### Task 8: 设置页

**Files:** src/renderer/settings.js, app.js, styles.css

- [ ] 设置入口（如输入 `设置` 或齿轮键）：表单填 API Key、选模型、改快捷键，保存到 config
- [ ] 改快捷键后通知主进程重新注册
- [ ] commit

### Task 9: 打包验证

**Files:** electron-builder.json, package.json

- [ ] electron-builder.json：mac target dmg，arch x64
- [ ] `npm run build` 产出可运行 .app / .dmg（Intel）
- [ ] 手测：装上、Alt+Space、计算器、AI 全流程
- [ ] commit
