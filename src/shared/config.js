'use strict';

/**
 * 配置存储封装（electron-store v8, CommonJS）。
 * 结构：
 *   presets: [{ name, provider, baseURL, apiKey, model }]  多套 AI 中转站预设
 *   activePreset: number  当前选中的预设索引
 *   shortcut: string      全局唤起快捷键
 * 仅存本机，绝不硬编码到源码（预置项作为首次默认，用户可改可删）。
 */
const Store = require('electron-store');

// 首次启动预置的两个已验证可用的中转站
const SEED_PRESETS = [
  {
    name: 'geek2api',
    provider: 'openai',
    baseURL: 'https://www.geek2api.com',
    apiKey: '',
    model: 'claude-haiku-4-5-20251001',
  },
  {
    name: 'asiainfo',
    provider: 'openai',
    baseURL: 'https://llm.asiainfo-sec.com',
    apiKey: '',
    model: 'gpt-5.5',
  },
];

const DEFAULTS = {
  presets: SEED_PRESETS,
  activePreset: 0,
  shortcut: 'Alt+Space',
  youdaoAppKey: '', // 有道智云 应用ID（翻译用）
  youdaoAppSecret: '', // 有道智云 应用密钥
};

const store = new Store({
  name: 'mini-utools-config',
  defaults: DEFAULTS,
});

function emptyPreset() {
  return { name: '新预设', provider: 'openai', baseURL: '', apiKey: '', model: '' };
}

/** 读取完整配置（预设列表 + 当前选中 + 快捷键） */
function getConfig() {
  const presets = store.get('presets', DEFAULTS.presets);
  const list = Array.isArray(presets) && presets.length ? presets : [emptyPreset()];
  let active = store.get('activePreset', DEFAULTS.activePreset);
  if (typeof active !== 'number' || active < 0 || active >= list.length) active = 0;
  return {
    presets: list,
    activePreset: active,
    shortcut: store.get('shortcut', DEFAULTS.shortcut),
    youdaoAppKey: store.get('youdaoAppKey', DEFAULTS.youdaoAppKey),
    youdaoAppSecret: store.get('youdaoAppSecret', DEFAULTS.youdaoAppSecret),
  };
}

/** 读取当前生效的那套 AI 配置（供 ipc 调用） */
function getActivePreset() {
  const { presets, activePreset } = getConfig();
  return presets[activePreset] || emptyPreset();
}

/**
 * 保存完整配置（不可变：整体读出→合并→写回）。
 * @param {{presets?:Array, activePreset?:number, shortcut?:string}} patch
 */
function setConfig(patch) {
  const current = getConfig();
  const next = { ...current, ...(patch || {}) };
  if (!Array.isArray(next.presets) || next.presets.length === 0) {
    next.presets = [emptyPreset()];
  }
  if (next.activePreset < 0 || next.activePreset >= next.presets.length) {
    next.activePreset = 0;
  }
  store.set('presets', next.presets);
  store.set('activePreset', next.activePreset);
  store.set('shortcut', next.shortcut);
  store.set('youdaoAppKey', next.youdaoAppKey || '');
  store.set('youdaoAppSecret', next.youdaoAppSecret || '');
  return next;
}

/** 仅切换当前预设（面板快速切换用） */
function setActivePreset(index) {
  const { presets } = getConfig();
  const i = Math.max(0, Math.min(presets.length - 1, Number(index) || 0));
  store.set('activePreset', i);
  return getConfig();
}

module.exports = {
  getConfig,
  setConfig,
  getActivePreset,
  setActivePreset,
  emptyPreset,
  DEFAULTS,
};
