/**
 * 渲染进程主调度：搜索框 → 插件 match → 结果列表 → 键盘导航 → 执行。
 * 视图型结果（AI/设置）执行后接管下方 viewEl。
 */
import { matchAll } from '../plugins/registry.js';
import { mountSettings } from './settings.js';
import { mountTranslate } from './translate-view.js';

const searchEl = document.getElementById('search');
const resultsEl = document.getElementById('results');
const viewEl = document.getElementById('view');

let results = [];
let activeIndex = 0;
let inView = false; // 是否处于视图态（聊天/设置）

// 调度上下文：传给插件的 onEnter
const ctx = {
  copy: (text) => window.api.copy(text),
  hide: () => resetAndHide(),
  openView: (renderFn) => enterView(renderFn),
  fit: () => fitHeight(),
};

function render() {
  resultsEl.innerHTML = '';
  results.forEach((item, i) => {
    const row = document.createElement('div');
    row.className = 'result' + (i === activeIndex ? ' active' : '');
    row.innerHTML = `
      <span class="result-icon">${item.icon || '•'}</span>
      <span class="result-text">
        <span class="result-title"></span>
        <span class="result-subtitle"></span>
      </span>`;
    row.querySelector('.result-title').textContent = item.title || '';
    row.querySelector('.result-subtitle').textContent = item.subtitle || '';
    row.addEventListener('click', () => {
      activeIndex = i;
      execActive();
    });
    resultsEl.appendChild(row);
  });
  fitHeight();
}

async function onQueryChange() {
  const q = searchEl.value;
  const t = q.trim();

  // 内置：输入“设置”/“sz”进入设置页
  if (t === '设置' || t.toLowerCase() === 'settings' || t.toLowerCase() === 'sz') {
    results = [
      {
        title: '打开设置',
        subtitle: '预设管理 · 翻译密钥 · 快捷键',
        icon: '⚙️',
        onEnter: () => enterView((c) => mountSettings(c, ctx)),
      },
    ];
  } else if (t === '切换' || t.toLowerCase() === 'switch') {
    // 内置：列出所有预设，回车即切当前生效的 AI 中转站
    const cfg = await window.api.getConfig();
    results = cfg.presets.map((p, i) => ({
      title: (i === cfg.activePreset ? '● ' : '○ ') + (p.name || '未命名'),
      subtitle:
        (p.provider === 'openai' ? 'OpenAI' : 'Anthropic') +
        ' · ' +
        (p.model || '未设模型') +
        (i === cfg.activePreset ? ' · 当前使用' : ''),
      icon: '🔀',
      onEnter: async ( context) => {
        await window.api.switchPreset(i);
        context.hide();
      },
    }));
  } else {
    results = matchAll(q);
    // 智能分流：无插件命中且有实际文本时，默认走翻译
    if (results.length === 0 && t.length > 0) {
      results = [
        {
          title: '翻译：' + t,
          subtitle: '回车翻译（有道·中英互译）',
          icon: '🌐',
          isView: true,
          onEnter: (context) =>
            context.openView((container) => mountTranslate(container, t, context)),
        },
      ];
    }
  }
  activeIndex = 0;
  render();
}

function execActive() {
  const item = results[activeIndex];
  if (!item) return;
  Promise.resolve(item.onEnter(ctx)).catch((err) => {
    console.error('[exec]', err);
  });
}

function enterView(renderFn) {
  inView = true;
  resultsEl.classList.add('hidden');
  viewEl.classList.remove('hidden');
  renderFn(viewEl);
  fitHeight();
}

function clearView() {
  inView = false;
  viewEl.innerHTML = '';
  viewEl.className = 'hidden'; // 仅保留 hidden，清掉 chat-view/settings-view
  resultsEl.classList.remove('hidden');
}

function exitView() {
  clearView();
  searchEl.focus();
  onQueryChange();
}

/** 主动清空并隐藏（Esc / 执行完成时用）。失焦隐藏不走这里，以保留现场。 */
function resetAndHide() {
  clearAll();
  window.api.hide();
}

/** 清空所有界面状态（回到空搜索框） */
function clearAll() {
  searchEl.value = '';
  results = [];
  activeIndex = 0;
  if (inView) clearView();
  resultsEl.innerHTML = '';
}

function fitHeight() {
  // 让主进程把窗口高度贴合内容
  requestAnimationFrame(() => {
    const h = document.getElementById('panel').offsetHeight;
    window.api.setHeight(h);
  });
}

// 键盘
searchEl.addEventListener('input', onQueryChange);
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    e.preventDefault();
    if (inView) exitView();
    else resetAndHide();
    return;
  }
  if (inView) return; // 视图态由视图自己处理键盘
  if (e.key === 'ArrowDown') {
    e.preventDefault();
    if (results.length) {
      activeIndex = (activeIndex + 1) % results.length;
      render();
    }
  } else if (e.key === 'ArrowUp') {
    e.preventDefault();
    if (results.length) {
      activeIndex = (activeIndex - 1 + results.length) % results.length;
      render();
    }
  } else if (e.key === 'Enter') {
    e.preventDefault();
    execActive();
  }
});

// 唤醒时聚焦：若在视图态（AI/设置），聚焦视图内输入；否则聚焦搜索框并全选
window.api.onShow(() => {
  if (inView) {
    const vi = viewEl.querySelector('textarea, input');
    if (vi) vi.focus();
  } else {
    searchEl.focus();
    searchEl.select();
  }
  fitHeight();
});
// 失焦隐藏：不清空，保留现场，下次唤醒接着用（Esc 才清空）
window.api.onHide(() => {
  /* 故意留空 */
});

fitHeight();
