'use strict';

/**
 * 主窗口管理：无边框、透明、置顶、居中、初始隐藏。
 * 提供 show / hide / toggle，失焦自动隐藏。
 */
const path = require('path');
const { BrowserWindow, screen } = require('electron');

const WIN_WIDTH = 680;
const WIN_HEIGHT = 560; // 窗口最大高度（搜索栏 + 展开的结果/聊天/设置区）

let win = null;

function createWindow() {
  win = new BrowserWindow({
    width: WIN_WIDTH,
    height: WIN_HEIGHT,
    frame: false,
    transparent: true,
    resizable: false,
    movable: true,
    show: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    fullscreenable: false,
    webPreferences: {
      preload: path.join(__dirname, '..', 'preload', 'index.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  win.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));

  // 失焦自动隐藏（打开开发者工具时不隐藏，便于调试）
  win.on('blur', () => {
    if (win && !win.webContents.isDevToolsOpened()) {
      hideWindow();
    }
  });

  return win;
}

function centerOnActiveDisplay() {
  if (!win) return;
  const point = screen.getCursorScreenPoint();
  const display = screen.getDisplayNearestPoint(point);
  const { x, y, width, height } = display.workArea;
  const winX = Math.round(x + (width - WIN_WIDTH) / 2);
  const winY = Math.round(y + height * 0.28); // 略偏上，符合 uTools 观感
  win.setPosition(winX, winY, false);
}

function showWindow() {
  if (!win) return;
  centerOnActiveDisplay();
  win.show();
  win.focus();
  win.webContents.send('window:show');
}

function hideWindow() {
  if (!win) return;
  win.webContents.send('window:hide');
  win.hide();
}

function toggleWindow() {
  if (!win) return;
  if (win.isVisible()) hideWindow();
  else showWindow();
}

/** 渲染进程请求调整窗口高度以贴合内容 */
function setContentHeight(height) {
  if (!win) return;
  const h = Math.max(64, Math.min(WIN_HEIGHT, Math.round(height)));
  const [w] = win.getSize();
  win.setSize(w, h, false);
}

function getWindow() {
  return win;
}

module.exports = {
  createWindow,
  showWindow,
  hideWindow,
  toggleWindow,
  setContentHeight,
  getWindow,
};
