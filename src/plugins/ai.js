/**
 * AI 问答插件（视图型），渲染进程 ES Module。
 * 触发：输入以 "?" 或 "？" 开头（如 "? 你好"）。
 * 回车后由 openView 在下方容器渲染内嵌聊天界面（多轮、流式）。
 */
import { mountChat } from '../renderer/chat.js';

function stripPrefix(query) {
  return (query || '').replace(/^[?？]\s*/, '').trim();
}

export default {
  name: 'AI 问答',
  icon: '🤖',
  match(query) {
    if (!/^[?？]/.test(query || '')) return [];
    const q = stripPrefix(query);
    return [
      {
        title: q ? '向 AI 提问：' + q : '向 AI 提问',
        subtitle: '回车进入对话',
        icon: '🤖',
        isView: true,
        onEnter: (ctx) => {
          ctx.openView((container) => mountChat(container, q, ctx));
        },
      },
    ];
  },
};
