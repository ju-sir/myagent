'use strict';

/**
 * 有道智云翻译（主进程执行，密钥不进渲染进程）。
 * 文档签名规则：sign = sha256(appKey + truncate(q) + salt + curtime + appSecret)
 * truncate(q)：q 长度 ≤20 用全文；>20 用「前10 + 长度 + 后10」。
 */
const crypto = require('crypto');
const { getConfig } = require('../shared/config');

const ENDPOINT = 'https://openapi.youdao.com/api';

function truncate(q) {
  const len = q.length;
  if (len <= 20) return q;
  return q.substring(0, 10) + len + q.substring(len - 10, len);
}

/** 简单判断源语言：含中文 → 中译英，否则 → 英译中 */
function detectDirection(text) {
  const hasChinese = /[一-龥]/.test(text);
  return hasChinese ? { from: 'zh-CHS', to: 'en' } : { from: 'en', to: 'zh-CHS' };
}

/**
 * @param {string} text
 * @returns {Promise<{ok:boolean, translation?:string, from?:string, to?:string, error?:string}>}
 */
async function translate(text) {
  const q = (text || '').trim();
  if (!q) return { ok: false, error: '请输入要翻译的内容' };

  const { youdaoAppKey: appKey, youdaoAppSecret: appSecret } = getConfig();
  if (!appKey || !appSecret) {
    return { ok: false, error: '未配置有道翻译密钥，请输入“sz”进设置填写。' };
  }

  const { from, to } = detectDirection(q);
  const salt = String(Date.now());
  const curtime = String(Math.round(Date.now() / 1000));
  const signStr = appKey + truncate(q) + salt + curtime + appSecret;
  const sign = crypto.createHash('sha256').update(signStr).digest('hex');

  const params = new URLSearchParams({
    q,
    appKey,
    salt,
    from,
    to,
    sign,
    signType: 'v3',
    curtime,
  });

  try {
    const res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: params.toString(),
    });
    const data = await res.json();

    // errorCode "0" 为成功
    if (data.errorCode !== '0') {
      return { ok: false, error: '有道返回错误码 ' + data.errorCode + youdaoHint(data.errorCode) };
    }
    const translation = (data.translation || []).join('\n');
    return { ok: true, translation, from, to };
  } catch (err) {
    return { ok: false, error: '翻译请求失败：' + (err && err.message) };
  }
}

function youdaoHint(code) {
  const map = {
    108: '（应用密钥错误，请检查设置）',
    202: '（签名校验失败）',
    401: '（账户余额不足）',
    411: '（访问频率受限）',
  };
  return map[code] || '';
}

module.exports = { translate };
