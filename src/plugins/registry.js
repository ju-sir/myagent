/**
 * 插件注册表：汇总所有插件。加新插件 = 加一行 import + 数组项。
 */
import calculator from './calculator.js';
import ai from './ai.js';
import translate from './translate.js';

export const plugins = [calculator, translate, ai];

/**
 * 遍历所有插件的 match，合并结果列表。
 * @param {string} query
 * @returns {Array<{title,subtitle,icon,onEnter,isView?}>}
 */
export function matchAll(query) {
  const results = [];
  for (const p of plugins) {
    try {
      const r = p.match(query) || [];
      for (const item of r) results.push(item);
    } catch (err) {
      console.error('[plugin]', p.name, 'match 出错:', err);
    }
  }
  return results;
}
