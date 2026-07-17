'use strict';

/**
 * 全局快捷键注册（Electron 内置 globalShortcut，无原生模块）。
 * 注册失败时返回 false，供上层降级提示。
 */
const { globalShortcut } = require('electron');

let currentAccelerator = null;

/**
 * 注册（或重注册）唤起快捷键。
 * @param {string} accelerator 例如 'Alt+Space'
 * @param {() => void} onTrigger
 * @returns {boolean} 是否注册成功
 */
function registerShortcut(accelerator, onTrigger) {
  unregisterShortcut();
  try {
    const ok = globalShortcut.register(accelerator, onTrigger);
    if (ok) {
      currentAccelerator = accelerator;
      return true;
    }
    return false;
  } catch (err) {
    console.error('[shortcut] 注册失败:', accelerator, err);
    return false;
  }
}

function unregisterShortcut() {
  if (currentAccelerator) {
    try {
      globalShortcut.unregister(currentAccelerator);
    } catch (_) {
      /* ignore */
    }
    currentAccelerator = null;
  }
}

function unregisterAll() {
  globalShortcut.unregisterAll();
  currentAccelerator = null;
}

module.exports = { registerShortcut, unregisterShortcut, unregisterAll };
