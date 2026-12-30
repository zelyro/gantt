import fs from 'node:fs/promises'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const require = createRequire(import.meta.url)
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const distMjs = path.resolve(root, 'dist/index.mjs')
const distCtrlMjs = path.resolve(root, 'dist/controller.mjs')
const distFilterMjs = path.resolve(root, 'node_modules/@zelyro/filter/dist/index.mjs')
const distClassesMjs = path.resolve(root, 'dist/classes.mjs')
const distToolbarMjs = path.resolve(root, 'dist/toolbar.mjs')
const distInteropMjs = path.resolve(root, 'dist/interop.mjs')
const demoDir = path.resolve(root, 'demo')
const pkg = JSON.parse(await fs.readFile(path.resolve(root, 'package.json'), 'utf8'))

function loadIcon(name, { size = 15, strokeWidth = 1.8, flipX = false } = {}) {
  const svgPath = require.resolve(`@zelyro/icons/svg/24/outlined/${name}.svg`)
  const raw = readFileSync(svgPath, 'utf8').trim()
  const inner = raw.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '').trim()
  const style = flipX ? ' style="transform:scaleX(-1)"' : ''
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"${style}>${inner}</svg>`
}

const iconZap = loadIcon('zap', { size: 14, strokeWidth: 1.9 })
const iconPlus = loadIcon('plus', { size: 14, strokeWidth: 2 })
const iconUndo = loadIcon('history', { size: 15, strokeWidth: 1.8 })
const iconRedo = loadIcon('history', { size: 15, strokeWidth: 1.8, flipX: true })
const iconSun = loadIcon('sun', { size: 15, strokeWidth: 1.8 })
const iconMoon = loadIcon('moon', { size: 15, strokeWidth: 1.8 })
const iconChevDown = loadIcon('chevron-down', { size: 13, strokeWidth: 2 })
const iconChevRight = loadIcon('chevron-right', { size: 13, strokeWidth: 2 })
const iconX = loadIcon('x', { size: 12, strokeWidth: 2 })
const iconTrash = loadIcon('trash', { size: 14, strokeWidth: 1.8 })
const iconDownload = loadIcon('download', { size: 14, strokeWidth: 1.8 })
const iconRepeat = loadIcon('repeat', { size: 14, strokeWidth: 1.8 })
const iconTarget = loadIcon('target', { size: 13, strokeWidth: 1.9 })
const iconPin = loadIcon('pin', { size: 11, strokeWidth: 2 })
const iconAlert = loadIcon('alert-triangle', { size: 12, strokeWidth: 2 })
const iconMenu = loadIcon('menu', { size: 14, strokeWidth: 1.9 })
const iconSliders = loadIcon('sliders', { size: 14, strokeWidth: 1.9 })
const iconArrowUp = loadIcon('arrow-up', { size: 13, strokeWidth: 2 })
const iconArrowDown = loadIcon('arrow-down', { size: 13, strokeWidth: 2 })
const iconArrowLeft = loadIcon('arrow-left', { size: 13, strokeWidth: 2 })
const iconArrowRight = loadIcon('arrow-right', { size: 13, strokeWidth: 2 })
const iconUsers = loadIcon('users', { size: 12, strokeWidth: 1.9 })
const iconFilter = loadIcon('filter', { size: 13, strokeWidth: 1.9 })
const iconMinus = loadIcon('minus', { size: 13, strokeWidth: 2 })
const iconUpload = loadIcon('upload', { size: 13, strokeWidth: 1.9 })
const iconFileJson = loadIcon('file-json', { size: 13, strokeWidth: 1.8 })
const iconFileCsv = loadIcon('file-csv', { size: 13, strokeWidth: 1.8 })
const iconFileXml = loadIcon('file-xml', { size: 13, strokeWidth: 1.8 })
const iconExpandAll = loadIcon('chevron-down', { size: 13, strokeWidth: 2 })
const iconCollapseAll = loadIcon('chevron-up', { size: 13, strokeWidth: 2 })

const brandMarkInner = `<defs>
    <linearGradient id="z-bg" x1="0" y1="0" x2="32" y2="32" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#1E1F36" />
      <stop offset="100%" stop-color="#0E0E16" />
    </linearGradient>
    <linearGradient id="z-border" x1="0" y1="0" x2="32" y2="32" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#4CD7F6" stop-opacity="0.72" />
      <stop offset="50%" stop-color="#6063EE" stop-opacity="0.45" />
      <stop offset="100%" stop-color="#A078FF" stop-opacity="0.72" />
    </linearGradient>
    <linearGradient id="z-diag" x1="22" y1="9.5" x2="10" y2="22.5" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#4CD7F6" />
      <stop offset="50%" stop-color="#7073FF" />
      <stop offset="100%" stop-color="#A078FF" />
    </linearGradient>
  </defs>
  <rect x="1" y="1" width="30" height="30" rx="8.5" fill="url(#z-bg)" stroke="url(#z-border)" stroke-width="1.5" />
  <rect x="8.5" y="8.25" width="15" height="3.25" rx="1.625" fill="#4CD7F6" />
  <rect x="8.5" y="20.5" width="15" height="3.25" rx="1.625" fill="#A078FF" />
  <path d="M21.85 9.85 10.15 22.15" stroke="url(#z-diag)" stroke-width="3.25" stroke-linecap="round" />`

const faviconSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32" fill="none">\n  ${brandMarkInner}\n</svg>\n`
const logoSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 32 32" fill="none">\n  ${brandMarkInner}\n</svg>\n`

const stylesCss = `:root {
  color-scheme: dark;
  --bg: #13131b;
  --surface-lowest: #0d0d15;
  --surface-low: #1b1b23;
  --surface: #1f1f27;
  --surface-high: #292932;
  --border: #2c2c38;
  --border-strong: #464554;
  --text: #e4e1ed;
  --text-secondary: #c7c4d7;
  --text-muted: #908fa0;
  --primary: #c0c1ff;
  --primary-solid: #6063ee;
  --primary-soft: rgba(128, 131, 255, 0.14);
  --secondary: #4cd7f6;
  --secondary-soft: rgba(76, 215, 246, 0.12);
  --tertiary: #d0bcff;
  --tertiary-soft: rgba(160, 120, 255, 0.14);
  --critical: #fb7185;
  --critical-soft: rgba(251, 113, 133, 0.16);
  --warning: #fbbf24;
  --warning-soft: rgba(251, 191, 36, 0.16);
  --baseline: rgba(144, 143, 160, 0.42);
  --baseline-border: rgba(199, 196, 215, 0.52);
  --success: #34d399;
  --success-soft: rgba(52, 211, 153, 0.14);
  --weekend-bg: rgba(255, 255, 255, 0.025);
  --nav-bg: rgba(19, 19, 27, 0.88);
  --grid-line: rgba(199, 196, 215, 0.075);
  --shadow: 0 20px 52px rgba(0, 0, 0, 0.52);
  --row-h: 40px;
  --header-h: 50px;
}

[data-theme="light"] {
  color-scheme: light;
  --bg: #fcf8ff;
  --surface-lowest: #ffffff;
  --surface-low: #f5f2fe;
  --surface: #efecf8;
  --surface-high: #e6e2f2;
  --border: #dcd8ea;
  --border-strong: #c7c4d7;
  --text: #1b1b23;
  --text-secondary: #464554;
  --text-muted: #767586;
  --primary: #4648d4;
  --primary-solid: #4648d4;
  --primary-soft: rgba(70, 72, 212, 0.1);
  --secondary: #00687a;
  --secondary-soft: rgba(0, 104, 122, 0.1);
  --tertiary: #6b38d4;
  --tertiary-soft: rgba(107, 56, 212, 0.1);
  --critical: #e11d48;
  --critical-soft: rgba(225, 29, 72, 0.12);
  --warning: #b45309;
  --warning-soft: rgba(217, 119, 6, 0.14);
  --baseline: rgba(70, 69, 84, 0.24);
  --baseline-border: rgba(70, 69, 84, 0.48);
  --success: #059669;
  --success-soft: rgba(5, 150, 105, 0.12);
  --weekend-bg: rgba(27, 27, 35, 0.035);
  --nav-bg: rgba(252, 248, 255, 0.9);
  --grid-line: rgba(27, 27, 35, 0.075);
  --shadow: 0 18px 46px rgba(27, 27, 35, 0.14);
}

* { box-sizing: border-box; margin: 0; padding: 0; }
html, body { height: 100%; background: var(--bg); color: var(--text); }
body {
  font-family: "Hanken Grotesk", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  -webkit-font-smoothing: antialiased;
}
.mono { font-family: "DM Mono", monospace; font-variant-numeric: tabular-nums; }
:where(button, a, input, select):focus-visible { outline: 2px solid var(--secondary); outline-offset: 2px; }

/* Scrollbars */
::-webkit-scrollbar { width: 7px; height: 7px; }
::-webkit-scrollbar-track { background: transparent; }
::-webkit-scrollbar-thumb { background: var(--border); border-radius: 999px; }
::-webkit-scrollbar-thumb:hover { background: var(--border-strong); }

/* Topbar */
.topbar {
  flex-shrink: 0;
  height: 58px;
  background: var(--nav-bg);
  backdrop-filter: blur(14px);
  border-bottom: 1px solid var(--border);
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 16px;
  gap: 12px;
  z-index: 30;
}
.brand {
  display: flex;
  align-items: center;
  gap: 9px;
  color: var(--text);
  text-decoration: none;
  font-family: "DM Sans", sans-serif;
  font-weight: 700;
  font-size: 16px;
  letter-spacing: -0.02em;
  white-space: nowrap;
}
.brand-sep { color: var(--text-muted); font-weight: 500; }
.ver {
  font-size: 11px;
  font-weight: 500;
  color: var(--tertiary);
  background: var(--tertiary-soft);
  border: 1px solid rgba(160, 120, 255, 0.28);
  padding: 2px 7px;
  border-radius: 999px;
}

.toolbar-group { display: flex; align-items: center; gap: 6px; flex-wrap: nowrap; flex-shrink: 0; }
.seg {
  display: inline-flex;
  background: var(--surface-lowest);
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 2px;
}
.seg button {
  font-family: inherit;
  font-size: 12px;
  font-weight: 600;
  color: var(--text-muted);
  background: transparent;
  border: none;
  padding: 5px 10px;
  border-radius: 6px;
  cursor: pointer;
}
.seg button.active { background: var(--primary-soft); color: var(--primary); }
.seg button:hover:not(.active) { color: var(--text); }

.btn {
  font-family: inherit;
  font-size: 12.5px;
  font-weight: 600;
  height: 32px;
  padding: 0 10px;
  border-radius: 8px;
  border: 1px solid var(--border);
  background: var(--surface-low);
  color: var(--text-secondary);
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
  white-space: nowrap;
  transition: background 120ms ease, color 120ms ease, border-color 120ms ease;
}
.btn:hover:not(:disabled) { background: var(--surface-high); color: var(--text); border-color: var(--border-strong); }
.btn:disabled { opacity: 0.42; cursor: not-allowed; }
.btn-primary {
  background: var(--primary-solid);
  border-color: transparent;
  color: #fff;
}
.btn-primary:hover:not(:disabled) { filter: brightness(1.09); color: #fff; border-color: transparent; }
.btn-toggle.active {
  background: var(--critical-soft);
  border-color: rgba(251, 113, 133, 0.45);
  color: var(--critical);
}
.btn-toggle.weekend.active {
  background: var(--secondary-soft);
  border-color: rgba(76, 215, 246, 0.4);
  color: var(--secondary);
}
.btn-toggle.baseline.active {
  background: var(--tertiary-soft);
  border-color: rgba(160, 120, 255, 0.4);
  color: var(--tertiary);
}
.btn-xs {
  height: 24px;
  padding: 0 8px;
  font-size: 11.5px;
  border-radius: 6px;
  gap: 5px;
}
.icon-btn { width: 32px; padding: 0; justify-content: center; }

/* Status strip */
.status-strip {
  flex-shrink: 0;
  min-height: 36px;
  border-bottom: 1px solid var(--border);
  background: var(--surface-lowest);
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 4px 16px;
  gap: 10px;
  font-size: 12px;
  color: var(--text-muted);
  flex-wrap: wrap;
}
.stats { display: flex; align-items: center; gap: 14px; overflow-x: auto; white-space: nowrap; scrollbar-width: none; }
.stats::-webkit-scrollbar { display: none; }
.stat strong { color: var(--text); font-weight: 600; }
.stat .crit-num { color: var(--critical); }
.stat .warn-num { color: var(--warning); }
.strip-actions { display: flex; align-items: center; gap: 6px; flex-shrink: 0; flex-wrap: nowrap; }
.legend-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 11px;
  color: var(--text-muted);
  white-space: nowrap;
}
.legend-swatch-baseline {
  width: 14px;
  height: 4px;
  border-radius: 2px;
  background: var(--baseline);
  border: 1px solid var(--baseline-border);
}
.legend-swatch-deadline {
  width: 8px;
  height: 8px;
  transform: rotate(45deg);
  border: 1.5px solid var(--warning);
  background: var(--warning-soft);
}
.hint { font-size: 11.5px; white-space: nowrap; }
.drawer-toggle-tree, .drawer-toggle-insp, .drawer-close { display: none; }
.drawer-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.52);
  z-index: 44;
  opacity: 0;
  pointer-events: none;
  transition: opacity 150ms ease;
}
.drawer-backdrop.open { opacity: 1; pointer-events: auto; }

/* Main 3-pane shell */
.shell {
  flex: 1;
  display: grid;
  grid-template-columns: 318px minmax(0, 1fr) 320px;
  min-height: 0;
  overflow: hidden;
  position: relative;
}

/* Left Task Tree */
.tree-pane {
  border-right: 1px solid var(--border);
  background: var(--surface-lowest);
  display: flex;
  flex-direction: column;
  min-height: 0;
  position: relative;
}
.pane-head {
  flex-shrink: 0;
  height: var(--header-h);
  border-bottom: 1px solid var(--border);
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 12px;
  font-size: 11px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--text-muted);
}
.tree-body {
  flex: 1;
  overflow-y: auto;
  overflow-x: hidden;
}
.tree-search {
  flex-shrink: 0;
  padding: 6px 10px;
  border-bottom: 1px solid var(--border);
  background: var(--surface-lowest);
}
.tree-search input {
  width: 100%;
  height: 28px;
  border-radius: 6px;
  border: 1px solid var(--border);
  background: var(--surface-low);
  color: var(--text);
  font-family: inherit;
  font-size: 12px;
  padding: 0 8px;
}
.tree-search input::placeholder { color: var(--text-muted); }
.col-filter-btn {
  width: 24px;
  height: 24px;
  border-radius: 6px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--text-muted);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  position: relative;
}
.col-filter-btn:hover { background: var(--surface-high); color: var(--text); }
.col-filter-btn.active {
  color: var(--secondary);
  background: var(--secondary-soft);
  border-color: rgba(76, 215, 246, 0.35);
}
.col-filter-popover {
  position: absolute;
  top: calc(var(--header-h) + 2px);
  left: 8px;
  right: -46px;
  z-index: 42;
  background: var(--surface-low);
  border: 1px solid var(--border-strong);
  border-radius: 10px;
  padding: 10px;
  box-shadow: var(--shadow);
  display: none;
  flex-direction: column;
  gap: 8px;
}
.col-filter-popover.open { display: flex; }
.cf-head-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 11px;
  color: var(--text-muted);
}
.cf-rules { display: flex; flex-direction: column; gap: 6px; max-height: 240px; overflow-y: auto; }
.cf-rule {
  display: flex;
  flex-direction: column;
  gap: 5px;
  padding: 7px;
  border-radius: 7px;
  border: 1px solid var(--border);
  background: var(--surface-lowest);
}
.cf-rule-top {
  display: grid;
  grid-template-columns: 1fr 1fr auto;
  gap: 5px;
  align-items: center;
}
.cf-rule-vals {
  display: flex;
  gap: 5px;
}
.cf-remove-btn {
  width: 24px;
  height: 24px;
  border: none;
  background: transparent;
  color: var(--text-muted);
  border-radius: 5px;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.cf-remove-btn:hover { color: var(--critical); background: var(--critical-soft); }
.col-filter-popover select,
.col-filter-popover input[type="text"],
.col-filter-popover input[type="number"],
.col-filter-popover input[type="date"] {
  width: 100%;
  height: 28px;
  border-radius: 6px;
  border: 1px solid var(--border);
  background: var(--surface-low);
  color: var(--text);
  font-family: inherit;
  font-size: 11.5px;
  padding: 0 6px;
  min-width: 0;
}
.col-filter-popover input:disabled { opacity: 0.45; }
@media (max-width: 720px) {
  .col-filter-popover { right: 8px; }
}
.col-filter-checks {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 11px;
  color: var(--text-secondary);
}
.col-filter-checks label {
  flex-direction: row;
  align-items: center;
  gap: 5px;
  font-size: 11px;
  color: var(--text-secondary);
  cursor: pointer;
}
.col-filter-actions {
  display: flex;
  justify-content: flex-end;
  gap: 6px;
}
.active-filter-bar {
  display: none;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  padding: 5px 10px;
  border-bottom: 1px solid var(--border);
  background: var(--secondary-soft);
  font-size: 11px;
  color: var(--secondary);
}
.active-filter-bar.show { display: flex; }
.active-filter-bar button {
  border: none;
  background: transparent;
  color: var(--secondary);
  cursor: pointer;
  padding: 2px;
  border-radius: 4px;
  display: inline-flex;
  align-items: center;
}
.active-filter-bar button:hover { background: var(--surface-high); color: var(--text); }
.tree-row {
  height: var(--row-h);
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 0 10px;
  border-bottom: 1px solid var(--grid-line);
  cursor: pointer;
  font-size: 12.5px;
  color: var(--text-secondary);
  transition: background 90ms ease;
}
.tree-row:hover { background: var(--surface-low); color: var(--text); }
.tree-row.selected { background: var(--primary-soft); color: var(--text); }
.tree-row.summary { font-weight: 600; color: var(--text); }
.chevron-btn {
  width: 20px;
  height: 20px;
  border: none;
  background: transparent;
  color: var(--text-muted);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 4px;
  cursor: pointer;
  flex-shrink: 0;
}
.chevron-btn:hover { background: var(--surface-high); color: var(--text); }
.chevron-spacer { width: 20px; flex-shrink: 0; }
.kind-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--primary-solid);
  flex-shrink: 0;
}
.kind-dot.milestone {
  border-radius: 2px;
  transform: rotate(45deg);
  background: var(--secondary);
}
.kind-dot.summary {
  background: var(--tertiary);
  width: 9px;
  height: 5px;
  border-radius: 2px;
}
.kind-dot.critical { background: var(--critical); }
.wbs-code {
  font-size: 10px;
  color: var(--text-muted);
  flex-shrink: 0;
  min-width: 18px;
}
.row-name {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.row-meta {
  font-size: 10.5px;
  color: var(--text-muted);
  flex-shrink: 0;
}
.constraint-pill {
  font-size: 9px;
  font-weight: 600;
  line-height: 1;
  padding: 2px 4px;
  border-radius: 4px;
  color: var(--secondary);
  background: var(--secondary-soft);
  border: 1px solid rgba(76, 215, 246, 0.25);
  flex-shrink: 0;
}
.constraint-pill.violated {
  color: var(--warning);
  background: var(--warning-soft);
  border-color: rgba(251, 191, 36, 0.4);
}

/* Center Timeline */
.timeline-pane {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  background: var(--bg);
}
.timeline-header {
  flex-shrink: 0;
  height: var(--header-h);
  overflow: hidden;
  border-bottom: 1px solid var(--border);
  background: var(--surface-low);
  position: relative;
}
.timeline-header-inner {
  position: relative;
  height: 100%;
  overflow: hidden;
}
.header-tier-top {
  position: relative;
  height: 21px;
  border-bottom: 1px solid var(--grid-line);
}
.header-tier-bottom {
  position: relative;
  height: 29px;
}
.tick-month {
  position: absolute;
  top: 0;
  bottom: 0;
  display: flex;
  align-items: center;
  padding-left: 8px;
  font-size: 10.5px;
  font-weight: 600;
  color: var(--text-secondary);
  border-left: 1px solid var(--border);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  user-select: none;
}
.tick-day {
  position: absolute;
  top: 0;
  bottom: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 1px;
  font-size: 10.5px;
  line-height: 1;
  color: var(--text-muted);
  border-left: 1px solid var(--grid-line);
  overflow: hidden;
  user-select: none;
}
.tick-day .wd {
  font-size: 9px;
  opacity: 0.72;
}
.tick-day .dn {
  font-size: 10.5px;
  font-weight: 600;
  color: var(--text-secondary);
}
.tick-day.weekend {
  background: var(--weekend-bg);
}
.tick-day.weekend .dn {
  color: var(--text-muted);
}
.tick-label {
  position: absolute;
  top: 0;
  bottom: 0;
  display: flex;
  align-items: center;
  padding-left: 8px;
  font-size: 11px;
  color: var(--text-muted);
  border-left: 1px solid var(--border);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  user-select: none;
}
.timeline-scroll {
  flex: 1;
  overflow: auto;
  position: relative;
}
.timeline-canvas {
  position: relative;
  min-width: 100%;
  min-height: 100%;
}
.row-band {
  position: absolute;
  left: 0;
  right: 0;
  height: var(--row-h);
  border-bottom: 1px solid var(--grid-line);
}
.row-band.selected { background: rgba(128, 131, 255, 0.06); }
.grid-line-v {
  position: absolute;
  top: 0;
  bottom: 0;
  width: 1px;
  background: var(--grid-line);
  pointer-events: none;
}
.weekend-band {
  position: absolute;
  top: 0;
  bottom: 0;
  background: var(--weekend-bg);
  pointer-events: none;
}
.dep-svg {
  position: absolute;
  inset: 0;
  pointer-events: none;
  overflow: visible;
}
.dep-path {
  fill: none;
  stroke: var(--text-muted);
  stroke-width: 1.5;
  opacity: 0.68;
  pointer-events: stroke;
  transition: stroke 120ms ease, opacity 120ms ease;
}
.dep-path.critical {
  stroke: var(--critical);
  stroke-width: 2;
  opacity: 0.95;
}

/* Bars */
.bar {
  position: absolute;
  border-radius: 6px;
  background: rgba(96, 99, 238, 0.28);
  border: 1px solid rgba(128, 131, 255, 0.62);
  cursor: grab;
  user-select: none;
  touch-action: none;
  display: flex;
  align-items: center;
  overflow: visible;
  transition: box-shadow 100ms ease, border-color 100ms ease;
}
.bar:hover { border-color: var(--secondary); box-shadow: 0 0 0 2px var(--secondary-soft); }
.bar.selected { border-color: var(--secondary); box-shadow: 0 0 0 2px var(--secondary-soft); }
.bar.dragging { cursor: grabbing; opacity: 0.9; z-index: 15; }
.bar.critical {
  background: rgba(251, 113, 133, 0.24);
  border-color: var(--critical);
}
.bar.critical .bar-progress { background: rgba(251, 113, 133, 0.58); }
.bar-progress {
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  border-radius: 5px;
  background: rgba(96, 99, 238, 0.65);
  pointer-events: none;
}
.bar.summary {
  background: rgba(160, 120, 255, 0.2);
  border: 1.5px solid var(--tertiary);
  border-radius: 4px 4px 2px 2px;
  cursor: pointer;
}
.bar.summary .bar-progress { background: rgba(160, 120, 255, 0.5); border-radius: 3px 3px 1px 1px; }
.bar.summary.critical { border-color: var(--critical); background: rgba(251, 113, 133, 0.16); }
.bar.summary.critical .bar-progress { background: rgba(251, 113, 133, 0.42); }
.bar-label {
  position: relative;
  z-index: 2;
  font-size: 11px;
  font-weight: 600;
  color: var(--text);
  padding: 0 8px;
  white-space: nowrap;
  pointer-events: none;
}
.bar-label.outside {
  position: absolute;
  left: calc(100% + 14px);
  padding: 0;
  color: var(--text-secondary);
}
.resize-handle {
  position: absolute;
  top: -1px;
  bottom: -1px;
  right: -2px;
  width: 8px;
  cursor: ew-resize;
  border-radius: 0 6px 6px 0;
  z-index: 4;
}
.resize-handle.left {
  left: -2px;
  right: auto;
  border-radius: 6px 0 0 6px;
}
.resize-handle:hover { background: rgba(76, 215, 246, 0.55); }
.link-handle {
  position: absolute;
  right: -11px;
  top: 50%;
  transform: translateY(-50%);
  width: 9px;
  height: 9px;
  border-radius: 999px;
  background: var(--bg);
  border: 1.5px solid var(--secondary);
  opacity: 0;
  cursor: crosshair;
  z-index: 6;
  transition: opacity 120ms ease, transform 120ms ease;
}
.bar:hover .link-handle,
.bar.selected .link-handle { opacity: 1; }
.link-handle:hover { transform: translateY(-50%) scale(1.25); background: var(--secondary); }
.link-ghost {
  fill: none;
  stroke: var(--secondary);
  stroke-width: 2;
  stroke-dasharray: 4 3;
}
.link-ghost.invalid { stroke: var(--critical); }
.milestone-bar {
  position: absolute;
  width: 16px;
  height: 16px;
  transform: translate(-50%, 0) rotate(45deg);
  border-radius: 3px;
  background: var(--secondary);
  border: 2px solid var(--bg);
  cursor: grab;
  z-index: 3;
}
.milestone-bar.critical { background: var(--critical); }
.milestone-bar.selected { box-shadow: 0 0 0 3px var(--secondary-soft); }
.milestone-bar.violated { border-color: var(--warning); }
.milestone-label {
  position: absolute;
  font-size: 11px;
  font-weight: 600;
  color: var(--text-secondary);
  white-space: nowrap;
  pointer-events: none;
}
.baseline-bar {
  position: absolute;
  height: 4px;
  border-radius: 2px;
  background: var(--baseline);
  border: 1px solid var(--baseline-border);
  pointer-events: none;
  z-index: 1;
}
.baseline-milestone {
  position: absolute;
  width: 9px;
  height: 9px;
  transform: translate(-50%, 0) rotate(45deg);
  border-radius: 2px;
  background: transparent;
  border: 1.5px solid var(--baseline-border);
  pointer-events: none;
  z-index: 1;
}
.bar-constraint {
  position: absolute;
  top: -6px;
  right: 4px;
  width: 14px;
  height: 14px;
  border-radius: 999px;
  background: var(--surface-low);
  border: 1px solid var(--secondary);
  color: var(--secondary);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;
  z-index: 5;
}
.bar-constraint.violated {
  border-color: var(--warning);
  background: var(--warning-soft);
  color: var(--warning);
}
.marker-line {
  position: absolute;
  top: 0;
  bottom: 0;
  width: 0;
  border-left: 1.5px solid var(--secondary);
  opacity: 0.72;
  pointer-events: none;
  z-index: 2;
}
.marker-tag {
  position: absolute;
  top: 4px;
  left: 4px;
  font-size: 9.5px;
  font-weight: 600;
  line-height: 1;
  color: var(--bg);
  background: var(--secondary);
  padding: 2px 5px;
  border-radius: 4px;
  white-space: nowrap;
}
.bar.segmented {
  background: transparent;
  border-style: dashed;
  border-color: rgba(128, 131, 255, 0.42);
}
.bar.segmented .bar-progress { display: none; }
.bar-segment {
  position: absolute;
  top: -1px;
  bottom: -1px;
  border-radius: 5px;
  background: rgba(96, 99, 238, 0.36);
  border: 1px solid rgba(128, 131, 255, 0.72);
  pointer-events: none;
}
.bar.critical .bar-segment {
  background: rgba(251, 113, 133, 0.3);
  border-color: var(--critical);
}
.deadline-marker {
  position: absolute;
  width: 0;
  border-left: 1.5px dashed var(--secondary);
  pointer-events: none;
  z-index: 4;
}
.deadline-marker::before {
  content: "";
  position: absolute;
  top: -3px;
  left: -4.5px;
  width: 7px;
  height: 7px;
  transform: rotate(45deg);
  background: var(--bg);
  border: 1.5px solid var(--secondary);
}
.deadline-marker.missed {
  border-left-color: var(--warning);
}
.deadline-marker.missed::before {
  border-color: var(--warning);
  background: var(--warning);
}

/* Right Inspector */
.inspector {
  border-left: 1px solid var(--border);
  background: var(--surface-lowest);
  display: flex;
  flex-direction: column;
  min-height: 0;
}
.inspector-body {
  flex: 1;
  overflow-y: auto;
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.insp-head { display: flex; flex-direction: column; gap: 6px; }
.insp-title { font-family: "DM Sans", sans-serif; font-size: 16px; font-weight: 700; color: var(--text); }
.badges { display: flex; flex-wrap: wrap; gap: 5px; }
.badge {
  font-size: 10.5px;
  font-weight: 600;
  padding: 2px 7px;
  border-radius: 999px;
  background: var(--surface);
  border: 1px solid var(--border);
  color: var(--text-secondary);
  text-transform: capitalize;
}
.badge.critical { color: var(--critical); background: var(--critical-soft); border-color: rgba(251, 113, 133, 0.35); }
.badge.slack { color: var(--success); background: var(--success-soft); border-color: rgba(52, 211, 153, 0.35); }
.badge.warning { color: var(--warning); background: var(--warning-soft); border-color: rgba(251, 191, 36, 0.4); }
.badge.constraint { color: var(--secondary); background: var(--secondary-soft); border-color: rgba(76, 215, 246, 0.32); }

.section-card {
  background: var(--surface-low);
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 11px;
  display: flex;
  flex-direction: column;
  gap: 9px;
}
.section-label {
  font-size: 10.5px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--text-muted);
}
.field { display: flex; flex-direction: column; gap: 4px; }
.field label { font-size: 11.5px; color: var(--text-secondary); display: flex; justify-content: space-between; }
.field input[type="text"],
.field input[type="date"],
.field select {
  width: 100%;
  height: 32px;
  border-radius: 7px;
  border: 1px solid var(--border);
  background: var(--surface-lowest);
  color: var(--text);
  padding: 0 9px;
  font-family: inherit;
  font-size: 12.5px;
}
.field input[type="range"] { width: 100%; accent-color: var(--primary-solid); }
.field-row { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }

.cpm-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
.cpm-cell {
  background: var(--surface-lowest);
  border: 1px solid var(--border);
  border-radius: 7px;
  padding: 6px 8px;
}
.cpm-cell span { display: block; font-size: 10px; color: var(--text-muted); }
.cpm-cell strong { display: block; font-size: 11.5px; color: var(--text); margin-top: 2px; }
.cpm-cell strong.var-late { color: var(--critical); }
.cpm-cell strong.var-early { color: var(--success); }
.cpm-cell strong.var-on { color: var(--text-muted); }
.constraint-warn {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 11px;
  color: var(--warning);
  background: var(--warning-soft);
  border: 1px solid rgba(251, 191, 36, 0.35);
  border-radius: 7px;
  padding: 6px 8px;
}

.dep-list { display: flex; flex-direction: column; gap: 5px; }
.dep-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  font-size: 11.5px;
  background: var(--surface-lowest);
  border: 1px solid var(--border);
  border-radius: 6px;
  padding: 5px 8px;
}
.dep-type {
  font-size: 10px;
  font-weight: 600;
  color: var(--secondary);
  background: var(--secondary-soft);
  padding: 1px 5px;
  border-radius: 4px;
}
.dep-del {
  border: none;
  background: transparent;
  color: var(--text-muted);
  cursor: pointer;
  padding: 2px;
  border-radius: 4px;
}
.dep-del:hover { color: var(--critical); background: var(--critical-soft); }
.move-row {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 5px;
}
.move-row .btn {
  height: 28px;
  padding: 0;
  justify-content: center;
  font-size: 11px;
}
.check-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 11.5px;
  color: var(--text-secondary);
  cursor: pointer;
}
.check-row input[type="checkbox"] {
  accent-color: var(--primary-solid);
  width: 15px;
  height: 15px;
  cursor: pointer;
}
.res-list { display: flex; flex-direction: column; gap: 5px; }
.res-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  font-size: 11.5px;
  background: var(--surface-lowest);
  border: 1px solid var(--border);
  border-radius: 6px;
  padding: 5px 8px;
}
.res-item.over {
  border-color: rgba(251, 191, 36, 0.45);
  background: var(--warning-soft);
}
.res-badge {
  font-size: 10px;
  font-weight: 600;
  color: var(--text-secondary);
  background: var(--surface);
  padding: 1px 5px;
  border-radius: 4px;
}
.res-badge.over {
  color: var(--warning);
  background: var(--warning-soft);
}
.dep-add { display: flex; flex-direction: column; gap: 5px; }
.dep-add-row { display: grid; grid-template-columns: 52px 58px 52px 1fr; gap: 5px; }
.dep-add select,
.dep-add input[type="number"] {
  height: 30px;
  border-radius: 6px;
  border: 1px solid var(--border);
  background: var(--surface-lowest);
  color: var(--text);
  font-size: 11.5px;
  padding: 0 5px;
  font-family: inherit;
  min-width: 0;
}
.dep-add .btn { height: 30px; justify-content: center; padding: 0 8px; font-size: 11.5px; }

.btn-danger {
  color: var(--critical);
  background: var(--critical-soft);
  border-color: rgba(251, 113, 133, 0.35);
  justify-content: center;
}
.btn-danger:hover:not(:disabled) { background: rgba(251, 113, 133, 0.25); color: var(--critical); }

/* Dedicated Gantt Toolbar */
.gantt-toolbar {
  flex-shrink: 0;
  min-height: 40px;
  padding: 5px 10px;
  background: var(--surface-low);
  border-bottom: 1px solid var(--border);
  display: flex;
  align-items: center;
  gap: 4px;
  overflow-x: auto;
  overflow-y: visible;
  position: relative;
  z-index: 25;
  scrollbar-width: thin;
}
.tb-group {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  flex-shrink: 0;
}
.tb-div {
  width: 1px;
  height: 18px;
  background: var(--border);
  margin: 0 2px;
  flex-shrink: 0;
}
.tb-btn {
  height: 27px;
  padding: 0 6px;
  font-size: 11px;
  border-radius: 6px;
  gap: 4px;
}
.tb-icon {
  width: 26px;
  padding: 0;
  justify-content: center;
}
.gantt-toolbar .seg {
  height: 27px;
  padding: 2px;
  gap: 1px;
}
.gantt-toolbar .seg button {
  height: 23px;
  padding: 0 6px;
  font-size: 11px;
}
.tb-export-wrap {
  position: relative;
  display: inline-flex;
  flex-shrink: 0;
}
.tb-menu {
  position: fixed;
  min-width: 168px;
  background: var(--surface-low);
  border: 1px solid var(--border-strong);
  border-radius: 9px;
  padding: 5px;
  box-shadow: var(--shadow);
  display: none;
  flex-direction: column;
  gap: 2px;
  z-index: 70;
}
.tb-menu.open { display: flex; }
.tb-menu button {
  width: 100%;
  border: none;
  background: transparent;
  color: var(--text-secondary);
  font-family: inherit;
  font-size: 12px;
  font-weight: 500;
  padding: 7px 9px;
  border-radius: 6px;
  display: flex;
  align-items: center;
  gap: 7px;
  cursor: pointer;
  text-align: left;
}
.tb-menu button:hover {
  background: var(--surface-high);
  color: var(--text);
}
.tb-btn-danger:hover:not(:disabled) {
  color: var(--critical);
  background: var(--critical-soft);
  border-color: rgba(251, 113, 133, 0.35);
}

/* Modal */
.modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.56);
  display: none;
  align-items: center;
  justify-content: center;
  z-index: 60;
  padding: 16px;
}
.modal-backdrop.open { display: flex; }
.modal {
  width: 100%;
  max-width: 420px;
  background: var(--surface-low);
  border: 1px solid var(--border-strong);
  border-radius: 14px;
  padding: 18px;
  box-shadow: var(--shadow);
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.modal h2 { font-family: "DM Sans", sans-serif; font-size: 16px; }
.modal-actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 4px; }

.toast {
  position: fixed;
  bottom: 20px;
  left: 50%;
  transform: translateX(-50%) translateY(10px);
  background: var(--text);
  color: var(--bg);
  font-size: 12.5px;
  font-weight: 600;
  padding: 8px 14px;
  border-radius: 999px;
  opacity: 0;
  pointer-events: none;
  box-shadow: var(--shadow);
  transition: opacity 150ms ease, transform 150ms ease;
  z-index: 80;
}
.toast.show { opacity: 1; transform: translateX(-50%) translateY(0); }

@media (max-width: 1180px) {
  .topbar {
    height: auto;
    min-height: 54px;
    padding: 8px 12px;
    flex-wrap: wrap;
    gap: 6px 8px;
  }
  .topbar .stats {
    order: 3;
    flex: 1 0 100% !important;
    justify-content: flex-start !important;
    padding: 2px 0 0 !important;
    gap: 12px;
    border-top: 1px solid var(--border);
    padding-top: 6px !important;
  }
  .toolbar-group {
    margin-left: auto;
    flex-wrap: wrap;
    max-width: 100%;
    gap: 5px;
  }
  .shell { grid-template-columns: 250px minmax(0, 1fr); }
  .drawer-toggle-insp { display: inline-flex; }
  .inspector {
    position: fixed;
    top: 0;
    right: 0;
    bottom: 0;
    width: min(340px, 92vw);
    z-index: 50;
    box-shadow: var(--shadow);
    transform: translateX(105%);
    visibility: hidden;
    pointer-events: none;
    transition: transform 180ms ease, visibility 180ms ease;
    display: flex;
  }
  .inspector.drawer-open {
    transform: translateX(0);
    visibility: visible;
    pointer-events: auto;
  }
  .inspector .drawer-close { display: inline-flex; }
  .hint { display: none; }
}
@media (max-width: 720px) {
  .shell { grid-template-columns: 1fr; }
  .drawer-toggle-tree { display: inline-flex; }
  .tree-pane {
    position: fixed;
    top: 0;
    left: 0;
    bottom: 0;
    width: min(300px, 88vw);
    z-index: 50;
    box-shadow: var(--shadow);
    transform: translateX(-105%);
    visibility: hidden;
    pointer-events: none;
    transition: transform 180ms ease, visibility 180ms ease;
    display: flex;
  }
  .tree-pane.drawer-open {
    transform: translateX(0);
    visibility: visible;
    pointer-events: auto;
  }
  .tree-pane .drawer-close { display: inline-flex; }
  .status-strip { padding: 6px 10px; gap: 6px; }
  .legend-chip { display: none; }
  .brand { font-size: 14.5px; }
  .btn { height: 30px; font-size: 12px; padding: 0 8px; }
  .icon-btn { width: 30px; padding: 0; }
}
`

const indexHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Zelyro Gantt — @zelyro/gantt v${pkg.version}</title>
  <meta name="description" content="Interactive demo for @zelyro/gantt: framework-agnostic scheduling core, CPM critical path, working calendars, and virtualized layout." />
  <meta name="theme-color" content="#13131b" />
  <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=DM+Mono:wght@400;500&family=DM+Sans:wght@500;600;700&family=Hanken+Grotesk:wght@400;500;600;700&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="/styles.css" />
</head>
<body>
  <header class="topbar">
    <a class="brand" href="/">
      <svg width="26" height="26" viewBox="0 0 32 32" fill="none" aria-hidden="true">${brandMarkInner}</svg>
      <span>zelyro <span class="brand-sep">/</span> gantt</span>
      <span class="ver mono">v${pkg.version}</span>
    </a>

    <div class="stats" id="statsBar" style="flex:1;justify-content:center;padding:0 8px"></div>

    <div class="toolbar-group">
      <button class="btn btn-xs drawer-toggle-tree" id="btnOpenTree" type="button" aria-label="Open task hierarchy">${iconMenu}Tasks</button>
      <button class="btn btn-xs drawer-toggle-insp" id="btnOpenInspector" type="button" aria-label="Open task inspector">${iconSliders}Inspector</button>
      <a class="btn icon-btn" href="https://github.com/zelyro/gantt" target="_blank" rel="noreferrer" aria-label="GitHub repository" title="GitHub" style="height:30px;width:30px">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4"/><path d="M9 18c-4.51 2-5-2-7-2"/></svg>
      </a>
      <button class="btn icon-btn" id="themeToggle" type="button" aria-label="Toggle theme" style="height:30px;width:30px"></button>
    </div>
  </header>

  <nav class="gantt-toolbar zg-toolbar" id="ganttToolbar" aria-label="Gantt toolbar">
    <div class="tb-group zg-toolbar-group" role="group" aria-label="History">
      <button class="btn tb-btn tb-icon zg-toolbar-btn" id="btnUndo" type="button" title="Undo (Ctrl+Z)" aria-label="Undo" disabled>${iconUndo}</button>
      <button class="btn tb-btn tb-icon zg-toolbar-btn" id="btnRedo" type="button" title="Redo (Ctrl+Shift+Z)" aria-label="Redo" disabled>${iconRedo}</button>
    </div>
    <span class="tb-div zg-toolbar-divider" aria-hidden="true"></span>

    <div class="tb-group zg-toolbar-group" role="group" aria-label="Task actions">
      <button class="btn tb-btn zg-toolbar-btn" id="btnAddTask" type="button" title="Add task">${iconPlus}Task</button>
      <button class="btn tb-btn tb-icon tb-btn-danger zg-toolbar-btn" id="btnTbDelete" type="button" title="Delete selected task" aria-label="Delete selected task">${iconTrash}</button>
    </div>
    <span class="tb-div zg-toolbar-divider" aria-hidden="true"></span>

    <div class="tb-group zg-toolbar-group" role="group" aria-label="WBS hierarchy">
      <button class="btn tb-btn tb-icon zg-toolbar-btn" id="btnTbUp" type="button" title="Move up (Alt+Up)" aria-label="Move up">${iconArrowUp}</button>
      <button class="btn tb-btn tb-icon zg-toolbar-btn" id="btnTbDown" type="button" title="Move down (Alt+Down)" aria-label="Move down">${iconArrowDown}</button>
      <button class="btn tb-btn tb-icon zg-toolbar-btn" id="btnTbOutdent" type="button" title="Outdent (Alt+Left)" aria-label="Outdent">${iconArrowLeft}</button>
      <button class="btn tb-btn tb-icon zg-toolbar-btn" id="btnTbIndent" type="button" title="Indent (Alt+Right)" aria-label="Indent">${iconArrowRight}</button>
      <button class="btn tb-btn tb-icon zg-toolbar-btn" id="btnExpandAll" type="button" title="Expand all phases" aria-label="Expand all">${iconExpandAll}</button>
      <button class="btn tb-btn tb-icon zg-toolbar-btn" id="btnCollapseAll" type="button" title="Collapse all phases" aria-label="Collapse all">${iconCollapseAll}</button>
    </div>
    <span class="tb-div zg-toolbar-divider" aria-hidden="true"></span>

    <div class="tb-group zg-toolbar-group" role="group" aria-label="Timeline zoom">
      <button class="btn tb-btn tb-icon zg-toolbar-btn" id="btnZoomOut" type="button" title="Zoom out" aria-label="Zoom out">${iconMinus}</button>
      <div class="seg zg-toolbar-seg" role="group" aria-label="Zoom level">
        <button type="button" data-zoom="day" class="active">Day</button>
        <button type="button" data-zoom="week">Week</button>
        <button type="button" data-zoom="month">Month</button>
        <button type="button" data-zoom="quarter">Qtr</button>
      </div>
      <button class="btn tb-btn tb-icon zg-toolbar-btn" id="btnZoomIn" type="button" title="Zoom in" aria-label="Zoom in">${iconPlus}</button>
      <button class="btn tb-btn zg-toolbar-btn" id="btnFit" type="button" title="Scroll to project start">Fit</button>
      <button class="btn tb-btn zg-toolbar-btn" id="btnToday" type="button" title="Jump to Status marker">Status</button>
    </div>
    <span class="tb-div zg-toolbar-divider" aria-hidden="true"></span>

    <div class="tb-group zg-toolbar-group" role="group" aria-label="Scheduling">
      <button class="btn btn-primary tb-btn zg-toolbar-btn zg-toolbar-btn--primary" id="btnAutoSchedule" type="button" title="Run CPM auto-scheduling">${iconZap}Auto</button>
      <button class="btn tb-btn btn-toggle active zg-toolbar-btn zg-toolbar-btn--active" id="btnCritical" type="button" aria-pressed="true">Critical</button>
      <button class="btn tb-btn btn-toggle weekend active zg-toolbar-btn zg-toolbar-btn--active" id="btnWeekends" type="button" aria-pressed="true">Mon–Fri</button>
      <button class="btn tb-btn btn-toggle baseline active zg-toolbar-btn zg-toolbar-btn--active" id="btnBaseline" type="button" aria-pressed="true" title="Toggle baseline bar overlay">Baseline</button>
      <button class="btn tb-btn zg-toolbar-btn" id="btnSaveBaseline" type="button" title="Capture current schedule as baseline (undoable)">${iconTarget}Save BL</button>
    </div>
    <span class="tb-div zg-toolbar-divider" aria-hidden="true"></span>

    <div class="tb-group zg-toolbar-group" role="group" aria-label="Filter and data">
      <button class="btn tb-btn zg-toolbar-btn" id="btnTbFilter" type="button" title="Open column filter">${iconFilter}Filter</button>
      <button class="btn tb-btn zg-toolbar-btn" id="btnImport" type="button" title="Import JSON, CSV, or MS Project XML">${iconUpload}Import</button>
      <input id="importFileInput" type="file" accept=".json,.csv,.xml,application/json,text/csv,application/xml" hidden />
      <div class="tb-export-wrap">
        <button class="btn tb-btn zg-toolbar-btn" id="btnExportMenu" type="button" aria-expanded="false" title="Export document">${iconDownload}Export${iconChevDown}</button>
      </div>
      <button class="btn tb-btn tb-icon zg-toolbar-btn" id="btnReset" type="button" title="Reset demo data" aria-label="Reset demo">${iconRepeat}</button>
    </div>
  </nav>

  <div class="tb-menu zg-toolbar-menu" id="exportMenu" role="menu">
    <button class="zg-toolbar-menu-item" type="button" data-export="json" role="menuitem">${iconFileJson}Export JSON</button>
    <button class="zg-toolbar-menu-item" type="button" data-export="csv" role="menuitem">${iconFileCsv}Export CSV</button>
    <button class="zg-toolbar-menu-item" type="button" data-export="xml" role="menuitem">${iconFileXml}Export MS Project XML</button>
  </div>

  <div class="drawer-backdrop" id="drawerBackdrop"></div>

  <main class="shell">
    <aside class="tree-pane" id="treePane">
      <div class="pane-head">
        <span>Task Hierarchy (WBS)</span>
        <span style="display:flex;align-items:center;gap:4px">
          <button class="col-filter-btn" id="btnColFilter" type="button" title="Column filter (contains, does not contain, ...)" aria-label="Column filter" aria-expanded="false">${iconFilter}</button>
          <span class="mono" id="treeCount" style="margin:0 2px">0</span>
          <button class="btn icon-btn drawer-close" id="btnCloseTree" type="button" aria-label="Close tasks" style="width:24px;height:24px">${iconX}</button>
        </span>
      </div>
      <form class="col-filter-popover zg-filter-popover" id="colFilterPopover" autocomplete="off">
        <div class="cf-head-row">
          <span style="font-weight:600;color:var(--text-secondary)">Filter rules</span>
          <select id="cfCombinator" style="width:74px;height:24px" aria-label="Rule combinator">
            <option value="and">AND</option>
            <option value="or">OR</option>
          </select>
        </div>
        <div class="cf-rules" id="cfRulesHost"></div>
        <div class="col-filter-checks">
          <button class="btn btn-xs" id="cfAddRule" type="button">+ Add rule</button>
          <label><input id="cfKeepParents" type="checkbox" checked /> Keep parents</label>
        </div>
        <div class="col-filter-actions">
          <button class="btn btn-xs" id="cfClear" type="button">Clear</button>
          <button class="btn btn-xs btn-primary" type="submit">Apply</button>
        </div>
      </form>
      <div class="active-filter-bar" id="activeFilterBar">
        <span id="activeFilterText" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap"></span>
        <button id="btnClearFilterChip" type="button" aria-label="Clear column filter">${iconX}</button>
      </div>
      <div class="tree-body" id="treeBody"></div>
    </aside>

    <section class="timeline-pane" aria-label="Gantt timeline">
      <div class="timeline-header" id="timelineHeader">
        <div class="timeline-header-inner" id="timelineHeaderInner"></div>
      </div>
      <div class="timeline-scroll" id="timelineScroll">
        <div class="timeline-canvas" id="timelineCanvas"></div>
      </div>
    </section>

    <aside class="inspector" id="inspectorPane" aria-label="Task inspector">
      <div class="pane-head">
        <span>Inspector</span>
        <span style="display:flex;align-items:center;gap:6px">
          <span class="mono" id="inspRev">rev 0</span>
          <button class="btn icon-btn drawer-close" id="btnCloseInspector" type="button" aria-label="Close inspector" style="width:24px;height:24px">${iconX}</button>
        </span>
      </div>
      <div class="inspector-body" id="inspectorBody"></div>
    </aside>
  </main>

  <div class="modal-backdrop" id="taskModal" role="dialog" aria-modal="true" aria-labelledby="modalTitle">
    <form class="modal" id="taskForm">
      <h2 id="modalTitle">Add Task</h2>
      <div class="field">
        <label for="newName">Name</label>
        <input id="newName" type="text" required placeholder="e.g. Security audit" />
      </div>
      <div class="field-row">
        <div class="field">
          <label for="newKind">Kind</label>
          <select id="newKind">
            <option value="task">Task</option>
            <option value="summary">Summary</option>
            <option value="milestone">Milestone</option>
          </select>
        </div>
        <div class="field">
          <label for="newParent">Parent</label>
          <select id="newParent"></select>
        </div>
      </div>
      <div class="field-row">
        <div class="field">
          <label for="newStart">Start date</label>
          <input id="newStart" type="date" required />
        </div>
        <div class="field">
          <label for="newEnd">End date</label>
          <input id="newEnd" type="date" required />
        </div>
      </div>
      <div class="modal-actions">
        <button class="btn" id="btnCancelModal" type="button">Cancel</button>
        <button class="btn btn-primary" type="submit">Create Task</button>
      </div>
    </form>
  </div>

  <div class="toast" id="toast" role="status" aria-live="polite"></div>
  <script type="module" src="/app.js"></script>
</body>
</html>
`

const appJs = `import {
  createGanttStore,
  createTimelineScale,
  createWorkingCalendar,
  generateHeaderTiers,
  scheduleDocument,
  summarizeSchedule,
  computeResourceLoad,
  computeWbsCodes,
  filterTasks,
  layoutGantt,
  datedTaskRange,
  distanceInPixels,
  captureBaseline,
} from './gantt.mjs'
import {
  createGanttController,
  getRowAriaProps,
  getBarAriaProps,
} from './controller.mjs'
import {
  getOperatorsForType,
  operatorNeedsValue,
  operatorNeedsSecondValue,
  hasActiveFilter,
  filterTree,
  formatFilterSummary,
} from './filter.mjs'
import {
  GANTT_CLASSES,
  cx,
  getRowClassName,
  getBarClassName,
  getDependencyClassName,
  getDeadlineClassName,
  getConstraintClassName,
  getFilterButtonClassName,
} from './classes.mjs'
import {
  getToolbarState,
  executeToolbarAction,
} from './toolbar.mjs'
import {
  exportToCsv,
  parseCsvTasks,
  exportToMspXml,
  parseMspXml,
  migrateDocument,
} from './interop.mjs'

const DAY = 86_400_000
const ROW_H = 40
const d = (iso) => Date.parse(iso + 'T00:00:00Z')
const toIso = (epoch) => (Number.isFinite(epoch) ? new Date(epoch).toISOString().slice(0, 10) : '')
const fmtShort = (epoch) =>
  Number.isFinite(epoch)
    ? new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date(epoch))
    : '—'
const fmtVar = (ms) => {
  if (!Number.isFinite(ms)) return '—'
  const days = Math.round(ms / DAY)
  return (days > 0 ? '+' : '') + days + 'd'
}
const varClass = (ms) => {
  if (!Number.isFinite(ms)) return 'var-on'
  const days = Math.round(ms / DAY)
  return days > 0 ? 'var-late' : days < 0 ? 'var-early' : 'var-on'
}
const fmtLag = (dep) => {
  if (!dep.lag) return ''
  const sign = dep.lag > 0 ? '+' : ''
  return dep.lagUnit === 'workingDays' ? sign + dep.lag + 'wd' : sign + Math.round(dep.lag / DAY) + 'd'
}
const esc = (s) =>
  String(s).replace(/[&<>'"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[ch]))

const SUN_SVG = '${iconSun}'
const MOON_SVG = '${iconMoon}'
const CHEV_DOWN = '${iconChevDown}'
const CHEV_RIGHT = '${iconChevRight}'
const ICON_X = '${iconX}'
const ICON_TRASH = '${iconTrash}'
const ICON_PIN = '${iconPin}'
const ICON_ALERT = '${iconAlert}'
const ICON_UP = '${iconArrowUp}'
const ICON_DOWN = '${iconArrowDown}'
const ICON_LEFT = '${iconArrowLeft}'
const ICON_RIGHT = '${iconArrowRight}'
const ICON_USERS = '${iconUsers}'

const createDemoDocument = () => ({
  schemaVersion: 1,
  project: { id: 'zelyro-v2', name: 'Zelyro Platform v2 Launch' },
  resources: [
    { id: 'alice', name: 'Alice (Core)', maxUnits: 1 },
    { id: 'bob', name: 'Bob (UI)', maxUnits: 1 },
    { id: 'carol', name: 'Carol (QA/Ops)', maxUnits: 1 },
  ],
  tasks: [
    { id: 'phase-1', kind: 'summary', name: 'Discovery & Spec' },
    { id: 'spec', kind: 'task', name: 'Architecture Spec', parentId: 'phase-1', start: d('2025-01-06'), end: d('2025-01-10'), baselineStart: d('2025-01-06'), baselineEnd: d('2025-01-10'), progress: 1 },
    { id: 'ux', kind: 'task', name: 'UI/UX Wireframes', parentId: 'phase-1', start: d('2025-01-08'), end: d('2025-01-14'), baselineStart: d('2025-01-08'), baselineEnd: d('2025-01-14'), progress: 0.9 },
    { id: 'signoff', kind: 'milestone', name: 'Spec Sign-off', parentId: 'phase-1', start: d('2025-01-14'), end: d('2025-01-14'), baselineStart: d('2025-01-14'), baselineEnd: d('2025-01-14'), constraintType: 'FNLT', constraintDate: d('2025-01-14'), deadline: d('2025-01-14') },

    { id: 'phase-2', kind: 'summary', name: 'Core Engineering' },
    { id: 'core-api', kind: 'task', name: 'Scheduling Engine', parentId: 'phase-2', start: d('2025-01-14'), end: d('2025-01-21'), baselineStart: d('2025-01-14'), baselineEnd: d('2025-01-20'), progress: 0.65 },
    {
      id: 'ui-grid',
      kind: 'task',
      name: 'Timeline Renderer',
      parentId: 'phase-2',
      start: d('2025-01-15'),
      end: d('2025-01-22'),
      baselineStart: d('2025-01-14'),
      baselineEnd: d('2025-01-20'),
      segments: [
        { start: d('2025-01-15'), end: d('2025-01-17'), label: 'Grid' },
        { start: d('2025-01-19'), end: d('2025-01-22'), label: 'SVG Links' },
      ],
      progress: 0.4,
    },
    { id: 'docs', kind: 'task', name: 'API Docs & Guides', parentId: 'phase-2', start: d('2025-01-15'), end: d('2025-01-17'), baselineStart: d('2025-01-16'), baselineEnd: d('2025-01-19'), constraintType: 'ALAP', progress: 0.25 },
    { id: 'qa', kind: 'task', name: 'Integration Tests', parentId: 'phase-2', start: d('2025-01-21'), end: d('2025-01-25'), baselineStart: d('2025-01-20'), baselineEnd: d('2025-01-24'), deadline: d('2025-01-24'), progress: 0.1 },

    { id: 'phase-3', kind: 'summary', name: 'Launch & Rollout' },
    { id: 'beta', kind: 'task', name: 'Beta Preview Deploy', parentId: 'phase-3', start: d('2025-01-25'), end: d('2025-01-29'), baselineStart: d('2025-01-24'), baselineEnd: d('2025-01-28'), constraintType: 'SNET', constraintDate: d('2025-01-24'), progress: 0 },
    { id: 'launch', kind: 'milestone', name: 'Public Release', parentId: 'phase-3', start: d('2025-01-29'), end: d('2025-01-29'), baselineStart: d('2025-01-28'), baselineEnd: d('2025-01-28'), constraintType: 'MSO', constraintDate: d('2025-01-29'), deadline: d('2025-01-29') },
  ],
  dependencies: [
    { id: 'dep-spec-ux', predecessorId: 'spec', successorId: 'ux', type: 'SS', lag: 2, lagUnit: 'workingDays' },
    { id: 'dep-ux-sign', predecessorId: 'ux', successorId: 'signoff', type: 'FS' },
    { id: 'dep-sign-core', predecessorId: 'signoff', successorId: 'core-api', type: 'FS' },
    { id: 'dep-core-ui', predecessorId: 'core-api', successorId: 'ui-grid', type: 'SS', lag: 1, lagUnit: 'workingDays' },
    { id: 'dep-core-qa', predecessorId: 'core-api', successorId: 'qa', type: 'FS', lag: -1, lagUnit: 'workingDays' },
    { id: 'dep-ui-qa', predecessorId: 'ui-grid', successorId: 'qa', type: 'FF' },
    { id: 'dep-qa-beta', predecessorId: 'qa', successorId: 'beta', type: 'FS' },
    { id: 'dep-docs-beta', predecessorId: 'docs', successorId: 'beta', type: 'FS' },
    { id: 'dep-beta-launch', predecessorId: 'beta', successorId: 'launch', type: 'FS' },
  ],
  assignments: [
    { id: 'as-spec', taskId: 'spec', resourceId: 'alice', units: 1 },
    { id: 'as-ux', taskId: 'ux', resourceId: 'bob', units: 1 },
    { id: 'as-core', taskId: 'core-api', resourceId: 'alice', units: 0.75 },
    { id: 'as-ui', taskId: 'ui-grid', resourceId: 'alice', units: 0.5 },
    { id: 'as-ui-bob', taskId: 'ui-grid', resourceId: 'bob', units: 0.75 },
    { id: 'as-docs', taskId: 'docs', resourceId: 'bob', units: 0.25 },
    { id: 'as-qa', taskId: 'qa', resourceId: 'carol', units: 1 },
    { id: 'as-beta', taskId: 'beta', resourceId: 'carol', units: 0.75 },
  ],
})

const $ = (id) => document.getElementById(id)
const ZOOM_CONFIG = {
  day: { unit: 'day', pixelsPerStep: 44 },
  week: { unit: 'week', pixelsPerStep: 112 },
  month: { unit: 'month', pixelsPerStep: 180 },
  quarter: { unit: 'quarter', pixelsPerStep: 280 },
}

let store = createGanttStore(createDemoDocument())
let zoom = 'day'
let showCritical = true
let showBaseline = true
let skipWeekends = true
let filterAst = {
  combinator: 'and',
  rules: [{ field: 'name', type: 'text', operator: 'contains', value: '', valueTo: '', caseSensitive: false }],
}
let filterKeepParents = true
let draftFilterAst = structuredClone(filterAst)
let selectedTaskId = 'core-api'
let expanded = new Set(['phase-1', 'phase-2', 'phase-3'])
let dragPreviewState = null

const calendar = () => (skipWeekends ? createWorkingCalendar({ workingDays: [1, 2, 3, 4, 5], timeZone: 'UTC' }) : undefined)
const getScale = () => createTimelineScale({ ...ZOOM_CONFIG[zoom], timeZone: 'UTC', locale: 'en-US' })
let controller = null
let linkGhost = null

function createControllerForStore() {
  return createGanttController(store, {
    getScale,
    getCalendar: calendar,
    getExpanded: () => expanded,
    initialSelectedTaskId: selectedTaskId,
    onToggleExpand: (id, open) => {
      if (open) expanded.add(id)
      else expanded.delete(id)
      renderAll()
    },
    onCommit: (res, gesture, command) => {
      syncUndoButtons()
      if (!res?.accepted) {
        showToast(res?.diagnostics?.[0]?.message || 'Action rejected')
        return
      }
      if (gesture?.mode === 'link') showToast('Created dependency link')
      else if (gesture?.mode === 'move') showToast('Moved task')
      else if (gesture?.mode === 'resize-start' || gesture?.mode === 'resize-end') showToast('Resized task')
      else if (command?.type === 'task.move') showToast('Reordered WBS')
    },
  })
}
controller = createControllerForStore()

function showToast(msg) {
  const el = $('toast')
  el.textContent = msg
  el.classList.add('show')
  clearTimeout(showToast._t)
  showToast._t = setTimeout(() => el.classList.remove('show'), 1800)
}

function applyTheme(next) {
  document.documentElement.setAttribute('data-theme', next)
  localStorage.setItem('zelyro-gantt-theme', next)
  $('themeToggle').innerHTML = next === 'light' ? MOON_SVG : SUN_SVG
}

function syncUndoButtons() {
  $('btnUndo').disabled = !store.canUndo()
  $('btnRedo').disabled = !store.canRedo()
}

function commitCommand(command, toastMsg) {
  const res = store.dispatch(command)
  if (!res.accepted) {
    showToast(res.diagnostics[0]?.message || 'Command rejected')
    return false
  }
  syncUndoButtons()
  if (toastMsg) showToast(toastMsg)
  return true
}

const FILTER_COLUMNS = [
  { field: 'name', label: 'Name', type: 'text' },
  { field: 'wbs', label: 'WBS', type: 'text' },
  { field: 'kind', label: 'Kind', type: 'enum' },
  { field: 'constraint', label: 'Constraint', type: 'enum' },
  { field: 'resource', label: 'Resource', type: 'text' },
  { field: 'progress', label: 'Progress %', type: 'number' },
  { field: 'deadline', label: 'Deadline', type: 'date' },
]

const FILTER_FIELD_LABELS = Object.fromEntries(FILTER_COLUMNS.map((c) => [c.field, c.label]))
const getColumnType = (field) => FILTER_COLUMNS.find((c) => c.field === field)?.type ?? 'text'

function getTaskFieldValue(task, field, doc, wbsCodes) {
  switch (field) {
    case 'wbs':
      return wbsCodes[task.id] ?? ''
    case 'kind':
      return task.kind ?? ''
    case 'constraint':
      return task.constraintType ?? ''
    case 'progress':
      return Math.round((task.progress ?? 0) * 100)
    case 'deadline':
      return Number.isFinite(task.deadline) ? toIso(task.deadline) : ''
    case 'resource': {
      const ids = (doc.assignments || []).filter((a) => a.taskId === task.id).map((a) => a.resourceId)
      return ids.map((id) => (doc.resources || []).find((r) => r.id === id)?.name ?? id).join(', ')
    }
    case 'name':
    default:
      return task.name ?? ''
  }
}

const DEMO_ZOOM_LEVELS = ['day', 'week', 'month', 'quarter']

function syncToolbar() {
  const tbState = getToolbarState(store, {
    selectedTaskId,
    zoom,
    zoomLevels: DEMO_ZOOM_LEVELS,
    showCritical,
    skipWeekends,
    showBaseline,
    filterActive: hasActiveFilter(filterAst),
  })
  const map = {
    btnUndo: 'undo',
    btnRedo: 'redo',
    btnTbDelete: 'delete-task',
    btnTbUp: 'move-up',
    btnTbDown: 'move-down',
    btnTbOutdent: 'outdent',
    btnTbIndent: 'indent',
    btnExpandAll: 'expand-all',
    btnCollapseAll: 'collapse-all',
    btnZoomOut: 'zoom-out',
    btnZoomIn: 'zoom-in',
  }
  for (const [elId, key] of Object.entries(map)) {
    const el = $(elId)
    if (el) el.disabled = Boolean(tbState.disabled[key])
  }
  $('btnTbFilter').classList.toggle('zg-toolbar-btn--active', tbState.active.filter)
  $('btnTbFilter').classList.toggle('active', tbState.active.filter)
  document.querySelectorAll('[data-zoom]').forEach((b) => b.classList.toggle('active', b.dataset.zoom === zoom))
}

function renderAll() {
  const state = dragPreviewState ?? store.getSnapshot()
  const doc = state.document
  const scale = getScale()
  const cal = calendar()
  const analysis = scheduleDocument(doc, cal ? { calendar: cal } : {})
  const summary = summarizeSchedule(doc, analysis)
  const resourceLoad = computeResourceLoad(doc, cal ? { calendar: cal } : {})
  const wbsCodes = computeWbsCodes(doc.tasks)
  const rawRange = datedTaskRange(doc)
  const padDays = zoom === 'day' ? 3 : zoom === 'week' ? 7 : zoom === 'quarter' ? 45 : 15
  const range = { start: rawRange.start - padDays * DAY, end: rawRange.end + padDays * DAY }
  const totalPx = Math.max(840, distanceInPixels(range.start, range.end, scale))

  const activeFilter = hasActiveFilter(filterAst)
  const visibleTasks = activeFilter
    ? filterTree(doc.tasks, filterAst, {
        keepParents: filterKeepParents,
        getField: (t, field) => getTaskFieldValue(t, field, doc, wbsCodes),
      })
    : doc.tasks
  const btnFilter = $('btnColFilter')
  btnFilter.className = cx('col-filter-btn', activeFilter && 'active', getFilterButtonClassName(activeFilter))
  const filterBar = $('activeFilterBar')
  filterBar.classList.toggle('show', activeFilter)
  if (activeFilter) {
    $('activeFilterText').textContent = formatFilterSummary(filterAst, FILTER_FIELD_LABELS)
  }
  const layoutDoc = visibleTasks === doc.tasks ? doc : { ...doc, tasks: visibleTasks }

  const layout = layoutGantt(layoutDoc, {
    scale,
    range,
    rowHeight: ROW_H,
    overscanRows: 50,
    expanded,
    viewport: { top: 0, left: 0, width: totalPx, height: Math.max(600, visibleTasks.length * ROW_H) },
    criticalTaskIds: showCritical ? analysis.criticalPath : [],
    criticalDependencyIds: showCritical ? analysis.criticalDependencyIds : [],
    markers: [{ id: 'status-date', time: d('2025-01-16'), label: 'Status', kind: 'today' }],
  })

  const taskById = new Map(doc.tasks.map((t) => [t.id, t]))
  const barById = new Map(layout.bars.map((b) => [b.taskId, b]))

  // Status strip
  const totalDays = Math.max(0, Math.round((analysis.projectEnd - analysis.projectStart) / DAY))
  const warnCount = analysis.diagnostics.filter((diag) => diag.severity === 'warning').length
  const overCount = Object.values(resourceLoad.resources).filter((r) => r.overallocatedDays > 0).length
  $('statsBar').innerHTML =
    '<span class="stat">Tasks: <strong>' + summary.totalTasks + '</strong></span>' +
    '<span class="stat">Progress: <strong>' + Math.round(summary.overallProgress * 100) + '%</strong></span>' +
    '<span class="stat">Critical: <strong class="crit-num">' + summary.criticalCount + '</strong></span>' +
    (summary.deadlineMissedCount ? '<span class="stat">Late DL: <strong class="warn-num">' + summary.deadlineMissedCount + '</strong></span>' : '') +
    (overCount ? '<span class="stat">Overalloc: <strong class="warn-num">' + overCount + '</strong></span>' : '') +
    (warnCount ? '<span class="stat">Warnings: <strong class="warn-num">' + warnCount + '</strong></span>' : '') +
    '<span class="stat">Span: <strong>' + totalDays + 'd</strong> (' + fmtShort(analysis.projectStart) + ' – ' + fmtShort(analysis.projectEnd) + ')</span>'
  $('treeCount').textContent = String(layout.rows.length)
  $('inspRev').textContent = 'rev ' + state.revision

  // Tree body
  const treeHtml = layout.rows
    .map((row) => {
      const task = taskById.get(row.taskId)
      const isSummary = task.kind === 'summary'
      const m = analysis.metrics[task.id]
      const isCrit = showCritical && m?.isCritical
      const bar = barById.get(task.id)
      const hasConstraint = task.constraintType && task.constraintType !== 'ASAP'
      const durDays = task.kind === 'milestone' ? '0d' : Math.round(((task.end ?? m?.earlyFinish ?? 0) - (task.start ?? m?.earlyStart ?? 0)) / DAY) + 'd'
      const padLeft = 10 + row.depth * 14
      const toggle = isSummary
        ? '<button class="chevron-btn" type="button" data-toggle="' + esc(task.id) + '" aria-label="Toggle ' + esc(task.name) + '">' + (expanded.has(task.id) ? CHEV_DOWN : CHEV_RIGHT) + '</button>'
        : '<span class="chevron-spacer"></span>'
      const dotClass = cx('kind-dot', task.kind, isCrit && 'critical', GANTT_CLASSES.dot, isCrit && GANTT_CLASSES.dotCritical)
      const wbs = wbsCodes[task.id] || ''
      const constraintPill = hasConstraint
        ? '<span class="' + cx('constraint-pill mono', m?.constraintViolated && 'violated', getConstraintClassName(m?.constraintViolated)) + '" title="' + esc(task.constraintType + (task.constraintDate ? ' ' + fmtShort(task.constraintDate) : '') + (m?.constraintViolated ? ' (conflict)' : '')) + '">' + esc(task.constraintType) + '</span>'
        : ''
      const meta = task.kind === 'milestone' ? '◆' : durDays + ' · ' + Math.round((bar?.progress ?? task.progress ?? 0) * 100) + '%'
      const rowCls = cx('tree-row', isSummary && 'summary', selectedTaskId === task.id && 'selected', getRowClassName(task, { isSelected: selectedTaskId === task.id, isCritical: isCrit }))
      return (
        '<div class="' + rowCls + '" data-select="' + esc(task.id) + '" style="padding-left:' + padLeft + 'px">' +
          toggle +
          '<span class="' + dotClass + '"></span>' +
          '<span class="wbs-code mono ' + GANTT_CLASSES.cellWbs + '">' + esc(wbs) + '</span>' +
          '<span class="row-name ' + GANTT_CLASSES.cellName + '" title="' + esc(task.name) + '">' + esc(task.name) + '</span>' +
          constraintPill +
          '<span class="row-meta mono ' + GANTT_CLASSES.cellMeta + '">' + meta + '</span>' +
        '</div>'
      )
    })
    .join('')
  $('treeBody').innerHTML = treeHtml

  // Timeline Header (powered by generateHeaderTiers)
  const headerInner = $('timelineHeaderInner')
  headerInner.style.width = totalPx + 'px'
  const fmtWeekDay = new Intl.DateTimeFormat('en-US', { weekday: 'narrow', timeZone: 'UTC' })
  const tiers = generateHeaderTiers(range.start, range.end, scale, range.start)
  const topHtml = tiers.top
    .map((cell) => '<div class="tick-month" style="left:' + cell.x + 'px;width:' + cell.width + 'px">' + esc(cell.label) + '</div>')
    .join('')
  const bottomHtml = tiers.bottom
    .map((cell) => {
      if (zoom === 'day') {
        const dt = new Date(cell.time)
        const dow = dt.getUTCDay()
        const isWknd = skipWeekends && (dow === 0 || dow === 6)
        return (
          '<div class="tick-day mono' + (isWknd ? ' weekend' : '') + '" style="left:' + cell.x + 'px;width:' + cell.width + 'px">' +
            '<span class="wd">' + fmtWeekDay.format(dt) + '</span>' +
            '<span class="dn">' + dt.getUTCDate() + '</span>' +
          '</div>'
        )
      }
      return '<div class="tick-label mono" style="left:' + cell.x + 'px;width:' + cell.width + 'px">' + esc(cell.label) + '</div>'
    })
    .join('')
  headerInner.innerHTML =
    '<div class="header-tier-top">' + topHtml + '</div>' +
    '<div class="header-tier-bottom">' + bottomHtml + '</div>'

  // Timeline Canvas
  const canvas = $('timelineCanvas')
  canvas.style.width = totalPx + 'px'
  canvas.style.height = Math.max(layout.totalHeight + 80, 420) + 'px'

  let bgHtml = ''
  if (skipWeekends && zoom === 'day') {
    for (let t = scale.startOf(range.start); t <= range.end; t = scale.add(t, 1)) {
      const dow = new Date(t).getUTCDay()
      if (dow === 0 || dow === 6) {
        const x = distanceInPixels(range.start, t, scale)
        bgHtml += '<div class="weekend-band" style="left:' + x + 'px;width:' + scale.pixelsPerStep + 'px"></div>'
      }
    }
  }
  for (const tick of layout.ticks) {
    bgHtml += '<div class="grid-line-v" style="left:' + tick.x + 'px"></div>'
  }
  for (const row of layout.rows) {
    bgHtml += '<div class="row-band' + (selectedTaskId === row.taskId ? ' selected' : '') + '" style="top:' + row.top + 'px"></div>'
  }
  for (const mk of layout.markers || []) {
    bgHtml +=
      '<div class="marker-line" style="left:' + mk.x + 'px">' +
        (mk.label ? '<span class="marker-tag mono">' + esc(mk.label) + '</span>' : '') +
      '</div>'
  }

  // Dependency SVG overlay
  const depById = new Map(doc.dependencies.map((dep) => [dep.id, dep]))
  const depPathsHtml = layout.dependencyPaths
    .map((p) => {
      const dep = depById.get(p.dependencyId)
      const lagLabel = dep ? fmtLag(dep) : ''
      const tip = p.type + (lagLabel ? ' ' + lagLabel + (dep?.lagUnit === 'workingDays' ? ' (working days)' : ' (elapsed)') : '')
      const cls = cx('dep-path', p.isCritical && 'critical', getDependencyClassName(p))
      const marker = p.isCritical ? 'url(#arrow-crit)' : 'url(#arrow-norm)'
      return '<path class="' + cls + '" d="' + p.d + '" marker-end="' + marker + '"><title>' + esc(tip) + '</title></path>'
    })
    .join('')
  const svgGhost = linkGhost
    ? '<line class="link-ghost' + (linkGhost.valid ? '' : ' invalid') + '" x1="' + linkGhost.x1 + '" y1="' + linkGhost.y1 + '" x2="' + linkGhost.x2 + '" y2="' + linkGhost.y2 + '" />'
    : ''
  const svgHtml =
    '<svg class="dep-svg" width="' + totalPx + '" height="' + layout.totalHeight + '" viewBox="0 0 ' + totalPx + ' ' + Math.max(1, layout.totalHeight) + '">' +
    '<defs>' +
      '<marker id="arrow-norm" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 1L7 4L0 7Z" fill="var(--text-muted)"/></marker>' +
      '<marker id="arrow-crit" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 1L7 4L0 7Z" fill="var(--critical)"/></marker>' +
    '</defs>' +
    depPathsHtml +
    svgGhost +
    '</svg>'

  // Bars + Baselines
  const barsHtml = layout.bars
    .map((bar) => {
      const task = taskById.get(bar.taskId)
      const m = analysis.metrics[bar.taskId]
      const isCrit = Boolean(bar.isCritical)
      const isSel = selectedTaskId === bar.taskId
      const hasConstraint = task.constraintType && task.constraintType !== 'ASAP'
      const isViolated = Boolean(m?.constraintViolated)
      const cTooltip = hasConstraint ? ' · ' + task.constraintType + ' ' + fmtShort(task.constraintDate) + (isViolated ? ' (conflict!)' : '') : ''
      const baselineHtml =
        showBaseline && bar.baseline
          ? bar.kind === 'milestone'
            ? '<div class="baseline-milestone ' + GANTT_CLASSES.baselineMilestone + '" style="left:' + bar.baseline.x + 'px;top:' + (bar.y + 18) + 'px" title="Baseline: ' + fmtShort(task.baselineStart) + '"></div>'
            : '<div class="baseline-bar ' + GANTT_CLASSES.baseline + '" style="left:' + bar.baseline.x + 'px;top:' + (bar.y + bar.height + 2) + 'px;width:' + Math.max(6, bar.baseline.width) + 'px" title="Baseline"></div>'
          : ''
      const deadlineHtml = Number.isFinite(bar.deadlineX)
        ? '<div class="' + cx('deadline-marker', m?.deadlineMissed && 'missed', getDeadlineClassName(m?.deadlineMissed)) + '" style="left:' + bar.deadlineX + 'px;top:' + (bar.y - 2) + 'px;height:' + (bar.height + 6) + 'px" title="Deadline: ' + fmtShort(task.deadline) + (m?.deadlineMissed ? ' (missed!)' : '') + '"></div>'
        : ''
      if (bar.kind === 'milestone') {
        const msCls = cx('milestone-bar', isCrit && 'critical', isSel && 'selected', isViolated && 'violated', getBarClassName(bar, { isSelected: isSel, isCritical: isCrit, isViolated }))
        return (
          baselineHtml +
          deadlineHtml +
          '<div class="' + msCls + '" data-bar="' + esc(bar.taskId) + '" data-mode="move" style="left:' + bar.x + 'px;top:' + (bar.y + 4) + 'px" title="' + esc(task.name) + ' (' + fmtShort(task.start) + ')' + esc(cTooltip) + '"></div>' +
          '<span class="milestone-label ' + GANTT_CLASSES.milestoneLabel + '" style="left:' + (bar.x + 14) + 'px;top:' + (bar.y + 4) + 'px">' + esc(task.name) + (hasConstraint ? ' <span class="' + cx('constraint-pill mono', isViolated && 'violated', getConstraintClassName(isViolated)) + '">' + esc(task.constraintType) + '</span>' : '') + '</span>'
        )
      }
      const hasSegs = Array.isArray(bar.segments) && bar.segments.length > 0
      const cls = cx('bar', bar.kind, hasSegs && 'segmented', isCrit && 'critical', isSel && 'selected', getBarClassName(bar, { isSelected: isSel, isCritical: isCrit, isViolated }))
      const pct = Math.round((bar.progress ?? 0) * 100)
      const labelHtml =
        (zoom === 'month' || zoom === 'quarter') && bar.width < 60
          ? ''
          : '<span class="' + (bar.width < 120 ? 'bar-label outside' : 'bar-label') + '">' + esc(task.name) + '</span>'
      const segsHtml = hasSegs
        ? bar.segments.map((seg) => '<div class="bar-segment" style="left:' + (seg.x - bar.x) + 'px;width:' + Math.max(4, seg.width) + 'px" title="' + esc(seg.label ?? '') + '"></div>').join('')
        : ''
      const pinHtml = hasConstraint
        ? '<span class="bar-constraint' + (isViolated ? ' violated' : '') + '" title="' + esc(task.constraintType + ' ' + fmtShort(task.constraintDate) + (isViolated ? ' (conflict)' : '')) + '">' + (isViolated ? ICON_ALERT : ICON_PIN) + '</span>'
        : ''
      const handleLeft = bar.kind === 'task' ? '<div class="resize-handle left" data-bar="' + esc(bar.taskId) + '" data-mode="resize-start" title="Drag left edge to resize start"></div>' : ''
      const handleRight = bar.kind === 'task' ? '<div class="resize-handle" data-bar="' + esc(bar.taskId) + '" data-mode="resize-end" title="Drag right edge to resize end"></div>' : ''
      const linkDot = bar.kind === 'task' ? '<div class="link-handle" data-bar="' + esc(bar.taskId) + '" data-mode="link" title="Drag to link successor task"></div>' : ''
      const barAria = getBarAriaProps(task, { isSelected: isSel, isCritical: isCrit, startLabel: fmtShort(task.start), endLabel: fmtShort(task.end) })
      return (
        baselineHtml +
        deadlineHtml +
        '<div class="' + cls + '" data-bar="' + esc(bar.taskId) + '" data-mode="move" role="' + esc(barAria.role) + '" aria-label="' + esc(barAria['aria-label']) + '" aria-valuetext="' + esc(barAria['aria-valuetext']) + '" style="left:' + bar.x + 'px;top:' + bar.y + 'px;width:' + Math.max(8, bar.width) + 'px;height:' + bar.height + 'px" title="' + esc(task.name) + ' · ' + pct + '%' + esc(cTooltip) + '">' +
          segsHtml +
          '<div class="bar-progress" style="width:' + pct + '%"></div>' +
          labelHtml +
          pinHtml +
          handleLeft +
          handleRight +
          linkDot +
        '</div>'
      )
    })
    .join('')

  canvas.innerHTML = bgHtml + svgHtml + barsHtml

  // Bind tree clicks
  $('treeBody').querySelectorAll('[data-toggle]').forEach((btn) => {
    btn.onclick = (e) => {
      e.stopPropagation()
      const id = btn.dataset.toggle
      if (expanded.has(id)) expanded.delete(id)
      else expanded.add(id)
      renderAll()
    }
  })
  $('treeBody').querySelectorAll('[data-select]').forEach((row) => {
    row.onclick = () => {
      selectedTaskId = row.dataset.select
      renderAll()
    }
  })

  // Bind drag, left/right resize, and drag-to-link via headless createGanttController
  canvas.querySelectorAll('[data-bar]').forEach((el) => {
    el.addEventListener('pointerdown', (e) => {
      const taskId = el.dataset.bar
      const mode = el.dataset.mode
      selectedTaskId = taskId
      controller.selectTask(taskId)
      const started = controller.startGesture({ mode, taskId, clientX: e.clientX, clientY: e.clientY, linkType: 'FS' })
      if (!started) {
        renderAll()
        return
      }
      e.preventDefault()
      e.stopPropagation()

      const srcBar = barById.get(taskId)
      const canvasRect = canvas.getBoundingClientRect()

      const onMove = (ev) => {
        if (mode === 'link') {
          const hit = document.elementFromPoint(ev.clientX, ev.clientY)?.closest?.('[data-bar]')
          const targetTaskId = hit ? hit.dataset.bar : null
          const ctrlState = controller.updateGesture({ clientX: ev.clientX, clientY: ev.clientY, targetTaskId })
          if (srcBar) {
            linkGhost = {
              x1: srcBar.x + srcBar.width,
              y1: srcBar.y + srcBar.height / 2,
              x2: ev.clientX - canvasRect.left,
              y2: ev.clientY - canvasRect.top,
              valid: !targetTaskId || ctrlState.previewAccepted,
            }
          }
          renderAll()
          return
        }
        const ctrlState = controller.updateGesture({ clientX: ev.clientX, clientY: ev.clientY })
        dragPreviewState = ctrlState.previewAccepted ? ctrlState.previewState : null
        renderAll()
      }

      const onUp = () => {
        window.removeEventListener('pointermove', onMove)
        window.removeEventListener('pointerup', onUp)
        dragPreviewState = null
        linkGhost = null
        const prevCtrl = controller.getState()
        const res = controller.commitGesture()
        if (mode === 'link' && prevCtrl.activeGesture?.targetTaskId && !prevCtrl.previewAccepted) {
          showToast(prevCtrl.previewDiagnostics[0]?.message || 'Cannot link these tasks')
        }
        if (res?.accepted) syncUndoButtons()
        renderAll()
      }

      window.addEventListener('pointermove', onMove)
      window.addEventListener('pointerup', onUp)
    })
  })

  renderInspector(doc, analysis, resourceLoad, wbsCodes)
  syncToolbar()
}

function renderInspector(doc, analysis, resourceLoad, wbsCodes) {
  const host = $('inspectorBody')
  const task = doc.tasks.find((t) => t.id === selectedTaskId) ?? doc.tasks[0]
  if (!task) {
    host.innerHTML = '<div style="color:var(--text-muted);font-size:13px">Select a task to inspect details and CPM metrics.</div>'
    return
  }
  selectedTaskId = task.id
  const m = analysis.metrics[task.id]
  const slackDays = m ? Math.round(m.totalFloat / DAY) : 0
  const freeDays = m ? Math.round(m.freeFloat / DAY) : 0
  const relatedDeps = doc.dependencies.filter((d) => d.predecessorId === task.id || d.successorId === task.id)
  const otherTasks = doc.tasks.filter((t) => t.id !== task.id)
  const taskAssignments = (doc.assignments || []).filter((a) => a.taskId === task.id)
  const siblings = doc.tasks.filter((t) => (t.parentId ?? null) === (task.parentId ?? null))
  const sibIdx = siblings.findIndex((t) => t.id === task.id)
  const canMoveUp = sibIdx > 0
  const canMoveDown = sibIdx >= 0 && sibIdx < siblings.length - 1
  const prevSiblingSummary = sibIdx > 0 && siblings[sibIdx - 1].kind === 'summary' ? siblings[sibIdx - 1] : null
  const canOutdent = Boolean(task.parentId)

  const depsHtml = relatedDeps.length
    ? relatedDeps
        .map((dep) => {
          const isOut = dep.predecessorId === task.id
          const peerId = isOut ? dep.successorId : dep.predecessorId
          const peer = doc.tasks.find((t) => t.id === peerId)
          const arrow = isOut ? '→ ' : '← '
          return (
            '<div class="dep-item">' +
              '<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + arrow + esc(peer?.name ?? peerId) + '</span>' +
              '<span style="display:flex;align-items:center;gap:4px">' +
                '<span class="dep-type mono" title="' + esc(dep.lagUnit === 'workingDays' ? 'Working-day lag/lead' : 'Elapsed lag/lead') + '">' + dep.type + fmtLag(dep) + '</span>' +
                '<button class="dep-del" type="button" data-del-dep="' + esc(dep.id) + '" aria-label="Delete dependency">' + ICON_X + '</button>' +
              '</span>' +
            '</div>'
          )
        })
        .join('')
    : '<div style="font-size:11.5px;color:var(--text-muted)">No dependencies</div>'

  const resHtml = taskAssignments.length
    ? taskAssignments
        .map((a) => {
          const res = (doc.resources || []).find((r) => r.id === a.resourceId)
          const loadInfo = resourceLoad.resources[a.resourceId]
          const isOver = Boolean(loadInfo && loadInfo.overallocatedDays > 0)
          return (
            '<div class="res-item' + (isOver ? ' over' : '') + '">' +
              '<span style="display:flex;align-items:center;gap:5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + ICON_USERS + esc(res?.name ?? a.resourceId) + '</span>' +
              '<span class="res-badge mono' + (isOver ? ' over' : '') + '">' + Math.round(a.units * 100) + '%' + (isOver ? ' · peak ' + Math.round(loadInfo.peakUnits * 100) + '%' : '') + '</span>' +
            '</div>'
          )
        })
        .join('')
    : '<div style="font-size:11.5px;color:var(--text-muted)">No resources assigned</div>'

  const cType = task.constraintType ?? 'ASAP'
  const needsDate = !['ASAP', 'ALAP'].includes(cType)
  const hasConstraint = cType !== 'ASAP'
  const hasVariance = m && (Number.isFinite(m.startVariance) || Number.isFinite(m.endVariance))
  const wbs = wbsCodes[task.id] || ''

  host.innerHTML =
    '<div class="insp-head">' +
      '<div class="insp-title"><span class="mono" style="color:var(--text-muted);font-size:12px;margin-right:6px">' + esc(wbs) + '</span>' + esc(task.name) + '</div>' +
      '<div class="badges">' +
        '<span class="badge">' + esc(task.kind) + '</span>' +
        (m?.isCritical ? '<span class="badge critical">Critical Path</span>' : '<span class="badge slack">Slack ' + slackDays + 'd</span>') +
        (hasConstraint ? '<span class="badge constraint mono">' + esc(cType) + '</span>' : '') +
        (task.manuallyScheduled ? '<span class="badge">Manual</span>' : '') +
        (m?.deadlineMissed ? '<span class="badge warning">Deadline Missed</span>' : '') +
        (m?.constraintViolated ? '<span class="badge warning">Conflict</span>' : '') +
      '</div>' +
    '</div>' +

    '<div class="section-card">' +
      '<div class="section-label">WBS Order</div>' +
      '<div class="move-row">' +
        '<button class="btn" id="btnMoveUp" type="button" title="Move up among siblings"' + (canMoveUp ? '' : ' disabled') + '>' + ICON_UP + '</button>' +
        '<button class="btn" id="btnMoveDown" type="button" title="Move down among siblings"' + (canMoveDown ? '' : ' disabled') + '>' + ICON_DOWN + '</button>' +
        '<button class="btn" id="btnOutdent" type="button" title="Outdent to parent level"' + (canOutdent ? '' : ' disabled') + '>' + ICON_LEFT + '</button>' +
        '<button class="btn" id="btnIndent" type="button" title="Indent under previous summary"' + (prevSiblingSummary ? '' : ' disabled') + '>' + ICON_RIGHT + '</button>' +
      '</div>' +
    '</div>' +

    '<div class="section-card">' +
      '<div class="section-label">Properties</div>' +
      '<div class="field"><label for="inspName">Name</label><input id="inspName" type="text" value="' + esc(task.name) + '" /></div>' +
      (task.kind !== 'summary'
        ? '<div class="field-row">' +
            '<div class="field"><label for="inspStart">Start</label><input id="inspStart" type="date" value="' + toIso(task.start) + '" /></div>' +
            '<div class="field"><label for="inspEnd">End</label><input id="inspEnd" type="date" value="' + toIso(task.end) + '"' + (task.kind === 'milestone' ? ' disabled' : '') + ' /></div>' +
          '</div>' +
          '<div class="field"><label for="inspDeadline">Deadline (soft target)</label><input id="inspDeadline" type="date" value="' + toIso(task.deadline) + '" /></div>' +
          '<label class="check-row" for="inspManual"><span>Manually scheduled</span><input id="inspManual" type="checkbox"' + (task.manuallyScheduled ? ' checked' : '') + ' /></label>' +
          (task.kind === 'task'
            ? '<div class="field"><label for="inspProgress"><span>Progress</span><span class="mono" id="inspPctVal">' + Math.round((task.progress ?? 0) * 100) + '%</span></label><input id="inspProgress" type="range" min="0" max="100" step="5" value="' + Math.round((task.progress ?? 0) * 100) + '" /></div>'
            : '')
        : '<div style="font-size:11.5px;color:var(--text-muted)">Summary dates and progress roll up from child tasks.</div>') +
    '</div>' +

    (task.kind !== 'summary'
      ? '<div class="section-card">' +
          '<div class="section-label">Scheduling Constraint</div>' +
          '<div class="field-row">' +
            '<div class="field"><label for="inspConstraintType">Type</label>' +
              '<select id="inspConstraintType">' +
                ['ASAP', 'ALAP', 'SNET', 'SNLT', 'FNET', 'FNLT', 'MSO', 'MFO'].map((t) => '<option value="' + t + '"' + (cType === t ? ' selected' : '') + '>' + t + '</option>').join('') +
              '</select>' +
            '</div>' +
            '<div class="field"><label for="inspConstraintDate">Date</label>' +
              '<input id="inspConstraintDate" type="date" value="' + (needsDate ? toIso(task.constraintDate) : '') + '"' + (needsDate ? '' : ' disabled') + ' />' +
            '</div>' +
          '</div>' +
          (m?.constraintViolated
            ? '<div class="constraint-warn">' + ICON_ALERT + '<span>Constraint conflicts with dependencies or duration.</span></div>'
            : '') +
          (m?.deadlineMissed
            ? '<div class="constraint-warn">' + ICON_ALERT + '<span>Deadline missed by ' + fmtVar(m.deadlineVariance) + '.</span></div>'
            : '') +
        '</div>'
      : '') +

    (m
      ? '<div class="section-card">' +
          '<div class="section-label">CPM &amp; Baseline Metrics</div>' +
          '<div class="cpm-grid">' +
            '<div class="cpm-cell"><span>Early Start</span><strong class="mono">' + fmtShort(m.earlyStart) + '</strong></div>' +
            '<div class="cpm-cell"><span>Early Finish</span><strong class="mono">' + fmtShort(m.earlyFinish) + '</strong></div>' +
            '<div class="cpm-cell"><span>Late Start</span><strong class="mono">' + fmtShort(m.lateStart) + '</strong></div>' +
            '<div class="cpm-cell"><span>Late Finish</span><strong class="mono">' + fmtShort(m.lateFinish) + '</strong></div>' +
            '<div class="cpm-cell"><span>Total Float</span><strong class="mono">' + slackDays + 'd</strong></div>' +
            '<div class="cpm-cell"><span>Free Float</span><strong class="mono">' + freeDays + 'd</strong></div>' +
            (hasVariance
              ? '<div class="cpm-cell"><span>Start Var</span><strong class="mono ' + varClass(m.startVariance) + '">' + fmtVar(m.startVariance) + '</strong></div>' +
                '<div class="cpm-cell"><span>End Var</span><strong class="mono ' + varClass(m.endVariance) + '">' + fmtVar(m.endVariance) + '</strong></div>'
              : '') +
          '</div>' +
        '</div>'
      : '') +

    '<div class="section-card">' +
      '<div class="section-label">Resources</div>' +
      '<div class="res-list">' + resHtml + '</div>' +
    '</div>' +

    '<div class="section-card">' +
      '<div class="section-label">Dependencies</div>' +
      '<div class="dep-list">' + depsHtml + '</div>' +
      (otherTasks.length
        ? '<div class="dep-add">' +
            '<select id="depPred">' + otherTasks.map((t) => '<option value="' + esc(t.id) + '">' + esc(t.name) + '</option>').join('') + '</select>' +
            '<div class="dep-add-row">' +
              '<select id="depType" aria-label="Dependency type"><option value="FS">FS</option><option value="SS">SS</option><option value="FF">FF</option><option value="SF">SF</option></select>' +
              '<input id="depLag" type="number" min="-30" max="60" step="1" value="0" aria-label="Lag or negative lead" title="Positive = lag, negative = lead" />' +
              '<select id="depLagUnit" aria-label="Lag unit" title="Lag unit"><option value="workingDays">wd</option><option value="ms">d</option></select>' +
              '<button class="btn" id="btnAddDep" type="button">Add</button>' +
            '</div>' +
          '</div>'
        : '') +
    '</div>' +

    '<button class="btn btn-danger" id="btnDeleteTask" type="button">' + ICON_TRASH + (task.kind === 'summary' ? 'Delete Phase & Children' : 'Delete Task') + '</button>'

  $('btnMoveUp').onclick = () => {
    if (!canMoveUp) return
    commitCommand({ type: 'task.move', taskId: task.id, beforeTaskId: siblings[sibIdx - 1].id }, 'Moved up')
    renderAll()
  }
  $('btnMoveDown').onclick = () => {
    if (!canMoveDown) return
    commitCommand({ type: 'task.move', taskId: task.id, afterTaskId: siblings[sibIdx + 1].id }, 'Moved down')
    renderAll()
  }
  $('btnOutdent').onclick = () => {
    if (!canOutdent) return
    const parent = doc.tasks.find((t) => t.id === task.parentId)
    const nextParent = parent?.parentId ?? null
    commitCommand({ type: 'task.move', taskId: task.id, parentId: nextParent, afterTaskId: task.parentId }, 'Outdented task')
    renderAll()
  }
  $('btnIndent').onclick = () => {
    if (!prevSiblingSummary) return
    expanded.add(prevSiblingSummary.id)
    commitCommand({ type: 'task.move', taskId: task.id, parentId: prevSiblingSummary.id }, 'Indented under ' + prevSiblingSummary.name)
    renderAll()
  }
  const dlEl = $('inspDeadline')
  if (dlEl) {
    dlEl.onchange = () => {
      const next = dlEl.value ? d(dlEl.value) : undefined
      commitCommand({ type: 'task.update', taskId: task.id, patch: { deadline: next } }, next ? 'Updated deadline' : 'Cleared deadline')
      renderAll()
    }
  }
  const manualEl = $('inspManual')
  if (manualEl) {
    manualEl.onchange = () => {
      commitCommand({ type: 'task.update', taskId: task.id, patch: { manuallyScheduled: manualEl.checked } }, manualEl.checked ? 'Pinned as manual' : 'Auto-scheduled')
      renderAll()
    }
  }

  $('inspName').onchange = (e) => {
    commitCommand({ type: 'task.update', taskId: task.id, patch: { name: e.target.value.trim() || task.name } }, 'Renamed task')
    renderAll()
  }
  const startEl = $('inspStart')
  const endEl = $('inspEnd')
  if (startEl) {
    startEl.onchange = () => {
      const s = d(startEl.value)
      if (!Number.isFinite(s)) return
      const patch = task.kind === 'milestone' ? { start: s, end: s } : { start: s, end: Math.max(s, task.end ?? s) }
      commitCommand({ type: 'task.update', taskId: task.id, patch }, 'Updated start date')
      renderAll()
    }
  }
  if (endEl && task.kind !== 'milestone') {
    endEl.onchange = () => {
      const eVal = d(endEl.value)
      if (!Number.isFinite(eVal)) return
      commitCommand({ type: 'task.update', taskId: task.id, patch: { end: eVal } }, 'Updated end date')
      renderAll()
    }
  }
  const progEl = $('inspProgress')
  if (progEl) {
    progEl.oninput = () => { $('inspPctVal').textContent = progEl.value + '%' }
    progEl.onchange = () => {
      commitCommand({ type: 'task.update', taskId: task.id, patch: { progress: Number(progEl.value) / 100 } }, 'Updated progress')
      renderAll()
    }
  }
  const cTypeEl = $('inspConstraintType')
  const cDateEl = $('inspConstraintDate')
  if (cTypeEl) {
    cTypeEl.onchange = () => {
      const nextType = cTypeEl.value
      if (nextType === 'ASAP' || nextType === 'ALAP') {
        commitCommand({ type: 'task.update', taskId: task.id, patch: { constraintType: nextType, constraintDate: undefined } }, 'Set ' + nextType)
      } else {
        const defaultDate = Number.isFinite(task.constraintDate)
          ? task.constraintDate
          : nextType === 'FNLT' || nextType === 'MFO' || nextType === 'FNET'
            ? (task.end ?? task.start)
            : task.start
        commitCommand({ type: 'task.update', taskId: task.id, patch: { constraintType: nextType, constraintDate: defaultDate } }, 'Set ' + nextType + ' constraint')
      }
      renderAll()
    }
  }
  if (cDateEl) {
    cDateEl.onchange = () => {
      const dt = d(cDateEl.value)
      if (!Number.isFinite(dt)) return
      commitCommand({ type: 'task.update', taskId: task.id, patch: { constraintType: cTypeEl.value, constraintDate: dt } }, 'Updated constraint date')
      renderAll()
    }
  }
  host.querySelectorAll('[data-del-dep]').forEach((btn) => {
    btn.onclick = () => {
      commitCommand({ type: 'dependency.delete', dependencyId: btn.dataset.delDep }, 'Removed dependency')
      renderAll()
    }
  })
  const addDepBtn = $('btnAddDep')
  if (addDepBtn) {
    addDepBtn.onclick = () => {
      const predId = $('depPred').value
      const type = $('depType').value
      const lagRaw = Math.round(Number($('depLag').value) || 0)
      const lagUnit = $('depLagUnit').value
      const id = 'dep-' + predId + '-' + task.id + '-' + Date.now().toString(36)
      const dependency = { id, predecessorId: predId, successorId: task.id, type }
      if (lagRaw !== 0) {
        dependency.lagUnit = lagUnit
        dependency.lag = lagUnit === 'workingDays' ? lagRaw : lagRaw * DAY
      }
      const sign = lagRaw > 0 ? '+' : ''
      const label = type + (lagRaw !== 0 ? sign + lagRaw + (lagUnit === 'workingDays' ? 'wd' : 'd') : '')
      commitCommand({ type: 'dependency.create', dependency }, 'Added ' + label + ' dependency')
      renderAll()
    }
  }
  $('btnDeleteTask').onclick = () => {
    commitCommand({ type: 'task.delete', taskId: task.id, cascade: task.kind === 'summary' }, 'Deleted ' + task.name)
    selectedTaskId = store.getSnapshot().document.tasks[0]?.id ?? null
    renderAll()
  }
}

// Multi-rule typed AST Column Filter Popover (powered by @zelyro/gantt/filter)
const filterPop = $('colFilterPopover')
const rulesHost = $('cfRulesHost')
const closeFilterPopover = () => {
  filterPop.classList.remove('open')
  $('btnColFilter').setAttribute('aria-expanded', 'false')
}
function renderFilterRulesDraft() {
  $('cfCombinator').value = draftFilterAst.combinator
  $('cfKeepParents').checked = filterKeepParents
  rulesHost.innerHTML = draftFilterAst.rules
    .map((rule, idx) => {
      const ops = getOperatorsForType(rule.type)
      const needsVal = operatorNeedsValue(rule.operator)
      const needsVal2 = operatorNeedsSecondValue(rule.operator)
      const inputType = rule.type === 'number' ? 'number' : rule.type === 'date' ? 'date' : 'text'
      return (
        '<div class="cf-rule ' + GANTT_CLASSES.filterRule + '" data-rule-idx="' + idx + '">' +
          '<div class="cf-rule-top">' +
            '<select data-cf="field">' +
              FILTER_COLUMNS.map((col) => '<option value="' + col.field + '"' + (rule.field === col.field ? ' selected' : '') + '>' + esc(col.label) + '</option>').join('') +
            '</select>' +
            '<select data-cf="operator">' +
              ops.map((op) => '<option value="' + op.value + '"' + (rule.operator === op.value ? ' selected' : '') + '>' + esc(op.label) + '</option>').join('') +
            '</select>' +
            '<button class="cf-remove-btn" type="button" data-cf-del="' + idx + '" aria-label="Remove rule"' + (draftFilterAst.rules.length <= 1 ? ' disabled style="opacity:0.3"' : '') + '>' + ICON_X + '</button>' +
          '</div>' +
          '<div class="cf-rule-vals">' +
            '<input data-cf="value" type="' + inputType + '" value="' + esc(rule.value ?? '') + '" placeholder="' + (needsVal ? 'Value...' : '—') + '"' + (needsVal ? '' : ' disabled') + ' />' +
            (needsVal2 ? '<input data-cf="valueTo" type="' + inputType + '" value="' + esc(rule.valueTo ?? '') + '" placeholder="To..." />' : '') +
          '</div>' +
        '</div>'
      )
    })
    .join('')

  rulesHost.querySelectorAll('[data-rule-idx]').forEach((card) => {
    const idx = Number(card.dataset.ruleIdx)
    const rule = draftFilterAst.rules[idx]
    card.querySelector('[data-cf="field"]').onchange = (e) => {
      const nextField = e.target.value
      const nextType = getColumnType(nextField)
      const nextOps = getOperatorsForType(nextType)
      draftFilterAst.rules[idx] = {
        field: nextField,
        type: nextType,
        operator: nextOps[0].value,
        value: '',
        valueTo: '',
        caseSensitive: false,
      }
      renderFilterRulesDraft()
    }
    card.querySelector('[data-cf="operator"]').onchange = (e) => {
      rule.operator = e.target.value
      renderFilterRulesDraft()
    }
    const v1 = card.querySelector('[data-cf="value"]')
    if (v1) v1.oninput = (e) => { rule.value = e.target.value }
    const v2 = card.querySelector('[data-cf="valueTo"]')
    if (v2) v2.oninput = (e) => { rule.valueTo = e.target.value }
  })
  rulesHost.querySelectorAll('[data-cf-del]').forEach((btn) => {
    btn.onclick = () => {
      if (draftFilterAst.rules.length <= 1) return
      draftFilterAst.rules.splice(Number(btn.dataset.cfDel), 1)
      renderFilterRulesDraft()
    }
  })
}
const clearColFilter = () => {
  filterAst = {
    combinator: 'and',
    rules: [{ field: 'name', type: 'text', operator: 'contains', value: '', valueTo: '', caseSensitive: false }],
  }
  filterKeepParents = true
  draftFilterAst = structuredClone(filterAst)
  closeFilterPopover()
  renderAll()
}
$('cfCombinator').onchange = (e) => { draftFilterAst.combinator = e.target.value }
$('cfAddRule').onclick = () => {
  draftFilterAst.rules.push({ field: 'progress', type: 'number', operator: 'gte', value: '', valueTo: '', caseSensitive: false })
  renderFilterRulesDraft()
}
$('btnColFilter').onclick = (e) => {
  e.stopPropagation()
  const willOpen = !filterPop.classList.contains('open')
  if (willOpen) {
    draftFilterAst = structuredClone(filterAst)
    renderFilterRulesDraft()
    filterPop.classList.add('open')
    $('btnColFilter').setAttribute('aria-expanded', 'true')
  } else {
    closeFilterPopover()
  }
}
filterPop.onsubmit = (e) => {
  e.preventDefault()
  filterAst = structuredClone(draftFilterAst)
  filterKeepParents = $('cfKeepParents').checked
  closeFilterPopover()
  renderAll()
}
$('cfClear').onclick = clearColFilter
$('btnClearFilterChip').onclick = clearColFilter
document.addEventListener('click', (e) => {
  if (filterPop.classList.contains('open') && !filterPop.contains(e.target) && e.target !== $('btnColFilter') && !$('btnColFilter').contains(e.target)) {
    closeFilterPopover()
  }
})

// Synchronized scrolling
$('timelineScroll').addEventListener('scroll', () => {
  $('timelineHeader').scrollLeft = $('timelineScroll').scrollLeft
  $('treeBody').scrollTop = $('timelineScroll').scrollTop
})
$('treeBody').addEventListener('scroll', () => {
  $('timelineScroll').scrollTop = $('treeBody').scrollTop
})

// Toolbar actions
document.querySelectorAll('[data-zoom]').forEach((btn) => {
  btn.onclick = () => {
    zoom = btn.dataset.zoom
    document.querySelectorAll('[data-zoom]').forEach((b) => b.classList.toggle('active', b === btn))
    renderAll()
  }
})

$('btnCritical').onclick = () => {
  showCritical = !showCritical
  $('btnCritical').classList.toggle('active', showCritical)
  $('btnCritical').setAttribute('aria-pressed', String(showCritical))
  renderAll()
}

$('btnWeekends').onclick = () => {
  skipWeekends = !skipWeekends
  $('btnWeekends').classList.toggle('active', skipWeekends)
  $('btnWeekends').setAttribute('aria-pressed', String(skipWeekends))
  renderAll()
}

$('btnBaseline').onclick = () => {
  showBaseline = !showBaseline
  $('btnBaseline').classList.toggle('active', showBaseline)
  $('btnBaseline').setAttribute('aria-pressed', String(showBaseline))
  renderAll()
}

$('btnSaveBaseline').onclick = () => {
  const res = executeToolbarAction('baseline-capture', { store, captureBaseline })
  if (!res.accepted) return
  syncUndoButtons()
  showToast('Captured baseline for ' + res.changed + ' task(s)')
  if (!showBaseline) $('btnBaseline').click()
  else renderAll()
}

const runTbAction = (actionId, okMsg) => {
  const res = executeToolbarAction(actionId, {
    store,
    selectedTaskId,
    calendar: calendar(),
    zoomLevels: DEMO_ZOOM_LEVELS,
    currentZoom: zoom,
    scheduleDocument,
    captureBaseline,
    onExpandParent: (pid) => expanded.add(pid),
  })
  if (res.expanded) {
    expanded = res.expanded
    renderAll()
    return
  }
  if (res.zoom) {
    zoom = res.zoom
    renderAll()
    return
  }
  syncUndoButtons()
  if (res.accepted) {
    if (actionId === 'delete-task') {
      selectedTaskId = store.getSnapshot().document.tasks[0]?.id ?? null
    }
    if (okMsg) showToast(okMsg)
    renderAll()
  }
}

$('btnTbDelete').onclick = () => runTbAction('delete-task', 'Deleted task')
$('btnTbUp').onclick = () => runTbAction('move-up', 'Moved up')
$('btnTbDown').onclick = () => runTbAction('move-down', 'Moved down')
$('btnTbOutdent').onclick = () => runTbAction('outdent', 'Outdented task')
$('btnTbIndent').onclick = () => runTbAction('indent', 'Indented task')
$('btnExpandAll').onclick = () => runTbAction('expand-all')
$('btnCollapseAll').onclick = () => runTbAction('collapse-all')
$('btnZoomIn').onclick = () => runTbAction('zoom-in')
$('btnZoomOut').onclick = () => runTbAction('zoom-out')
$('btnFit').onclick = () => {
  $('timelineScroll').scrollTo({ left: 0, behavior: 'smooth' })
  showToast('Fit to project start')
}
$('btnToday').onclick = () => {
  const doc = store.getSnapshot().document
  const scale = getScale()
  const rawRange = datedTaskRange(doc)
  const padDays = zoom === 'day' ? 3 : zoom === 'week' ? 7 : zoom === 'quarter' ? 45 : 15
  const start = rawRange.start - padDays * DAY
  const x = distanceInPixels(start, d('2025-01-16'), scale)
  $('timelineScroll').scrollTo({ left: Math.max(0, x - 200), behavior: 'smooth' })
}
$('btnTbFilter').onclick = (e) => {
  e.stopPropagation()
  if (window.innerWidth <= 720) {
    $('treePane').classList.add('drawer-open')
    $('drawerBackdrop').classList.add('open')
  }
  $('btnColFilter').click()
}

// Import (JSON / CSV / MS Project XML via @zelyro/gantt/interop)
$('btnImport').onclick = () => $('importFileInput').click()
$('importFileInput').onchange = async (e) => {
  const file = e.target.files?.[0]
  e.target.value = ''
  if (!file) return
  try {
    const text = await file.text()
    let nextDoc
    if (file.name.endsWith('.csv')) nextDoc = parseCsvTasks(text, { projectName: file.name })
    else if (file.name.endsWith('.xml')) nextDoc = parseMspXml(text, { projectName: file.name })
    else nextDoc = migrateDocument(JSON.parse(text))
    store = createGanttStore(nextDoc)
    expanded = new Set(nextDoc.tasks.filter((t) => t.kind === 'summary').map((t) => t.id))
    selectedTaskId = nextDoc.tasks[0]?.id ?? null
    controller = createControllerForStore()
    syncUndoButtons()
    showToast('Imported ' + nextDoc.tasks.length + ' task(s) from ' + file.name)
    renderAll()
  } catch (err) {
    showToast('Import failed: ' + (err?.message || 'Invalid file'))
  }
}

// Export dropdown menu (JSON / CSV / MS Project XML)
const exportMenu = $('exportMenu')
const closeExportMenu = () => {
  exportMenu.classList.remove('open')
  $('btnExportMenu').setAttribute('aria-expanded', 'false')
}
$('btnExportMenu').onclick = (e) => {
  e.stopPropagation()
  const willOpen = !exportMenu.classList.contains('open')
  if (willOpen) {
    const rect = $('btnExportMenu').getBoundingClientRect()
    exportMenu.style.top = (rect.bottom + 4) + 'px'
    exportMenu.style.left = Math.max(8, Math.min(window.innerWidth - 180, rect.right - 168)) + 'px'
    exportMenu.classList.add('open')
    $('btnExportMenu').setAttribute('aria-expanded', 'true')
  } else {
    closeExportMenu()
  }
}
exportMenu.querySelectorAll('[data-export]').forEach((btn) => {
  btn.onclick = () => {
    const fmt = btn.dataset.export
    const doc = store.getSnapshot().document
    let content = ''
    let mime = 'application/json'
    let ext = 'json'
    if (fmt === 'csv') {
      content = exportToCsv(doc)
      mime = 'text/csv'
      ext = 'csv'
    } else if (fmt === 'xml') {
      content = exportToMspXml(doc)
      mime = 'application/xml'
      ext = 'xml'
    } else {
      content = JSON.stringify(doc, null, 2)
    }
    const url = URL.createObjectURL(new Blob([content], { type: mime }))
    const a = document.createElement('a')
    a.href = url
    a.download = 'zelyro-gantt-document.' + ext
    a.click()
    URL.revokeObjectURL(url)
    closeExportMenu()
    showToast('Exported ' + ext.toUpperCase())
  }
})
document.addEventListener('click', (e) => {
  if (exportMenu.classList.contains('open') && !exportMenu.contains(e.target) && !$('btnExportMenu').contains(e.target)) {
    closeExportMenu()
  }
})
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && exportMenu.classList.contains('open')) {
    closeExportMenu()
  }
})

$('btnAutoSchedule').onclick = () => {
  const doc = store.getSnapshot().document
  const cal = calendar()
  const res = scheduleDocument(doc, cal ? { calendar: cal } : {})
  const fatal = res.diagnostics.find((diag) => diag.severity === 'error')
  if (fatal) {
    showToast(fatal.message)
    return
  }
  if (!res.changes.length) {
    const warn = res.diagnostics.find((diag) => diag.severity === 'warning')
    showToast(warn ? warn.message : 'Schedule already satisfies all constraints')
    return
  }
  const cmds = res.changes.map((c) => ({
    type: 'task.update',
    taskId: c.taskId,
    patch: { start: c.toStart, end: c.toEnd },
  }))
  const warnCount = res.diagnostics.filter((diag) => diag.severity === 'warning').length
  const note = warnCount ? ' (' + warnCount + ' warning' + (warnCount > 1 ? 's' : '') + ')' : ' (1 undo step)'
  commitCommand({ type: 'batch', commands: cmds }, 'Scheduled ' + res.changes.length + ' task(s)' + note)
  renderAll()
}

$('btnUndo').onclick = () => {
  if (store.undo()) {
    syncUndoButtons()
    showToast('Undid last action')
    renderAll()
  }
}

$('btnRedo').onclick = () => {
  if (store.redo()) {
    syncUndoButtons()
    showToast('Redid action')
    renderAll()
  }
}

$('btnReset').onclick = () => {
  store = createGanttStore(createDemoDocument())
  expanded = new Set(['phase-1', 'phase-2', 'phase-3'])
  selectedTaskId = 'core-api'
  controller = createControllerForStore()
  syncUndoButtons()
  showToast('Demo reset')
  renderAll()
}

$('themeToggle').onclick = () => {
  const current = document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark'
  applyTheme(current === 'light' ? 'dark' : 'light')
}

// Add Task modal
const modal = $('taskModal')
$('btnAddTask').onclick = () => {
  const summaries = store.getSnapshot().document.tasks.filter((t) => t.kind === 'summary')
  $('newParent').innerHTML = '<option value="">(Root)</option>' + summaries.map((s) => '<option value="' + esc(s.id) + '">' + esc(s.name) + '</option>').join('')
  $('newName').value = ''
  $('newKind').value = 'task'
  $('newStart').value = '2025-01-20'
  $('newEnd').value = '2025-01-24'
  modal.classList.add('open')
  $('newName').focus()
}
$('btnCancelModal').onclick = () => modal.classList.remove('open')
modal.addEventListener('click', (e) => { if (e.target === modal) modal.classList.remove('open') })
$('newKind').onchange = () => {
  $('newEnd').disabled = $('newKind').value === 'milestone'
  if ($('newKind').value === 'milestone') $('newEnd').value = $('newStart').value
}
$('taskForm').onsubmit = (e) => {
  e.preventDefault()
  const name = $('newName').value.trim()
  const kind = $('newKind').value
  const parentId = $('newParent').value || undefined
  const id = 'task-' + Date.now().toString(36)
  const task = { id, kind, name, ...(parentId ? { parentId } : {}) }
  if (kind !== 'summary') {
    task.start = d($('newStart').value)
    task.end = kind === 'milestone' ? task.start : d($('newEnd').value)
    task.progress = 0
  }
  if (commitCommand({ type: 'task.create', task }, 'Created ' + name)) {
    if (kind === 'summary') expanded.add(id)
    selectedTaskId = id
    modal.classList.remove('open')
    renderAll()
  }
}

// Responsive drawers
function closeDrawers() {
  $('treePane').classList.remove('drawer-open')
  $('inspectorPane').classList.remove('drawer-open')
  $('drawerBackdrop').classList.remove('open')
}
$('btnOpenTree').onclick = () => {
  closeDrawers()
  $('treePane').classList.add('drawer-open')
  $('drawerBackdrop').classList.add('open')
}
$('btnCloseTree').onclick = closeDrawers
$('btnOpenInspector').onclick = () => {
  closeDrawers()
  $('inspectorPane').classList.add('drawer-open')
  $('drawerBackdrop').classList.add('open')
}
$('btnCloseInspector').onclick = closeDrawers
$('drawerBackdrop').onclick = closeDrawers

// Keyboard shortcuts (via headless controller)
window.addEventListener('keydown', (e) => {
  const inInput = ['INPUT', 'SELECT', 'TEXTAREA'].includes(document.activeElement?.tagName)
  if (e.key === 'Escape') {
    if (filterPop.classList.contains('open')) {
      closeFilterPopover()
      return
    }
    const ctrlRes = controller.handleKeyDown({ key: 'Escape' })
    if (ctrlRes.handled) {
      dragPreviewState = null
      linkGhost = null
      renderAll()
      return
    }
    modal.classList.remove('open')
    closeDrawers()
    return
  }
  if (inInput) return
  controller.focusTask(selectedTaskId)
  const res = controller.handleKeyDown({
    key: e.key,
    ctrlKey: e.ctrlKey,
    metaKey: e.metaKey,
    shiftKey: e.shiftKey,
    altKey: e.altKey,
  })
  if (res.handled) {
    e.preventDefault()
    if (res.taskId) selectedTaskId = res.taskId
    syncUndoButtons()
    renderAll()
  }
})

// Boot
applyTheme(localStorage.getItem('zelyro-gantt-theme') || 'dark')
syncUndoButtons()
renderAll()
`

const headers = `/*
  X-Content-Type-Options: nosniff
  X-Frame-Options: SAMEORIGIN
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=()

/*.svg
  Cache-Control: public, max-age=86400, stale-while-revalidate=604800

/*.css
  Cache-Control: public, max-age=3600, must-revalidate

/*.js
  Cache-Control: public, max-age=3600, must-revalidate

/*.mjs
  Cache-Control: public, max-age=3600, must-revalidate
`

const redirects = `/*  /index.html  200\n`

await fs.mkdir(demoDir, { recursive: true })
const builtCore = await fs.readFile(distMjs, 'utf8')
const builtCtrlRaw = await fs.readFile(distCtrlMjs, 'utf8')
const builtCtrl = builtCtrlRaw.replace("'./index.mjs'", "'./gantt.mjs'")
const builtFilter = await fs.readFile(distFilterMjs, 'utf8')
const builtClasses = await fs.readFile(distClassesMjs, 'utf8')
const builtToolbar = await fs.readFile(distToolbarMjs, 'utf8')
const builtInterop = await fs.readFile(distInteropMjs, 'utf8')
await Promise.all([
  fs.writeFile(path.resolve(demoDir, 'gantt.mjs'), builtCore, 'utf8'),
  fs.writeFile(path.resolve(demoDir, 'controller.mjs'), builtCtrl, 'utf8'),
  fs.writeFile(path.resolve(demoDir, 'filter.mjs'), builtFilter, 'utf8'),
  fs.writeFile(path.resolve(demoDir, 'classes.mjs'), builtClasses, 'utf8'),
  fs.writeFile(path.resolve(demoDir, 'toolbar.mjs'), builtToolbar, 'utf8'),
  fs.writeFile(path.resolve(demoDir, 'interop.mjs'), builtInterop, 'utf8'),
  fs.writeFile(path.resolve(demoDir, 'index.html'), indexHtml, 'utf8'),
  fs.writeFile(path.resolve(demoDir, 'styles.css'), stylesCss, 'utf8'),
  fs.writeFile(path.resolve(demoDir, 'app.js'), appJs, 'utf8'),
  fs.writeFile(path.resolve(demoDir, 'favicon.svg'), faviconSvg, 'utf8'),
  fs.writeFile(path.resolve(demoDir, 'logo.svg'), logoSvg, 'utf8'),
  fs.writeFile(path.resolve(demoDir, '_headers'), headers, 'utf8'),
  fs.writeFile(path.resolve(demoDir, '_redirects'), redirects, 'utf8'),
])
console.log(`Built @zelyro/gantt demo to ${demoDir}`)
