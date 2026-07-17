'use strict';

/**
 * 主进程 IPC 处理：配置读写、剪贴板、窗口控制、Claude 流式对话。
 * Claude 调用只在主进程执行，API Key 不进渲染进程。
 */
const { ipcMain, clipboard } = require('electron');
const {
  getConfig,
  setConfig,
  getActivePreset,
  setActivePreset,
} = require('../shared/config');
const win = require('./window');
const { translate } = require('./translate');

let reRegisterShortcut = null; // 由 index.js 注入，用于改键后重注册

function registerIpc({ onShortcutChange } = {}) {
  reRegisterShortcut = onShortcutChange || null;

  ipcMain.handle('config:get', () => getConfig());

  ipcMain.handle('config:set', (_evt, patch) => {
    const next = setConfig(patch || {});
    if (patch && patch.shortcut && reRegisterShortcut) {
      reRegisterShortcut(next.shortcut);
    }
    return next;
  });

  ipcMain.handle('clipboard:write', (_evt, text) => {
    clipboard.writeText(String(text ?? ''));
    return true;
  });

  // 快速切换当前预设（面板用），返回切换后的完整配置
  ipcMain.handle('config:switch', (_evt, index) => setActivePreset(index));

  // 拉取某套配置支持的模型列表（设置页用），返回 { ok, models?, error? }
  ipcMain.handle('models:list', (_evt, preset) => fetchModels(preset));

  // 有道翻译，返回 { ok, translation?, from?, to?, error? }
  ipcMain.handle('translate:run', (_evt, text) => translate(text));

  ipcMain.on('window:hide', () => win.hideWindow());
  ipcMain.on('window:setHeight', (_evt, height) => win.setContentHeight(height));

  ipcMain.on('ai:chat', (evt, payload) => handleAiChat(evt, payload));
}

/**
 * 流式对话。payload: { requestId, messages: [{role, content}] }
 * 通过 event 回传：ai:chunk / ai:done / ai:error（均带 requestId）。
 */
async function handleAiChat(evt, payload) {
  const { requestId, messages } = payload || {};
  const { provider, apiKey, baseURL, model } = getActivePreset();

  if (!apiKey) {
    evt.sender.send('ai:error', {
      requestId,
      message: '当前预设未填 API Key，请输入“设置”回车填写。',
    });
    return;
  }

  const send = (channel, extra) =>
    evt.sender.send(channel, { requestId, ...extra });

  try {
    if (provider === 'openai') {
      await streamOpenAI({ apiKey, baseURL, model, messages, send });
    } else {
      await streamAnthropic({ apiKey, baseURL, model, messages, send });
    }
  } catch (err) {
    send('ai:error', { message: friendlyError(err) });
  }
}

/** Anthropic 协议流式（官方端点或 Anthropic 兼容中转站） */
async function streamAnthropic({ apiKey, baseURL, model, messages, send }) {
  const Anthropic = require('@anthropic-ai/sdk');
  const opts = { apiKey };
  if (baseURL && baseURL.trim()) opts.baseURL = baseURL.trim();
  const client = new Anthropic(opts);

  const stream = await client.messages.stream({
    model,
    max_tokens: 1024,
    messages: messages || [],
  });
  stream.on('text', (text) => send('ai:chunk', { text }));
  stream.on('end', () => send('ai:done', {}));
  stream.on('error', (err) => send('ai:error', { message: friendlyError(err) }));
}

/** OpenAI 协议流式（/v1/chat/completions 格式的中转站，如 gpt-5.5） */
async function streamOpenAI({ apiKey, baseURL, model, messages, send }) {
  const OpenAI = require('openai');
  const opts = { apiKey };
  if (baseURL && baseURL.trim()) opts.baseURL = normalizeOpenAIBase(baseURL.trim());
  const client = new OpenAI(opts);

  const stream = await client.chat.completions.create({
    model,
    messages: messages || [],
    stream: true,
  });
  for await (const part of stream) {
    const delta = part.choices?.[0]?.delta?.content;
    if (delta) send('ai:chunk', { text: delta });
  }
  send('ai:done', {});
}

/** OpenAI SDK 需要 baseURL 指向包含 /v1 的根，末尾去掉多余的 /chat/completions */
function normalizeOpenAIBase(url) {
  let u = url.replace(/\/+$/, '');
  u = u.replace(/\/chat\/completions$/, '');
  if (!/\/v\d+$/.test(u)) u = u + '/v1';
  return u;
}

/**
 * 拉取模型列表。兼容 OpenAI (/v1/models) 与 Anthropic (/v1/models)。
 * @param {{provider,baseURL,apiKey}} preset 当前编辑中的配置
 * @returns {Promise<{ok:boolean, models?:string[], error?:string}>}
 */
async function fetchModels(preset) {
  const { provider, baseURL, apiKey } = preset || {};
  if (!apiKey) return { ok: false, error: '请先填 API Key' };

  try {
    if (provider === 'openai') {
      const OpenAI = require('openai');
      const opts = { apiKey };
      if (baseURL && baseURL.trim()) opts.baseURL = normalizeOpenAIBase(baseURL.trim());
      const client = new OpenAI(opts);
      const res = await client.models.list();
      const ids = (res.data || []).map((m) => m.id).filter(Boolean).sort();
      return { ok: true, models: ids };
    } else {
      // Anthropic：SDK 有 models.list（新版），失败则回退空
      const Anthropic = require('@anthropic-ai/sdk');
      const opts = { apiKey };
      if (baseURL && baseURL.trim()) opts.baseURL = baseURL.trim();
      const client = new Anthropic(opts);
      if (client.models && client.models.list) {
        const res = await client.models.list();
        const ids = (res.data || []).map((m) => m.id).filter(Boolean).sort();
        return { ok: true, models: ids };
      }
      return { ok: false, error: '该 SDK 版本不支持列模型，请手动输入' };
    }
  } catch (err) {
    return { ok: false, error: friendlyError(err) };
  }
}

function friendlyError(err) {
  const status = err && err.status;
  if (status === 401) return 'API Key 无效，请到设置里检查（中转站 token 是否正确/过期）。';
  if (status === 403) return '访问被拒（403）：token 无权访问，或中转站上游禁止。请联系中转站管理员。';
  if (status === 429) return '请求过于频繁或额度不足，请稍后再试。';
  if (status === 502 || status === 503 || status === 504) {
    return `中转站/上游异常（${status}）：这是服务端问题，不是本应用。请检查 token 额度、模型名，或联系中转站管理员。`;
  }
  if (status === 404) return '端点或模型不存在（404）：请检查 Base URL 和模型名是否被中转站支持。';
  if (err && err.message) return '请求失败：' + err.message;
  return '请求失败，请检查网络后重试。';
}

module.exports = { registerIpc };
