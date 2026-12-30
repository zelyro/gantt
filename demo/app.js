import {
  createGanttStore,
  createTimelineScale,
  createWorkingCalendar,
  scheduleDocument,
  layoutGantt,
  datedTaskRange,
  distanceInPixels,
} from './gantt.mjs'

const DAY = 86_400_000
const ROW_H = 40
const d = (iso) => Date.parse(iso + 'T00:00:00Z')
const toIso = (epoch) => (Number.isFinite(epoch) ? new Date(epoch).toISOString().slice(0, 10) : '')
const fmtShort = (epoch) =>
  Number.isFinite(epoch)
    ? new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date(epoch))
    : '—'
const esc = (s) =>
  String(s).replace(/[&<>'"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[ch]))

const SUN_SVG = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4" /><path d="M12 3v2" /><path d="M12 19v2" /><path d="m5.6 5.6 1.4 1.4" /><path d="m17 17 1.4 1.4" /><path d="M3 12h2" /><path d="M19 12h2" /><path d="m5.6 18.4 1.4-1.4" /><path d="m17 7 1.4-1.4" /></svg>'
const MOON_SVG = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.4 14.3A8.5 8.5 0 0 1 9.7 3.6a8.5 8.5 0 1 0 10.7 10.7Z" /></svg>'
const CHEV_DOWN = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>'
const CHEV_RIGHT = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6" /></svg>'
const ICON_X = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18" /><path d="m6 6 12 12" /></svg>'
const ICON_TRASH = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16" /><path d="M9 7V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v3" /><path d="M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12" /><path d="M10 11v6" /><path d="M14 11v6" /></svg>'

const createDemoDocument = () => ({
  schemaVersion: 1,
  project: { id: 'zelyro-v2', name: 'Zelyro Platform v2 Launch' },
  tasks: [
    { id: 'phase-1', kind: 'summary', name: '1. Discovery & Spec' },
    { id: 'spec', kind: 'task', name: 'Architecture Spec', parentId: 'phase-1', start: d('2025-01-06'), end: d('2025-01-10'), progress: 1 },
    { id: 'ux', kind: 'task', name: 'UI/UX Wireframes', parentId: 'phase-1', start: d('2025-01-08'), end: d('2025-01-14'), progress: 0.9 },
    { id: 'signoff', kind: 'milestone', name: 'Spec Sign-off', parentId: 'phase-1', start: d('2025-01-14'), end: d('2025-01-14') },

    { id: 'phase-2', kind: 'summary', name: '2. Core Engineering' },
    { id: 'core-api', kind: 'task', name: 'Scheduling Engine', parentId: 'phase-2', start: d('2025-01-14'), end: d('2025-01-21'), progress: 0.65 },
    { id: 'ui-grid', kind: 'task', name: 'Timeline Renderer', parentId: 'phase-2', start: d('2025-01-15'), end: d('2025-01-22'), progress: 0.4 },
    { id: 'docs', kind: 'task', name: 'API Docs & Guides', parentId: 'phase-2', start: d('2025-01-15'), end: d('2025-01-17'), progress: 0.25 },
    { id: 'qa', kind: 'task', name: 'Integration Tests', parentId: 'phase-2', start: d('2025-01-21'), end: d('2025-01-25'), progress: 0.1 },

    { id: 'phase-3', kind: 'summary', name: '3. Launch & Rollout' },
    { id: 'beta', kind: 'task', name: 'Beta Preview Deploy', parentId: 'phase-3', start: d('2025-01-25'), end: d('2025-01-29'), progress: 0 },
    { id: 'launch', kind: 'milestone', name: 'Public Release', parentId: 'phase-3', start: d('2025-01-29'), end: d('2025-01-29') },
  ],
  dependencies: [
    { id: 'dep-spec-ux', predecessorId: 'spec', successorId: 'ux', type: 'SS', lag: 2 * DAY },
    { id: 'dep-ux-sign', predecessorId: 'ux', successorId: 'signoff', type: 'FS' },
    { id: 'dep-sign-core', predecessorId: 'signoff', successorId: 'core-api', type: 'FS' },
    { id: 'dep-core-ui', predecessorId: 'core-api', successorId: 'ui-grid', type: 'SS', lag: 1 * DAY },
    { id: 'dep-core-qa', predecessorId: 'core-api', successorId: 'qa', type: 'FS' },
    { id: 'dep-ui-qa', predecessorId: 'ui-grid', successorId: 'qa', type: 'FF' },
    { id: 'dep-qa-beta', predecessorId: 'qa', successorId: 'beta', type: 'FS' },
    { id: 'dep-docs-beta', predecessorId: 'docs', successorId: 'beta', type: 'FS' },
    { id: 'dep-beta-launch', predecessorId: 'beta', successorId: 'launch', type: 'FS' },
  ],
})

const $ = (id) => document.getElementById(id)
const ZOOM_CONFIG = {
  day: { unit: 'day', pixelsPerStep: 44 },
  week: { unit: 'week', pixelsPerStep: 112 },
  month: { unit: 'month', pixelsPerStep: 180 },
}

let store = createGanttStore(createDemoDocument())
let zoom = 'day'
let showCritical = true
let skipWeekends = true
let selectedTaskId = 'core-api'
let expanded = new Set(['phase-1', 'phase-2', 'phase-3'])
let undoDepth = 0
let redoDepth = 0
let dragPreviewState = null

const calendar = () => (skipWeekends ? createWorkingCalendar({ workingDays: [1, 2, 3, 4, 5], timeZone: 'UTC' }) : undefined)
const getScale = () => createTimelineScale({ ...ZOOM_CONFIG[zoom], timeZone: 'UTC', locale: 'en-US' })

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
  $('btnUndo').disabled = undoDepth === 0
  $('btnRedo').disabled = redoDepth === 0
}

function commitCommand(command, toastMsg) {
  const res = store.dispatch(command)
  if (!res.accepted) {
    showToast(res.diagnostics[0]?.message || 'Command rejected')
    return false
  }
  undoDepth += 1
  redoDepth = 0
  syncUndoButtons()
  if (toastMsg) showToast(toastMsg)
  return true
}

function renderAll() {
  const state = dragPreviewState ?? store.getSnapshot()
  const doc = state.document
  const scale = getScale()
  const cal = calendar()
  const analysis = scheduleDocument(doc, cal ? { calendar: cal } : {})
  const rawRange = datedTaskRange(doc)
  const padDays = zoom === 'day' ? 3 : zoom === 'week' ? 7 : 15
  const range = { start: rawRange.start - padDays * DAY, end: rawRange.end + padDays * DAY }
  const totalPx = Math.max(840, distanceInPixels(range.start, range.end, scale))

  const layout = layoutGantt(doc, {
    scale,
    range,
    rowHeight: ROW_H,
    overscanRows: 50,
    expanded,
    viewport: { top: 0, left: 0, width: totalPx, height: Math.max(600, doc.tasks.length * ROW_H) },
    criticalTaskIds: showCritical ? analysis.criticalPath : [],
    criticalDependencyIds: showCritical ? analysis.criticalDependencyIds : [],
  })

  const taskById = new Map(doc.tasks.map((t) => [t.id, t]))
  const barById = new Map(layout.bars.map((b) => [b.taskId, b]))

  // Status strip
  const totalDays = Math.max(0, Math.round((analysis.projectEnd - analysis.projectStart) / DAY))
  $('statsBar').innerHTML =
    '<span class="stat">Tasks: <strong>' + doc.tasks.length + '</strong></span>' +
    '<span class="stat">Links: <strong>' + doc.dependencies.length + '</strong></span>' +
    '<span class="stat">Critical: <strong class="crit-num">' + analysis.criticalPath.length + '</strong></span>' +
    '<span class="stat">Span: <strong>' + totalDays + 'd</strong> (' + fmtShort(analysis.projectStart) + ' – ' + fmtShort(analysis.projectEnd) + ')</span>' +
    '<span class="stat">Calendar: <strong>' + (skipWeekends ? 'Mon–Fri' : '7-day') + '</strong></span>'
  $('treeCount').textContent = String(layout.rows.length)
  $('inspRev').textContent = 'rev ' + state.revision

  // Tree body
  const treeHtml = layout.rows
    .map((row) => {
      const task = taskById.get(row.taskId)
      const isSummary = task.kind === 'summary'
      const isCrit = showCritical && analysis.metrics[task.id]?.isCritical
      const bar = barById.get(task.id)
      const durDays = task.kind === 'milestone' ? '0d' : Math.round(((task.end ?? analysis.metrics[task.id]?.earlyFinish ?? 0) - (task.start ?? analysis.metrics[task.id]?.earlyStart ?? 0)) / DAY) + 'd'
      const padLeft = 10 + row.depth * 16
      const toggle = isSummary
        ? '<button class="chevron-btn" type="button" data-toggle="' + esc(task.id) + '" aria-label="Toggle ' + esc(task.name) + '">' + (expanded.has(task.id) ? CHEV_DOWN : CHEV_RIGHT) + '</button>'
        : '<span class="chevron-spacer"></span>'
      const dotClass = 'kind-dot ' + task.kind + (isCrit ? ' critical' : '')
      const meta = task.kind === 'milestone' ? '◆' : durDays + ' · ' + Math.round((bar?.progress ?? task.progress ?? 0) * 100) + '%'
      return (
        '<div class="tree-row ' + (isSummary ? 'summary ' : '') + (selectedTaskId === task.id ? 'selected' : '') + '" data-select="' + esc(task.id) + '" style="padding-left:' + padLeft + 'px">' +
          toggle +
          '<span class="' + dotClass + '"></span>' +
          '<span class="row-name" title="' + esc(task.name) + '">' + esc(task.name) + '</span>' +
          '<span class="row-meta mono">' + meta + '</span>' +
        '</div>'
      )
    })
    .join('')
  $('treeBody').innerHTML = treeHtml

  // Timeline Header (2-tier non-overlapping header)
  const headerInner = $('timelineHeaderInner')
  headerInner.style.width = totalPx + 'px'
  const fmtMonthYear = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' })
  const fmtWeekDay = new Intl.DateTimeFormat('en-US', { weekday: 'narrow', timeZone: 'UTC' })
  const fmtShortMonth = new Intl.DateTimeFormat('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' })

  if (zoom === 'month') {
    headerInner.innerHTML = layout.ticks
      .map((tick) => {
        const next = scale.add(tick.time, 1)
        const w = distanceInPixels(tick.time, next, scale)
        const left = Math.max(0, tick.x)
        const adjW = tick.x < 0 ? w + tick.x : w
        if (adjW <= 0) return ''
        return '<div class="tick-label mono" style="left:' + left + 'px;width:' + adjW + 'px">' + esc(fmtShortMonth.format(new Date(tick.time))) + '</div>'
      })
      .join('')
  } else {
    // Group months for top tier
    const monthSpans = []
    let cursor = Date.UTC(new Date(range.start).getUTCFullYear(), new Date(range.start).getUTCMonth(), 1)
    while (cursor < range.end) {
      const nextMonth = Date.UTC(new Date(cursor).getUTCFullYear(), new Date(cursor).getUTCMonth() + 1, 1)
      const segStart = Math.max(range.start, cursor)
      const segEnd = Math.min(range.end, nextMonth)
      const left = distanceInPixels(range.start, segStart, scale)
      const width = distanceInPixels(segStart, segEnd, scale)
      if (width > 0) monthSpans.push({ left, width, label: fmtMonthYear.format(new Date(cursor)) })
      cursor = nextMonth
    }
    const topHtml = monthSpans
      .map((m) => '<div class="tick-month" style="left:' + m.left + 'px;width:' + m.width + 'px">' + esc(m.label) + '</div>')
      .join('')
    const bottomHtml = layout.ticks
      .map((tick) => {
        const w = scale.pixelsPerStep
        if (zoom === 'day') {
          const dt = new Date(tick.time)
          const dow = dt.getUTCDay()
          const isWknd = skipWeekends && (dow === 0 || dow === 6)
          return (
            '<div class="tick-day mono' + (isWknd ? ' weekend' : '') + '" style="left:' + tick.x + 'px;width:' + w + 'px">' +
              '<span class="wd">' + fmtWeekDay.format(dt) + '</span>' +
              '<span class="dn">' + dt.getUTCDate() + '</span>' +
            '</div>'
          )
        }
        return '<div class="tick-label mono" style="left:' + tick.x + 'px;width:' + w + 'px">' + esc(tick.label) + '</div>'
      })
      .join('')
    headerInner.innerHTML =
      '<div class="header-tier-top">' + topHtml + '</div>' +
      '<div class="header-tier-bottom">' + bottomHtml + '</div>'
  }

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

  // Dependency SVG overlay
  const depPathsHtml = layout.dependencyPaths
    .map((p) => {
      const cls = 'dep-path' + (p.isCritical ? ' critical' : '')
      const marker = p.isCritical ? 'url(#arrow-crit)' : 'url(#arrow-norm)'
      return '<path class="' + cls + '" d="' + p.d + '" marker-end="' + marker + '" />'
    })
    .join('')
  const svgHtml =
    '<svg class="dep-svg" width="' + totalPx + '" height="' + layout.totalHeight + '" viewBox="0 0 ' + totalPx + ' ' + Math.max(1, layout.totalHeight) + '">' +
    '<defs>' +
      '<marker id="arrow-norm" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 1L7 4L0 7Z" fill="var(--text-muted)"/></marker>' +
      '<marker id="arrow-crit" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 1L7 4L0 7Z" fill="var(--critical)"/></marker>' +
    '</defs>' +
    depPathsHtml +
    '</svg>'

  // Bars
  const barsHtml = layout.bars
    .map((bar) => {
      const task = taskById.get(bar.taskId)
      const isCrit = Boolean(bar.isCritical)
      const isSel = selectedTaskId === bar.taskId
      if (bar.kind === 'milestone') {
        return (
          '<div class="milestone-bar' + (isCrit ? ' critical' : '') + (isSel ? ' selected' : '') + '" data-bar="' + esc(bar.taskId) + '" data-mode="move" style="left:' + bar.x + 'px;top:' + (bar.y + 4) + 'px" title="' + esc(task.name) + ' (' + fmtShort(task.start) + ')"></div>' +
          '<span class="milestone-label" style="left:' + (bar.x + 14) + 'px;top:' + (bar.y + 4) + 'px">' + esc(task.name) + '</span>'
        )
      }
      const cls = 'bar ' + bar.kind + (isCrit ? ' critical' : '') + (isSel ? ' selected' : '')
      const pct = Math.round((bar.progress ?? 0) * 100)
      const labelHtml =
        zoom === 'month' && bar.width < 60
          ? ''
          : '<span class="' + (bar.width < 120 ? 'bar-label outside' : 'bar-label') + '">' + esc(task.name) + '</span>'
      const handle = bar.kind === 'task' ? '<div class="resize-handle" data-bar="' + esc(bar.taskId) + '" data-mode="resize" title="Drag to resize"></div>' : ''
      return (
        '<div class="' + cls + '" data-bar="' + esc(bar.taskId) + '" data-mode="move" style="left:' + bar.x + 'px;top:' + bar.y + 'px;width:' + Math.max(8, bar.width) + 'px;height:' + bar.height + 'px" title="' + esc(task.name) + ' · ' + pct + '%">' +
          '<div class="bar-progress" style="width:' + pct + '%"></div>' +
          labelHtml +
          handle +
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

  // Bind drag & resize on bars
  canvas.querySelectorAll('[data-bar]').forEach((el) => {
    el.addEventListener('pointerdown', (e) => {
      const taskId = el.dataset.bar
      const mode = el.dataset.mode
      const task = taskById.get(taskId)
      selectedTaskId = taskId
      if (!task || task.kind === 'summary') {
        renderAll()
        return
      }
      e.preventDefault()
      e.stopPropagation()
      const startX = e.clientX
      const origStart = task.start
      const origEnd = task.end
      const pxPerDay = scale.unit === 'day' ? scale.pixelsPerStep : scale.unit === 'week' ? scale.pixelsPerStep / 7 : scale.pixelsPerStep / 30
      let latestPatch = null

      const onMove = (ev) => {
        const dx = ev.clientX - startX
        const deltaDays = Math.round(dx / Math.max(1, pxPerDay))
        if (deltaDays === 0) {
          dragPreviewState = null
          latestPatch = null
          renderAll()
          return
        }
        const deltaMs = deltaDays * DAY
        if (mode === 'resize') {
          const nextEnd = Math.max(origStart + DAY, origEnd + deltaMs)
          latestPatch = { end: nextEnd }
        } else {
          latestPatch = { start: origStart + deltaMs, end: origEnd + deltaMs }
        }
        const prev = store.preview({ type: 'task.update', taskId, patch: latestPatch })
        if (prev.accepted) {
          dragPreviewState = prev.state
          renderAll()
        }
      }

      const onUp = () => {
        window.removeEventListener('pointermove', onMove)
        window.removeEventListener('pointerup', onUp)
        dragPreviewState = null
        if (latestPatch) {
          commitCommand({ type: 'task.update', taskId, patch: latestPatch }, mode === 'resize' ? 'Resized ' + task.name : 'Moved ' + task.name)
        }
        renderAll()
      }

      window.addEventListener('pointermove', onMove)
      window.addEventListener('pointerup', onUp)
    })
  })

  renderInspector(doc, analysis)
}

function renderInspector(doc, analysis) {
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
                '<span class="dep-type mono">' + dep.type + (dep.lag ? '+' + Math.round(dep.lag / DAY) + 'd' : '') + '</span>' +
                '<button class="dep-del" type="button" data-del-dep="' + esc(dep.id) + '" aria-label="Delete dependency">' + ICON_X + '</button>' +
              '</span>' +
            '</div>'
          )
        })
        .join('')
    : '<div style="font-size:11.5px;color:var(--text-muted)">No dependencies</div>'

  host.innerHTML =
    '<div class="insp-head">' +
      '<div class="insp-title">' + esc(task.name) + '</div>' +
      '<div class="badges">' +
        '<span class="badge">' + esc(task.kind) + '</span>' +
        (m?.isCritical ? '<span class="badge critical">Critical Path</span>' : '<span class="badge slack">Slack ' + slackDays + 'd</span>') +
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
          (task.kind === 'task'
            ? '<div class="field"><label for="inspProgress"><span>Progress</span><span class="mono" id="inspPctVal">' + Math.round((task.progress ?? 0) * 100) + '%</span></label><input id="inspProgress" type="range" min="0" max="100" step="5" value="' + Math.round((task.progress ?? 0) * 100) + '" /></div>'
            : '')
        : '<div style="font-size:11.5px;color:var(--text-muted)">Summary dates and progress roll up from child tasks.</div>') +
    '</div>' +

    (m
      ? '<div class="section-card">' +
          '<div class="section-label">CPM Schedule Metrics</div>' +
          '<div class="cpm-grid">' +
            '<div class="cpm-cell"><span>Early Start</span><strong class="mono">' + fmtShort(m.earlyStart) + '</strong></div>' +
            '<div class="cpm-cell"><span>Early Finish</span><strong class="mono">' + fmtShort(m.earlyFinish) + '</strong></div>' +
            '<div class="cpm-cell"><span>Late Start</span><strong class="mono">' + fmtShort(m.lateStart) + '</strong></div>' +
            '<div class="cpm-cell"><span>Late Finish</span><strong class="mono">' + fmtShort(m.lateFinish) + '</strong></div>' +
            '<div class="cpm-cell"><span>Total Float</span><strong class="mono">' + slackDays + 'd</strong></div>' +
            '<div class="cpm-cell"><span>Free Float</span><strong class="mono">' + freeDays + 'd</strong></div>' +
          '</div>' +
        '</div>'
      : '') +

    '<div class="section-card">' +
      '<div class="section-label">Dependencies</div>' +
      '<div class="dep-list">' + depsHtml + '</div>' +
      (otherTasks.length
        ? '<div class="dep-add">' +
            '<select id="depPred">' + otherTasks.map((t) => '<option value="' + esc(t.id) + '">' + esc(t.name) + '</option>').join('') + '</select>' +
            '<select id="depType"><option value="FS">FS</option><option value="SS">SS</option><option value="FF">FF</option><option value="SF">SF</option></select>' +
            '<button class="btn" id="btnAddDep" type="button">Add</button>' +
          '</div>'
        : '') +
    '</div>' +

    '<button class="btn btn-danger" id="btnDeleteTask" type="button">' + ICON_TRASH + (task.kind === 'summary' ? 'Delete Phase & Children' : 'Delete Task') + '</button>'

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
      const id = 'dep-' + predId + '-' + task.id + '-' + Date.now().toString(36)
      commitCommand({ type: 'dependency.create', dependency: { id, predecessorId: predId, successorId: task.id, type } }, 'Added ' + type + ' dependency')
      renderAll()
    }
  }
  $('btnDeleteTask').onclick = () => {
    commitCommand({ type: 'task.delete', taskId: task.id, cascade: task.kind === 'summary' }, 'Deleted ' + task.name)
    selectedTaskId = store.getSnapshot().document.tasks[0]?.id ?? null
    renderAll()
  }
}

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

$('btnAutoSchedule').onclick = () => {
  const doc = store.getSnapshot().document
  const cal = calendar()
  const res = scheduleDocument(doc, cal ? { calendar: cal } : {})
  if (res.diagnostics.length) {
    showToast(res.diagnostics[0].message)
    return
  }
  if (!res.changes.length) {
    showToast('Schedule already satisfies all constraints')
    return
  }
  const cmds = res.changes.map((c) => ({
    type: 'task.update',
    taskId: c.taskId,
    patch: { start: c.toStart, end: c.toEnd },
  }))
  commitCommand({ type: 'batch', commands: cmds }, 'Scheduled ' + res.changes.length + ' task(s) (1 undo step)')
  renderAll()
}

$('btnUndo').onclick = () => {
  if (store.undo()) {
    undoDepth = Math.max(0, undoDepth - 1)
    redoDepth += 1
    syncUndoButtons()
    showToast('Undid last action')
    renderAll()
  }
}

$('btnRedo').onclick = () => {
  if (store.redo()) {
    redoDepth = Math.max(0, redoDepth - 1)
    undoDepth += 1
    syncUndoButtons()
    showToast('Redid action')
    renderAll()
  }
}

$('btnExport').onclick = () => {
  const json = JSON.stringify(store.getSnapshot().document, null, 2)
  const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }))
  const a = document.createElement('a')
  a.href = url
  a.download = 'zelyro-gantt-document.json'
  a.click()
  URL.revokeObjectURL(url)
  showToast('Exported JSON')
}

$('btnReset').onclick = () => {
  store = createGanttStore(createDemoDocument())
  expanded = new Set(['phase-1', 'phase-2', 'phase-3'])
  selectedTaskId = 'core-api'
  undoDepth = 0
  redoDepth = 0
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

// Keyboard shortcuts
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') modal.classList.remove('open')
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !['INPUT', 'SELECT'].includes(document.activeElement.tagName)) {
    e.preventDefault()
    if (e.shiftKey) $('btnRedo').click()
    else $('btnUndo').click()
  }
})

// Boot
applyTheme(localStorage.getItem('zelyro-gantt-theme') || 'dark')
syncUndoButtons()
renderAll()
