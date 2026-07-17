/**
 * 设置视图：管理多个 AI 中转站预设（增/删/改/切换）+ 全局快捷键。
 * 预设结构：{ name, provider, baseURL, apiKey, model }
 */

const PROVIDERS = [
  { id: 'anthropic', label: 'Anthropic 格式（官方 / claude 端点）' },
  { id: 'openai', label: 'OpenAI 格式（/v1/chat/completions）' },
];

const SHORTCUTS = ['Alt+Space', 'Alt+Shift+Space', 'Ctrl+Space', 'Control+Alt+Space'];

/**
 * @param {HTMLElement} container
 * @param {object} ctx 调度上下文（fit / hide）
 */
export async function mountSettings(container, ctx) {
  container.innerHTML = '';
  container.classList.add('settings-view');

  const cfg = await window.api.getConfig();
  // 本地可变副本（编辑中），保存时整体写回
  let presets = cfg.presets.map((p) => ({ ...p }));
  let activeIndex = cfg.activePreset;
  let shortcut = cfg.shortcut;
  let youdaoAppKey = cfg.youdaoAppKey || '';
  let youdaoAppSecret = cfg.youdaoAppSecret || '';

  const form = document.createElement('div');
  form.className = 'settings-form';
  container.appendChild(form);

  const status = document.createElement('div');
  status.className = 'settings-status';

  function setStatus(text, kind) {
    status.textContent = text;
    status.className = 'settings-status' + (kind ? ' ' + kind : '');
  }

  // 重新渲染整个表单（预设切换 / 增删后调用）
  function renderForm() {
    form.innerHTML = '';

    // 预设选择器 + 新增/删除
    const pickRow = document.createElement('div');
    pickRow.className = 'settings-field';
    const pickLabel = document.createElement('span');
    pickLabel.textContent = '中转站预设';
    const pickWrap = document.createElement('div');
    pickWrap.className = 'settings-input-wrap';

    const pick = document.createElement('select');
    pick.className = 'settings-input';
    presets.forEach((p, i) => {
      const opt = document.createElement('option');
      opt.value = String(i);
      opt.textContent =
        (i === activeIndex ? '● ' : '○ ') + (p.name || '未命名');
      if (i === activeIndex) opt.selected = true;
      pick.appendChild(opt);
    });
    pick.addEventListener('change', () => {
      activeIndex = Number(pick.value);
      renderForm();
    });

    const addBtn = smallBtn('＋', '新增预设', () => {
      presets = [
        ...presets,
        { name: '新预设', provider: 'openai', baseURL: '', apiKey: '', model: '' },
      ];
      activeIndex = presets.length - 1;
      renderForm();
    });
    const delBtn = smallBtn('🗑', '删除当前预设', () => {
      if (presets.length <= 1) {
        setStatus('至少保留一个预设', 'error');
        return;
      }
      presets = presets.filter((_, i) => i !== activeIndex);
      if (activeIndex >= presets.length) activeIndex = presets.length - 1;
      renderForm();
    });

    pickWrap.appendChild(pick);
    pickWrap.appendChild(addBtn);
    pickWrap.appendChild(delBtn);
    pickRow.appendChild(pickLabel);
    pickRow.appendChild(pickWrap);
    form.appendChild(pickRow);

    const cur = presets[activeIndex];

    // 名称
    const nameRow = field('名称', '给这个中转站起个名字');
    nameRow.input.value = cur.name || '';
    nameRow.input.addEventListener('input', () => (cur.name = nameRow.input.value));

    // 接口类型
    const providerRow = selectField('接口类型', PROVIDERS, cur.provider || 'openai');
    providerRow.select.addEventListener('change', () => (cur.provider = providerRow.select.value));

    // Base URL
    const baseRow = field('Base URL', '如 https://www.geek2api.com');
    baseRow.input.value = cur.baseURL || '';
    baseRow.input.addEventListener('input', () => (cur.baseURL = baseRow.input.value));

    // API Key（眼睛切换）
    const keyRow = fieldWithToggle('API Key', 'sk-... token（仅存本机）');
    keyRow.input.type = 'password';
    keyRow.input.value = cur.apiKey || '';
    keyRow.input.addEventListener('input', () => (cur.apiKey = keyRow.input.value));

    // 模型（下拉 + 拉取按钮；未拉取前用手动输入兜底）
    const modelRow = modelField(cur, () => ({
      provider: cur.provider,
      baseURL: cur.baseURL,
      apiKey: cur.apiKey,
    }), setStatus);

    form.appendChild(nameRow.el);
    form.appendChild(providerRow.el);
    form.appendChild(baseRow.el);
    form.appendChild(keyRow.el);
    form.appendChild(modelRow.el);

    // 快捷键（全局，非预设级）
    const shortcutRow = selectField(
      '唤起快捷键',
      SHORTCUTS.map((s) => ({ id: s, label: s })),
      shortcut
    );
    shortcutRow.select.addEventListener('change', () => (shortcut = shortcutRow.select.value));
    form.appendChild(shortcutRow.el);

    // 分隔标题：有道翻译
    const divider = document.createElement('div');
    divider.className = 'settings-divider';
    divider.textContent = '有道翻译（fy 命令用，可选）';
    form.appendChild(divider);

    const ydKeyRow = field('有道 应用ID', 'youdao appKey');
    ydKeyRow.input.value = youdaoAppKey;
    ydKeyRow.input.addEventListener('input', () => (youdaoAppKey = ydKeyRow.input.value.trim()));
    form.appendChild(ydKeyRow.el);

    const ydSecretRow = fieldWithToggle('有道 应用密钥', 'youdao appSecret（仅存本机）');
    ydSecretRow.input.type = 'password';
    ydSecretRow.input.value = youdaoAppSecret;
    ydSecretRow.input.addEventListener('input', () => (youdaoAppSecret = ydSecretRow.input.value.trim()));
    form.appendChild(ydSecretRow.el);

    // 保存按钮
    const saveBtn = document.createElement('button');
    saveBtn.className = 'settings-save';
    saveBtn.textContent = '保存（当前预设设为使用中）';
    saveBtn.addEventListener('click', onSave);
    form.appendChild(saveBtn);

    form.appendChild(status);
    if (ctx && ctx.fit) ctx.fit();
  }

  async function onSave() {
    try {
      await window.api.setConfig({
        presets,
        activePreset: activeIndex,
        shortcut,
        youdaoAppKey,
        youdaoAppSecret,
      });
      setStatus('已保存 ✓  当前使用：' + (presets[activeIndex].name || '未命名'), 'ok');
      renderPickerMarks();
    } catch (err) {
      setStatus('保存失败：' + (err && err.message), 'error');
    }
  }

  // 保存后刷新选择器里的 ●/○ 标记
  function renderPickerMarks() {
    const pick = form.querySelector('select');
    if (!pick) return;
    Array.from(pick.options).forEach((opt, i) => {
      opt.textContent = (i === activeIndex ? '● ' : '○ ') + (presets[i].name || '未命名');
    });
  }

  renderForm();
}

/* ---------- 小组件 ---------- */

function field(labelText, placeholder) {
  const el = document.createElement('label');
  el.className = 'settings-field';
  const span = document.createElement('span');
  span.textContent = labelText;
  const input = document.createElement('input');
  input.className = 'settings-input';
  input.placeholder = placeholder || '';
  el.appendChild(span);
  el.appendChild(input);
  return { el, input };
}

function fieldWithToggle(labelText, placeholder) {
  const el = document.createElement('label');
  el.className = 'settings-field';
  const span = document.createElement('span');
  span.textContent = labelText;

  const wrap = document.createElement('div');
  wrap.className = 'settings-input-wrap';

  const input = document.createElement('input');
  input.className = 'settings-input';
  input.placeholder = placeholder || '';

  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'settings-eye';
  toggle.textContent = '👁';
  toggle.title = '显示 / 隐藏';
  toggle.addEventListener('click', () => {
    input.type = input.type === 'password' ? 'text' : 'password';
  });

  wrap.appendChild(input);
  wrap.appendChild(toggle);
  el.appendChild(span);
  el.appendChild(wrap);
  return { el, input };
}

function selectField(labelText, options, current) {
  const el = document.createElement('label');
  el.className = 'settings-field';
  const span = document.createElement('span');
  span.textContent = labelText;
  const select = document.createElement('select');
  select.className = 'settings-input';
  for (const o of options) {
    const opt = document.createElement('option');
    opt.value = o.id;
    opt.textContent = o.label;
    if (o.id === current) opt.selected = true;
    select.appendChild(opt);
  }
  el.appendChild(span);
  el.appendChild(select);
  return { el, select };
}

/**
 * 模型选择：下拉列出已知/拉取到的模型 + 🔄 拉取按钮 + 手动输入兜底。
 * @param {object} cur 当前预设对象（直接写 cur.model）
 * @param {() => {provider,baseURL,apiKey}} getPreset 取当前编辑中的连接信息
 * @param {(text,kind)=>void} setStatus
 */
function modelField(cur, getPreset, setStatus) {
  const el = document.createElement('label');
  el.className = 'settings-field';
  const span = document.createElement('span');
  span.textContent = '模型';

  const wrap = document.createElement('div');
  wrap.className = 'settings-input-wrap';

  const select = document.createElement('select');
  select.className = 'settings-input';

  const MANUAL = '__manual__';

  // 手动输入框（选择“手动输入”时显示）
  const manualInput = document.createElement('input');
  manualInput.className = 'settings-input';
  manualInput.placeholder = '手动输入模型名，如 gpt-5.5';
  manualInput.style.display = 'none';
  manualInput.value = cur.model || '';
  manualInput.addEventListener('input', () => (cur.model = manualInput.value.trim()));

  function rebuild(models) {
    select.innerHTML = '';
    const list = Array.isArray(models) ? models : [];
    // 当前值若不在列表里，补一项，避免丢失
    if (cur.model && !list.includes(cur.model)) list.unshift(cur.model);
    for (const m of list) {
      const opt = document.createElement('option');
      opt.value = m;
      opt.textContent = m;
      if (m === cur.model) opt.selected = true;
      select.appendChild(opt);
    }
    const manualOpt = document.createElement('option');
    manualOpt.value = MANUAL;
    manualOpt.textContent = '✎ 手动输入…';
    select.appendChild(manualOpt);
  }

  select.addEventListener('change', () => {
    if (select.value === MANUAL) {
      manualInput.style.display = '';
      manualInput.focus();
    } else {
      manualInput.style.display = 'none';
      cur.model = select.value;
    }
  });

  const fetchBtn = smallBtn('🔄', '拉取该站支持的模型', async () => {
    setStatus('正在拉取模型列表…', '');
    fetchBtn.disabled = true;
    try {
      const res = await window.api.listModels(getPreset());
      if (res.ok && res.models && res.models.length) {
        rebuild(res.models);
        setStatus('已拉取 ' + res.models.length + ' 个模型', 'ok');
      } else {
        setStatus('拉取失败：' + (res.error || '无返回') + '（可手动输入）', 'error');
      }
    } catch (err) {
      setStatus('拉取出错：' + (err && err.message), 'error');
    } finally {
      fetchBtn.disabled = false;
    }
  });

  rebuild([]); // 初始只有当前值 + 手动输入

  wrap.appendChild(select);
  wrap.appendChild(fetchBtn);
  el.appendChild(span);
  el.appendChild(wrap);
  el.appendChild(manualInput);
  return { el };
}

function smallBtn(text, title, onClick) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'settings-eye';
  b.textContent = text;
  b.title = title;
  b.addEventListener('click', onClick);
  return b;
}
