/**
 * 内嵌 AI 聊天视图（多轮、流式）。
 * 通过 preload 暴露的 window.api.chat 与主进程通信。
 */
import { renderMarkdown } from './markdown.js';

let counter = 0;
function nextId() {
  counter += 1;
  return 'req-' + counter + '-' + Date.now();
}

/**
 * 在 container 中挂载聊天界面。
 * @param {HTMLElement} container
 * @param {string} initialQuestion 首次问题（可空）
 * @param {object} ctx 调度上下文（含 hide 等）
 */
export function mountChat(container, initialQuestion, ctx) {
  container.innerHTML = '';
  container.classList.add('chat-view');

  const history = []; // { role: 'user'|'assistant', content: string }

  const messagesEl = document.createElement('div');
  messagesEl.className = 'chat-messages';

  const inputBar = document.createElement('div');
  inputBar.className = 'chat-input-bar';

  const input = document.createElement('textarea');
  input.className = 'chat-input';
  input.rows = 1;
  input.placeholder = '继续追问，⌘+Enter 发送 / Enter 换行';

  inputBar.appendChild(input);
  container.appendChild(messagesEl);
  container.appendChild(inputBar);

  function addBubble(role, text) {
    const wrap = document.createElement('div');
    wrap.className = 'bubble ' + role;
    wrap.textContent = text;
    messagesEl.appendChild(wrap);
    messagesEl.scrollTop = messagesEl.scrollHeight;
    return wrap;
  }

  let streaming = false;

  async function send(question) {
    const q = (question || '').trim();
    if (!q || streaming) return;

    addBubble('user', q);
    history.push({ role: 'user', content: q });
    input.value = '';
    autoGrow();

    const assistantEl = addBubble('assistant', '');
    assistantEl.classList.add('loading');
    let acc = '';
    streaming = true;

    const requestId = nextId();
    const offs = [];
    const cleanup = () => {
      offs.forEach((off) => off && off());
      offs.length = 0;
    };

    offs.push(
      window.api.onChunk((data) => {
        if (data.requestId !== requestId) return;
        assistantEl.classList.remove('loading');
        acc += data.text;
        assistantEl.textContent = acc;
        messagesEl.scrollTop = messagesEl.scrollHeight;
      })
    );
    offs.push(
      window.api.onDone((data) => {
        if (data.requestId !== requestId) return;
        streaming = false;
        if (acc) {
          history.push({ role: 'assistant', content: acc });
          // 完成后渲染 markdown（流式中用纯文本，避免半截标签闪烁）
          assistantEl.classList.add('markdown');
          assistantEl.innerHTML = renderMarkdown(acc);
        }
        messagesEl.scrollTop = messagesEl.scrollHeight;
        cleanup();
        input.focus();
      })
    );
    offs.push(
      window.api.onError((data) => {
        if (data.requestId !== requestId) return;
        assistantEl.classList.remove('loading');
        assistantEl.classList.add('error');
        assistantEl.textContent = data.message || '出错了';
        // 出错的这轮不计入历史，回退用户消息以便重问
        if (history.length && history[history.length - 1].role === 'user') {
          history.pop();
        }
        streaming = false;
        cleanup();
      })
    );

    window.api.chat(requestId, history);
  }

  function autoGrow() {
    input.style.height = 'auto';
    input.style.height = Math.min(120, input.scrollHeight) + 'px';
    if (ctx && ctx.fit) ctx.fit();
  }

  input.addEventListener('input', autoGrow);
  input.addEventListener('keydown', (e) => {
    // Command+Enter（macOS）/ Ctrl+Enter 发送；普通 Enter 换行
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      send(input.value);
    }
  });

  // 挂载后聚焦输入框，并发送首个问题
  setTimeout(() => {
    input.focus();
    if (initialQuestion) send(initialQuestion);
  }, 0);
}
