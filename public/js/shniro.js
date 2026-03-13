/* ═══════════════════════════════════════════════════════════
   SHNIRO IDE — Main Application Script
   ═══════════════════════════════════════════════════════════ */

// ── STATE ────────────────────────────────────────────────────
const state = {
  currentProject: null,
  openTabs: [],          // [{id, filename, modified}]
  activeTab: null,
  monacoEditor: null,
  monacoModels: {},      // filename -> ITextModel
  visualMode: false,
  selectedTemplate: 'blank',
  renameTarget: null,
  contextTarget: null,
  consoleOpen: false,
  splitView: false,
  errorCount: 0,
  warnCount: 0,
  previewDebounce: null,
};

// ── INIT ─────────────────────────────────────────────────────
window.addEventListener('load', () => {
  initMonaco();
  setupResizeHandles();
  setupKeyboardShortcuts();
  setupContextMenu();
  setupIframeConsoleProxy();

  // Show splash then boot
  setTimeout(() => {
    document.getElementById('splash').classList.add('fade-out');
    setTimeout(() => {
      document.getElementById('splash').classList.add('hidden');
      document.getElementById('app').classList.remove('hidden');
      openModal('modal-new');
    }, 500);
  }, 2000);
});

// ── MONACO INIT ──────────────────────────────────────────────
function initMonaco() {
  require(['vs/editor/editor.main'], () => {
    // Dark theme matching Shniro palette
    monaco.editor.defineTheme('shniro-dark', {
      base: 'vs-dark',
      inherit: true,
      rules: [
        { token: 'comment', foreground: '4a5568', fontStyle: 'italic' },
        { token: 'keyword', foreground: 'a78bfa', fontStyle: 'bold' },
        { token: 'string', foreground: '86efac' },
        { token: 'number', foreground: 'fbbf24' },
        { token: 'tag', foreground: '60a5fa' },
        { token: 'attribute.name', foreground: 'a78bfa' },
        { token: 'attribute.value', foreground: '34d399' },
        { token: 'type', foreground: '38bdf8' },
        { token: 'function', foreground: 'fde68a' },
      ],
      colors: {
        'editor.background': '#0d0e14',
        'editor.foreground': '#e2e4f0',
        'editor.lineHighlightBackground': '#1a1b26',
        'editor.selectionBackground': '#3b3a5280',
        'editorCursor.foreground': '#a78bfa',
        'editorLineNumber.foreground': '#2e3148',
        'editorLineNumber.activeForeground': '#6366f1',
        'editor.findMatchBackground': '#3b82f640',
        'editor.findMatchHighlightBackground': '#3b82f620',
        'editorIndentGuide.background': '#1e1f2e',
        'editorWidget.background': '#13141c',
        'editorSuggestWidget.background': '#13141c',
        'editorSuggestWidget.border': '#232436',
      }
    });

    state.monacoEditor = monaco.editor.create(document.getElementById('monaco-container'), {
      theme: 'shniro-dark',
      language: 'html',
      fontSize: 14,
      fontFamily: "'JetBrains Mono', 'Fira Code', monospace",
      fontLigatures: true,
      lineNumbers: 'on',
      minimap: { enabled: true, renderCharacters: false, scale: 1 },
      scrollBeyondLastLine: false,
      wordWrap: 'on',
      autoClosingBrackets: 'always',
      autoClosingQuotes: 'always',
      formatOnPaste: true,
      formatOnType: false,
      tabSize: 2,
      renderWhitespace: 'selection',
      bracketPairColorization: { enabled: true },
      guides: { bracketPairs: true, indentation: true },
      suggest: { showKeywords: true, showSnippets: true },
      parameterHints: { enabled: true },
      quickSuggestions: { other: true, comments: false, strings: true },
      scrollbar: { vertical: 'visible', horizontal: 'visible', verticalScrollbarSize: 6, horizontalScrollbarSize: 6 },
      smoothScrolling: true,
      cursorBlinking: 'phase',
      cursorSmoothCaretAnimation: 'on',
      renderLineHighlight: 'gutter',
      folding: true,
      foldingStrategy: 'auto',
    });

    // Listen to content changes
    state.monacoEditor.onDidChangeModelContent(() => {
      markTabModified();
      showSaveIndicator();
      schedulePreviewRefresh();
    });

    // Cursor position update
    state.monacoEditor.onDidChangeCursorPosition((e) => {
      document.getElementById('status-cursor').textContent = `Ln ${e.position.lineNumber}, Col ${e.position.column}`;
    });

    console.log('[Shniro] Monaco Editor initialized');
  });
}

// ── PROJECT MANAGEMENT ───────────────────────────────────────

async function createNewProject() {
  const name = document.getElementById('new-project-name').value.trim() || 'Untitled Project';
  const tpl = state.selectedTemplate;

  try {
    const resp = await fetch('/api/project/new', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, template: tpl })
    });
    const data = await resp.json();
    if (!data.success) throw new Error(data.error);

    state.currentProject = data.project;
    loadProjectIntoIDE(data.project);
    closeModal('modal-new');
    toast('success', `Project "${name}" created!`);
  } catch (err) {
    toast('error', 'Failed to create project: ' + err.message);
  }
}

function loadProjectIntoIDE(project) {
  // Clear existing state
  state.openTabs = [];
  state.monacoModels = {};
  document.getElementById('tabs-list').innerHTML = '';
  document.getElementById('file-tree').innerHTML = '';

  // Update project name
  document.getElementById('project-title-display').textContent = project.name;
  document.getElementById('sb-proj-name').textContent = project.name;

  // Create Monaco models for each file
  const files = project.files || {};
  Object.entries(files).forEach(([filename, content]) => {
    const model = monaco.editor.createModel(content || '', getLanguageFromFilename(filename));
    state.monacoModels[filename] = model;
  });

  // Render file tree
  renderFileTree(project);

  // Open index.html by default
  const defaultFile = files['index.html'] ? 'index.html' : Object.keys(files)[0];
  if (defaultFile) openTab(defaultFile);

  // Run initial preview
  setTimeout(() => refreshPreview(), 300);
}

function renderFileTree(project) {
  const tree = document.getElementById('file-tree');
  tree.innerHTML = '';

  const files = Object.keys(project.files || {}).sort();
  files.forEach(filename => {
    const item = createFileItem(filename);
    tree.appendChild(item);
  });
}

function createFileItem(filename) {
  const div = document.createElement('div');
  div.className = 'file-item';
  div.dataset.filename = filename;

  const icon = getFileIcon(filename);
  div.innerHTML = `
    <i class="file-icon ${icon.cls}" style="color:${icon.color}"></i>
    <span class="file-name">${filename}</span>
    <div class="file-actions">
      <button title="Delete" onclick="deleteFile('${filename}', event)"><i class="fa-solid fa-trash"></i></button>
    </div>
  `;

  div.addEventListener('click', () => openTab(filename));
  div.addEventListener('contextmenu', (e) => showContextMenu(e, filename));
  return div;
}

function getFileIcon(filename) {
  const ext = filename.split('.').pop().toLowerCase();
  const map = {
    html: { cls: 'fa-brands fa-html5', color: '#f97316' },
    css:  { cls: 'fa-brands fa-css3-alt', color: '#3b82f6' },
    js:   { cls: 'fa-brands fa-square-js', color: '#fbbf24' },
    json: { cls: 'fa-solid fa-brackets-curly', color: '#34d399' },
    md:   { cls: 'fa-solid fa-file-lines', color: '#a78bfa' },
  };
  return map[ext] || { cls: 'fa-solid fa-file', color: '#8b8fa8' };
}

function getLanguageFromFilename(filename) {
  const ext = filename.split('.').pop().toLowerCase();
  const map = { html: 'html', css: 'css', js: 'javascript', json: 'json', md: 'markdown', ts: 'typescript' };
  return map[ext] || 'plaintext';
}

// ── TABS ─────────────────────────────────────────────────────

function openTab(filename) {
  if (!state.monacoModels[filename]) {
    // File doesn't have a model yet (new file)
    const content = state.currentProject?.files?.[filename] || '';
    state.monacoModels[filename] = monaco.editor.createModel(content, getLanguageFromFilename(filename));
  }

  // Add to tabs if not present
  if (!state.openTabs.find(t => t.filename === filename)) {
    state.openTabs.push({ filename, modified: false });
    renderTabs();
  }

  activateTab(filename);
}

function activateTab(filename) {
  state.activeTab = filename;

  // Switch monaco model
  if (state.monacoEditor && state.monacoModels[filename]) {
    state.monacoEditor.setModel(state.monacoModels[filename]);
    const lang = getLanguageFromFilename(filename);
    const langDisplay = { html: 'HTML', css: 'CSS', javascript: 'JavaScript', json: 'JSON', markdown: 'Markdown' };
    document.getElementById('status-lang').textContent = langDisplay[lang] || lang.toUpperCase();
  }

  // Update tab UI
  document.querySelectorAll('.editor-tab').forEach(t => {
    t.classList.toggle('active', t.dataset.filename === filename);
  });

  // Update file tree selection
  document.querySelectorAll('.file-item').forEach(item => {
    item.classList.toggle('active', item.dataset.filename === filename);
  });

  schedulePreviewRefresh();
}

function renderTabs() {
  const list = document.getElementById('tabs-list');
  list.innerHTML = '';

  state.openTabs.forEach(tab => {
    const icon = getFileIcon(tab.filename);
    const div = document.createElement('div');
    div.className = `editor-tab${tab.filename === state.activeTab ? ' active' : ''}${tab.modified ? ' tab-modified' : ''}`;
    div.dataset.filename = tab.filename;
    div.innerHTML = `
      <i class="${icon.cls}" style="color:${icon.color};font-size:0.75rem"></i>
      <span>${tab.filename}</span>
      <button class="tab-close" onclick="closeTab('${tab.filename}', event)" title="Close"><i class="fa-solid fa-xmark"></i></button>
    `;
    div.addEventListener('click', () => activateTab(tab.filename));
    list.appendChild(div);
  });

  // Also update open editors list in sidebar
  const sidebar = document.getElementById('open-editors-list');
  sidebar.innerHTML = '';
  state.openTabs.forEach(tab => {
    const icon = getFileIcon(tab.filename);
    const div = document.createElement('div');
    div.className = `file-item${tab.filename === state.activeTab ? ' active' : ''}`;
    div.innerHTML = `<i class="file-icon ${icon.cls}" style="color:${icon.color}"></i><span class="file-name">${tab.filename}</span>`;
    div.addEventListener('click', () => activateTab(tab.filename));
    sidebar.appendChild(div);
  });
}

function closeTab(filename, event) {
  event?.stopPropagation();
  state.openTabs = state.openTabs.filter(t => t.filename !== filename);

  if (state.activeTab === filename) {
    state.activeTab = state.openTabs.length ? state.openTabs[state.openTabs.length - 1].filename : null;
    if (state.activeTab) activateTab(state.activeTab);
  }
  renderTabs();
}

function markTabModified() {
  const tab = state.openTabs.find(t => t.filename === state.activeTab);
  if (tab) tab.modified = true;
  renderTabs();
}

// ── SAVE ─────────────────────────────────────────────────────

async function saveProject() {
  if (!state.currentProject) return toast('warn', 'No project open');

  // Sync all open model contents back to project
  const files = {};
  Object.entries(state.monacoModels).forEach(([filename, model]) => {
    files[filename] = model.getValue();
  });

  try {
    const resp = await fetch(`/api/project/${state.currentProject.id}/save`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ files })
    });
    const data = await resp.json();
    if (!data.success) throw new Error(data.error);

    state.currentProject.files = { ...state.currentProject.files, ...files };
    state.openTabs.forEach(t => t.modified = false);
    renderTabs();
    hideSaveIndicator();
    toast('success', 'Project saved');
  } catch (err) {
    toast('error', 'Save failed: ' + err.message);
  }
}

function showSaveIndicator() {
  document.getElementById('save-indicator').classList.remove('hidden');
}
function hideSaveIndicator() {
  document.getElementById('save-indicator').classList.add('hidden');
}

// ── FILE OPERATIONS ──────────────────────────────────────────

function confirmNewFile() {
  const name = document.getElementById('new-file-name').value.trim();
  if (!name) return;
  if (!state.currentProject) { toast('warn', 'Open a project first'); return; }

  const content = '';
  state.currentProject.files[name] = content;
  state.monacoModels[name] = monaco.editor.createModel(content, getLanguageFromFilename(name));

  renderFileTree(state.currentProject);
  openTab(name);
  closeModal('modal-newfile');
  document.getElementById('new-file-name').value = '';
  toast('success', `File "${name}" created`);
}

function deleteFile(filename, event) {
  event?.stopPropagation();
  if (!confirm(`Delete "${filename}"?`)) return;

  delete state.currentProject.files[filename];
  if (state.monacoModels[filename]) {
    state.monacoModels[filename].dispose();
    delete state.monacoModels[filename];
  }
  closeTab(filename);
  renderFileTree(state.currentProject);
  toast('info', `"${filename}" deleted`);
}

function showContextMenu(event, filename) {
  event.preventDefault();
  state.contextTarget = filename;
  const menu = document.getElementById('context-menu');
  menu.style.left = event.clientX + 'px';
  menu.style.top = event.clientY + 'px';
  menu.classList.remove('hidden');
}

function setupContextMenu() {
  document.getElementById('ctx-rename').addEventListener('click', () => {
    document.getElementById('context-menu').classList.add('hidden');
    state.renameTarget = state.contextTarget;
    document.getElementById('rename-file-input').value = state.renameTarget;
    openModal('modal-rename');
  });

  document.getElementById('ctx-delete').addEventListener('click', () => {
    document.getElementById('context-menu').classList.add('hidden');
    deleteFile(state.contextTarget);
  });

  document.addEventListener('click', () => {
    document.getElementById('context-menu').classList.add('hidden');
  });
}

async function confirmRename() {
  const newName = document.getElementById('rename-file-input').value.trim();
  const oldName = state.renameTarget;
  if (!newName || !oldName || !state.currentProject) return;

  // Update in project
  state.currentProject.files[newName] = state.currentProject.files[oldName];
  delete state.currentProject.files[oldName];

  // Update Monaco models
  if (state.monacoModels[oldName]) {
    state.monacoModels[newName] = monaco.editor.createModel(
      state.monacoModels[oldName].getValue(),
      getLanguageFromFilename(newName)
    );
    state.monacoModels[oldName].dispose();
    delete state.monacoModels[oldName];
  }

  // Update open tabs
  const tab = state.openTabs.find(t => t.filename === oldName);
  if (tab) tab.filename = newName;
  if (state.activeTab === oldName) state.activeTab = newName;

  renderFileTree(state.currentProject);
  renderTabs();
  closeModal('modal-rename');
  toast('success', `Renamed to "${newName}"`);
}

function collapseAllFiles() {
  // Already flat structure, just visual reset
  renderFileTree(state.currentProject);
}

// ── PREVIEW ──────────────────────────────────────────────────

function schedulePreviewRefresh() {
  clearTimeout(state.previewDebounce);
  state.previewDebounce = setTimeout(refreshPreview, 500);
}

function refreshPreview() {
  if (!state.currentProject) return;

  const files = {};
  Object.entries(state.monacoModels).forEach(([filename, model]) => {
    files[filename] = model.getValue();
  });

  // Build preview HTML
  let html = files['index.html'] || '';
  const css = files['style.css'] || '';
  const js = files['script.js'] || '';

  if (css) html = html.replace(/<link[^>]*href=["']style\.css["'][^>]*>/gi, `<style>\n${css}\n</style>`);
  if (js) {
    // Wrap JS to intercept console
    const wrappedJs = wrapConsoleJS(js);
    html = html.replace(/<script[^>]*src=["']script\.js["'][^>]*><\/script>/gi, `<script>\n${wrappedJs}\n</script>`);
  }

  // Inject visual mode script if needed
  if (state.visualMode) {
    html = injectVisualModeScript(html);
  }

  // Inject console interceptor at head
  const consoleInterceptor = `<script>
    (function() {
      const _log = console.log, _warn = console.warn, _error = console.error, _info = console.info;
      function post(type, args) {
        try { window.parent.postMessage({ type: 'shniro-console', logType: type, msg: Array.from(args).map(a => {
          try { return typeof a === 'object' ? JSON.stringify(a, null, 2) : String(a); } catch(e) { return String(a); }
        }).join(' ') }, '*'); } catch(e) {}
      }
      console.log = function() { _log.apply(console, arguments); post('log', arguments); };
      console.warn = function() { _warn.apply(console, arguments); post('warn', arguments); };
      console.error = function() { _error.apply(console, arguments); post('error', arguments); };
      console.info = function() { _info.apply(console, arguments); post('info', arguments); };
      window.addEventListener('error', function(e) { post('error', [e.message + ' (line ' + e.lineno + ')']); });
      window.addEventListener('unhandledrejection', function(e) { post('error', ['Unhandled Promise: ' + e.reason]); });
    })();
  </script>`;

  html = html.replace('<head>', '<head>' + consoleInterceptor);

  const frame = document.getElementById('preview-frame');
  const blob = new Blob([html], { type: 'text/html' });
  const url = URL.createObjectURL(blob);
  frame.src = url;
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

function runPreview() {
  refreshPreview();
  toast('info', 'Preview refreshed');
}

function openInNewTab() {
  if (!state.currentProject) return;
  const files = {};
  Object.entries(state.monacoModels).forEach(([f, m]) => files[f] = m.getValue());
  let html = files['index.html'] || '';
  const css = files['style.css'] || '';
  const js = files['script.js'] || '';
  if (css) html = html.replace(/<link[^>]*href=["']style\.css["'][^>]*>/gi, `<style>\n${css}\n</style>`);
  if (js) html = html.replace(/<script[^>]*src=["']script\.js["'][^>]*><\/script>/gi, `<script>\n${js}\n</script>`);
  const blob = new Blob([html], { type: 'text/html' });
  window.open(URL.createObjectURL(blob), '_blank');
}

function switchPreviewTab(tab) {
  document.getElementById('tab-preview').classList.toggle('active', tab === 'preview');
  document.getElementById('tab-responsive').classList.toggle('active', tab === 'responsive');
  document.getElementById('device-buttons').classList.toggle('hidden', tab !== 'responsive');

  if (tab === 'preview') {
    const vp = document.getElementById('preview-viewport');
    vp.style.width = '100%';
    vp.style.height = '100%';
    vp.classList.remove('device-frame');
  }
}

function setPreviewSize(w, h, mode) {
  const vp = document.getElementById('preview-viewport');
  vp.classList.add('device-frame');
  vp.style.width = typeof w === 'number' ? w + 'px' : w;
  if (h) vp.style.height = h + 'px';
  else vp.style.height = '100%';
}

// ── CONSOLE ──────────────────────────────────────────────────

function setupIframeConsoleProxy() {
  window.addEventListener('message', (event) => {
    if (event.data?.type === 'shniro-console') {
      addConsoleLog(event.data.logType, event.data.msg);
    } else if (event.data?.type === 'shniro-visual-select') {
      handleVisualElementSelect(event.data);
    }
  });
}

function wrapConsoleJS(code) {
  return code; // Console is intercepted via script injection
}

function addConsoleLog(type, msg) {
  const output = document.getElementById('console-output');
  const line = document.createElement('div');
  const time = new Date().toLocaleTimeString('en', { hour12: false });
  const icons = { log: '<i class="fa-solid fa-circle-info"></i>', warn: '<i class="fa-solid fa-triangle-exclamation"></i>', error: '<i class="fa-solid fa-circle-exclamation"></i>', info: '<i class="fa-solid fa-circle-dot"></i>' };

  line.className = `console-line con-${type}`;
  line.innerHTML = `<span class="con-time">${time}</span><span class="con-type">${icons[type] || icons.log}</span><span class="con-msg">${escapeHtml(msg)}</span>`;
  output.appendChild(line);
  output.scrollTop = output.scrollHeight;

  if (type === 'error') {
    state.errorCount++;
    document.getElementById('sb-err-count').textContent = state.errorCount;
  } else if (type === 'warn') {
    state.warnCount++;
    document.getElementById('sb-warn-count').textContent = state.warnCount;
  }
}

function clearConsole() {
  document.getElementById('console-output').innerHTML = '';
  state.errorCount = 0; state.warnCount = 0;
  document.getElementById('sb-err-count').textContent = '0';
  document.getElementById('sb-warn-count').textContent = '0';
}

function toggleConsole() {
  state.consoleOpen = !state.consoleOpen;
  document.getElementById('console-panel').classList.toggle('hidden', !state.consoleOpen);
  document.getElementById('btn-console').classList.toggle('active', state.consoleOpen);
}

function consoleKeyDown(event) {
  if (event.key === 'Enter') {
    const input = document.getElementById('console-input');
    const code = input.value.trim();
    if (!code) return;
    addConsoleLog('log', '> ' + code);
    try {
      const frame = document.getElementById('preview-frame');
      const result = frame.contentWindow.eval(code);
      if (result !== undefined) addConsoleLog('info', '← ' + String(result));
    } catch(e) {
      addConsoleLog('error', e.message);
    }
    input.value = '';
  }
}

// ── VISUAL EDITOR ─────────────────────────────────────────────

function injectVisualModeScript(html) {
  const script = `
<script>
(function() {
  var selected = null, hovering = null;
  var hoverBox = null, selectBox = null;

  function getBox(el) {
    var r = el.getBoundingClientRect();
    return { top: r.top + window.scrollY, left: r.left + window.scrollX, width: r.width, height: r.height };
  }

  function getPath(el) {
    var path = [];
    while (el && el.tagName) {
      var s = el.tagName.toLowerCase();
      if (el.id) s += '#' + el.id;
      else if (el.className) s += '.' + el.className.trim().split(/\s+/).join('.');
      path.unshift(s);
      el = el.parentElement;
    }
    return path.join(' > ');
  }

  document.addEventListener('mousemove', function(e) {
    var el = e.target;
    if (!el || el === document.body || el === document.documentElement) return;
    if (el === hovering) return;
    hovering = el;
    var box = getBox(el);
    window.parent.postMessage({ type: 'shniro-visual-hover', box: box }, '*');
  });

  document.addEventListener('click', function(e) {
    e.preventDefault();
    var el = e.target;
    if (!el || el === document.body || el === document.documentElement) return;
    selected = el;
    var box = getBox(el);
    var styles = window.getComputedStyle(el);
    window.parent.postMessage({
      type: 'shniro-visual-select',
      box: box,
      tag: el.tagName.toLowerCase(),
      id: el.id,
      classes: el.className,
      selector: getPath(el),
      styles: {
        width: el.style.width || styles.width,
        height: el.style.height || styles.height,
        marginTop: el.style.marginTop || styles.marginTop,
        marginBottom: el.style.marginBottom || styles.marginBottom,
        marginLeft: el.style.marginLeft || styles.marginLeft,
        marginRight: el.style.marginRight || styles.marginRight,
        paddingTop: el.style.paddingTop || styles.paddingTop,
        paddingBottom: el.style.paddingBottom || styles.paddingBottom,
        paddingLeft: el.style.paddingLeft || styles.paddingLeft,
        paddingRight: el.style.paddingRight || styles.paddingRight,
        backgroundColor: styles.backgroundColor,
        color: styles.color,
        fontSize: styles.fontSize,
        fontWeight: styles.fontWeight,
        display: styles.display,
        flexDirection: styles.flexDirection,
        alignItems: styles.alignItems,
        justifyContent: styles.justifyContent,
        borderRadius: styles.borderRadius,
        border: styles.border,
        opacity: styles.opacity,
      }
    }, '*');
  });
})();
<\/script>`;

  return html.replace('</body>', script + '</body>');
}

function toggleVisualMode() {
  state.visualMode = !state.visualMode;
  const btn = document.getElementById('btn-visual');
  const badge = document.getElementById('visual-indicator');
  btn.classList.toggle('active', state.visualMode);
  badge.classList.toggle('hidden', !state.visualMode);

  if (!state.visualMode) {
    document.getElementById('properties-panel').classList.add('hidden');
  }
  refreshPreview();
  toast(state.visualMode ? 'info' : 'info', state.visualMode ? 'Visual mode ON — click elements to inspect' : 'Visual mode OFF');
}

function handleVisualElementSelect(data) {
  if (!state.visualMode) return;

  const panel = document.getElementById('properties-panel');
  panel.classList.remove('hidden');
  document.getElementById('props-tag').textContent = data.tag || 'el';
  document.getElementById('props-selector').textContent = data.selector || '';

  const body = document.getElementById('props-body');
  const styles = data.styles || {};

  body.innerHTML = `
    <div class="prop-section">
      <div class="prop-section-title">Identity</div>
      <div class="prop-row"><span class="prop-label">ID</span><input class="prop-input" value="${data.id || ''}" placeholder="none" onchange="applyStyleToCode('id', this.value, '${data.selector}')"/></div>
      <div class="prop-row"><span class="prop-label">Classes</span><input class="prop-input" value="${data.classes || ''}" placeholder="none" onchange="applyStyleToCode('class', this.value, '${data.selector}')"/></div>
    </div>
    <div class="prop-section">
      <div class="prop-section-title">Dimensions</div>
      <div class="prop-row"><span class="prop-label">Width</span><input class="prop-input" value="${styles.width || ''}" onchange="applyStyleToCode('width', this.value, '${data.selector}')"/></div>
      <div class="prop-row"><span class="prop-label">Height</span><input class="prop-input" value="${styles.height || ''}" onchange="applyStyleToCode('height', this.value, '${data.selector}')"/></div>
    </div>
    <div class="prop-section">
      <div class="prop-section-title">Spacing</div>
      <div class="prop-row"><span class="prop-label">Margin T</span><input class="prop-input" value="${styles.marginTop || ''}" onchange="applyStyleToCode('margin-top', this.value, '${data.selector}')"/></div>
      <div class="prop-row"><span class="prop-label">Margin B</span><input class="prop-input" value="${styles.marginBottom || ''}" onchange="applyStyleToCode('margin-bottom', this.value, '${data.selector}')"/></div>
      <div class="prop-row"><span class="prop-label">Padding T</span><input class="prop-input" value="${styles.paddingTop || ''}" onchange="applyStyleToCode('padding-top', this.value, '${data.selector}')"/></div>
      <div class="prop-row"><span class="prop-label">Padding B</span><input class="prop-input" value="${styles.paddingBottom || ''}" onchange="applyStyleToCode('padding-bottom', this.value, '${data.selector}')"/></div>
    </div>
    <div class="prop-section">
      <div class="prop-section-title">Colors</div>
      <div class="prop-row"><span class="prop-label">Background</span><input type="color" class="prop-input prop-color-input" value="${rgbToHex(styles.backgroundColor) || '#000000'}" onchange="applyStyleToCode('background-color', this.value, '${data.selector}')"/></div>
      <div class="prop-row"><span class="prop-label">Color</span><input type="color" class="prop-input prop-color-input" value="${rgbToHex(styles.color) || '#000000'}" onchange="applyStyleToCode('color', this.value, '${data.selector}')"/></div>
    </div>
    <div class="prop-section">
      <div class="prop-section-title">Typography</div>
      <div class="prop-row"><span class="prop-label">Font Size</span><input class="prop-input" value="${styles.fontSize || ''}" onchange="applyStyleToCode('font-size', this.value, '${data.selector}')"/></div>
      <div class="prop-row"><span class="prop-label">Font Weight</span><input class="prop-input" value="${styles.fontWeight || ''}" onchange="applyStyleToCode('font-weight', this.value, '${data.selector}')"/></div>
    </div>
    <div class="prop-section">
      <div class="prop-section-title">Border</div>
      <div class="prop-row"><span class="prop-label">Radius</span><input class="prop-input" value="${styles.borderRadius || ''}" onchange="applyStyleToCode('border-radius', this.value, '${data.selector}')"/></div>
      <div class="prop-row"><span class="prop-label">Opacity</span><input class="prop-input" value="${styles.opacity || '1'}" onchange="applyStyleToCode('opacity', this.value, '${data.selector}')"/></div>
    </div>
    <div class="prop-section">
      <div class="prop-section-title">Layout</div>
      <div class="prop-row"><span class="prop-label">Display</span><input class="prop-input" value="${styles.display || ''}" onchange="applyStyleToCode('display', this.value, '${data.selector}')"/></div>
      <div class="prop-row"><span class="prop-label">Flex Dir</span><input class="prop-input" value="${styles.flexDirection || ''}" onchange="applyStyleToCode('flex-direction', this.value, '${data.selector}')"/></div>
    </div>
  `;
}

function applyStyleToCode(property, value, selector) {
  if (!state.currentProject) return;

  // Try to update CSS file
  const cssModel = state.monacoModels['style.css'];
  if (!cssModel) return;

  const css = cssModel.getValue();

  // Simple approach: append/update rule
  // Try to find existing rule and update it
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const ruleRegex = new RegExp(`(${escaped}\\s*\\{[^}]*)(${property}\\s*:[^;]+;)`, 'g');

  let newCss;
  if (ruleRegex.test(css)) {
    newCss = css.replace(ruleRegex, `$1${property}: ${value};`);
  } else {
    // Append new rule
    newCss = css + `\n\n/* Visual Editor */\n${selector} {\n  ${property}: ${value};\n}\n`;
  }

  cssModel.setValue(newCss);

  // If CSS isn't open in a tab, open it
  if (!state.openTabs.find(t => t.filename === 'style.css')) {
    openTab('style.css');
  }
}

function closePropertiesPanel() {
  document.getElementById('properties-panel').classList.add('hidden');
}

// ── EXPORT ───────────────────────────────────────────────────

async function exportZip() {
  if (!state.currentProject) return toast('warn', 'No project open');
  await saveProject();
  window.location.href = `/api/project/${state.currentProject.id}/export`;
  toast('success', 'ZIP export started');
}

async function exportHTML() {
  if (!state.currentProject) return toast('warn', 'No project open');
  await saveProject();
  window.location.href = `/api/project/${state.currentProject.id}/export-html`;
  toast('success', 'HTML export started');
}

// ── IMPORT ───────────────────────────────────────────────────

function triggerImport() {
  document.getElementById('import-input').click();
}

async function importProject(event) {
  const file = event.target.files[0];
  if (!file) return;

  const formData = new FormData();
  formData.append('file', file);

  try {
    const resp = await fetch('/api/project/import', { method: 'POST', body: formData });
    const data = await resp.json();
    if (!data.success) throw new Error(data.error);

    state.currentProject = data.project;
    loadProjectIntoIDE(data.project);
    toast('success', `"${data.project.name}" imported!`);
  } catch (err) {
    toast('error', 'Import failed: ' + err.message);
  }
  event.target.value = '';
}

// ── FORMAT ───────────────────────────────────────────────────

async function formatCode() {
  if (!state.activeTab || !state.monacoEditor) return;
  const model = state.monacoModels[state.activeTab];
  if (!model) return;

  const code = model.getValue();
  const lang = getLanguageFromFilename(state.activeTab);

  try {
    const resp = await fetch('/api/format', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code, language: lang })
    });
    const data = await resp.json();
    if (data.success && data.formatted) {
      model.setValue(data.formatted);
      toast('success', 'Code formatted');
    } else {
      // Fallback: use Monaco's built-in formatter
      state.monacoEditor.getAction('editor.action.formatDocument')?.run();
      toast('success', 'Code formatted');
    }
  } catch (err) {
    state.monacoEditor.getAction('editor.action.formatDocument')?.run();
    toast('info', 'Formatted with built-in formatter');
  }
}

// ── OPEN PROJECTS MODAL ──────────────────────────────────────

async function openProjectsModal() {
  try {
    const resp = await fetch('/api/projects');
    const data = await resp.json();
    const list = document.getElementById('project-list');

    if (!data.projects.length) {
      list.innerHTML = '<div class="empty-state"><i class="fa-solid fa-inbox"></i><p>No saved projects yet</p></div>';
    } else {
      list.innerHTML = data.projects.map(p => `
        <div class="project-card" onclick="loadProject('${p.id}')">
          <i class="proj-icon fa-solid fa-folder"></i>
          <div class="proj-info">
            <div class="proj-name">${p.name}</div>
            <div class="proj-meta">${p.fileCount} files · ${new Date(p.updatedAt).toLocaleDateString()}</div>
          </div>
          <i class="fa-solid fa-arrow-right" style="color:var(--text-muted)"></i>
        </div>
      `).join('');
    }
    openModal('modal-open');
  } catch (err) {
    toast('error', 'Could not load projects');
  }
}

async function loadProject(id) {
  try {
    const resp = await fetch(`/api/project/${id}`);
    const data = await resp.json();
    if (!data.success) throw new Error(data.error);

    state.currentProject = data.project;
    loadProjectIntoIDE(data.project);
    closeModal('modal-open');
    toast('success', `"${data.project.name}" opened`);
  } catch (err) {
    toast('error', 'Failed to open project: ' + err.message);
  }
}

// ── SPLIT VIEW ───────────────────────────────────────────────

function toggleSplitView() {
  toast('info', 'Split view coming soon!');
}

// ── KEYBOARD SHORTCUTS ───────────────────────────────────────

function setupKeyboardShortcuts() {
  document.addEventListener('keydown', (e) => {
    const ctrl = e.ctrlKey || e.metaKey;
    if (ctrl && e.key === 's') { e.preventDefault(); saveProject(); }
    if (ctrl && e.key === 'n') { e.preventDefault(); openModal('modal-new'); }
    if (ctrl && e.key === 'o') { e.preventDefault(); openProjectsModal(); }
    if (ctrl && e.shiftKey && e.key === 'F') { e.preventDefault(); formatCode(); }
    if (ctrl && e.key === '`') { e.preventDefault(); toggleConsole(); }
    if (e.key === 'Escape') { closeAllModals(); }
    if (ctrl && e.key === 'r') { e.preventDefault(); runPreview(); }
  });
}

function showKeyboardShortcuts() {
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.innerHTML = `
    <div class="modal">
      <div class="modal-header">
        <h3><i class="fa-solid fa-keyboard"></i> Keyboard Shortcuts</h3>
        <button class="modal-close" onclick="this.closest('.modal-overlay').remove()"><i class="fa-solid fa-xmark"></i></button>
      </div>
      <div class="modal-body">
        <div class="shortcuts-grid">
          ${[
            ['Ctrl + S', 'Save Project'],
            ['Ctrl + N', 'New Project'],
            ['Ctrl + O', 'Open Project'],
            ['Ctrl + Shift + F', 'Format Code'],
            ['Ctrl + `', 'Toggle Console'],
            ['Ctrl + R', 'Run Preview'],
            ['Ctrl + Z', 'Undo'],
            ['Ctrl + Y', 'Redo'],
            ['Ctrl + /', 'Toggle Comment'],
            ['Ctrl + D', 'Select Next Match'],
            ['Ctrl + F', 'Find in File'],
            ['Ctrl + H', 'Find & Replace'],
            ['Alt + ↑/↓', 'Move Line'],
            ['Esc', 'Close Modal'],
          ].map(([k, d]) => `
            <div class="shortcut-row">
              <span class="sh-key">${k}</span>
              <span class="sh-desc">${d}</span>
            </div>
          `).join('')}
        </div>
      </div>
      <div class="modal-footer">
        <button class="btn-primary" onclick="this.closest('.modal-overlay').remove()">Close</button>
      </div>
    </div>
  `;
  document.body.appendChild(overlay);
}

// ── RESIZE HANDLES ───────────────────────────────────────────

function setupResizeHandles() {
  // Sidebar resize
  setupResize('resize-sidebar', 'sidebar', 'width', 140, 500);

  // Editor/Preview resize
  setupMainResize();
}

function setupResize(handleId, targetId, prop, min, max) {
  const handle = document.getElementById(handleId);
  const target = document.getElementById(targetId);
  let dragging = false, startX = 0, startSize = 0;

  handle.addEventListener('mousedown', (e) => {
    dragging = true;
    startX = e.clientX;
    startSize = target.getBoundingClientRect()[prop === 'width' ? 'width' : 'height'];
    handle.classList.add('dragging');
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
  });

  document.addEventListener('mousemove', (e) => {
    if (!dragging) return;
    const delta = e.clientX - startX;
    const newSize = Math.max(min, Math.min(max, startSize + delta));
    target.style[prop] = newSize + 'px';
    if (state.monacoEditor) state.monacoEditor.layout();
  });

  document.addEventListener('mouseup', () => {
    dragging = false;
    handle.classList.remove('dragging');
    document.body.style.cursor = '';
    document.body.style.userSelect = '';
  });
}

function setupMainResize() {
  const handle = document.getElementById('resize-main');
  const editorPanel = document.getElementById('editor-panel');
  const previewPanel = document.getElementById('preview-panel');
  let dragging = false, startX = 0, startW = 0;

  handle.addEventListener('mousedown', (e) => {
    dragging = true;
    startX = e.clientX;
    startW = editorPanel.getBoundingClientRect().width;
    handle.classList.add('dragging');
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
  });

  document.addEventListener('mousemove', (e) => {
    if (!dragging) return;
    const delta = e.clientX - startX;
    const workspace = document.getElementById('workspace').getBoundingClientRect().width;
    const sidebar = document.getElementById('sidebar').getBoundingClientRect().width;
    const available = workspace - sidebar - 6; // handle widths
    const newW = Math.max(200, Math.min(available - 200, startW + delta));
    editorPanel.style.flex = 'none';
    editorPanel.style.width = newW + 'px';
    previewPanel.style.flex = '1';
    if (state.monacoEditor) state.monacoEditor.layout();
  });

  document.addEventListener('mouseup', () => {
    dragging = false;
    handle.classList.remove('dragging');
    document.body.style.cursor = '';
    document.body.style.userSelect = '';
  });
}

// ── MODAL HELPERS ────────────────────────────────────────────

function openModal(id) {
  document.getElementById(id).classList.remove('hidden');
  // Focus first input
  setTimeout(() => {
    const input = document.querySelector(`#${id} .modal-input`);
    if (input) input.focus();
  }, 100);
}

function closeModal(id) {
  document.getElementById(id).classList.add('hidden');
}

function closeAllModals() {
  document.querySelectorAll('.modal-overlay').forEach(m => m.classList.add('hidden'));
}

// Template selection
document.addEventListener('click', (e) => {
  const card = e.target.closest('.template-card');
  if (card) {
    document.querySelectorAll('.template-card').forEach(c => c.classList.remove('active'));
    card.classList.add('active');
    state.selectedTemplate = card.dataset.tpl;
  }
});

// ── TOAST ────────────────────────────────────────────────────

function toast(type, msg) {
  const icons = { success: 'fa-circle-check', error: 'fa-circle-exclamation', info: 'fa-circle-info', warn: 'fa-triangle-exclamation' };
  const container = document.getElementById('toast-container');
  const el = document.createElement('div');
  el.className = `toast toast-${type}`;
  el.innerHTML = `<i class="fa-solid ${icons[type] || icons.info}"></i> ${msg}`;
  container.appendChild(el);
  setTimeout(() => {
    el.classList.add('out');
    setTimeout(() => el.remove(), 200);
  }, 3000);
}

// ── UTILITIES ────────────────────────────────────────────────

function escapeHtml(str) {
  return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}

function rgbToHex(rgb) {
  if (!rgb || rgb === 'transparent' || rgb === 'rgba(0, 0, 0, 0)') return '#000000';
  const m = rgb.match(/^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/);
  if (!m) return '#000000';
  return '#' + [m[1],m[2],m[3]].map(x => parseInt(x).toString(16).padStart(2,'0')).join('');
}

// Handle window resize for Monaco
window.addEventListener('resize', () => {
  if (state.monacoEditor) state.monacoEditor.layout();
});

// Prevent accidental page leave
window.addEventListener('beforeunload', (e) => {
  if (state.openTabs.some(t => t.modified)) {
    e.preventDefault();
    e.returnValue = 'You have unsaved changes.';
  }
});
