/**
 * 计算器插件：安全表达式求值（不使用 eval）。
 * 仅支持 数字、+ - * / ( ) 和小数。
 * match 命中返回一条结果，回车复制结果到剪贴板。
 * 渲染进程 ES Module。
 */

// 分词：数字 / 运算符 / 括号
function tokenize(input) {
  const tokens = [];
  let i = 0;
  const s = input.replace(/\s+/g, '');
  while (i < s.length) {
    const ch = s[i];
    if (ch >= '0' && ch <= '9') {
      let num = '';
      while (i < s.length && /[0-9.]/.test(s[i])) {
        num += s[i];
        i++;
      }
      if ((num.match(/\./g) || []).length > 1) throw new Error('bad number');
      tokens.push({ type: 'num', value: parseFloat(num) });
      continue;
    }
    if ('+-*/()'.includes(ch)) {
      tokens.push({ type: 'op', value: ch });
      i++;
      continue;
    }
    throw new Error('invalid char: ' + ch);
  }
  return tokens;
}

// 递归下降：expr → term (('+'|'-') term)*；term → factor (('*'|'/') factor)*；
// factor → number | '(' expr ')' | ('+'|'-') factor
function parseAndEval(tokens) {
  let pos = 0;
  const peek = () => tokens[pos];
  const next = () => tokens[pos++];

  function expr() {
    let v = term();
    while (peek() && peek().type === 'op' && (peek().value === '+' || peek().value === '-')) {
      const op = next().value;
      const r = term();
      v = op === '+' ? v + r : v - r;
    }
    return v;
  }
  function term() {
    let v = factor();
    while (peek() && peek().type === 'op' && (peek().value === '*' || peek().value === '/')) {
      const op = next().value;
      const r = factor();
      if (op === '/' && r === 0) throw new Error('divide by zero');
      v = op === '*' ? v * r : v / r;
    }
    return v;
  }
  function factor() {
    const t = peek();
    if (!t) throw new Error('unexpected end');
    if (t.type === 'op' && (t.value === '+' || t.value === '-')) {
      next();
      const v = factor();
      return t.value === '-' ? -v : v;
    }
    if (t.type === 'op' && t.value === '(') {
      next();
      const v = expr();
      if (!peek() || peek().value !== ')') throw new Error('missing )');
      next();
      return v;
    }
    if (t.type === 'num') {
      next();
      return t.value;
    }
    throw new Error('unexpected token');
  }

  const result = expr();
  if (pos !== tokens.length) throw new Error('trailing tokens');
  return result;
}

function evaluate(input) {
  const tokens = tokenize(input);
  if (tokens.length === 0) throw new Error('empty');
  // 至少要含一个运算符，避免把纯数字也当成“计算”
  if (!tokens.some((t) => t.type === 'op' && '+-*/'.includes(t.value))) {
    throw new Error('no operator');
  }
  const val = parseAndEval(tokens);
  if (!isFinite(val)) throw new Error('not finite');
  return val;
}

function formatResult(n) {
  // 去掉浮点误差尾巴，保留最多 10 位小数
  const rounded = Math.round(n * 1e10) / 1e10;
  return String(rounded);
}

export default {
  name: '计算器',
  icon: '🧮',
  match(query) {
    const q = (query || '').trim();
    if (!q) return [];
    try {
      const val = evaluate(q);
      const text = formatResult(val);
      return [
        {
          title: '= ' + text,
          subtitle: '回车复制结果',
          icon: '🧮',
          onEnter: async (ctx) => {
            await ctx.copy(text);
            ctx.hide();
          },
        },
      ];
    } catch (_) {
      return [];
    }
  },
};
