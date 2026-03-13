# Shniro IDE

**A modern browser-based UI/UX development IDE with real-time preview and visual editing.**

## Features

- ✅ Monaco Editor with syntax highlighting (HTML, CSS, JS)
- ✅ Live preview with real-time sync
- ✅ Visual Mode — click, resize, and style elements directly in the preview
- ✅ Properties panel — edit size, position, color, typography, layout
- ✅ File explorer with create/rename/delete
- ✅ Multiple editor tabs
- ✅ Project export as ZIP or HTML bundle
- ✅ Console panel with log/warn/error capture
- ✅ Device preview modes (Desktop, Tablet, Mobile)
- ✅ Resizable panels
- ✅ Format code (Shift+Alt+F)
- ✅ Save (Ctrl+S)

## Getting Started

### Prerequisites
- Node.js 16+
- npm

### Install & Run

```bash
npm install
npm start
```

Then open: http://localhost:3000

### Development Mode (auto-restart)

```bash
npm install -g nodemon
npm run dev
```

## Visual Mode

1. Toggle **Visual Edit Mode** in the sidebar footer
2. Click any element in the preview panel
3. A properties panel opens on the right
4. Edit dimensions, colors, typography, spacing, position
5. Click **APPLY CHANGES** to apply
6. Use resize handles to drag-resize elements
7. Changes sync back to the HTML editor automatically

## Keyboard Shortcuts

| Shortcut | Action |
|---|---|
| `Ctrl/Cmd + S` | Save project |
| `Shift + Alt + F` | Format code |
| `Escape` | Close modals |

## Project Structure

```
shniro/
├── server.js          # Express server
├── package.json
├── public/
│   ├── index.html     # IDE shell
│   ├── css/
│   │   └── style.css  # IDE styles
│   └── js/
│       └── app.js     # IDE logic
└── README.md
```
