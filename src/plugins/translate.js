/**
 * 翻译插件（视图型），渲染进程 ES Module。
 * 触发：输入以 "fy" 开头（如 "fy hello"）。
 * 回车后进入翻译内嵌视图，自动中英互译（有道智云）。
 */
import { mountTranslate } from '../renderer/translate-view.js';

// 匹配 "fy" / "fy " / "fy 内容"（fy 后跟空格或结束）
const TRIGGER = /^fy(\s+|$)/i;

function stripPrefix(query) {
  return (query || '').replace(TRIGGER, '').trim();
}

export default {
  name: '翻译',
  icon: '🌐',
  match(query) {
    if (!TRIGGER.test(query || '')) return [];
    const q = stripPrefix(query);
    return [
      {
        title: q ? '翻译：' + q : '翻译（有道·中英互译）',
        subtitle: '回车进入翻译',
        icon: '🌐',
        isView: true,
        onEnter: (ctx) => {
          ctx.openView((container) => mountTranslate(container, q, ctx));
        },
      },
    ];
  },
};
