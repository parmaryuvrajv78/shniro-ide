// ===== SHNIRO IDE - Core Application =====
(function() {
'use strict';

// ===== STATE =====
const state = {
  project: {
    name: 'untitled-project',
    files: {},
    activeFile: null,
    openTabs: []
  },
  editor: null,
  visualMode: false,
  selectedElement: null,
  selectedPath: null,
  previewDebounce: null,
  resizing: false,
  consoleExpanded: false,
  deviceMode: 'desktop',
  renameTarget: null,
  contextMenuTarget: null,
};

// ===== DEFAULT PROJECT =====
const DEFAULT_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>My Project</title>
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <header class="hero">
    <h1>Welcome to Shniro IDE</h1>
    <p>Edit this code or use Visual Mode to design visually.</p>
    <a href="#" class="btn">Get Started</a>
  </header>
  <main class="content">
    <div class="card">
      <h2>Feature One</h2>
      <p>Click any element in the preview panel to edit it visually.</p>
    </div>
    <div class="card">
      <h2>Feature Two</h2>
      <p>All changes sync in real time between code and preview.</p>
    </div>
    <div class="card">
      <h2>Feature Three</h2>
      <p>Export your project as a ZIP file when you're done.</p>
    </div>
  </main>
  <script src="script.js"></script>
</body>
</html>`;

const DEFAULT_CSS = `* { box-sizing: border-box; margin: 0; padding: 0; }
body { font-family: 'Segoe UI', sans-serif; background: #0f0f1a; color: #e0e0ff; }
.hero {
  background: linear-gradient(135deg, #1a1a3e 0%, #0d0d24 100%);
  padding: 80px 40px;
  text-align: center;
  border-bottom: 1px solid #2a2a5a;
}
.hero h1 { font-size: 3rem; font-weight: 800; margin-bottom: 16px; color: #fff; }
.hero p { font-size: 1.2rem; color: #8888cc; margin-bottom: 32px; }
.btn {
  display: inline-block;
  background: #4f8ef7;
  color: white;
  padding: 12px 32px;
  border-radius: 8px;
  text-decoration: none;
  font-weight: 600;
  transition: all 0.3s;
}
.btn:hover { background: #6b9ff7; transform: translateY(-2px); box-shadow: 0 8px 24px rgba(79,142,247,0.4); }
.content { display: flex; gap: 24px; padding: 60px 40px; max-width: 1200px; margin: 0 auto; }
.card {
  flex: 1; background: #1a1a2e; border: 1px solid #2a2a5a;
  border-radius: 12px; padding: 32px;
  transition: transform 0.3s, box-shadow 0.3s;
}
.card:hover { transform: translateY(-4px); box-shadow: 0 12px 40px rgba(0,0,0,0.4); }
.card h2 { font-size: 1.4rem; margin-bottom: 12px; color: #a0a0ff; }
.card p { color: #8888aa; line-height: 1.7; }`;

const DEFAULT_JS = `// Your JavaScript goes here
console.log('Shniro IDE loaded!');

document.querySelectorAll('.card').forEach(card => {
  card.addEventListener('click', () => {
    console.log('Card clicked:', card.querySelector('h2').textContent);
  });
});`;

// ===== INIT =====
function init() {
  initProject('untitled-project', {
    'index.html': DEFAULT_HTML,
    'style.css': DEFAULT_CSS,
    'script.js': DEFAULT_JS
  });

  initMonaco();
  initEventListeners();
  initResize();
  initConsole();

  log('Shniro IDE initialized', 'log');
}

// ===== PROJECT =====
function initProject(name, files) {
  state.project.name = name;
  state.project.files = { ...files };
  state.project.openTabs = [];
  state.project.activeFile = null;

  document.getElementById('project-name-label').textContent = name;
  renderFileTree();

  const firstFile = Object.keys(files)[0];
  if (firstFile) openFile(firstFile);
}

function renderFileTree() {
  const tree = document.getElementById('file-tree');
  tree.innerHTML = '';

  Object.keys(state.project.files).forEach(name => {
    const item = document.createElement('div');
    item.className = 'tree-item' + (name === state.project.activeFile ? ' active' : '');
    item.dataset.file = name;

    const ext = name.split('.').pop().toLowerCase();
    const icons = { html: '🌐', css: '🎨', js: '⚡', json: '📋', md: '📝' };
    const icon = icons[ext] || '📄';

    item.innerHTML = `
      <span class="file-icon">${icon}</span>
      <span class="file-name">${name}</span>
      <div class="file-actions">
        <button class="file-action-btn" data-action="rename" title="Rename">✎</button>
        <button class="file-action-btn" data-action="delete" title="Delete">✕</button>
      </div>
    `;

    item.addEventListener('click', (e) => {
      if (e.target.classList.contains('file-action-btn')) return;
      openFile(name);
    });
    item.addEventListener('contextmenu', (e) => showContextMenu(e, name));
    item.querySelector('[data-action="rename"]').addEventListener('click', () => showRenameModal(name));
    item.querySelector('[data-action="delete"]').addEventListener('click', () => deleteFile(name));

    tree.appendChild(item);
  });
}

function openFile(name) {
  if (!state.project.files.hasOwnProperty(name)) return;

  if (!state.project.openTabs.includes(name)) {
    state.project.openTabs.push(name);
  }

  state.project.activeFile = name;
  renderTabs();
  renderFileTree();
  updateEditorContent(name);
}

function closeTab(name) {
  const idx = state.project.openTabs.indexOf(name);
  if (idx === -1) return;
  state.project.openTabs.splice(idx, 1);

  if (state.project.activeFile === name) {
    const newActive = state.project.openTabs[Math.min(idx, state.project.openTabs.length - 1)];
    state.project.activeFile = newActive || null;
    if (newActive) updateEditorContent(newActive);
    else if (state.editor) state.editor.setValue('');
  }

  renderTabs();
  renderFileTree();
}

function renderTabs() {
  const container = document.getElementById('tabs-container');
  container.innerHTML = '';

  state.project.openTabs.forEach(name => {
    const tab = document.createElement('div');
    tab.className = 'tab' + (name === state.project.activeFile ? ' active' : '');
    const ext = name.split('.').pop().toLowerCase();
    const icons = { html: '🌐', css: '🎨', js: '⚡', json: '📋', md: '📝' };
    tab.innerHTML = `
      <span class="tab-icon">${icons[ext] || '📄'}</span>
      <span class="tab-name">${name}</span>
      <span class="tab-close" title="Close">✕</span>
    `;
    tab.addEventListener('click', (e) => {
      if (e.target.classList.contains('tab-close')) {
        closeTab(name);
      } else {
        openFile(name);
      }
    });
    container.appendChild(tab);
  });
}

// ===== MONACO EDITOR =====
function initMonaco() {
  require.config({ paths: { vs: 'https://cdnjs.cloudflare.com/ajax/libs/monaco-editor/0.44.0/min/vs' } });
  require(['vs/editor/editor.main'], () => {
    monaco.editor.defineTheme('shniro', {
      base: 'vs-dark',
      inherit: true,
      rules: [
        { token: 'comment', foreground: '4a5468', fontStyle: 'italic' },
        { token: 'keyword', foreground: 'a78bfa' },
        { token: 'string', foreground: '34d399' },
        { token: 'number', foreground: 'fbbf24' },
        { token: 'tag', foreground: '4f8ef7' },
        { token: 'attribute.name', foreground: 'f472b6' },
        { token: 'attribute.value', foreground: '34d399' },
        { token: 'delimiter', foreground: '8892a4' },
      ],
      colors: {
        'editor.background': '#0f1117',
        'editor.foreground': '#e8ecf5',
        'editor.lineHighlightBackground': '#13161e',
        'editorLineNumber.foreground': '#2a3050',
        'editorLineNumber.activeForeground': '#4f8ef7',
        'editor.selectionBackground': '#242840',
        'editorCursor.foreground': '#4f8ef7',
        'editor.findMatchBackground': '#4f8ef740',
        'editorIndentGuide.background': '#1f2435',
        'editorIndentGuide.activeBackground': '#2a3050',
        'scrollbarSlider.background': '#1f2435',
        'scrollbarSlider.hoverBackground': '#2a3050',
      }
    });

    state.editor = monaco.editor.create(document.getElementById('monaco-editor'), {
      value: '',
      language: 'html',
      theme: 'shniro',
      fontSize: 13,
      fontFamily: 'JetBrains Mono, monospace',
      fontLigatures: true,
      lineNumbers: 'on',
      minimap: { enabled: true, scale: 0.8 },
      wordWrap: 'on',
      automaticLayout: true,
      scrollBeyondLastLine: false,
      bracketPairColorization: { enabled: true },
      guides: { bracketPairs: true, indentation: true },
      suggest: { showKeywords: true, showSnippets: true },
      formatOnPaste: true,
      tabSize: 2,
      renderWhitespace: 'selection',
      smoothScrolling: true,
      cursorBlinking: 'smooth',
      cursorSmoothCaretAnimation: 'on',
    });

    // Cursor position
    state.editor.onDidChangeCursorPosition(e => {
      document.getElementById('cursor-pos').textContent = `Ln ${e.position.lineNumber}, Col ${e.position.column}`;
    });

    // Live preview on change
    state.editor.onDidChangeModelContent(() => {
      const name = state.project.activeFile;
      if (name) {
        state.project.files[name] = state.editor.getValue();
        setUnsaved();
      }
      schedulePreviewUpdate();
    });

    // Keyboard shortcuts
    state.editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, saveProject);
    state.editor.addCommand(monaco.KeyMod.Shift | monaco.KeyMod.Alt | monaco.KeyCode.KeyF, formatCode);

    if (state.project.activeFile) updateEditorContent(state.project.activeFile);
    schedulePreviewUpdate();
  });
}

function updateEditorContent(name) {
  if (!state.editor) return;
  const ext = name.split('.').pop().toLowerCase();
  const langMap = { html: 'html', css: 'css', js: 'javascript', json: 'json', md: 'markdown' };
  const lang = langMap[ext] || 'plaintext';

  const model = monaco.editor.createModel(state.project.files[name] || '', lang);
  state.editor.setModel(model);
  document.getElementById('file-lang').textContent = lang.toUpperCase();
}

// ===== PREVIEW =====
function schedulePreviewUpdate() {
  clearTimeout(state.previewDebounce);
  state.previewDebounce = setTimeout(updatePreview, 350);
}

function updatePreview() {
  const frame = document.getElementById('preview-frame');
  const htmlFile = state.project.files['index.html'] || '';

  if (!htmlFile) return;

  // Inline CSS and JS
  let html = htmlFile;

  // Replace CSS links
  html = html.replace(/<link[^>]+href="([^"]+\.css)"[^>]*>/gi, (match, href) => {
    const css = state.project.files[href] || state.project.files[href.replace('./', '')] || '';
    return `<style>${css}</style>`;
  });

  // Replace script srcs
  html = html.replace(/<script[^>]+src="([^"]+\.js)"[^>]*><\/script>/gi, (match, src) => {
    const js = state.project.files[src] || state.project.files[src.replace('./', '')] || '';
    return `<script>${js}<\/script>`;
  });

  // Inject visual mode script if active
  if (state.visualMode) {
    html = injectVisualModeScript(html);
  }

  // Inject console interceptor
  html = injectConsoleCapture(html);

  frame.srcdoc = html;
}

function injectConsoleCapture(html) {
  const script = `
<script>
(function() {
  const orig = { log: console.log, warn: console.warn, error: console.error };
  ['log','warn','error'].forEach(t => {
    console[t] = function(...a) {
      orig[t].apply(console, a);
      try { window.parent.postMessage({ type: 'shniro-console', level: t, msg: a.map(x => typeof x === 'object' ? JSON.stringify(x) : String(x)).join(' ') }, '*'); } catch(e){}
    };
  });
  window.onerror = function(msg, src, line, col) {
    try { window.parent.postMessage({ type: 'shniro-console', level: 'error', msg: msg + ' (line ' + line + ')' }, '*'); } catch(e){}
  };
})();
<\/script>`;
  return html.replace('<head>', '<head>' + script);
}

function injectVisualModeScript(html) {
  const visualScript = `
<script>
(function() {
  let selected = null;
  let isDragging = false;
  let isResizing = false;
  let dragOffX, dragOffY, origX, origY;
  let resizeDir, origW, origH, origMouseX, origMouseY;

  function getPath(el) {
    const path = [];
    while (el && el !== document.body && el.tagName) {
      let selector = el.tagName.toLowerCase();
      if (el.id) selector += '#' + el.id;
      else if (el.className) selector += '.' + Array.from(el.classList).join('.');
      const siblings = Array.from(el.parentNode?.children || []).filter(c => c.tagName === el.tagName);
      if (siblings.length > 1) selector += ':nth-child(' + (Array.from(el.parentNode.children).indexOf(el) + 1) + ')';
      path.unshift(selector);
      el = el.parentNode;
    }
    return path.join(' > ');
  }

  function getStyles(el) {
    const s = window.getComputedStyle(el);
    const inline = el.style;
    return {
      tag: el.tagName.toLowerCase(),
      id: el.id, classes: el.className,
      width: inline.width || s.width,
      height: inline.height || s.height,
      margin: inline.margin || s.margin,
      padding: inline.padding || s.padding,
      fontSize: inline.fontSize || s.fontSize,
      fontWeight: inline.fontWeight || s.fontWeight,
      color: inline.color || s.color,
      background: inline.backgroundColor || s.backgroundColor,
      border: inline.border || s.border,
      borderRadius: inline.borderRadius || s.borderRadius,
      display: inline.display || s.display,
      position: inline.position || s.position,
      opacity: inline.opacity || s.opacity,
      textAlign: inline.textAlign || s.textAlign,
      left: inline.left || s.left,
      top: inline.top || s.top,
      path: getPath(el),
      rect: el.getBoundingClientRect()
    };
  }

  function selectElement(el) {
    if (selected) selected.style.outline = selected._origOutline || '';
    selected = el;
    selected._origOutline = el.style.outline;
    el.style.outline = '2px solid #4f8ef7';
    window.parent.postMessage({ type: 'shniro-select', styles: getStyles(el) }, '*');
  }

  function addResizeHandles(el) {
    // Remove old handles
    document.querySelectorAll('.shniro-handle').forEach(h => h.remove());
    const rect = el.getBoundingClientRect();
    const dirs = ['se', 'sw', 'ne', 'nw', 'n', 's', 'e', 'w'];
    dirs.forEach(dir => {
      const h = document.createElement('div');
      h.className = 'shniro-handle';
      h.dataset.dir = dir;
      h.style.cssText = \`position:fixed;width:10px;height:10px;background:#4f8ef7;border:2px solid #fff;border-radius:2px;z-index:99999;cursor:\${dir}-resize;\`;
      const positions = {
        se: [rect.right-5, rect.bottom-5], sw: [rect.left-5, rect.bottom-5],
        ne: [rect.right-5, rect.top-5], nw: [rect.left-5, rect.top-5],
        n: [rect.left+rect.width/2-5, rect.top-5], s: [rect.left+rect.width/2-5, rect.bottom-5],
        e: [rect.right-5, rect.top+rect.height/2-5], w: [rect.left-5, rect.top+rect.height/2-5]
      };
      h.style.left = positions[dir][0] + 'px';
      h.style.top = positions[dir][1] + 'px';
      h.addEventListener('mousedown', startResize(dir, el));
      document.body.appendChild(h);
    });
  }

  function startResize(dir, el) {
    return function(e) {
      e.stopPropagation(); e.preventDefault();
      isResizing = true; resizeDir = dir;
      origMouseX = e.clientX; origMouseY = e.clientY;
      const rect = el.getBoundingClientRect();
      origW = rect.width; origH = rect.height;
      origX = parseFloat(el.style.left) || 0;
      origY = parseFloat(el.style.top) || 0;
      document.addEventListener('mousemove', doResize);
      document.addEventListener('mouseup', stopResize);
    };
  }

  function doResize(e) {
    if (!isResizing || !selected) return;
    const dx = e.clientX - origMouseX;
    const dy = e.clientY - origMouseY;
    if (resizeDir.includes('e')) selected.style.width = Math.max(20, origW + dx) + 'px';
    if (resizeDir.includes('s')) selected.style.height = Math.max(20, origH + dy) + 'px';
    if (resizeDir.includes('w')) { selected.style.width = Math.max(20, origW - dx) + 'px'; selected.style.left = (origX + dx) + 'px'; }
    if (resizeDir.includes('n')) { selected.style.height = Math.max(20, origH - dy) + 'px'; selected.style.top = (origY + dy) + 'px'; }
    addResizeHandles(selected);
    notifyChange();
  }

  function stopResize() {
    isResizing = false;
    document.removeEventListener('mousemove', doResize);
    document.removeEventListener('mouseup', stopResize);
  }

  function notifyChange() {
    if (selected) window.parent.postMessage({ type: 'shniro-style-change', styles: getStyles(selected) }, '*');
  }

  document.addEventListener('click', function(e) {
    if (e.target.classList.contains('shniro-handle')) return;
    const skip = ['html','body','head','script','style'];
    if (skip.includes(e.target.tagName.toLowerCase())) return;
    e.preventDefault(); e.stopPropagation();
    selectElement(e.target);
    addResizeHandles(e.target);
    
    // Enable dragging for positioned elements
    if (['absolute','fixed','relative'].includes(window.getComputedStyle(e.target).position)) {
      enableDrag(e.target);
    }
  }, true);

  function enableDrag(el) {
    el.addEventListener('mousedown', startDrag);
  }
  function startDrag(e) {
    if (e.target.classList.contains('shniro-handle')) return;
    if (!['absolute','fixed'].includes(window.getComputedStyle(this).position)) return;
    isDragging = true;
    const rect = this.getBoundingClientRect();
    dragOffX = e.clientX - rect.left;
    dragOffY = e.clientY - rect.top;
    const el = this;
    function onMove(e) {
      if (!isDragging) return;
      el.style.left = (e.clientX - dragOffX) + 'px';
      el.style.top = (e.clientY - dragOffY) + 'px';
      addResizeHandles(el);
      notifyChange();
    }
    function onUp() {
      isDragging = false;
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup', onUp);
    }
    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
  }

  // Listen for style updates from parent
  window.addEventListener('message', function(e) {
    if (e.data.type === 'shniro-apply-styles' && selected) {
      const s = e.data.styles;
      if (s.id !== undefined) selected.id = s.id;
      if (s.classes !== undefined) selected.className = s.classes;
      if (s.width) selected.style.width = s.width;
      if (s.height) selected.style.height = s.height;
      if (s.margin) selected.style.margin = s.margin;
      if (s.padding) selected.style.padding = s.padding;
      if (s.fontSize) selected.style.fontSize = s.fontSize;
      if (s.fontWeight) selected.style.fontWeight = s.fontWeight;
      if (s.color) selected.style.color = s.color;
      if (s.background) selected.style.backgroundColor = s.background;
      if (s.border) selected.style.border = s.border;
      if (s.borderRadius) selected.style.borderRadius = s.borderRadius;
      if (s.display) selected.style.display = s.display;
      if (s.position) selected.style.position = s.position;
      if (s.opacity !== undefined) selected.style.opacity = s.opacity;
      if (s.textAlign) selected.style.textAlign = s.textAlign;
      if (s.posX) selected.style.left = s.posX;
      if (s.posY) selected.style.top = s.posY;
      addResizeHandles(selected);
      window.parent.postMessage({ type: 'shniro-dom-updated', html: document.documentElement.outerHTML }, '*');
    }
    if (e.data.type === 'shniro-delete-element' && selected) {
      selected.remove();
      document.querySelectorAll('.shniro-handle').forEach(h => h.remove());
      selected = null;
      window.parent.postMessage({ type: 'shniro-dom-updated', html: document.documentElement.outerHTML }, '*');
    }
  });
})();
<\/script>`;
  return html.replace('</body>', visualScript + '</body>');
}

// ===== VISUAL MODE =====
function toggleVisualMode() {
  state.visualMode = !state.visualMode;
  document.getElementById('visual-toggle').classList.toggle('on', state.visualMode);
  document.getElementById('visual-mode-badge').classList.toggle('visible', state.visualMode);
  document.getElementById('properties-panel').style.display = state.visualMode ? 'flex' : 'none';

  if (state.visualMode) {
    log('Visual Mode enabled — click elements in preview to edit', 'log');
  } else {
    log('Visual Mode disabled', 'log');
    document.getElementById('properties-panel').style.display = 'none';
  }

  updatePreview();
}

// ===== MESSAGE HANDLER =====
window.addEventListener('message', function(e) {
  if (!e.data || !e.data.type) return;

  if (e.data.type === 'shniro-console') {
    log(e.data.msg, e.data.level);
  }

  if (e.data.type === 'shniro-select') {
    populateProperties(e.data.styles);
  }

  if (e.data.type === 'shniro-style-change') {
    // Live update shown in properties panel
    populateProperties(e.data.styles);
  }

  if (e.data.type === 'shniro-dom-updated') {
    // Sync HTML back to editor
    const body = e.data.html;
    if (state.project.files['index.html'] !== undefined) {
      const parser = new DOMParser();
      const doc = parser.parseFromString(e.data.html, 'text/html');
      // Clean injected scripts
      doc.querySelectorAll('script').forEach(s => {
        if (s.textContent.includes('shniro-select') || s.textContent.includes('shniro-console')) s.remove();
      });
      doc.querySelectorAll('.shniro-handle').forEach(h => h.remove());
      doc.querySelectorAll('[style*="outline: 2px solid #4f8ef7"]').forEach(el => {
        el.style.outline = '';
      });
      const cleaned = '<!DOCTYPE html>\n' + doc.documentElement.outerHTML;
      state.project.files['index.html'] = cleaned;
      if (state.project.activeFile === 'index.html' && state.editor) {
        const pos = state.editor.getPosition();
        state.editor.setValue(cleaned);
        state.editor.setPosition(pos);
      }
      setUnsaved();
    }
  }
});

function populateProperties(s) {
  const set = (id, val) => { const el = document.getElementById(id); if (el) el.value = val || ''; };
  document.getElementById('prop-tag').textContent = s.tag || '—';
  set('prop-id', s.id);
  set('prop-class', s.classes);
  set('prop-width', s.width);
  set('prop-height', s.height);
  set('prop-margin', s.margin);
  set('prop-padding', s.padding);
  set('prop-font-size', s.fontSize);
  set('prop-font-weight', s.fontWeight);
  set('prop-border', s.border);
  set('prop-border-radius', s.borderRadius);
  set('prop-opacity', s.opacity || '1');
  set('prop-pos-x', s.left || '');
  set('prop-pos-y', s.top || '');

  if (s.color) {
    set('prop-color-text', s.color);
    try { document.getElementById('prop-color').value = rgbToHex(s.color); } catch(e){}
  }
  if (s.background) {
    set('prop-bg-text', s.background);
    try { document.getElementById('prop-bg').value = rgbToHex(s.background); } catch(e){}
  }

  const displaySel = document.getElementById('prop-display');
  const positionSel = document.getElementById('prop-position');
  if (displaySel) displaySel.value = s.display || '';
  if (positionSel) positionSel.value = s.position === 'static' ? '' : (s.position || '');

  const textAlignMap = { left: 0, center: 1, right: 2, justify: 3 };
  document.querySelectorAll('.align-btn').forEach((btn, i) => {
    btn.classList.toggle('active', textAlignMap[s.textAlign] === i);
  });

  state.selectedElement = s;
}

function applyProperties() {
  if (!state.visualMode) return;
  const get = (id) => document.getElementById(id)?.value || '';

  const styles = {
    id: get('prop-id'),
    classes: get('prop-class'),
    width: get('prop-width'),
    height: get('prop-height'),
    margin: get('prop-margin'),
    padding: get('prop-padding'),
    fontSize: get('prop-font-size'),
    fontWeight: get('prop-font-weight'),
    color: get('prop-color-text') || get('prop-color'),
    background: get('prop-bg-text') || get('prop-bg'),
    border: get('prop-border'),
    borderRadius: get('prop-border-radius'),
    display: document.getElementById('prop-display')?.value || '',
    position: document.getElementById('prop-position')?.value || '',
    opacity: get('prop-opacity'),
    textAlign: document.querySelector('.align-btn.active')?.dataset?.align || '',
    posX: get('prop-pos-x'),
    posY: get('prop-pos-y'),
  };

  const frame = document.getElementById('preview-frame');
  frame.contentWindow?.postMessage({ type: 'shniro-apply-styles', styles }, '*');
  log('Styles applied to element', 'log');
}

// ===== FILE OPERATIONS =====
function deleteFile(name) {
  if (Object.keys(state.project.files).length <= 1) {
    notify('Cannot delete the last file', 'error');
    return;
  }
  if (!confirm(`Delete "${name}"?`)) return;

  delete state.project.files[name];
  closeTab(name);
  renderFileTree();
  notify(`Deleted ${name}`, 'info');
}

function showRenameModal(name) {
  state.renameTarget = name;
  const input = document.getElementById('rename-input');
  input.value = name;
  showModal('modal-rename');
  setTimeout(() => { input.focus(); input.select(); }, 100);
}

function renameFile(oldName, newName) {
  if (!newName || newName === oldName) return;
  if (state.project.files[newName]) {
    notify('File already exists', 'error');
    return;
  }

  state.project.files[newName] = state.project.files[oldName];
  delete state.project.files[oldName];

  const tabIdx = state.project.openTabs.indexOf(oldName);
  if (tabIdx !== -1) state.project.openTabs[tabIdx] = newName;
  if (state.project.activeFile === oldName) state.project.activeFile = newName;

  renderFileTree();
  renderTabs();
  if (state.project.activeFile === newName) updateEditorContent(newName);
  notify(`Renamed to ${newName}`, 'success');
}

// ===== SAVE / FORMAT =====
function saveProject() {
  // In-browser save - mark as saved
  setSaved();
  notify('Project saved', 'success');
  log('Project saved', 'log');
}

function setUnsaved() {
  document.getElementById('status-dot').classList.add('unsaved');
}

function setSaved() {
  document.getElementById('status-dot').classList.remove('unsaved');
}

function formatCode() {
  if (!state.editor) return;
  state.editor.getAction('editor.action.formatDocument').run();
  notify('Code formatted', 'success');
}

// ===== EXPORT =====
async function exportProject() {
  const files = state.project.files;
  const projectName = state.project.name;

  try {
    const response = await fetch('/api/export', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ files, projectName })
    });

    if (!response.ok) throw new Error('Export failed');

    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${projectName}.zip`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Project exported as ZIP', 'success');
    log(`Exported ${projectName}.zip`, 'log');
  } catch(e) {
    // Fallback: create HTML bundle
    exportAsHTMLBundle();
  }
}

function exportAsHTMLBundle() {
  let html = state.project.files['index.html'] || '';
  const css = state.project.files['style.css'] || '';
  const js = state.project.files['script.js'] || '';

  html = html.replace(/<link[^>]+href="style\.css"[^>]*>/i, `<style>${css}</style>`);
  html = html.replace(/<script[^>]+src="script\.js"[^>]*><\/script>/i, `<script>${js}<\/script>`);

  const blob = new Blob([html], { type: 'text/html' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${state.project.name}.html`;
  a.click();
  URL.revokeObjectURL(url);
  notify('Exported as HTML bundle', 'success');
}

// ===== IMPORT =====
function importFiles(files) {
  Array.from(files).forEach(file => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const name = file.name;
      state.project.files[name] = e.target.result;
      renderFileTree();
      if (!state.project.openTabs.length) openFile(name);
      notify(`Imported ${name}`, 'success');
    };
    reader.readAsText(file);
  });
}

// ===== CONSOLE =====
function initConsole() {
  const consolePanel = document.getElementById('console-panel');
  const toggleBtn = document.getElementById('btn-toggle-console');
  const header = document.getElementById('console-header');

  header.addEventListener('click', (e) => {
    if (e.target.closest('.console-actions')) return;
    toggleConsole();
  });
  toggleBtn.addEventListener('click', toggleConsole);
  document.getElementById('btn-clear-console').addEventListener('click', clearConsole);
}

function toggleConsole() {
  state.consoleExpanded = !state.consoleExpanded;
  document.getElementById('console-panel').classList.toggle('panel-collapsed', !state.consoleExpanded);
}

function clearConsole() {
  document.getElementById('console-output').innerHTML = '';
}

function log(msg, level = 'log') {
  if (!state.consoleExpanded) {
    document.getElementById('console-panel').classList.remove('panel-collapsed');
    state.consoleExpanded = true;
  }

  const output = document.getElementById('console-output');
  const line = document.createElement('div');
  line.className = `console-line ${level}`;
  const time = new Date().toLocaleTimeString('en', { hour12: false });
  const labels = { log: 'LOG', warn: 'WARN', error: 'ERR' };
  line.innerHTML = `<span class="log-badge">${labels[level] || 'LOG'}</span><span class="log-msg">${escHtml(msg)}</span><span class="log-time">${time}</span>`;
  output.appendChild(line);
  output.scrollTop = output.scrollHeight;
}

// ===== MODALS =====
function showModal(id) {
  document.getElementById('modal-overlay').style.display = 'flex';
  document.querySelectorAll('.modal').forEach(m => m.style.display = 'none');
  document.getElementById(id).style.display = 'block';
}

function hideModals() {
  document.getElementById('modal-overlay').style.display = 'none';
  document.querySelectorAll('.modal').forEach(m => m.style.display = 'none');
}

// ===== CONTEXT MENU =====
function showContextMenu(e, name) {
  e.preventDefault();
  removeContextMenu();

  const menu = document.createElement('div');
  menu.className = 'context-menu';
  menu.innerHTML = `
    <div class="context-menu-item" data-action="open">📂 Open</div>
    <div class="context-menu-item" data-action="rename">✎ Rename</div>
    <div class="context-menu-sep"></div>
    <div class="context-menu-item danger" data-action="delete">✕ Delete</div>
  `;
  menu.style.left = e.clientX + 'px';
  menu.style.top = e.clientY + 'px';

  menu.addEventListener('click', (ev) => {
    const action = ev.target.dataset.action;
    if (action === 'open') openFile(name);
    if (action === 'rename') showRenameModal(name);
    if (action === 'delete') deleteFile(name);
    removeContextMenu();
  });

  document.body.appendChild(menu);
  setTimeout(() => document.addEventListener('click', removeContextMenu, { once: true }), 10);
}

function removeContextMenu() {
  document.querySelectorAll('.context-menu').forEach(m => m.remove());
}

// ===== NOTIFICATIONS =====
function notify(msg, type = 'info') {
  const n = document.createElement('div');
  n.className = `notification ${type}`;
  n.textContent = msg;
  document.body.appendChild(n);
  setTimeout(() => n.remove(), 3000);
}

// ===== RESIZE =====
function initResize() {
  const handle = document.getElementById('resize-handle');
  let startX, startEditorWidth, startPreviewWidth;

  handle.addEventListener('mousedown', (e) => {
    state.resizing = true;
    startX = e.clientX;
    const editorPanel = document.getElementById('editor-panel');
    const previewPanel = document.getElementById('preview-panel');
    startEditorWidth = editorPanel.getBoundingClientRect().width;
    startPreviewWidth = previewPanel.getBoundingClientRect().width;
    handle.classList.add('dragging');
    document.body.style.userSelect = 'none';
    document.body.style.cursor = 'col-resize';
  });

  document.addEventListener('mousemove', (e) => {
    if (!state.resizing) return;
    const dx = e.clientX - startX;
    const editorPanel = document.getElementById('editor-panel');
    const previewPanel = document.getElementById('preview-panel');
    const newEditorW = Math.max(200, startEditorWidth + dx);
    const newPreviewW = Math.max(200, startPreviewWidth - dx);
    editorPanel.style.flex = 'none';
    editorPanel.style.width = newEditorW + 'px';
    previewPanel.style.flex = 'none';
    previewPanel.style.width = newPreviewW + 'px';
  });

  document.addEventListener('mouseup', () => {
    if (state.resizing) {
      state.resizing = false;
      handle.classList.remove('dragging');
      document.body.style.userSelect = '';
      document.body.style.cursor = '';
    }
  });
}

// ===== DEVICE MODES =====
function setDevice(mode) {
  state.deviceMode = mode;
  const container = document.getElementById('preview-frame-container');
  container.className = mode === 'desktop' ? '' : mode;

  document.getElementById('device-desktop').classList.toggle('active', mode === 'desktop');
  document.getElementById('device-tablet').classList.toggle('active', mode === 'tablet');
  document.getElementById('device-mobile').classList.toggle('active', mode === 'mobile');
}

// ===== EVENT LISTENERS =====
function initEventListeners() {
  // Top bar
  document.getElementById('btn-new').addEventListener('click', () => showModal('modal-new-project'));
  document.getElementById('btn-save').addEventListener('click', saveProject);
  document.getElementById('btn-export').addEventListener('click', exportProject);
  document.getElementById('btn-format').addEventListener('click', formatCode);
  document.getElementById('btn-run').addEventListener('click', () => { updatePreview(); notify('Preview updated', 'success'); });

  document.getElementById('btn-import').addEventListener('click', () => {
    document.getElementById('file-import-input').click();
  });
  document.getElementById('btn-open').addEventListener('click', () => {
    document.getElementById('project-open-input').click();
  });

  document.getElementById('file-import-input').addEventListener('change', (e) => {
    importFiles(e.target.files);
    e.target.value = '';
  });

  // New file
  document.getElementById('btn-new-file').addEventListener('click', () => showModal('modal-new-file'));
  document.getElementById('confirm-new-file').addEventListener('click', () => {
    const name = document.getElementById('new-file-name').value.trim();
    if (!name) return;
    if (state.project.files[name]) { notify('File already exists', 'error'); return; }
    state.project.files[name] = '';
    renderFileTree();
    openFile(name);
    hideModals();
    notify(`Created ${name}`, 'success');
  });
  document.getElementById('new-file-name').addEventListener('keydown', e => { if (e.key === 'Enter') document.getElementById('confirm-new-file').click(); });

  // New project
  document.getElementById('confirm-new-project').addEventListener('click', () => {
    const name = document.getElementById('new-project-name').value.trim() || 'my-project';
    initProject(name, {
      'index.html': DEFAULT_HTML.replace('My Project', name),
      'style.css': DEFAULT_CSS,
      'script.js': DEFAULT_JS
    });
    hideModals();
    schedulePreviewUpdate();
    notify(`Project "${name}" created`, 'success');
  });
  document.getElementById('new-project-name').addEventListener('keydown', e => { if (e.key === 'Enter') document.getElementById('confirm-new-project').click(); });

  // Rename
  document.getElementById('confirm-rename').addEventListener('click', () => {
    const newName = document.getElementById('rename-input').value.trim();
    renameFile(state.renameTarget, newName);
    hideModals();
  });
  document.getElementById('rename-input').addEventListener('keydown', e => { if (e.key === 'Enter') document.getElementById('confirm-rename').click(); });

  // Modals close
  document.querySelectorAll('.modal-close, .modal-btn-cancel').forEach(btn => {
    btn.addEventListener('click', hideModals);
  });
  document.getElementById('modal-overlay').addEventListener('click', (e) => {
    if (e.target === document.getElementById('modal-overlay')) hideModals();
  });

  // Visual mode toggle
  document.getElementById('toggle-visual-mode').addEventListener('click', toggleVisualMode);
  document.getElementById('btn-close-props').addEventListener('click', () => {
    document.getElementById('properties-panel').style.display = 'none';
    state.visualMode = false;
    document.getElementById('visual-toggle').classList.remove('on');
    document.getElementById('visual-mode-badge').classList.remove('visible');
    updatePreview();
  });

  // Properties apply
  document.getElementById('btn-apply-props').addEventListener('click', applyProperties);
  document.getElementById('btn-delete-element').addEventListener('click', () => {
    const frame = document.getElementById('preview-frame');
    frame.contentWindow?.postMessage({ type: 'shniro-delete-element' }, '*');
  });

  // Color pickers sync
  document.getElementById('prop-color').addEventListener('input', (e) => {
    document.getElementById('prop-color-text').value = e.target.value;
  });
  document.getElementById('prop-bg').addEventListener('input', (e) => {
    document.getElementById('prop-bg-text').value = e.target.value;
  });
  document.getElementById('prop-color-text').addEventListener('input', (e) => {
    try { document.getElementById('prop-color').value = e.target.value; } catch(err){}
  });
  document.getElementById('prop-bg-text').addEventListener('input', (e) => {
    try { document.getElementById('prop-bg').value = e.target.value; } catch(err){}
  });

  // Align buttons
  document.querySelectorAll('.align-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.align-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
    });
  });

  // Device modes
  document.getElementById('device-desktop').addEventListener('click', () => setDevice('desktop'));
  document.getElementById('device-tablet').addEventListener('click', () => setDevice('tablet'));
  document.getElementById('device-mobile').addEventListener('click', () => setDevice('mobile'));
  document.getElementById('btn-refresh-preview').addEventListener('click', updatePreview);
  document.getElementById('btn-open-new-tab').addEventListener('click', () => {
    const blob = new Blob([buildFinalHTML()], { type: 'text/html' });
    window.open(URL.createObjectURL(blob), '_blank');
  });

  // Console tabs
  document.querySelectorAll('.console-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.console-tab').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
    });
  });

  // Keyboard shortcuts
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 's') { e.preventDefault(); saveProject(); }
    if (e.key === 'Escape') { hideModals(); removeContextMenu(); }
  });
}

// ===== UTILS =====
function buildFinalHTML() {
  let html = state.project.files['index.html'] || '';
  html = html.replace(/<link[^>]+href="([^"]+\.css)"[^>]*>/gi, (match, href) => {
    const css = state.project.files[href] || '';
    return `<style>${css}</style>`;
  });
  html = html.replace(/<script[^>]+src="([^"]+\.js)"[^>]*><\/script>/gi, (match, src) => {
    const js = state.project.files[src] || '';
    return `<script>${js}<\/script>`;
  });
  return html;
}

function rgbToHex(rgb) {
  const match = rgb.match(/rgb\((\d+),\s*(\d+),\s*(\d+)\)/);
  if (!match) return rgb;
  return '#' + [match[1], match[2], match[3]].map(n => parseInt(n).toString(16).padStart(2, '0')).join('');
}

function escHtml(str) {
  return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

// ===== START =====
document.addEventListener('DOMContentLoaded', init);

})();
