// ============================================================
// SHNIRO EDITOR - Main JavaScript
// ============================================================

'use strict';

// ===== STATE =====
const state = {
  tab: 'html',
  html: `<div class="hero">
  <h1>Hello, Shniro!</h1>
  <p>Start editing to see your changes live.</p>
  <button class="btn">Click me</button>
</div>`,
  css: `.hero {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 100vh;
  font-family: 'Segoe UI', sans-serif;
  background: linear-gradient(135deg, #1a1a2e, #16213e, #0f3460);
  color: white;
  text-align: center;
  padding: 20px;
}

h1 {
  font-size: 3rem;
  margin-bottom: 16px;
  background: linear-gradient(90deg, #e8ff4a, #4af0ff);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
}

p {
  font-size: 1.2rem;
  opacity: 0.8;
  margin-bottom: 24px;
}

.btn {
  padding: 12px 32px;
  background: #e8ff4a;
  color: #1a1a2e;
  border: none;
  border-radius: 8px;
  font-size: 1rem;
  font-weight: 700;
  cursor: pointer;
  transition: transform 0.2s, box-shadow 0.2s;
}

.btn:hover {
  transform: translateY(-2px);
  box-shadow: 0 8px 24px rgba(232,255,74,0.4);
}`,
  js: `// Your JavaScript here
document.querySelector('.btn')?.addEventListener('click', () => {
  alert('Hello from Shniro!');
});`,
  modified: false,
  wordWrap: false,
  autoPreview: true,
  tabSize: 4,
  fontSize: 13,
  showLineNums: true,
  activeToolMode: null, // 'select' | 'move'
  selectedElement: null,
  selectedPath: null,
  previewMode: 'full',
  previewDebounce: null,
};

// ===== DOM REFS =====
const $editor = document.getElementById('codeEditor');
const $lineNums = document.getElementById('lineNumbers');
const $preview = document.getElementById('previewFrame');
const $previewContainer = document.getElementById('previewContainer');
const $autocomplete = document.getElementById('autocompletePanel');
const $cursorPos = document.getElementById('cursorPos');
const $langBadge = document.getElementById('langBadge');
const $fileStatus = document.getElementById('fileStatus');
const $inspectorPanel = document.getElementById('inspectorPanel');
const $inspectorContent = document.getElementById('inspectorContent');
const $projectsSidebar = document.getElementById('projectsSidebar');
const $projectsList = document.getElementById('projectsList');
const $toast = document.getElementById('toast');
const $btnSelectTool = document.getElementById('btnSelectTool');
const $btnMoveTool = document.getElementById('btnMoveTool');
const $btnFormat = document.getElementById('btnFormat');

// ===== AUTOCOMPLETE DATA =====
const AC_DATA = {
  html: {
    tags: ['div','span','p','h1','h2','h3','h4','h5','h6','a','img','input','button','form','ul','ol','li',
      'table','tr','td','th','thead','tbody','section','article','nav','header','footer','main','aside',
      'canvas','video','audio','iframe','select','option','textarea','label','fieldset','details','summary',
      'dialog','template','slot','svg','path','circle','rect','line','polyline','polygon'],
    attrs: ['class','id','style','href','src','alt','type','value','name','placeholder','action','method',
      'target','rel','title','data-','aria-label','aria-hidden','tabindex','disabled','checked','selected',
      'required','readonly','multiple','autocomplete','autofocus','min','max','step','pattern','width','height'],
    snippets: {
      '!': '<!DOCTYPE html>\n<html lang="en">\n<head>\n  <meta charset="UTF-8">\n  <meta name="viewport" content="width=device-width, initial-scale=1.0">\n  <title>Document</title>\n</head>\n<body>\n  \n</body>\n</html>',
      'div.container': '<div class="container">\n  \n</div>',
      'ul>li*3': '<ul>\n  <li></li>\n  <li></li>\n  <li></li>\n</ul>',
      'form': '<form action="" method="POST">\n  <input type="text" name="" placeholder="">\n  <button type="submit">Submit</button>\n</form>',
      'table': '<table>\n  <thead>\n    <tr><th>Header</th></tr>\n  </thead>\n  <tbody>\n    <tr><td>Data</td></tr>\n  </tbody>\n</table>',
      'link': '<link rel="stylesheet" href="style.css">',
      'script': '<script src="app.js"></script>',
      'meta': '<meta name="" content="">',
    }
  },
  css: {
    props: ['color','background','background-color','background-image','background-size','background-position',
      'font-size','font-family','font-weight','font-style','line-height','letter-spacing','text-align',
      'text-decoration','text-transform','margin','margin-top','margin-right','margin-bottom','margin-left',
      'padding','padding-top','padding-right','padding-bottom','padding-left','width','height','min-width',
      'min-height','max-width','max-height','display','flex','flex-direction','flex-wrap','justify-content',
      'align-items','align-self','gap','grid','grid-template-columns','grid-template-rows','grid-column',
      'grid-row','position','top','right','bottom','left','z-index','overflow','overflow-x','overflow-y',
      'border','border-radius','border-width','border-color','border-style','box-shadow','opacity','transform',
      'transition','animation','cursor','pointer-events','user-select','outline','list-style','white-space',
      'word-break','content','visibility','clip-path','filter','backdrop-filter','resize'],
    values: {
      'display': ['flex','grid','block','inline','inline-block','inline-flex','inline-grid','none','table'],
      'position': ['relative','absolute','fixed','sticky','static'],
      'flex-direction': ['row','column','row-reverse','column-reverse'],
      'justify-content': ['flex-start','flex-end','center','space-between','space-around','space-evenly'],
      'align-items': ['flex-start','flex-end','center','stretch','baseline'],
      'overflow': ['auto','scroll','hidden','visible','clip'],
      'cursor': ['pointer','default','move','not-allowed','grab','grabbing','text','crosshair'],
      'font-weight': ['100','200','300','400','500','600','700','800','900','bold','normal'],
    },
    snippets: {
      'flex': 'display: flex;\njustify-content: center;\nalign-items: center;',
      'grid2': 'display: grid;\ngrid-template-columns: repeat(2, 1fr);\ngap: 16px;',
      'center': 'display: flex;\njustify-content: center;\nalign-items: center;',
      'abs-center': 'position: absolute;\ntop: 50%;\nleft: 50%;\ntransform: translate(-50%, -50%);',
      'transition': 'transition: all 0.3s ease;',
      'shadow': 'box-shadow: 0 4px 16px rgba(0,0,0,0.15);',
      'gradient': 'background: linear-gradient(135deg, #667eea, #764ba2);',
      'card': 'background: white;\nborder-radius: 12px;\npadding: 24px;\nbox-shadow: 0 4px 16px rgba(0,0,0,0.1);',
    }
  },
  js: {
    keywords: ['const','let','var','function','return','if','else','for','while','do','switch','case','break',
      'continue','class','extends','import','export','default','async','await','try','catch','finally',
      'new','this','typeof','instanceof','void','delete','in','of','from','null','undefined','true','false'],
    builtins: ['console.log','console.error','console.warn','document.querySelector','document.querySelectorAll',
      'document.getElementById','document.createElement','document.addEventListener','window.addEventListener',
      'fetch','JSON.parse','JSON.stringify','setTimeout','setInterval','clearTimeout','clearInterval',
      'Array.from','Object.keys','Object.values','Object.entries','Promise','Math.random','Math.floor',
      'localStorage.getItem','localStorage.setItem','sessionStorage','navigator','history','location'],
    snippets: {
      'qs': "document.querySelector('')",
      'qsa': "document.querySelectorAll('')",
      'addel': "addEventListener('click', (e) => {\n  \n})",
      'fetch': "fetch('')\n  .then(r => r.json())\n  .then(data => {\n    console.log(data);\n  })\n  .catch(err => console.error(err));",
      'ael': "document.addEventListener('DOMContentLoaded', () => {\n  \n});",
      'cls': 'class MyClass {\n  constructor() {\n    \n  }\n}',
      'afn': 'const fn = async () => {\n  try {\n    \n  } catch (err) {\n    console.error(err);\n  }\n};',
      'forin': 'for (const key in obj) {\n  if (obj.hasOwnProperty(key)) {\n    \n  }\n}',
      'forof': 'for (const item of arr) {\n  \n}',
    }
  }
};

// ===== INIT =====
function init() {
  loadEditorContent();
  updateLineNumbers();
  renderPreview();
  setupEventListeners();
  setupResizer();
  applySettings();
}

// ===== LOAD CONTENT =====
function loadEditorContent() {
  $editor.value = state[state.tab];
  updateBadge();
}

function updateBadge() {
  const badges = { html: 'html', css: 'css', js: 'js' };
  $langBadge.textContent = state.tab.toUpperCase();
  $langBadge.className = `lang-badge ${badges[state.tab]}`;
}

// ===== PREVIEW RENDERING =====
function renderPreview(immediate = false) {
  if (!state.autoPreview && !immediate) return;
  clearTimeout(state.previewDebounce);
  const delay = immediate ? 0 : 600;
  state.previewDebounce = setTimeout(() => {
    doRenderPreview();
  }, delay);
}

function doRenderPreview() {
  const fullHTML = buildPreviewHTML();
  const doc = $preview.contentDocument || $preview.contentWindow.document;
  doc.open();
  doc.write(fullHTML);
  doc.close();
  // Re-inject inspector tools after render
  if (state.activeToolMode) {
    setTimeout(() => injectPreviewTools(), 100);
  }
}

function buildPreviewHTML() {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<style>
${state.css}
</style>
</head>
<body>
${state.html}
<script>
(function(){
try {
${state.js}
} catch(e) { console.error('JS Error:', e); }
})();
</script>
</body>
</html>`;
}

// ===== INSPECTOR INJECTION =====
function injectPreviewTools() {
  const win = $preview.contentWindow;
  const doc = $preview.contentDocument;
  if (!win || !doc) return;

  // Remove old listeners by re-cloning body
  const style = doc.createElement('style');
  style.id = '__shniro_styles__';
  const existing = doc.getElementById('__shniro_styles__');
  if (existing) existing.remove();
  style.textContent = `
    .__shniro_hover { outline: 2px dashed rgba(232,255,74,0.8) !important; outline-offset:2px !important; cursor:pointer !important; }
    .__shniro_selected { outline: 2px solid #e8ff4a !important; outline-offset:2px !important; }
    .__shniro_move { cursor: move !important; }
    * { box-sizing: border-box; }
  `;
  doc.head.appendChild(style);

  // Message bridge
  const scriptEl = doc.createElement('script');
  scriptEl.id = '__shniro_bridge__';
  const existingScript = doc.getElementById('__shniro_bridge__');
  if (existingScript) existingScript.remove();

  const toolMode = state.activeToolMode;

  scriptEl.textContent = `
(function() {
  let hovered = null;
  let selected = null;
  let dragging = false;
  let dragEl = null;
  let dragOffX = 0, dragOffY = 0;
  const toolMode = '${toolMode}';

  function getPath(el) {
    const parts = [];
    let cur = el;
    while (cur && cur !== document.body && cur !== document.documentElement) {
      let selector = cur.tagName.toLowerCase();
      if (cur.id) { selector += '#' + cur.id; }
      else if (cur.className && typeof cur.className === 'string') {
        selector += '.' + cur.className.trim().split(/\\s+/).join('.');
      }
      parts.unshift(selector);
      cur = cur.parentElement;
    }
    return parts.join(' > ');
  }

  function sendMsg(type, data) {
    try { window.parent.postMessage({ source: 'shniro', type, ...data }, '*'); } catch(e){}
  }

  document.addEventListener('mouseover', function(e) {
    if (dragging) return;
    const el = e.target;
    if (el === document.body || el === document.documentElement) return;
    if (hovered) hovered.classList.remove('__shniro_hover');
    hovered = el;
    el.classList.add('__shniro_hover');
  }, true);

  document.addEventListener('mouseout', function(e) {
    if (hovered) { hovered.classList.remove('__shniro_hover'); hovered = null; }
  }, true);

  document.addEventListener('click', function(e) {
    if (dragging) { e.preventDefault(); e.stopPropagation(); return; }
    const el = e.target;
    if (el === document.body || el === document.documentElement) return;
    e.preventDefault(); e.stopPropagation();
    if (selected) selected.classList.remove('__shniro_selected');
    selected = el;
    el.classList.add('__shniro_selected');
    const cs = window.getComputedStyle(el);
    const rect = el.getBoundingClientRect();
    sendMsg('select', {
      tag: el.tagName.toLowerCase(),
      path: getPath(el),
      innerHTML: el.innerHTML,
      styles: {
        color: cs.color,
        backgroundColor: cs.backgroundColor,
        fontSize: cs.fontSize,
        fontWeight: cs.fontWeight,
        padding: cs.padding,
        margin: cs.margin,
        width: cs.width,
        height: cs.height,
        borderRadius: cs.borderRadius,
        opacity: cs.opacity,
        display: cs.display,
        textAlign: cs.textAlign,
        border: cs.border,
        position: cs.position,
        top: cs.top,
        left: cs.left,
        transform: cs.transform,
        boxShadow: cs.boxShadow,
      },
      inlineStyle: el.getAttribute('style') || '',
      rect: { x: rect.x, y: rect.y, w: rect.width, h: rect.height }
    });
  }, true);

  if (toolMode === 'move') {
    document.addEventListener('mousedown', function(e) {
      const el = e.target;
      if (el === document.body || el === document.documentElement) return;
      e.preventDefault();
      dragging = true;
      dragEl = el;
      const cs = window.getComputedStyle(el);
      if (cs.position === 'static') { el.style.position = 'relative'; }
      const rect = el.getBoundingClientRect();
      dragOffX = e.clientX - rect.left;
      dragOffY = e.clientY - rect.top;
      el.classList.add('__shniro_move');
    }, true);

    document.addEventListener('mousemove', function(e) {
      if (!dragging || !dragEl) return;
      e.preventDefault();
      const parentRect = dragEl.parentElement ? dragEl.parentElement.getBoundingClientRect() : {left:0, top:0};
      const x = e.clientX - parentRect.left - dragOffX;
      const y = e.clientY - parentRect.top - dragOffY;
      dragEl.style.left = x + 'px';
      dragEl.style.top = y + 'px';
    }, true);

    document.addEventListener('mouseup', function(e) {
      if (!dragging || !dragEl) return;
      dragging = false;
      dragEl.classList.remove('__shniro_move');
      const el = dragEl;
      dragEl = null;
      sendMsg('moved', {
        path: getPath(el),
        tag: el.tagName.toLowerCase(),
        inlineStyle: el.getAttribute('style') || '',
      });
    }, true);
  }
})();
`;
  doc.body.appendChild(scriptEl);
}

// ===== LISTEN FOR IFRAME MESSAGES =====
window.addEventListener('message', (e) => {
  if (!e.data || e.data.source !== 'shniro') return;
  const msg = e.data;

  if (msg.type === 'select') {
    state.selectedElement = msg;
    openInspector(msg);
  } else if (msg.type === 'moved') {
    applyInlineStyleToSource(msg.path, msg.tag, msg.inlineStyle);
  }
});

// ===== INSPECTOR =====
function openInspector(el) {
  $inspectorPanel.classList.add('open');

  const styles = el.styles || {};
  const colorVal = rgbToHex(styles.color || '#000000');
  const bgVal = rgbToHex(styles.backgroundColor || '#ffffff');

  $inspectorContent.innerHTML = `
    <div class="selected-tag">&lt;${el.tag}&gt;</div>
    <div class="inspector-section">
      <div class="inspector-section-title">Typography</div>
      <div class="inspector-row"><label>Font Size</label><input class="inspector-input" id="insp-fontSize" value="${parseFloat(styles.fontSize)||16}"><span>px</span></div>
      <div class="inspector-row"><label>Font Weight</label>
        <select class="inspector-select" id="insp-fontWeight">
          ${['100','200','300','400','500','600','700','800','900'].map(w=>`<option value="${w}" ${styles.fontWeight===w?'selected':''}>${w}</option>`).join('')}
        </select>
      </div>
      <div class="inspector-row"><label>Color</label><input type="color" class="inspector-color" id="insp-color" value="${colorVal}"></div>
      <div class="inspector-row"><label>Text Align</label>
        <select class="inspector-select" id="insp-textAlign">
          ${['left','center','right','justify'].map(a=>`<option value="${a}" ${styles.textAlign===a?'selected':''}>${a}</option>`).join('')}
        </select>
      </div>
    </div>
    <div class="inspector-section">
      <div class="inspector-section-title">Box</div>
      <div class="inspector-row"><label>Width</label><input class="inspector-input" id="insp-width" value="${styles.width||'auto'}"></div>
      <div class="inspector-row"><label>Height</label><input class="inspector-input" id="insp-height" value="${styles.height||'auto'}"></div>
      <div class="inspector-row"><label>Padding</label><input class="inspector-input" id="insp-padding" value="${styles.padding||'0'}"></div>
      <div class="inspector-row"><label>Margin</label><input class="inspector-input" id="insp-margin" value="${styles.margin||'0'}"></div>
      <div class="inspector-row"><label>Border Radius</label><input class="inspector-input" id="insp-borderRadius" value="${styles.borderRadius||'0'}"></div>
    </div>
    <div class="inspector-section">
      <div class="inspector-section-title">Background & Effects</div>
      <div class="inspector-row"><label>Background</label><input type="color" class="inspector-color" id="insp-bg" value="${bgVal}"></div>
      <div class="inspector-row"><label>Opacity</label><input class="inspector-input" id="insp-opacity" value="${styles.opacity||1}"></div>
      <div class="inspector-row"><label>Box Shadow</label><input class="inspector-input" id="insp-shadow" value="${styles.boxShadow==='none'?'':styles.boxShadow||''}"></div>
    </div>
    <div class="inspector-section">
      <div class="inspector-section-title">Layout</div>
      <div class="inspector-row"><label>Display</label>
        <select class="inspector-select" id="insp-display">
          ${['block','inline','inline-block','flex','inline-flex','grid','none'].map(d=>`<option value="${d}" ${styles.display===d?'selected':''}>${d}</option>`).join('')}
        </select>
      </div>
      <div class="inspector-row"><label>Position</label>
        <select class="inspector-select" id="insp-position">
          ${['static','relative','absolute','fixed','sticky'].map(p=>`<option value="${p}" ${styles.position===p?'selected':''}>${p}</option>`).join('')}
        </select>
      </div>
    </div>
    <div class="inspector-section">
      <div class="inspector-section-title">Current Inline Style</div>
      <textarea class="inspector-input" id="insp-inlineStyle" style="width:100%;height:70px;resize:vertical;font-size:10px;">${el.inlineStyle||''}</textarea>
    </div>
    <button class="btn-apply" id="btnApplyChanges">Apply Changes</button>
  `;

  document.getElementById('btnApplyChanges').addEventListener('click', () => applyInspectorChanges(el));
}

function applyInspectorChanges(el) {
  const getVal = id => { const el = document.getElementById(id); return el ? el.value.trim() : ''; };
  
  const newStyles = {
    fontSize: getVal('insp-fontSize') ? getVal('insp-fontSize') + 'px' : '',
    fontWeight: getVal('insp-fontWeight'),
    color: getVal('insp-color'),
    textAlign: getVal('insp-textAlign'),
    width: getVal('insp-width'),
    height: getVal('insp-height'),
    padding: getVal('insp-padding'),
    margin: getVal('insp-margin'),
    borderRadius: getVal('insp-borderRadius'),
    backgroundColor: getVal('insp-bg'),
    opacity: getVal('insp-opacity'),
    boxShadow: getVal('insp-shadow'),
    display: getVal('insp-display'),
    position: getVal('insp-position'),
  };

  const inlineOverride = getVal('insp-inlineStyle');

  let styleStr = inlineOverride || Object.entries(newStyles)
    .filter(([k, v]) => v && v !== 'auto' && v !== '' )
    .map(([k, v]) => `${camelToKebab(k)}: ${v}`)
    .join('; ');

  applyInlineStyleToSource(el.path, el.tag, styleStr);
  showToast('Changes applied', 'success');
}

function applyInlineStyleToSource(path, tag, inlineStyle) {
  // Try to update the HTML in the editor
  const parser = new DOMParser();
  const doc = parser.parseFromString(state.html, 'text/html');
  
  // Find element by trying to match tag + context
  const els = doc.querySelectorAll(tag);
  if (els.length > 0) {
    // Use last clicked element heuristic - match by path parts
    const pathParts = path.split(' > ');
    const lastPart = pathParts[pathParts.length - 1];
    let target = null;

    els.forEach(el => {
      const selector = el.tagName.toLowerCase() + (el.id ? '#'+el.id : '') + 
        (el.className && typeof el.className === 'string' ? '.'+el.className.trim().split(/\s+/).join('.') : '');
      if (selector === lastPart || el.tagName.toLowerCase() === lastPart) {
        target = el;
      }
    });

    if (!target) target = els[0];
    if (inlineStyle) {
      target.setAttribute('style', inlineStyle);
    } else {
      target.removeAttribute('style');
    }
    state.html = doc.body.innerHTML;
    if (state.tab === 'html') {
      const pos = $editor.selectionStart;
      $editor.value = state.html;
      $editor.selectionStart = $editor.selectionEnd = pos;
      updateLineNumbers();
    }
    setModified(true);
    renderPreview(true);
  }
}

function rgbToHex(rgb) {
  if (!rgb || rgb === 'transparent' || rgb === 'rgba(0, 0, 0, 0)') return '#000000';
  if (rgb.startsWith('#')) return rgb;
  const m = rgb.match(/\d+/g);
  if (!m || m.length < 3) return '#000000';
  return '#' + m.slice(0,3).map(x => parseInt(x).toString(16).padStart(2,'0')).join('');
}

function camelToKebab(s) { return s.replace(/([A-Z])/g, '-$1').toLowerCase(); }

// ===== EVENT LISTENERS =====
function setupEventListeners() {
  // Tab switching
  document.querySelectorAll('.tab').forEach(btn => {
    btn.addEventListener('click', () => {
      state[state.tab] = $editor.value;
      state.tab = btn.dataset.tab;
      document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
      btn.classList.add('active');
      loadEditorContent();
      updateLineNumbers();
    });
  });

  // Editor input
  $editor.addEventListener('input', () => {
    state[state.tab] = $editor.value;
    updateLineNumbers();
    setModified(true);
    renderPreview();
    handleAutocomplete();
  });

  // Cursor position
  $editor.addEventListener('keyup', updateCursorPos);
  $editor.addEventListener('click', () => { updateCursorPos(); hideAutocomplete(); });

  // Keyboard shortcuts
  $editor.addEventListener('keydown', handleKeydown);

  // Scroll sync for line numbers
  $editor.addEventListener('scroll', () => {
    $lineNums.scrollTop = $editor.scrollTop;
  });

  // Save
  document.getElementById('btnSave').addEventListener('click', saveProject);
  document.getElementById('btnExport').addEventListener('click', exportProject);
  document.getElementById('btnImport').addEventListener('click', () => document.getElementById('importInput').click());
  document.getElementById('importInput').addEventListener('change', importFile);
  document.getElementById('btnRefresh').addEventListener('click', () => renderPreview(true));
  document.getElementById('btnFormat').addEventListener('click', formatCode);
  document.getElementById('btnWrap').addEventListener('click', toggleWrap);
  document.getElementById('btnCloseInspector').addEventListener('click', () => $inspectorPanel.classList.remove('open'));
  document.getElementById('btnProjects').addEventListener('click', toggleProjectsSidebar);
  document.getElementById('btnCloseSidebar').addEventListener('click', () => $projectsSidebar.classList.remove('open'));
  document.getElementById('btnSettings').addEventListener('click', () => document.getElementById('settingsModal').classList.add('open'));
  document.getElementById('btnCloseSettings').addEventListener('click', () => document.getElementById('settingsModal').classList.remove('open'));

  // Tool buttons
  $btnSelectTool.addEventListener('click', () => toggleTool('select'));
  $btnMoveTool.addEventListener('click', () => toggleTool('move'));

  // Viewport
  document.querySelectorAll('.vp-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.vp-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const mode = btn.dataset.vp;
      const frame = $preview;
      frame.className = 'preview-frame';
      if (mode !== 'full') frame.classList.add(mode);
      state.previewMode = mode;
      $previewContainer.style.alignItems = mode === 'full' ? 'stretch' : 'flex-start';
      $previewContainer.style.padding = mode === 'full' ? '0' : '16px';
    });
  });

  // Settings
  document.getElementById('fontSize').addEventListener('input', function() {
    state.fontSize = this.value;
    document.getElementById('fontSizeVal').textContent = this.value + 'px';
    $editor.style.fontSize = this.value + 'px';
    $lineNums.style.fontSize = this.value + 'px';
  });
  document.getElementById('tabSize').addEventListener('change', function() {
    state.tabSize = parseInt(this.value);
    $editor.style.tabSize = state.tabSize;
  });
  document.getElementById('autoPreview').addEventListener('change', function() {
    state.autoPreview = this.checked;
  });
  document.getElementById('showLineNumbers').addEventListener('change', function() {
    state.showLineNums = this.checked;
    $lineNums.style.display = this.checked ? 'block' : 'none';
  });
  document.getElementById('editorTheme').addEventListener('change', function() {
    document.body.className = '';
    if (this.value !== 'dark') document.body.classList.add('theme-' + this.value);
  });

  // Click outside to close autocomplete
  document.addEventListener('click', (e) => {
    if (!$autocomplete.contains(e.target) && e.target !== $editor) {
      hideAutocomplete();
    }
  });

  // Keyboard shortcuts global
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 's') {
      e.preventDefault();
      saveProject();
    }
  });
}

// ===== KEYBOARD HANDLING =====
function handleKeydown(e) {
  const start = $editor.selectionStart;
  const end = $editor.selectionEnd;
  const val = $editor.value;

  // Tab key -> insert spaces or indent selection
  if (e.key === 'Tab') {
    e.preventDefault();
    const spaces = ' '.repeat(state.tabSize);
    if (start !== end) {
      // Indent selected lines
      const before = val.substring(0, start);
      const selected = val.substring(start, end);
      const after = val.substring(end);
      if (e.shiftKey) {
        const unindented = selected.replace(new RegExp('^' + spaces, 'gm'), '');
        insertText(unindented, start, end);
      } else {
        const indented = selected.replace(/^/gm, spaces);
        insertText(indented, start, end);
      }
    } else {
      insertText(spaces, start, start);
    }
    hideAutocomplete();
    return;
  }

  // Enter in autocomplete
  if (e.key === 'Enter') {
    const selItem = $autocomplete.querySelector('.ac-item.selected');
    if (selItem && $autocomplete.classList.contains('visible')) {
      e.preventDefault();
      confirmAutocomplete(selItem.dataset.value, selItem.dataset.snippet === 'true');
      return;
    }
    // Auto-indent
    e.preventDefault();
    const lineStart = val.lastIndexOf('\n', start - 1) + 1;
    const lineContent = val.substring(lineStart, start);
    const indent = lineContent.match(/^(\s*)/)[1];
    const charBefore = val[start - 1];
    const charAfter = val[start];
    const pairs = { '{':'}', '(':')','[':']' };
    if (charBefore in pairs && charAfter === pairs[charBefore]) {
      insertText('\n' + indent + ' '.repeat(state.tabSize) + '\n' + indent, start, end);
      $editor.selectionStart = $editor.selectionEnd = start + indent.length + state.tabSize + 1;
    } else {
      insertText('\n' + indent, start, end);
    }
    return;
  }

  // Arrow keys in autocomplete
  if ($autocomplete.classList.contains('visible')) {
    if (e.key === 'ArrowDown') { e.preventDefault(); moveACSelection(1); return; }
    if (e.key === 'ArrowUp') { e.preventDefault(); moveACSelection(-1); return; }
    if (e.key === 'Escape') { e.preventDefault(); hideAutocomplete(); return; }
  }

  // Auto-close brackets
  const closePairs = { '(':')', '{':'}', '[':']', '"':'"', "'":"'" };
  if (closePairs[e.key] && start === end) {
    e.preventDefault();
    insertText(e.key + closePairs[e.key], start, end);
    $editor.selectionStart = $editor.selectionEnd = start + 1;
    return;
  }

  // Ctrl+/ for comment toggle
  if ((e.ctrlKey || e.metaKey) && e.key === '/') {
    e.preventDefault();
    toggleComment();
    return;
  }

  // Ctrl+D duplicate line
  if ((e.ctrlKey || e.metaKey) && e.key === 'd') {
    e.preventDefault();
    duplicateLine();
    return;
  }

  // Ctrl+Shift+K delete line
  if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === 'K') {
    e.preventDefault();
    deleteLine();
    return;
  }

  // Alt+Shift+F format
  if (e.altKey && e.shiftKey && e.key === 'F') {
    e.preventDefault();
    formatCode();
    return;
  }
}

function insertText(text, start, end) {
  const val = $editor.value;
  $editor.value = val.substring(0, start) + text + val.substring(end);
  state[$editor.dataset.tab || state.tab] = $editor.value;
  updateLineNumbers();
  setModified(true);
  renderPreview();
}

function toggleComment() {
  const val = $editor.value;
  const start = $editor.selectionStart;
  const lineStart = val.lastIndexOf('\n', start - 1) + 1;
  const lineEnd = val.indexOf('\n', start);
  const end = lineEnd === -1 ? val.length : lineEnd;
  const line = val.substring(lineStart, end);

  let newLine;
  if (state.tab === 'html') {
    newLine = line.startsWith('<!--') ? line.replace(/^<!--(.*)-->$/, '$1').trim() : `<!-- ${line} -->`;
  } else if (state.tab === 'css') {
    newLine = line.trim().startsWith('/*') ? line.replace(/^(\s*)\/\*(.*)?\*\/$/, '$1$2').trim() : `/* ${line.trim()} */`;
  } else {
    newLine = line.trim().startsWith('//') ? line.replace(/^(\s*)\/\/\s?/, '$1') : '//' + line;
  }

  $editor.value = val.substring(0, lineStart) + newLine + val.substring(end);
  state[state.tab] = $editor.value;
  updateLineNumbers();
  setModified(true);
  renderPreview();
}

function duplicateLine() {
  const val = $editor.value;
  const start = $editor.selectionStart;
  const lineStart = val.lastIndexOf('\n', start - 1) + 1;
  const lineEnd = val.indexOf('\n', start);
  const end = lineEnd === -1 ? val.length : lineEnd;
  const line = val.substring(lineStart, end);
  const newVal = val.substring(0, end) + '\n' + line + val.substring(end);
  $editor.value = newVal;
  $editor.selectionStart = $editor.selectionEnd = end + 1 + (start - lineStart);
  state[state.tab] = $editor.value;
  updateLineNumbers();
  setModified(true);
  renderPreview();
}

function deleteLine() {
  const val = $editor.value;
  const start = $editor.selectionStart;
  const lineStart = val.lastIndexOf('\n', start - 1) + 1;
  let lineEnd = val.indexOf('\n', start);
  if (lineEnd === -1) lineEnd = val.length;
  else lineEnd += 1;
  const newVal = val.substring(0, lineStart) + val.substring(lineEnd);
  $editor.value = newVal;
  $editor.selectionStart = $editor.selectionEnd = lineStart;
  state[state.tab] = $editor.value;
  updateLineNumbers();
  setModified(true);
  renderPreview();
}

// ===== AUTOCOMPLETE =====
let acItems = [];
let acWord = '';
let acWordStart = 0;

function handleAutocomplete() {
  const val = $editor.value;
  const pos = $editor.selectionStart;
  
  // Find current word
  let wordStart = pos - 1;
  while (wordStart >= 0 && /[a-zA-Z0-9\-_!.]/.test(val[wordStart])) wordStart--;
  wordStart++;
  
  acWord = val.substring(wordStart, pos);
  acWordStart = wordStart;

  if (acWord.length < 1) { hideAutocomplete(); return; }
  
  const suggestions = getSuggestions(acWord, val, pos);
  if (suggestions.length === 0) { hideAutocomplete(); return; }
  
  acItems = suggestions;
  showAutocomplete(suggestions, pos);
}

function getSuggestions(word, val, pos) {
  const results = [];
  const lw = word.toLowerCase();
  
  if (state.tab === 'html') {
    // Check if inside a tag
    const before = val.substring(0, pos);
    const lastOpen = before.lastIndexOf('<');
    const lastClose = before.lastIndexOf('>');
    
    if (lastOpen > lastClose) {
      // Inside tag - suggest attributes
      AC_DATA.html.attrs.filter(a => a.startsWith(lw) && a !== lw).slice(0, 8).forEach(a => {
        results.push({ text: a, type: 'prop', value: a + '=""', snippet: false });
      });
    } else {
      // Suggest snippets
      Object.entries(AC_DATA.html.snippets).forEach(([key, val]) => {
        if (key.startsWith(lw)) results.push({ text: key, type: 'snippet', value: val, snippet: true, hint: 'snippet' });
      });
      // Suggest tags
      AC_DATA.html.tags.filter(t => t.startsWith(lw) && t !== lw).slice(0, 6).forEach(t => {
        results.push({ text: t, type: 'tag', value: `<${t}></${t}>`, snippet: false, hint: 'tag' });
      });
    }
  } else if (state.tab === 'css') {
    // After colon: suggest values
    const before = val.substring(0, pos);
    const lastColon = before.lastIndexOf(':');
    const lastSemi = before.lastIndexOf(';');
    const lastNewline = before.lastIndexOf('\n');
    
    if (lastColon > lastSemi && lastColon > lastNewline) {
      const propMatch = before.substring(lastNewline).match(/\s*([\w-]+)\s*:/);
      if (propMatch) {
        const prop = propMatch[1];
        const vals = AC_DATA.css.values[prop] || [];
        vals.filter(v => v.startsWith(lw)).forEach(v => {
          results.push({ text: v, type: 'val', value: v, snippet: false });
        });
      }
    } else {
      // Suggest snippets
      Object.entries(AC_DATA.css.snippets).forEach(([key, val]) => {
        if (key.startsWith(lw)) results.push({ text: key, type: 'snippet', value: val + ';', snippet: true, hint: 'snippet' });
      });
      // Suggest props
      AC_DATA.css.props.filter(p => p.startsWith(lw) && p !== lw).slice(0, 8).forEach(p => {
        results.push({ text: p, type: 'prop', value: p + ': ', snippet: false });
      });
    }
  } else if (state.tab === 'js') {
    // Snippets
    Object.entries(AC_DATA.js.snippets).forEach(([key, val]) => {
      if (key.startsWith(lw)) results.push({ text: key, type: 'snippet', value: val, snippet: true, hint: 'snippet' });
    });
    // Builtins
    AC_DATA.js.builtins.filter(b => b.toLowerCase().includes(lw) && b.toLowerCase() !== lw).slice(0, 6).forEach(b => {
      results.push({ text: b, type: 'val', value: b, snippet: false });
    });
    // Keywords
    AC_DATA.js.keywords.filter(k => k.startsWith(lw) && k !== lw).slice(0, 5).forEach(k => {
      results.push({ text: k, type: 'prop', value: k + ' ', snippet: false });
    });
  }
  
  return results.slice(0, 10);
}

function showAutocomplete(items, pos) {
  const coords = getCaretCoords($editor, pos);
  $autocomplete.style.left = (coords.left - $editor.scrollLeft) + 'px';
  $autocomplete.style.top = (coords.top - $editor.scrollTop + 20) + 'px';
  
  $autocomplete.innerHTML = items.map((item, i) => `
    <div class="ac-item ${i===0?'selected':''}" data-value="${escAttr(item.value)}" data-snippet="${item.snippet}" data-text="${escAttr(item.text)}">
      <span class="ac-type ${item.type}">${item.type}</span>
      <span class="ac-text">${item.text}</span>
      ${item.hint ? `<span class="ac-hint">${item.hint}</span>` : ''}
    </div>
  `).join('');
  
  $autocomplete.querySelectorAll('.ac-item').forEach(el => {
    el.addEventListener('mousedown', (e) => {
      e.preventDefault();
      confirmAutocomplete(el.dataset.value, el.dataset.snippet === 'true');
    });
    el.addEventListener('mouseenter', () => {
      $autocomplete.querySelectorAll('.ac-item').forEach(i => i.classList.remove('selected'));
      el.classList.add('selected');
    });
  });
  
  $autocomplete.classList.add('visible');
}

function hideAutocomplete() {
  $autocomplete.classList.remove('visible');
  acItems = [];
}

function moveACSelection(dir) {
  const items = $autocomplete.querySelectorAll('.ac-item');
  let cur = -1;
  items.forEach((el, i) => { if (el.classList.contains('selected')) cur = i; });
  items.forEach(el => el.classList.remove('selected'));
  const next = Math.max(0, Math.min(items.length - 1, cur + dir));
  items[next].classList.add('selected');
  items[next].scrollIntoView({ block: 'nearest' });
}

function confirmAutocomplete(value, isSnippet) {
  const val = $editor.value;
  const pos = $editor.selectionStart;
  const wordStart = acWordStart;
  
  const before = val.substring(0, wordStart);
  const after = val.substring(pos);
  
  let inserted = value;
  let cursorOffset = inserted.length;
  
  // Place cursor intelligently
  const cursorPH = inserted.indexOf('$0');
  if (cursorPH !== -1) {
    inserted = inserted.replace('$0', '');
    cursorOffset = cursorPH;
  } else {
    // For HTML tags, position cursor inside
    const innerCursor = inserted.indexOf('><');
    if (innerCursor !== -1 && inserted.includes('</')) {
      cursorOffset = innerCursor + 1;
    }
  }
  
  $editor.value = before + inserted + after;
  $editor.selectionStart = $editor.selectionEnd = wordStart + cursorOffset;
  state[state.tab] = $editor.value;
  updateLineNumbers();
  setModified(true);
  renderPreview();
  hideAutocomplete();
  $editor.focus();
}

function escAttr(s) { return (s || '').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }

// Simple caret coordinate estimator
function getCaretCoords(el, pos) {
  const style = window.getComputedStyle(el);
  const lineH = parseFloat(style.lineHeight) || 20;
  const fs = parseFloat(style.fontSize) || 13;
  const text = el.value.substring(0, pos);
  const lines = text.split('\n');
  const lineNum = lines.length - 1;
  const colNum = lines[lineNum].length;
  return {
    top: el.offsetTop + lineH * lineNum + parseFloat(style.paddingTop),
    left: el.offsetLeft + colNum * (fs * 0.6) + parseFloat(style.paddingLeft)
  };
}

// ===== LINE NUMBERS =====
function updateLineNumbers() {
  const lines = $editor.value.split('\n').length;
  $lineNums.textContent = Array.from({length: lines}, (_, i) => i + 1).join('\n');
}

// ===== CURSOR POSITION =====
function updateCursorPos() {
  const val = $editor.value;
  const pos = $editor.selectionStart;
  const before = val.substring(0, pos);
  const lines = before.split('\n');
  const ln = lines.length;
  const col = lines[lines.length - 1].length + 1;
  $cursorPos.textContent = `Ln ${ln}, Col ${col}`;
}

// ===== FORMAT CODE =====
function formatCode() {
  const val = $editor.value;
  let formatted = val;
  
  if (state.tab === 'html') {
    formatted = formatHTML(val);
  } else if (state.tab === 'css') {
    formatted = formatCSS(val);
  } else {
    formatted = formatJS(val);
  }
  
  $editor.value = formatted;
  state[state.tab] = formatted;
  updateLineNumbers();
  setModified(true);
  renderPreview();
  showToast('Code formatted', 'success');
}

function formatHTML(html) {
  let result = '';
  let indent = 0;
  const tab = '  ';
  const voidTags = new Set(['area','base','br','col','embed','hr','img','input','link','meta','param','source','track','wbr']);
  
  html = html.replace(/>\s+</g, '><').trim();
  
  const tokens = html.match(/<[^>]+>|[^<]+/g) || [];
  tokens.forEach(token => {
    if (token.startsWith('</')) {
      indent = Math.max(0, indent - 1);
      result += tab.repeat(indent) + token + '\n';
    } else if (token.startsWith('<') && !token.startsWith('<!--')) {
      result += tab.repeat(indent) + token + '\n';
      const tag = token.match(/<([a-zA-Z][a-zA-Z0-9]*)/);
      if (tag && !voidTags.has(tag[1].toLowerCase()) && !token.endsWith('/>')) {
        indent++;
      }
    } else if (token.trim()) {
      result += tab.repeat(indent) + token.trim() + '\n';
    }
  });
  
  return result.trim();
}

function formatCSS(css) {
  return css
    .replace(/\s*\{\s*/g, ' {\n  ')
    .replace(/;\s*/g, ';\n  ')
    .replace(/\s*\}\s*/g, '\n}\n\n')
    .replace(/  \n}/g, '\n}')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function formatJS(js) {
  // Basic JS formatting
  return js
    .replace(/\{(?!\s*\n)/g, '{\n  ')
    .replace(/;(?!\s*\n)/g, ';\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

// ===== WORD WRAP =====
function toggleWrap() {
  state.wordWrap = !state.wordWrap;
  $editor.style.whiteSpace = state.wordWrap ? 'pre-wrap' : 'pre';
  $editor.style.overflowX = state.wordWrap ? 'hidden' : 'auto';
  document.getElementById('btnWrap').style.color = state.wordWrap ? 'var(--accent)' : '';
}

// ===== TOOL MODES =====
function toggleTool(mode) {
  if (state.activeToolMode === mode) {
    state.activeToolMode = null;
    $btnSelectTool.dataset.active = 'false';
    $btnMoveTool.dataset.active = 'false';
    $inspectorPanel.classList.remove('open');
    doRenderPreview(); // Re-render without tools
  } else {
    state.activeToolMode = mode;
    $btnSelectTool.dataset.active = mode === 'select' ? 'true' : 'false';
    $btnMoveTool.dataset.active = mode === 'move' ? 'true' : 'false';
    renderPreview(true);
    setTimeout(() => injectPreviewTools(), 300);
    if (mode === 'select') $inspectorPanel.classList.add('open');
  }
}

// ===== SAVE / EXPORT / IMPORT =====
async function saveProject() {
  state[state.tab] = $editor.value;
  const filename = document.getElementById('filename').value || 'untitled';
  try {
    const res = await fetch('/api/save', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ filename, html: state.html, css: state.css, js: state.js })
    });
    const data = await res.json();
    if (data.success) {
      setModified(false, true);
      showToast('Project saved!', 'success');
    } else {
      showToast('Save failed: ' + data.message, 'error');
    }
  } catch(e) {
    showToast('Save error: ' + e.message, 'error');
  }
}

async function exportProject() {
  state[state.tab] = $editor.value;
  const filename = document.getElementById('filename').value || 'export';
  try {
    const res = await fetch('/api/export', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ filename, html: state.html, css: state.css, js: state.js })
    });
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename + '.html';
    a.click();
    URL.revokeObjectURL(url);
    showToast('Exported!', 'success');
  } catch(e) {
    showToast('Export error', 'error');
  }
}

function importFile(e) {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (ev) => {
    const content = ev.target.result;
    const ext = file.name.split('.').pop().toLowerCase();
    
    if (ext === 'html') {
      // Parse HTML file into parts
      const parser = new DOMParser();
      const doc = parser.parseFromString(content, 'text/html');
      const styleEl = doc.querySelector('style');
      const scriptEl = doc.querySelector('script:not([src])');
      
      if (styleEl) { state.css = styleEl.textContent.trim(); styleEl.remove(); }
      if (scriptEl) { state.js = scriptEl.textContent.trim(); scriptEl.remove(); }
      state.html = doc.body.innerHTML.trim();
      
      state.tab = 'html';
      document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
      document.querySelector('[data-tab="html"]').classList.add('active');
    } else if (ext === 'css') {
      state.css = content;
      state.tab = 'css';
    } else if (ext === 'js') {
      state.js = content;
      state.tab = 'js';
    } else if (ext === 'json') {
      try {
        const data = JSON.parse(content);
        if (data.html) state.html = data.html;
        if (data.css) state.css = data.css;
        if (data.js) state.js = data.js;
        if (data.filename) document.getElementById('filename').value = data.filename;
      } catch(e) {
        showToast('Invalid JSON file', 'error'); return;
      }
    }
    
    updateBadge();
    loadEditorContent();
    updateLineNumbers();
    renderPreview(true);
    setModified(false);
    showToast(`Imported ${file.name}`, 'success');
  };
  reader.readAsText(file);
  e.target.value = '';
}

// ===== PROJECTS =====
async function toggleProjectsSidebar() {
  const isOpen = $projectsSidebar.classList.contains('open');
  if (isOpen) {
    $projectsSidebar.classList.remove('open');
  } else {
    $projectsSidebar.classList.add('open');
    await loadProjects();
  }
}

async function loadProjects() {
  $projectsList.innerHTML = '<div class="loading-text">Loading...</div>';
  try {
    const res = await fetch('/api/projects');
    const data = await res.json();
    if (!data.success || data.projects.length === 0) {
      $projectsList.innerHTML = '<div class="loading-text">No saved projects yet.</div>';
      return;
    }
    $projectsList.innerHTML = data.projects.map(p => `
      <div class="project-item">
        <div class="project-name">${p.filename}</div>
        <div class="project-date">${new Date(p.savedAt).toLocaleString()}</div>
        <div class="project-actions">
          <button class="proj-btn load" onclick="loadProject('${p.id}')">Load</button>
          <button class="proj-btn del" onclick="deleteProject('${p.id}', this)">Delete</button>
        </div>
      </div>
    `).join('');
  } catch(e) {
    $projectsList.innerHTML = '<div class="loading-text">Error loading projects</div>';
  }
}

async function loadProject(id) {
  try {
    const res = await fetch(`/api/projects/${id}`);
    const data = await res.json();
    if (data.success) {
      if (data.html) state.html = data.html;
      if (data.css) state.css = data.css;
      if (data.js) state.js = data.js;
      if (data.filename) document.getElementById('filename').value = data.filename;
      loadEditorContent();
      updateLineNumbers();
      renderPreview(true);
      setModified(false);
      $projectsSidebar.classList.remove('open');
      showToast(`Loaded: ${data.filename}`, 'success');
    }
  } catch(e) {
    showToast('Load error', 'error');
  }
}
window.loadProject = loadProject;

async function deleteProject(id, btn) {
  if (!confirm('Delete this project?')) return;
  try {
    await fetch(`/api/projects/${id}`, { method: 'DELETE' });
    btn.closest('.project-item').remove();
    showToast('Project deleted', 'info');
  } catch(e) {
    showToast('Delete error', 'error');
  }
}
window.deleteProject = deleteProject;

// ===== RESIZER =====
function setupResizer() {
  const handle = document.getElementById('resizeHandle');
  const editorPanel = document.getElementById('editorPanel');
  const previewPanel = document.getElementById('previewPanel');
  const layout = document.getElementById('mainLayout');
  let dragging = false;
  let startX = 0;
  let startW = 0;

  handle.addEventListener('mousedown', (e) => {
    dragging = true;
    startX = e.clientX;
    startW = editorPanel.offsetWidth;
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
    $preview.style.pointerEvents = 'none';
  });

  document.addEventListener('mousemove', (e) => {
    if (!dragging) return;
    const dx = e.clientX - startX;
    const totalW = layout.offsetWidth;
    const newW = Math.max(200, Math.min(totalW - 200, startW + dx));
    editorPanel.style.width = newW + 'px';
    editorPanel.style.flex = 'none';
  });

  document.addEventListener('mouseup', () => {
    if (!dragging) return;
    dragging = false;
    document.body.style.cursor = '';
    document.body.style.userSelect = '';
    $preview.style.pointerEvents = '';
  });
}

// ===== UTILS =====
function setModified(modified, saved = false) {
  state.modified = modified;
  const status = $fileStatus;
  if (saved) {
    status.className = 'file-status saved';
    setTimeout(() => { status.className = 'file-status'; }, 2000);
  } else if (modified) {
    status.className = 'file-status modified';
  } else {
    status.className = 'file-status';
  }
}

function showToast(msg, type = '') {
  $toast.textContent = msg;
  $toast.className = `toast show ${type}`;
  clearTimeout($toast._timer);
  $toast._timer = setTimeout(() => $toast.classList.remove('show'), 3000);
}

function applySettings() {
  $editor.style.fontSize = state.fontSize + 'px';
  $lineNums.style.fontSize = state.fontSize + 'px';
  $editor.style.tabSize = state.tabSize;
}

// ===== START =====
init();
