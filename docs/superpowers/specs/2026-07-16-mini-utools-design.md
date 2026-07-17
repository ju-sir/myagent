# 简化版 uTools（个人自用）— 设计文档

**日期**: 2026-07-16
**目标用户**: 作者本人（单机自用）
**运行环境**: macOS 12.7.5 Monterey / Intel x64（**硬性要求：必须能在此环境运行**）

## 1. 背景与目标

参考 uTools / Rubick，做一个**本地自用的极简启动器**：全局快捷键唤起居中搜索框，
输入即搜索匹配插件，回车执行，失焦自动隐藏。刻意保持简单（YAGNI）。

参考项目 Rubick 的核心机制（`globalShortcut` 切窗口显隐、无边框窗口、统一插件调度），
但**砍掉其所有重量级部分**。

## 2. 核心交互（照搬 uTools 经典模式）

```
按 Alt+Space → 主进程 toggle 无边框窗口居中显示 → 输入框自动聚焦
用户输入 → 渲染进程遍历所有插件 match(query) → 合并结果列表
↑/↓ 选择，回车 → 执行选中项（本地计算 / 打开 AI 视图）
Esc 或失焦 → 隐藏窗口并重置状态
```

## 3. MVP 范围

**做**：
- 全局快捷键（默认 `Alt+Space`）唤起/隐藏
- 居中无边框搜索窗口，失焦/Esc 自动隐藏
- 插件：**计算器**（纯本地表达式求值，回车复制结果）
- 插件：**AI 问答**（内嵌对话视图，多轮，流式，调 Anthropic API）
- 设置页：填 API Key、选模型、改快捷键（存本地 electron-store）

**不做**（明确排除）：
插件市场/下载、云同步、多窗口、截图、**应用启动器**、拼音匹配、自动更新。

## 4. 技术栈（针对环境刻意从简）

| 方面 | 选择 | 原因 |
|---|---|---|
| 框架 | Electron（macOS 12 稳定版, x64） | 延用 uTools 技术路线 |
| 构建 | Vite + electron-builder | 轻快 |
| UI | 原生 HTML/CSS/JS（无 Vue/React） | 规模小，不值得上框架 |
| 存储 | electron-store（纯 JS） | 无原生编译 |
| AI | @anthropic-ai/sdk（流式） | 官方、可控 |
| 插件 | 项目内 JS 文件，统一接口 | 无下载/沙箱 |

**关键约束：零原生编译模块**。全局快捷键用 Electron 内置 `globalShortcut`（非 uiohook），
不扫描系统应用，因此在 Intel + Monterey 上无需 node-gyp/C++ 编译，装上即可运行。

## 5. 项目结构

```
src/
├── main/        index.js, shortcut.js, window.js, ipc.js
├── preload/     index.js  (contextBridge 安全桥接)
├── renderer/    index.html, app.js, chat.js, settings.js, styles.css
├── plugins/     registry.js, calculator.js, ai.js
└── shared/      config.js  (electron-store 封装)
```

## 6. 插件接口

```js
// 普通插件（计算器）
{ name, icon, match(query) -> [{ title, subtitle, onEnter }] | [] }

// 视图型插件（AI）
{ name, icon, prefix, match(query) -> [entry], openView(container, query) }
```

调度（app.js）：输入变化 → 遍历 match → 合并 → ↑/↓ 选择 → 回车执行 onEnter / openView。

## 7. AI 问答

- 触发：输入以 `?` 前缀开头（如 `? 你好`），回车进入内嵌聊天视图
- 同一窗口下方展开聊天区，流式显示回复，可继续追问（多轮）
- 默认模型：Haiku（快/省，问题都不复杂），设置里可换
- API Key：应用内设置页填写，存 electron-store（仅本机）
- API 调用在**主进程**通过 IPC 执行（避免在渲染进程暴露 Key）

## 8. 错误处理

- 未配置 API Key → AI 结果提示“请先在设置里填 Key”
- Claude 请求失败 → 聊天区显示友好错误，不崩溃
- 计算器表达式非法 → 静默不返回（不报错）
- 全局快捷键注册失败（被占用）→ 托盘/日志提示，允许在设置里改键

## 9. 已确认的关键决策

- 技术栈 Electron（照搬 uTools）
- 交互：全局快捷键 + 居中搜索框 + 输入即搜索（uTools 经典模式 A）
- MVP 插件：计算器 + AI 问答（应用启动器已砍）
- AI：内嵌对话视图（多轮流式）
- AI 后端：直连 Anthropic API（sk-ant-... key）
- 配置：应用内设置页；默认快捷键 Alt+Space
- 环境：Mac Intel / macOS 12.7.5，必须零原生编译、可运行
