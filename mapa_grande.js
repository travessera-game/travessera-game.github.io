// El mapa de Gràcia que se abre a pantalla completa: arrastrar, acercar, buscar calles y locales, marcar un destino o aparecer allí
const $ = id => document.getElementById(id), sinTilde = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
const TONO = ['#8a6f5a', '#c2571a', '#a03a78', '#2f7d3b', '#0f8f74', '#b0498f', '#4b5f86', '#b8791c', '#3a6ea8', '#6b6b6b', '#8c6a1c']
let promesa
const cargar = () => promesa ??= fetch(new URL('ciudad/mapa.json', import.meta.url)).then(r => r.ok ? r.json() : Promise.reject(r.status)).catch(e => { promesa = null; throw e })

export function crearMapaGrande({ alMarcar, alAparecer, alCerrar }) {
  const caja = $('mapa-grande'), e = $('lienzo-mapa'), c = e.getContext('2d'), dedos = new Map()
  let plano, datos, capas, nombres, yo, destino, ruta, z = 1, cx = 0, cy = 0, elegido = null, edita = null, pide = false, movido = 0, pellizco = 0
  const X = (x, y) => [(x - cx) * z + e.width / 2, (cy - y) * z + e.height / 2], M = (px, py) => [(px - e.width / 2) / z + cx, cy - (py - e.height / 2) / z]
  const pintar = () => { if (!pide && !caja.hidden) { pide = true; requestAnimationFrame(() => { pide = false; dibujar() }) } }
  function preparar() {
    const camino = l => { const p = new Path2D(); for (const q of l) q.p.forEach(([x, y], i) => i ? p.lineTo(x, -y) : p.moveTo(x, -y)); return p }, ed = new Path2D()
    for (const q of datos?.edificios ?? []) { for (let i = 0; i < q.length; i += 2) i ? ed.lineTo(q[i] / 2, -q[i + 1] / 2) : ed.moveTo(q[0] / 2, -q[1] / 2); ed.closePath() }
    const G = [[/primary|secondary|trunk/, 15], [/tertiary/, 11], [/./, 7]].map(([r, w], k, T) => [w, camino(plano.red.filter(v => !v.unica && r.test(v.c) && !T.slice(0, k).some(([q]) => q.test(v.c))))])
    capas = { ed, vias: G, unicas: camino(plano.red.filter(v => v.unica)), circuito: camino([plano.circuito]) }
    // Un letrero por calle cada 260 m, en el tramo más recto
    nombres = (datos?.plazas ?? []).map(([n, x, y]) => ({ n, x, y, g: 0, plaza: true, w: 2 })); const vistos = new Map()
    for (const v of plano.red) if (v.n) { const m = Math.floor(v.p.length / 2), a = v.p[Math.max(0, m - 4)], b = v.p[Math.min(v.p.length - 1, m + 4)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), x = v.p[m][0], y = v.p[m][1], q = vistos.get(v.n) ?? []; if (l < 6 || q.some(p => Math.hypot(p[0] - x, p[1] - y) < 260)) continue; q.push([x, y]); vistos.set(v.n, q); let g = Math.atan2(-(b[1] - a[1]), b[0] - a[0]); if (Math.abs(g) > Math.PI / 2) g += g > 0 ? -Math.PI : Math.PI; const plaza = /^Pla[çc]a|^Jardins/.test(v.n); nombres.push({ n: v.n, x, y, g: plaza ? 0 : g, plaza, w: /primary|secondary|tertiary/.test(v.c) || plaza ? 2 : 1 }) }
  }
  function dibujar() {
    const d = Math.min(2, devicePixelRatio || 1), W = Math.round(caja.clientWidth * d), H = Math.round(caja.clientHeight * d); if (e.width !== W || e.height !== H) { e.width = W; e.height = H }
    c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#f3ead9'; c.fillRect(0, 0, W, H); c.setTransform(z, 0, 0, z, W / 2 - cx * z, H / 2 + cy * z); c.lineCap = c.lineJoin = 'round'
    c.strokeStyle = '#c9b797'; c.lineWidth = 6.4; c.stroke(capas.unicas); c.fillStyle = '#d5c1a3'; c.fill(capas.ed); c.strokeStyle = '#fdf6e6'; c.lineWidth = 4.6; c.stroke(capas.unicas); if (z > 1.6) { c.strokeStyle = '#b9a68a'; c.lineWidth = .35; c.stroke(capas.ed) }
    for (const [w, p] of [...capas.vias].reverse()) { c.strokeStyle = '#bba98f'; c.lineWidth = w + 1.6; c.stroke(p) }
    for (const [w, p] of [...capas.vias].reverse()) { c.strokeStyle = w > 12 ? '#ffd98a' : '#ffffff'; c.lineWidth = w; c.stroke(p) }
    const tunel = plano.tunel?.niveles; if (tunel) { c.setLineDash([6, 5]); c.strokeStyle = '#8d8577'; c.lineWidth = 5; for (const n of tunel) { c.beginPath(); n.p.forEach((q, i) => i ? c.lineTo(q[0], -q[1]) : c.moveTo(q[0], -q[1])); c.stroke() } c.setLineDash([]) }
    if (ruta) { c.strokeStyle = '#1670d0'; c.lineWidth = Math.max(5, 6 * d / z); c.beginPath(); ruta.forEach(([x, y], i) => i ? c.lineTo(x, -y) : c.moveTo(x, -y)); c.stroke() }
    c.setTransform(1, 0, 0, 1, 0, 0); c.textAlign = 'center'; c.textBaseline = 'middle'; const puestos = []
    edita?.puntos.forEach(([x, y], i) => { const [a, b] = X(x, y); c.fillStyle = '#c8102e'; c.strokeStyle = '#fff'; c.lineWidth = 3 * d; c.beginPath(); c.arc(a, b, 13 * d, 0, 7); c.stroke(); c.fill(); c.fillStyle = '#fff'; c.font = `800 ${16 * d}px sans-serif`; c.fillText(i + 1, a, b + d); puestos.push([a, b, 30 * d, 30 * d]) })
    const cabe = (x, y, w, h) => { if (x < -w || y < -h || x > W + w || y > H + h || puestos.some(q => Math.abs(q[0] - x) < (q[2] + w) / 2 && Math.abs(q[1] - y) < (q[3] + h) / 2)) return false; puestos.push([x, y, w, h]); return true }
    const letrero = (t, x, y, tam, color, g = 0, grosor = 700) => { c.font = `${grosor} ${tam * d}px "Barlow Condensed","Arial Narrow",sans-serif`; const w = c.measureText(t).width, s = Math.abs(Math.sin(g)), k = Math.cos(g); if (!cabe(x, y, w * k + tam * d * s + 6, w * s + tam * d * k + 4)) return; c.save(); c.translate(x, y); c.rotate(g); c.lineWidth = 4 * d; c.strokeStyle = '#fff8ea'; c.strokeText(t, 0, 0); c.fillStyle = color; c.fillText(t, 0, 0); c.restore() }
    for (const [n, x, y] of datos?.hitos ?? []) { const [a, b] = X(x, y); c.fillStyle = '#c8102e'; c.beginPath(); c.arc(a, b, 6 * d, 0, 7); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 2 * d; c.stroke(); if (z > .35 * d) letrero(n, a, b - 15 * d, 17, '#8f0d22', 0, 800) }
    for (const s of nombres) if (z > (s.w > 1 ? .45 : 1.1) * d) { const [a, b] = X(s.x, s.y); letrero(s.n, a, b, s.plaza ? 17 : 15, s.plaza ? '#2f6b35' : '#4a4036', s.g) }
    if (z > 3.2 * d) for (const [x, y, r, n] of datos?.locales ?? []) { const [a, b] = X(x, y); if (a < 0 || b < 0 || a > W || b > H) continue; c.fillStyle = TONO[r] ?? TONO[0]; c.beginPath(); c.arc(a, b, 4 * d, 0, 7); c.fill(); if (z > 5 * d) letrero(n, a, b + 12 * d, 13, TONO[r] ?? TONO[0], 0, 600) }
    const punta = destino ?? elegido; if (punta) { const [a, b] = X(punta.x, punta.y); c.fillStyle = destino && punta === destino ? '#1670d0' : '#2a1208'; c.beginPath(); c.moveTo(a, b); c.arc(a, b - 22 * d, 11 * d, .8, Math.PI - .8, true); c.closePath(); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(a, b - 22 * d, 4 * d, 0, 7); c.fill() }
    if (elegido && destino && elegido !== destino) { const [a, b] = X(elegido.x, elegido.y); c.strokeStyle = '#2a1208'; c.lineWidth = 3 * d; c.beginPath(); c.arc(a, b, 9 * d, 0, 7); c.stroke() }
    if (yo) { const [a, b] = X(yo.x, yo.s); c.save(); c.translate(a, b); c.rotate(yo.ang); c.fillStyle = '#d8232a'; c.strokeStyle = '#fff'; c.lineWidth = 3 * d; c.beginPath(); c.moveTo(0, -16 * d); c.lineTo(11 * d, 11 * d); c.lineTo(0, 5 * d); c.lineTo(-11 * d, 11 * d); c.closePath(); c.stroke(); c.fill(); c.restore() }
  }
  const zoom = (f, px, py) => { const [x, y] = M(px, py), d = Math.min(2, devicePixelRatio || 1); z = Math.min(14 * d, Math.max(.16 * d, z * f)); const [a, b] = M(px, py); cx += x - a; cy += y - b; pintar() }
  const punto = ev => { const r = e.getBoundingClientRect(), k = e.width / r.width; return [(ev.clientX - r.left) * k, (ev.clientY - r.top) * k] }
  function elegir(x, y, texto) {
    if (edita) { if (texto || edita.puntos.length > 23) return pintar(); edita.puntos.push([Math.round(x), Math.round(y)]); return editar() }
    const s = plano.calle(x, y), via = s.via?.n || 'Gràcia', l = texto ? null : (datos?.locales ?? []).reduce((m, q) => { const d = Math.hypot(q[0] - x, q[1] - y); return d < m.d ? { d, q } : m }, { d: 8 }).q
    elegido = { x, y }; $('elegido-mapa').textContent = texto ?? (l ? `${l[3]} · ${via}` : via); $('ir-mapa').hidden = $('aparecer-mapa').hidden = false; pintar()
  }
  function editar() { const r = edita.puntos.length > 1 ? edita.cambia(edita.puntos) : null; ruta = r && [...r.camino, r.camino[0]]; $('editor-texto').textContent = edita.puntos.length < 3 ? `Toca por dónde quieres pasar (${edita.puntos.length} de 3 puntos como mínimo)` : r ? `Vuelta de ${(r.largo / 1000).toFixed(1).replace('.', ',')} km. Añade puntos o guárdalo.` : 'Por ahí no sale una vuelta. Deshaz el último punto y prueba en otra calle.'; $('editor-listo').disabled = edita.puntos.length < 3 || !r || r.largo < 400; $('editor-atras').disabled = !edita.puntos.length; pintar() }
  $('editor-atras').onclick = () => { edita.puntos.pop(); editar() }; const acabar = p => { const f = edita.fin; edita = ruta = null; caja.classList.remove('edita'); $('editor-mapa').hidden = true; $('yo-mapa').hidden = false; caja.hidden = true; dedos.clear(); f(p) }
  $('editor-listo').onclick = () => acabar(edita.puntos)
  e.onpointerdown = ev => { e.setPointerCapture(ev.pointerId); dedos.set(ev.pointerId, punto(ev)); if (dedos.size === 1) movido = 0 }
  e.onpointermove = ev => {
    const a = dedos.get(ev.pointerId); if (!a) return; const b = punto(ev)
    if (dedos.size === 1) { cx -= (b[0] - a[0]) / z; cy += (b[1] - a[1]) / z; movido += Math.hypot(b[0] - a[0], b[1] - a[1]) }
    else { movido = 99; const o = [...dedos].find(([k]) => k !== ev.pointerId)[1], f = Math.hypot(b[0] - o[0], b[1] - o[1]) / (Math.hypot(a[0] - o[0], a[1] - o[1]) || 1); zoom(f, (b[0] + o[0]) / 2, (b[1] + o[1]) / 2) }
    dedos.set(ev.pointerId, b); pintar()
  }
  e.onpointerup = ev => { const b = punto(ev), solo = dedos.size === 1; dedos.delete(ev.pointerId); if (solo && movido < 12) elegir(...M(...b)) }
  e.onpointercancel = ev => dedos.delete(ev.pointerId)
  e.addEventListener('wheel', ev => { ev.preventDefault(); zoom(Math.exp(-ev.deltaY * .0016), ...punto(ev)) }, { passive: false })
  $('acercar-mapa').onclick = () => zoom(1.6, e.width / 2, e.height / 2); $('alejar-mapa').onclick = () => zoom(1 / 1.6, e.width / 2, e.height / 2)
  $('yo-mapa').onclick = () => { cx = yo.x; cy = yo.s; pintar() }
  $('cerrar-mapa').onclick = () => edita ? acabar(null) : alCerrar()
  $('ir-mapa').onclick = () => { if (elegido) { destino = elegido; ruta = alMarcar(elegido); $('quitar-mapa').hidden = false; pintar() } }
  $('quitar-mapa').onclick = () => { destino = ruta = null; alMarcar(null); $('quitar-mapa').hidden = true; pintar() }
  $('aparecer-mapa').onclick = () => { if (elegido) alAparecer(elegido) }
  $('buscar-mapa').onsubmit = ev => {
    ev.preventDefault(); const q = sinTilde($('texto-mapa').value.trim()); if (!q) return; $('texto-mapa').blur()
    const h = (datos?.hitos ?? []).find(([n]) => sinTilde(n).includes(q)), v = nombres.find(s => sinTilde(s.n).includes(q)), l = (datos?.locales ?? []).filter(s => sinTilde(s[3]).includes(q)).sort((a, b) => Math.hypot(a[0] - cx, a[1] - cy) - Math.hypot(b[0] - cx, b[1] - cy))[0]
    const r = h ? [h[1], h[2], h[0]] : v ? [v.x, v.y, v.n] : l ? [l[0], l[1], l[3]] : null
    if (!r) { $('elegido-mapa').textContent = 'No encuentro «' + $('texto-mapa').value.trim() + '». Prueba con otra calle o local.'; return }
    cx = r[0]; cy = r[1]; z = Math.max(z, (l && !h && !v ? 6 : 2.4) * Math.min(2, devicePixelRatio || 1)); elegir(...r)
  }
  addEventListener('resize', pintar)
  addEventListener('keydown', ev => { if (!caja.hidden && !ev.repeat && (ev.code === 'Escape' || ev.code === 'KeyM' && ev.target !== $('texto-mapa'))) { if (!edita) alCerrar(); else if (ev.code === 'Escape') acabar(null) } })
  return {
    get abierto() { return !caja.hidden },
    // Trazar un circuito: cambia(puntos) devuelve { camino, largo } o null; fin(puntos | null)
    editar(p, cambia, fin) {
      edita = { puntos: [], cambia, fin }; yo = destino = elegido = ruta = null; caja.hidden = false; caja.classList.add('edita'); $('abajo-mapa').hidden = $('yo-mapa').hidden = true; $('editor-mapa').hidden = false
      if (plano !== p) { plano = p; preparar() } cx = 420; cy = -260; z = .62 * Math.min(2, devicePixelRatio || 1); editar(); $('cerrar-mapa').focus()
      if (!datos) cargar().then(d => { datos = d; preparar(); pintar() }).catch(() => {})
    },
    abrir(p, jugador, dest, r, libre) {
      yo = jugador; destino = dest; ruta = r; elegido = null; caja.hidden = false; $('elegido-mapa').textContent = 'Toca una calle o un local'; $('ir-mapa').hidden = $('aparecer-mapa').hidden = true; $('quitar-mapa').hidden = !dest; $('abajo-mapa').hidden = !libre
      if (plano !== p) { plano = p; preparar() }
      cx = yo.x; cy = yo.s; z = 1.5 * Math.min(2, devicePixelRatio || 1); pintar(); $('cerrar-mapa').focus()
      if (!datos) cargar().then(d => { datos = d; preparar(); pintar() }).catch(() => { $('elegido-mapa').textContent = 'No se han podido cargar los edificios y locales. Cierra y vuelve a abrir el mapa.' })
    },
    cerrar() { caja.hidden = true; dedos.clear() },
  }
}
