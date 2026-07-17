'use strict';

/**
 * preload：用 contextBridge 暴露最小 API，不向渲染进程泄露 Node/ipcRenderer。
 */
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  // 配置
  getConfig: () => ipcRenderer.invoke('config:get'),
  setConfig: (patch) => ipcRenderer.invoke('config:set', patch),
  switchPreset: (index) => ipcRenderer.invoke('config:switch', index),
  listModels: (preset) => ipcRenderer.invoke('models:list', preset),
  translate: (text) => ipcRenderer.invoke('translate:run', text),

  // 剪贴板
  copy: (text) => ipcRenderer.invoke('clipboard:write', text),

  // 窗口
  hide: () => ipcRenderer.send('window:hide'),
  setHeight: (h) => ipcRenderer.send('window:setHeight', h),
  onShow: (cb) => ipcRenderer.on('window:show', () => cb()),
  onHide: (cb) => ipcRenderer.on('window:hide', () => cb()),

  // AI 流式对话。on* 返回取消订阅函数，供调用方清理，避免监听器堆积。
  chat: (requestId, messages) =>
    ipcRenderer.send('ai:chat', { requestId, messages }),
  onChunk: (cb) => {
    const h = (_e, data) => cb(data);
    ipcRenderer.on('ai:chunk', h);
    return () => ipcRenderer.removeListener('ai:chunk', h);
  },
  onDone: (cb) => {
    const h = (_e, data) => cb(data);
    ipcRenderer.on('ai:done', h);
    return () => ipcRenderer.removeListener('ai:done', h);
  },
  onError: (cb) => {
    const h = (_e, data) => cb(data);
    ipcRenderer.on('ai:error', h);
    return () => ipcRenderer.removeListener('ai:error', h);
  },
});
