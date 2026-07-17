/**
 * 翻译内嵌视图：显示译文，可继续输入新内容翻译、一键复制。
 */

/**
 * @param {HTMLElement} container
 * @param {string} initialText 首次要翻译的文本
 * @param {object} ctx 调度上下文（copy / fit / hide）
 */
export function mountTranslate(container, initialText, ctx) {
  container.innerHTML = '';
  container.classList.add('translate-view');

  const input = document.createElement('textarea');
  input.className = 'translate-input';
  input.rows = 2;
  input.placeholder = '输入要翻译的内容，Enter 翻译（自动中英互译）';
  input.value = initialText || '';

  const result = document.createElement('div');
  result.className = 'translate-result';

  container.appendChild(input);
  container.appendChild(result);

  function setResult(html, kind) {
    result.innerHTML = '';
    result.className = 'translate-result' + (kind ? ' ' + kind : '');
    if (typeof html === 'string') result.textContent = html;
    else if (html) result.appendChild(html);
    if (ctx && ctx.fit) ctx.fit();
  }

  async function run() {
    const text = input.value.trim();
    if (!text) return;
    setResult('翻译中…', '');
    try {
      const res = await window.api.translate(text);
      if (res.ok) {
        const box = document.createElement('div');
        const tr = document.createElement('div');
        tr.className = 'translate-text';
        tr.textContent = res.translation;
        const bar = document.createElement('div');
        bar.className = 'translate-bar';
        const dir = document.createElement('span');
        dir.className = 'translate-dir';
        dir.textContent = labelDir(res.from, res.to);
        const copyBtn = document.createElement('button');
        copyBtn.className = 'translate-copy';
        copyBtn.textContent = '复制译文';
        copyBtn.addEventListener('click', async () => {
          await ctx.copy(res.translation);
          copyBtn.textContent = '已复制 ✓';
          setTimeout(() => (copyBtn.textContent = '复制译文'), 1200);
        });
        bar.appendChild(dir);
        bar.appendChild(copyBtn);
        box.appendChild(tr);
        box.appendChild(bar);
        setResult(box, 'ok');
      } else {
        setResult(res.error || '翻译失败', 'error');
      }
    } catch (err) {
      setResult('翻译出错：' + (err && err.message), 'error');
    }
  }

  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      run();
    }
  });

  setTimeout(() => {
    input.focus();
    if (initialText) run();
  }, 0);
}

function labelDir(from, to) {
  const name = (c) => (c && c.startsWith('zh') ? '中' : c === 'en' ? '英' : c || '');
  return name(from) + ' → ' + name(to);
}
