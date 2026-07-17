# MiniUTools

一个个人自用的极简 [uTools](https://u.tools/) 复刻版，基于 Electron。全局快捷键唤起居中面板，输入即用。

## 功能

- **全局快捷键**（默认 `Alt+Space`）唤起 / 隐藏居中搜索面板，失焦保留现场，Esc 清空
- **计算器**：直接输入算式（如 `1+2*3`），回车复制结果
- **AI 问答**：输入 `? 你的问题`，内嵌多轮对话，流式输出，Markdown 渲染，`⌘+Enter` 发送
  - 支持 Anthropic 官方 / OpenAI 格式中转站，多套预设一键切换（输入 `切换`）
- **翻译**：输入 `fy 内容`，有道智云中英互译，一键复制
- **设置**：输入 `sz`（或 `设置`），管理 AI 预设、翻译密钥、快捷键

## 技术栈

- Electron 37（macOS Intel / Monterey 兼容，零原生编译模块）
- 原生 HTML/CSS/JS（无前端框架）
- electron-store（本地配置）、marked + DOMPurify（Markdown）
- `@anthropic-ai/sdk` / `openai`（AI）、有道智云 API（翻译）

## 运行

```bash
npm install       # 国内网络可加 ELECTRON_MIRROR="https://npmmirror.com/mirrors/electron/"
npm start
```

启动后无 Dock 图标（后台常驻），按 `Alt+Space` 唤起。

## 配置

所有密钥（AI token、有道密钥）仅保存在本机 `electron-store`，**不进代码仓库**。
首次使用输入 `sz` 进设置页填写。

## 命令速查

| 输入 | 功能 |
|---|---|
| `1+2*3` | 计算 |
| `? 问题` | AI 问答 |
| `fy hello` | 翻译 |
| `切换` | 切换 AI 中转站 |
| `sz` / `设置` | 打开设置 |

## License

MIT（本项目代码）。仅供个人学习自用。
