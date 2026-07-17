'use strict';

/**
 * 主进程入口：创建窗口、注册 IPC、注册全局快捷键、管理生命周期。
 */
const { app, dialog } = require('electron');
const win = require('./window');
const { registerShortcut, unregisterAll } = require('./shortcut');
const { registerIpc } = require('./ipc');
const { getConfig } = require('../shared/config');

// 抑制 macOS 上无害的 GPU/EGL 日志噪音（不影响功能，仅让终端清爽）
app.commandLine.appendSwitch('disable-gpu');
app.commandLine.appendSwitch('use-gl', 'disabled');

// 无 Dock 图标：后台常驻型工具（macOS）
if (process.platform === 'darwin' && app.dock) {
  app.dock.hide();
}

// 单实例：避免重复启动占用快捷键
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
}

function setupShortcut(accelerator) {
  const ok = registerShortcut(accelerator, () => win.toggleWindow());
  if (!ok) {
    dialog.showErrorBox(
      '快捷键注册失败',
      `无法注册「${accelerator}」，可能已被其他程序占用。\n请打开面板输入“设置”更换快捷键。`
    );
  }
  return ok;
}

app.whenReady().then(() => {
  win.createWindow();
  registerIpc({ onShortcutChange: (accel) => setupShortcut(accel) });

  const { shortcut } = getConfig();
  setupShortcut(shortcut);
});

// 常驻工具：关闭所有窗口不退出（靠快捷键/托盘唤起）
app.on('window-all-closed', () => {
  // 故意不退出
});

app.on('will-quit', () => {
  unregisterAll();
});
