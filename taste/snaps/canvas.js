/* Taste canvas runtime. Content lives in index.html as <template data-name> items; do not edit
   this file to add, rename or restyle items. Plain script, no build, works from file://.

   Item:  <template id="stable-id" data-name="Readable name" data-w="640" [data-h="400"] [data-x data-y]>
            <style>:host{…}</style> …markup…
          </template>
   Script for an item (optional, in a script tag after the templates):
          taste.setup('stable-id', (root) => { …; return () => cleanup })
   One item alone at 1:1 for screenshots: index.html?solo=stable-id */
;(() => {
  'use strict'
  const MIN_Z = 0.05
  const MAX_Z = 4
  const LIMIT = 1e6
  const ROW = 3200 // widest a packed row gets
  const GAP_X = 96
  const GAP_Y = 128
  const BAR = 30 // label row height in screen px
  const setups = new Map()
  window.taste = { setup: (id, fn) => setups.set(String(id), fn) }

  const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
  const finite = (n, lim = LIMIT) => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) <= lim
  const num = (v, d) => (v != null && v !== '' && Number.isFinite(+v) ? +v : d)

  const CSS = `
html,body{margin:0;height:100%;overflow:hidden;overscroll-behavior:none}
body{background:var(--canvas,#1e1e1e);color:var(--canvas-ink,#999);font:12px/1.4 ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif}
.tc-viewport{position:fixed;inset:0;overflow:hidden;cursor:default;touch-action:none;overscroll-behavior:none;outline:none}
.tc-viewport.tc-panning{cursor:grabbing}
.tc-viewport.tc-grid{background-image:radial-gradient(rgba(128,128,128,.32) 1.2px,transparent 1.2px);background-size:16px 16px}
.tc-viewport:focus{outline:none}
.tc-world{position:absolute;left:0;top:0;transform-origin:0 0;--inv:1;will-change:transform}
.tc-item{position:absolute;left:0;top:0}
.tc-bar{position:absolute;left:0;bottom:100%;display:flex;align-items:center;gap:4px;transform-origin:0 100%;transform:scale(var(--inv));white-space:nowrap;height:${BAR}px;max-width:calc(var(--w) / var(--inv))}
.tc-bar button{all:unset;cursor:default;border-radius:4px;color:inherit;font:inherit}
.tc-bar button:focus-visible,.fc-panel button:focus-visible,.fc-toolbar button:focus-visible{outline:2px solid var(--canvas-focus,#0d99ff);outline-offset:1px}
.tc-bar .tc-name{padding:2px 6px;margin-left:-4px;min-width:0;overflow:hidden;text-overflow:ellipsis;font-size:11px;color:var(--canvas-ink,#999);cursor:pointer;transition:background .12s,color .12s}
.tc-bar .tc-handle{flex:none;cursor:grab}
.tc-name:hover{color:#fff;background:#0d99ff}
.tc-item.tc-selected .tc-name{color:#0d99ff;background:rgba(13,153,255,.15)}
.tc-item.tc-selected .tc-name:hover{color:#fff;background:#0d99ff}
.tc-name[data-copied]::after{content:"  Copied";opacity:.7}
.tc-name.tc-select{user-select:text;-webkit-user-select:text}
.tc-handle{width:18px;height:18px;display:grid;place-items:center;opacity:.55}
.tc-handle:hover,.tc-handle:focus-visible{opacity:1}
.tc-handle svg{display:block}
.tc-frame{position:relative;display:flex;flex-direction:column;background:#fff;box-shadow:0 0 0 1px var(--canvas-line,rgba(255,255,255,.08));overflow:hidden;container-type:inline-size;cursor:grab;user-select:text;-webkit-user-select:text}
.tc-frame:active{cursor:grabbing}
.tc-item.tc-selected .tc-frame{box-shadow:0 0 0 1.5px #0d99ff}
.tc-preview{flex:1 0 auto;min-height:0}
.tc-sr{position:fixed;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}

/* Figcraft / Figma UI3 + Dev Mode Chrome */
.fc-panel{position:fixed;top:10px;bottom:10px;width:240px;background:#2c2c2c;border:1px solid #383838;border-radius:12px;box-shadow:0 8px 28px rgba(0,0,0,.45);color:#e5e5e5;display:flex;flex-direction:column;z-index:10;overflow:hidden;user-select:none;-webkit-user-select:none}
.fc-left{left:10px}
.fc-right{right:10px}
.fc-head{display:flex;align-items:center;justify-content:space-between;padding:10px 12px;border-bottom:1px solid #383838;font-weight:600;font-size:12px;color:#fff;gap:8px}
.fc-head-sub{font-weight:500;font-size:10px;color:#999;background:#383838;padding:2px 6px;border-radius:4px}
.fc-search{margin:8px 10px 4px;display:flex;align-items:center;gap:6px;background:#1e1e1e;border:1px solid #383838;border-radius:6px;padding:5px 8px;color:#999;font-size:11px}
.fc-search input{all:unset;width:100%;color:#e5e5e5;font-size:11px}
.fc-sec{padding:10px 12px;border-bottom:1px solid #383838}
.fc-sec-title{font-size:11px;font-weight:600;color:#fff;margin-bottom:8px;display:flex;align-items:center;justify-content:space-between}
.fc-layers{flex:1;overflow-y:auto;padding:4px 6px}
.fc-layer{all:unset;box-sizing:border-box;width:100%;display:flex;align-items:center;gap:6px;padding:5px 8px;border-radius:6px;font-size:11px;color:#d4d4d4;cursor:default;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.fc-layer:hover{background:#383838;color:#fff}
.fc-layer.fc-active{background:#0d99ff26;color:#fff}
.fc-layer svg{flex:none;opacity:.7}
.fc-layer.fc-active svg{opacity:1;color:#0d99ff}
.fc-tabs{display:flex;align-items:center;justify-content:space-between;padding:6px 10px;border-bottom:1px solid #383838}
.fc-tab-group{display:flex;gap:2px;background:#1e1e1e;padding:2px;border-radius:6px}
.fc-tab{all:unset;padding:4px 10px;border-radius:5px;font-size:11px;font-weight:500;color:#999;cursor:default}
.fc-tab.fc-active{background:#383838;color:#fff}
.fc-dev-badge{font-size:10px;font-weight:600;color:#14ae5c;background:#14ae5c1f;padding:2px 6px;border-radius:4px}
.fc-grid-2{display:grid;grid-template-columns:1fr 1fr;gap:6px}
.fc-field{display:flex;align-items:center;gap:6px;background:#1e1e1e;border:1px solid #383838;border-radius:6px;padding:4px 8px;font-size:11px;font-variant-numeric:tabular-nums}
.fc-field span{color:#7a7a7a;font-size:10px;width:12px}
.fc-field strong{font-weight:500;color:#e5e5e5}
.fc-code{background:#1e1e1e;border:1px solid #383838;border-radius:6px;padding:8px 10px;font:11px/1.55 ui-monospace,SFMono-Regular,Menlo,monospace;color:#9cdcfe;white-space:pre-wrap;word-break:break-word;user-select:text;-webkit-user-select:text}
.fc-copy-btn{all:unset;font-size:10px;font-weight:500;color:#0d99ff;cursor:default;padding:2px 6px;border-radius:4px}
.fc-copy-btn:hover{background:#0d99ff1f}
.fc-zoom-row{display:flex;align-items:center;justify-content:space-between;gap:4px}
.fc-zoom-row button{all:unset;min-width:24px;height:24px;display:grid;place-items:center;border-radius:6px;color:#ccc;cursor:default;font-size:12px;font-variant-numeric:tabular-nums}
.fc-zoom-row button:hover{background:#383838;color:#fff}
.fc-toolbar{position:fixed;bottom:14px;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:2px;padding:4px;border-radius:12px;background:#2c2c2c;border:1px solid #383838;box-shadow:0 8px 28px rgba(0,0,0,.45);z-index:10}
.fc-toolbar button{all:unset;height:30px;min-width:30px;padding:0 8px;display:inline-flex;align-items:center;justify-content:center;gap:5px;border-radius:8px;font-size:11px;font-weight:500;color:#cccccc;cursor:default;font-variant-numeric:tabular-nums}
.fc-toolbar button:hover{background:#383838;color:#fff}
.fc-toolbar button.fc-on{background:#0d99ff;color:#fff}
.fc-sep{width:1px;height:18px;background:#383838;margin:0 3px}`

  document.addEventListener('DOMContentLoaded', () => {
    const templates = [...document.querySelectorAll('template[data-name]')]
    const style = document.createElement('style')
    style.textContent = CSS
    document.head.append(style)
    const solo = new URLSearchParams(location.search).get('solo')
    if (solo != null) return renderSolo(templates.find((t) => t.id === solo))
    start(templates)
  })

  function mount(host, tpl) {
    const root = host.attachShadow({ mode: 'open' })
    const content = tpl.content.cloneNode(true)
    content.querySelectorAll('script').forEach((s) => s.remove())
    root.append(content)
    const fn = setups.get(tpl.id)
    if (!fn) return null
    try {
      const out = fn(root)
      return typeof out === 'function' ? out : null
    } catch (err) {
      console.error(`taste: setup for "${tpl.id}" failed`, err)
      return null
    }
  }

  function renderSolo(tpl) {
    if (!tpl) {
      document.body.textContent = 'No item with that id.'
      return
    }
    document.documentElement.style.overflow = 'auto'
    document.body.style.cssText = 'overflow:auto;background:transparent'
    const frame = document.createElement('div')
    frame.className = 'tc-frame'
    frame.style.cssText = `display:flex;flex-direction:column;width:${num(tpl.dataset.w, 640)}px;${tpl.dataset.h ? `height:${num(tpl.dataset.h)}px;` : ''}box-shadow:none`
    const host = document.createElement('div')
    host.className = 'tc-preview'
    frame.append(host)
    document.body.append(frame)
    mount(host, tpl)
  }

  function start(templates) {
    const key = `taste-canvas:v2:${location.pathname}` // v2 keeps only pieces moved by hand
    const ids = new Set()
    const items = []
    for (const tpl of templates) {
      if (!tpl.id || ids.has(tpl.id)) {
        console.warn('taste: every item needs a unique id; skipped', tpl)
        continue
      }
      ids.add(tpl.id)
      items.push({ tpl, id: tpl.id, name: tpl.dataset.name, w: clamp(num(tpl.dataset.w, 640), 40, 8000), h: tpl.dataset.h ? clamp(num(tpl.dataset.h), 40, 20000) : null, x: 0, y: 0, el: null, mh: 0 })
    }

    // positions from source, else packed into rows in source order (earlier items never move).
    // Heights are guessed now and packed again from real heights once the pieces have rendered.
    for (const it of items) {
      const sx = it.tpl.dataset.x
      const sy = it.tpl.dataset.y
      if (sx != null && sy != null && finite(+sx) && finite(+sy)) {
        it.x = +sx
        it.y = +sy
      } else it.auto = true
    }
    // A piece new since the layout was saved goes below the others, never on top of one.
    // The rest pack like a wall, in order: each piece takes the highest free spot, so short and
    // tall pieces fit together, in a block about as wide as a screen is to its height.
    const height = (it) => it.h ?? (it.mh || 480)
    const pack = () => {
      const auto = items.filter((it) => it.auto)
      if (!auto.length) return
      let top = 0
      for (const it of items) if (!it.auto) top = Math.max(top, it.y + height(it) + GAP_Y)
      const area = auto.reduce((sum, it) => sum + (it.w + GAP_X) * (height(it) + GAP_Y), 0)
      const row = Math.min(ROW, Math.max(Math.sqrt(area * 1.6), ...auto.map((it) => it.w)))
      let sky = [{ x0: 0, x1: Infinity, y: top }] // the lowest free y across x
      for (const it of auto) {
        let best = null
        for (const seg of sky) {
          const x = seg.x0
          if (x > 0 && x + it.w > row) continue
          const y = Math.max(...sky.filter((s) => s.x1 > x && s.x0 < x + it.w).map((s) => s.y))
          if (!best || y < best.y || (y === best.y && x < best.x)) best = { x, y }
        }
        it.x = best.x
        it.y = best.y
        if (it.el) place(it)
        const x0 = best.x
        const x1 = best.x + it.w + GAP_X
        const y = best.y + height(it) + GAP_Y
        const next = []
        for (const s of sky) {
          if (s.x1 <= x0 || s.x0 >= x1) next.push(s)
          else {
            if (s.x0 < x0) next.push({ x0: s.x0, x1: x0, y: s.y })
            if (s.x1 > x1) next.push({ x0: x1, x1: s.x1, y: s.y })
          }
        }
        next.push({ x0, x1, y })
        sky = next.sort((a, b) => a.x0 - b.x0)
      }
    }
    pack()

    // saved layout: camera + positions for current ids only
    let saved = null
    try {
      const raw = localStorage.getItem(key)
      if (raw && raw.length < 200_000) {
        const doc = JSON.parse(raw)
        if (doc && doc.v === 2) saved = doc
      }
    } catch {}
    if (saved && saved.pos && typeof saved.pos === 'object') {
      for (const it of items) {
        const p = saved.pos[it.id]
        if (Array.isArray(p) && finite(p[0]) && finite(p[1])) {
          it.x = p[0]
          it.y = p[1]
          it.auto = false
          it.moved = true
        }
      }
    }
    pack()
    const cam = { x: 40, y: 72, z: 1 }
    const savedCam = saved && saved.cam && finite(saved.cam.x) && finite(saved.cam.y) && finite(saved.cam.z, MAX_Z) && saved.cam.z >= MIN_Z
    if (savedCam) Object.assign(cam, { x: saved.cam.x, y: saved.cam.y, z: saved.cam.z })

    // DOM
    const viewport = document.createElement('div')
    viewport.className = 'tc-viewport'
    viewport.tabIndex = 0
    viewport.setAttribute('aria-label', 'Canvas. Arrow keys pan, plus and minus zoom, 1 fits all, 0 resets the view. Drag empty space, Space-drag or middle-drag to pan.')
    const world = document.createElement('div')
    world.className = 'tc-world'
    viewport.append(world)
    document.body.append(viewport) // in the page before pieces mount: a setup can measure its root
    const live = document.createElement('div')
    live.className = 'tc-sr'
    live.setAttribute('aria-live', 'polite')
    const help = document.createElement('div')
    help.className = 'tc-sr'
    help.id = 'tc-move-help'
    help.textContent = 'Arrow keys move the item; hold Shift to move further.'
    const handleSvg = '<svg width="10" height="14" viewBox="0 0 10 14" aria-hidden="true"><g fill="currentColor"><circle cx="2.5" cy="2.5" r="1.3"/><circle cx="7.5" cy="2.5" r="1.3"/><circle cx="2.5" cy="7" r="1.3"/><circle cx="7.5" cy="7" r="1.3"/><circle cx="2.5" cy="11.5" r="1.3"/><circle cx="7.5" cy="11.5" r="1.3"/></g></svg>'

    for (const it of items) {
      const el = document.createElement('section')
      el.className = 'tc-item'
      el.dataset.id = it.id
      el.style.setProperty('--w', it.w + 'px') // a label never runs past its item, at any zoom
      el.setAttribute('aria-label', it.name)
      const bar = document.createElement('div')
      bar.className = 'tc-bar'
      const name = document.createElement('button')
      name.className = 'tc-name'
      name.type = 'button'
      name.textContent = it.name
      name.title = `${it.name} · click to copy`
      name.setAttribute('aria-label', `${it.name}. Copy name`)
      const handle = document.createElement('button')
      handle.className = 'tc-handle'
      handle.type = 'button'
      handle.innerHTML = handleSvg
      handle.title = 'Move'
      handle.setAttribute('aria-label', `Move ${it.name}`)
      handle.setAttribute('aria-describedby', help.id)
      bar.append(name, handle)
      const frame = document.createElement('div')
      frame.className = 'tc-frame'
      frame.style.width = it.w + 'px'
      if (it.h) frame.style.height = it.h + 'px'
      const host = document.createElement('div')
      host.className = 'tc-preview'
      frame.append(host)
      el.append(bar, frame)
      world.append(el)
      Object.assign(it, { el, frame, label: name, handle })
      place(it)
      it.cleanup = mount(host, it.tpl)
      name.addEventListener('click', () => copy(it))
      handle.addEventListener('pointerdown', (e) => startMove(e, it))
      handle.addEventListener('keydown', (e) => keyMove(e, it))
    }

    // Figcraft / Figma UI3 Bottom Pill Toolbar
    let selected = null
    const selectItem = (it) => {
      if (selected && selected.el) selected.el.classList.remove('tc-selected')
      selected = it || null
      if (selected) selected.el.classList.add('tc-selected')
    }
    for (const it of items) {
      it.el.addEventListener('pointerdown', (e) => {
        selectItem(it)
        if (e.button === 0 && !(e.target instanceof Element && e.target.closest('.tc-name'))) {
          startMove(e, it)
        }
      })
    }

    const toolbar = document.createElement('div')
    toolbar.className = 'fc-toolbar'
    toolbar.setAttribute('role', 'toolbar')
    toolbar.setAttribute('aria-label', 'Tools')
    const tBtn = (html, aria, fn, active) => {
      const b = document.createElement('button')
      b.type = 'button'
      b.innerHTML = html
      b.setAttribute('aria-label', aria)
      b.title = aria
      if (active) b.classList.add('fc-on')
      b.addEventListener('click', fn)
      toolbar.append(b)
      return b
    }
    const sep = () => {
      const s = document.createElement('div')
      s.className = 'fc-sep'
      toolbar.append(s)
    }
    const ptrSvg = '<svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M3.5 2l9.5 6.2-4.2.9-2.1 3.9L3.5 2z"/></svg>'
    const handSvg = '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" aria-hidden="true"><path d="M5.5 8V3.5a1 1 0 0 1 2 0V7m0-3.5a1 1 0 0 1 2 0V7m0-2.5a1 1 0 0 1 2 0V8m0-1.5a1 1 0 0 1 2 0v3.2c0 2.5-1.8 4.3-4.2 4.3H7.8c-1.7 0-3-.9-3.8-2.4L2.5 8.8a1 1 0 0 1 1.6-1.1L5.5 9"/></svg>'
    tBtn(ptrSvg, 'Move / Select', () => {}, true)
    tBtn(handSvg, 'Pan (drag empty space)', () => {})
    sep()
    tBtn('−', 'Zoom out', () => zoomCenter(1 / 1.25))
    const pct = tBtn('100%', 'Zoom to 100%', () => zoomCenter(1 / cam.z))
    tBtn('+', 'Zoom in', () => zoomCenter(1.25))
    sep()
    let gridSnap = true
    viewport.classList.add('tc-grid')
    const gridBtn = tBtn('Grid', 'Toggle 16px snap grid', () => {
      gridSnap = !gridSnap
      viewport.classList.toggle('tc-grid', gridSnap)
      gridBtn.classList.toggle('fc-on', gridSnap)
    }, true)
    tBtn('Fit', 'Fit all items (1)', fit)
    tBtn('Reset', 'Reset view (0)', reset)

    document.body.append(toolbar, live, help)

    // measured bounds, refreshed together when any frame resizes
    const measure = () => {
      for (const it of items) it.mh = it.frame.offsetHeight
    }
    measure()
    const ro = new ResizeObserver(() => measure())
    for (const it of items) ro.observe(it.frame)

    // camera: one transform write per frame, outside React-like state, never touching previews
    let frameReq = 0
    let lastZ = -1
    const renderCam = { x: cam.x, y: cam.y, z: cam.z }
    const write = () => {
      frameReq = 0
      const dx = cam.x - renderCam.x
      const dy = cam.y - renderCam.y
      const dz = cam.z - renderCam.z
      const settled = panning || (Math.abs(dx) < 0.1 && Math.abs(dy) < 0.1 && Math.abs(dz) < 0.0005)
      if (settled) {
        renderCam.x = cam.x
        renderCam.y = cam.y
        renderCam.z = cam.z
      } else {
        const k = 0.45
        renderCam.x += dx * k
        renderCam.y += dy * k
        renderCam.z += dz * k
        frameReq = requestAnimationFrame(write)
      }
      world.style.transform = `translate3d(${renderCam.x}px,${renderCam.y}px,0) scale(${renderCam.z})`
      if (settled && renderCam.z !== lastZ) {
        lastZ = renderCam.z
        world.style.setProperty('--inv', String(Math.max(1, 1 / renderCam.z)))
        pct.textContent = Math.round(renderCam.z * 100) + '%'
      } else if (!settled && Math.abs(renderCam.z - lastZ) > 0.03) {
        lastZ = renderCam.z
        pct.textContent = Math.round(renderCam.z * 100) + '%'
      }
    }
    const schedule = () => {
      if (!frameReq) frameReq = requestAnimationFrame(write)
    }
    const setCam = (x, y, z) => {
      z = clamp(z, MIN_Z, MAX_Z)
      if (!finite(x) || !finite(y) || !finite(z)) return
      cam.x = x
      cam.y = y
      cam.z = z
      schedule()
      save()
    }
    const pan = (dx, dy) => setCam(cam.x + dx, cam.y + dy, cam.z)
    const zoomAt = (px, py, nz) => {
      nz = clamp(nz, MIN_Z, MAX_Z)
      const wx = (px - cam.x) / cam.z
      const wy = (py - cam.y) / cam.z
      setCam(px - wx * nz, py - wy * nz, nz)
    }
    function zoomCenter(f) {
      zoomAt(viewport.clientWidth / 2, viewport.clientHeight / 2, cam.z * f)
    }
    function bounds() {
      let x0 = Infinity
      let y0 = Infinity
      let x1 = -Infinity
      let y1 = -Infinity
      for (const it of items) {
                x0 = Math.min(x0, it.x)
        y0 = Math.min(y0, it.y)
        x1 = Math.max(x1, it.x + it.w)
        y1 = Math.max(y1, it.y + (it.mh || it.h || 0))
      }
      return { x0, y0, x1, y1 }
    }
    function fit() {
      if (!items.length) return reset()
      const b = bounds()
      const pad = 56
      const vw = viewport.clientWidth
      const vh = viewport.clientHeight
      // the label row sits above each item at screen size: reserve it in screen px
      const z = clamp(Math.min((vw - pad * 2) / (b.x1 - b.x0), (vh - pad * 2 - BAR) / (b.y1 - b.y0), 1), MIN_Z, MAX_Z)
      const w = (b.x1 - b.x0) * z
      const h = (b.y1 - b.y0) * z + BAR
      setCam((vw - w) / 2 - b.x0 * z, (vh - h) / 2 + BAR - b.y0 * z, z)
    }
    function reset() {
      const b = items.length ? bounds() : { x0: 0, y0: 0 }
      setCam(40 - b.x0, 72 - b.y0, 1)
    }

    // saving: debounced, small, versioned
    let saveTimer = 0
    const flush = () => {
      clearTimeout(saveTimer)
      saveTimer = 0
      const pos = {}
      for (const it of items) if (it.moved) pos[it.id] = [Math.round(it.x * 100) / 100, Math.round(it.y * 100) / 100]
      try {
        localStorage.setItem(key, JSON.stringify({ v: 2, cam: { x: cam.x, y: cam.y, z: cam.z }, pos }))
      } catch {}
    }
    function save() {
      clearTimeout(saveTimer)
      saveTimer = setTimeout(flush, 400)
    }
    addEventListener('pagehide', () => saveTimer && flush())

    function place(it) {
      it.el.style.transform = `translate(${it.x}px,${it.y}px)`
    }

    // copying a name (with file:// fallback)
    function fallbackCopy(text) {
      const ta = document.createElement('textarea')
      ta.value = text
      ta.setAttribute('readonly', '')
      ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0'
      document.body.appendChild(ta)
      ta.select()
      const ok = document.execCommand('copy')
      ta.remove()
      return ok
    }
    async function copy(it) {
      if (suppressClick) return
      let copied = false
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(it.name)
          copied = true
        }
      } catch {}
      if (!copied) copied = fallbackCopy(it.name)
      if (copied) {
        it.label.setAttribute('data-copied', '')
        live.textContent = `Copied ${it.name}`
        setTimeout(() => it.label.removeAttribute('data-copied'), 1200)
      } else {
        it.label.classList.add('tc-select')
        const r = document.createRange()
        r.selectNodeContents(it.label)
        const s = getSelection()
        s.removeAllRanges()
        s.addRange(r)
        live.textContent = 'Could not copy. The name is selected; copy it with your keyboard.'
      }
    }

    // moving an item by its handle
    let moving = null
    function startMove(e, it) {
      if (e.button !== 0 || spaceHeld || panning) return
      e.preventDefault()
      e.stopPropagation()
      moving = { it, id: e.pointerId, sx: e.clientX, sy: e.clientY, ox: it.x, oy: it.y, req: 0 }
      it.handle.setPointerCapture(e.pointerId)
      const move = (ev) => {
        if (!moving || ev.pointerId !== moving.id) return
        it.x = clamp(moving.ox + (ev.clientX - moving.sx) / cam.z, -LIMIT, LIMIT)
        it.y = clamp(moving.oy + (ev.clientY - moving.sy) / cam.z, -LIMIT, LIMIT)
        if (!moving.req) moving.req = requestAnimationFrame(() => ((moving && (moving.req = 0)), place(it)))
      }
      const end = (ev) => {
        if (ev && moving && ev.pointerId !== moving.id) return
        it.handle.removeEventListener('pointermove', move)
        it.handle.removeEventListener('pointerup', end)
        it.handle.removeEventListener('pointercancel', end)
        it.handle.removeEventListener('lostpointercapture', end)
        if (moving && moving.req) cancelAnimationFrame(moving.req)
        if (moving && (it.x !== moving.ox || it.y !== moving.oy)) Object.assign(it, { moved: true, auto: false })
        place(it)
        moving = null
        save()
      }
      it.handle.addEventListener('pointermove', move)
      it.handle.addEventListener('pointerup', end)
      it.handle.addEventListener('pointercancel', end)
      it.handle.addEventListener('lostpointercapture', end)
    }
    function keyMove(e, it) {
      const step = e.shiftKey ? 64 : 8
      const d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key]
      if (!d) return
      e.preventDefault()
      e.stopPropagation()
      it.x = clamp(it.x + d[0] / Math.min(1, cam.z), -LIMIT, LIMIT)
      it.y = clamp(it.y + d[1] / Math.min(1, cam.z), -LIMIT, LIMIT)
      Object.assign(it, { moved: true, auto: false })
      place(it)
      reveal(it.handle)
      save()
    }

    // gestures
    const deepActive = () => {
      let a = document.activeElement
      while (a && a.shadowRoot && a.shadowRoot.activeElement) a = a.shadowRoot.activeElement
      return a
    }
    const isInteractive = (el) => !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT|BUTTON|A|SUMMARY|OPTION)$/.test(el.tagName) || el.getAttribute?.('role') === 'button')
    let spaceHeld = false
    let panning = null
    let suppressClick = false
    const touches = new Map()
    let pinch = null

    addEventListener('keydown', (e) => {
      if (e.code !== 'Space' || e.repeat) {
        if (e.code === 'Space' && spaceHeld) e.preventDefault()
        return
      }
      if (isInteractive(deepActive())) return
      spaceHeld = true
      e.preventDefault()
    })
    const releaseKeys = () => {
      spaceHeld = false
    }
    addEventListener('keyup', (e) => e.code === 'Space' && releaseKeys())
    addEventListener('blur', () => {
      releaseKeys()
      endPan()
      touches.clear()
      pinch = null
    })
    document.addEventListener('visibilitychange', () => document.hidden && (releaseKeys(), endPan()))

    const inFrame = (e) => !!(e.target instanceof Element && e.target.closest('.tc-frame'))
    const onChrome = (e) => !!(e.target instanceof Element && e.target.closest('.tc-bar'))

    viewport.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch') return touchDown(e)
      const explicit = e.button === 1 || (e.button === 0 && spaceHeld)
      const empty = e.button === 0 && !inFrame(e) && !onChrome(e)
      if (!explicit && !empty) return
      if (explicit) e.preventDefault() // no middle-click autoscroll, no text selection in previews
      if (empty && !explicit) {
        if (document.activeElement !== viewport) viewport.focus({ preventScroll: true })
        e.preventDefault()
      }
      panning = { id: e.pointerId, sx: e.clientX, sy: e.clientY, lx: e.clientX, ly: e.clientY, moved: false }
      viewport.classList.add('tc-panning')
      try {
        viewport.setPointerCapture(e.pointerId)
      } catch {}
    }, true)
    viewport.addEventListener('mousedown', (e) => e.button === 1 && e.preventDefault(), true)
    viewport.addEventListener('auxclick', (e) => e.button === 1 && e.preventDefault(), true)
    viewport.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch') return touchMove(e)
      if (!panning || e.pointerId !== panning.id) return
      if (Math.abs(e.clientX - panning.sx) + Math.abs(e.clientY - panning.sy) > 3) panning.moved = true
      pan(e.clientX - panning.lx, e.clientY - panning.ly)
      panning.lx = e.clientX
      panning.ly = e.clientY
    })
    function endPan(e) {
      if (!panning || (e && e.pointerId !== panning.id)) return
      if (panning.moved) {
        suppressClick = true
        setTimeout(() => (suppressClick = false), 0)
      }
      try {
        viewport.releasePointerCapture(panning.id)
      } catch {}
      panning = null
      viewport.classList.remove('tc-panning')
    }
    viewport.addEventListener('pointerup', (e) => (e.pointerType === 'touch' ? touchUp(e) : endPan(e)))
    viewport.addEventListener('pointercancel', (e) => (e.pointerType === 'touch' ? touchUp(e) : endPan(e)))
    viewport.addEventListener('lostpointercapture', (e) => e.pointerType !== 'touch' && endPan(e))
    addEventListener('click', (e) => {
      if (suppressClick) {
        e.preventDefault()
        e.stopPropagation()
        suppressClick = false
      }
    }, true)

    // touch: one finger on empty space pans, two fingers anywhere pan and pinch
    function touchDown(e) {
      touches.set(e.pointerId, { x: e.clientX, y: e.clientY, empty: !inFrame(e) && !onChrome(e) })
      if (touches.size === 2) {
        const [a, b] = [...touches.values()]
        pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 }
      }
    }
    function touchMove(e) {
      const t = touches.get(e.pointerId)
      if (!t) return
      const px = t.x
      const py = t.y
      t.x = e.clientX
      t.y = e.clientY
      if (touches.size === 1 && t.empty) pan(t.x - px, t.y - py)
      else if (touches.size === 2 && pinch) {
        const [a, b] = [...touches.values()]
        const d = Math.hypot(a.x - b.x, a.y - b.y)
        const mx = (a.x + b.x) / 2
        const my = (a.y + b.y) / 2
        pan(mx - pinch.mx, my - pinch.my)
        if (pinch.d > 0) zoomAt(mx, my, cam.z * (d / pinch.d))
        pinch = { d, mx, my }
        suppressClick = true
        setTimeout(() => (suppressClick = false), 0)
      }
    }
    function touchUp(e) {
      touches.delete(e.pointerId)
      if (touches.size < 2) pinch = null
    }

    // wheel: modified wheel and pinch zoom; otherwise nested scroll first, then pan
    const canScroll = (e, dx, dy) => {
      for (const n of e.composedPath()) {
        if (n === viewport || !(n instanceof Element)) {
          if (n === viewport) break
          continue
        }
        const cs = getComputedStyle(n)
        if (dy && /(auto|scroll|overlay)/.test(cs.overflowY) && n.scrollHeight > n.clientHeight + 1) {
          if ((dy > 0 && n.scrollTop + n.clientHeight < n.scrollHeight - 1) || (dy < 0 && n.scrollTop > 0)) return true
        }
        if (dx && /(auto|scroll|overlay)/.test(cs.overflowX) && n.scrollWidth > n.clientWidth + 1) {
          if ((dx > 0 && n.scrollLeft + n.clientWidth < n.scrollWidth - 1) || (dx < 0 && n.scrollLeft > 0)) return true
        }
      }
      return false
    }
    // wheel: modified wheel and pinch zoom (smooth rAF lerp); otherwise nested scroll first, then pan
    let zoomTarget = null
    let zoomOrigin = { x: 0, y: 0 }
    let zoomRaf = 0
    const stepZoom = () => {
      if (zoomTarget == null) { zoomRaf = 0; return }
      const diff = zoomTarget - cam.z
      if (Math.abs(diff) < 0.001) {
        zoomAt(zoomOrigin.x, zoomOrigin.y, zoomTarget)
        zoomTarget = null
        zoomRaf = 0
        return
      }
      zoomAt(zoomOrigin.x, zoomOrigin.y, cam.z + diff * 0.28)
      zoomRaf = requestAnimationFrame(stepZoom)
    }

    viewport.addEventListener('wheel', (e) => {
      const k = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? viewport.clientHeight : 1
      const dx = e.deltaX * k
      const dy = e.deltaY * k
      const r = viewport.getBoundingClientRect()
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault()
        const base = zoomTarget == null ? cam.z : zoomTarget
        zoomTarget = clamp(base * Math.exp(-clamp(dy, -120, 120) * 0.003), MIN_Z, MAX_Z)
        zoomOrigin = { x: e.clientX - r.left, y: e.clientY - r.top }
        if (!zoomRaf) zoomRaf = requestAnimationFrame(stepZoom)
        return
      }
      if (e.shiftKey && !dx && dy) {
        e.preventDefault()
        pan(-dy, 0)
        return
      }
      if (inFrame(e) && canScroll(e, Math.abs(dx) > Math.abs(dy) ? dx : 0, Math.abs(dy) >= Math.abs(dx) ? dy : 0)) return
      e.preventDefault() // also blocks the horizontal history swipe
      pan(-dx, -dy)
    }, { passive: false })

    // keyboard on the canvas itself
    viewport.addEventListener('keydown', (e) => {
      if (e.target !== viewport || e.metaKey || e.ctrlKey || e.altKey) return
      const s = e.shiftKey ? 240 : 60
      const map = {
        ArrowLeft: () => pan(s, 0),
        ArrowRight: () => pan(-s, 0),
        ArrowUp: () => pan(0, s),
        ArrowDown: () => pan(0, -s),
        '+': () => zoomCenter(1.25),
        '=': () => zoomCenter(1.25),
        '-': () => zoomCenter(1 / 1.25),
        _: () => zoomCenter(1 / 1.25),
        '1': fit,
        '!': fit,
        '0': reset,
      }
      const f = map[e.key]
      if (!f) return
      e.preventDefault()
      f()
    })

    // the viewport never scrolls natively; offscreen focus moves the camera instead
    const reveal = (el) => {
      const r = el.getBoundingClientRect()
      const vw = viewport.clientWidth
      const vh = viewport.clientHeight
      const m = 48
      let dx = 0
      let dy = 0
      if (r.left < m) dx = m - r.left
      else if (r.right > vw - m) dx = Math.max(vw - m - r.right, m - r.left)
      if (r.top < m) dy = m - r.top
      else if (r.bottom > vh - m) dy = Math.max(vh - m - r.bottom, m - r.top)
      if (dx || dy) pan(dx, dy)
    }
    viewport.addEventListener('scroll', () => {
      viewport.scrollTop = 0
      viewport.scrollLeft = 0
    })
    world.addEventListener('focusin', (e) => {
      const t = e.composedPath()[0]
      if (t instanceof Element && !panning && !moving) requestAnimationFrame(() => reveal(t))
    })

    // first view
    write()
    // once fonts and pieces have rendered: pack from real heights, then fit a first visit
    const ready = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()
    ready.then(() =>
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          measure()
          pack()
          if (!savedCam) fit()
        })
      )
    )
  }
})()
