// Crear circuitos: se dibuja la carretera con el dedo, se le ponen cuestas y se corre. En Gràcia se tocan las calles en el mapa
import { CADA, domar, limpio, mapaDe } from './circuitos.js'
import { recorrido } from './recorrido.js'
const $ = id => document.getElementById(id), km = m => (m / 1000).toFixed(1).replace('.', ',') + ' km', CLAVE = 'carrera-circuitos', TOPE = 40
const ANCHO = 520, ALTO = 90 // metros que caben de arriba abajo al dibujar curvas y al dibujar cuestas
const puntos = m => Math.round(m / CADA) + 1

/* al: { guardado(circuito, correr) }; dibujar(alTerminar({ puntos, dib, largo } | null)) abre el mapa de Gràcia */
export function crearTaller({ almacen, mapas, foto, dibujar, alGuardar }) {
  let mios = []; try { mios = (JSON.parse(almacen.getItem(CLAVE)) ?? []).map(limpio).filter(Boolean) } catch {}
  const guardar = () => { try { almacen.setItem(CLAVE, JSON.stringify(mios)); return true } catch { return false } }
  let c, que = 'v', antes = [], traza = null, volver = null
  const lienzo = $('taller-lienzo'), x = lienzo.getContext('2d'), nota = t => { $('taller-nota').textContent = t }
  const campo = () => c.mapa !== 'gracia', medio = () => que === 'v' ? 0 : ALTO / 2 - 15, alto = () => que === 'v' ? ANCHO : ALTO
  // Una carretera al azar que ya es divertida: tres ondas de distinto largo
  function sorpresa(metros) { const n = puntos(metros), r = Math.random, onda = (a, l) => { const f = r() * 6.3; return i => a * Math.sin(i / l * 6.28 + f) }, o = [onda(90, 26 + r() * 10), onda(60, 11 + r() * 5), onda(20, 6 + r() * 3)], q = [onda(16, 22 + r() * 9), onda(9, 10 + r() * 4)], L = Array.from({ length: n }, (_, i) => i); return domar({ v: L.map(i => Math.round(o.reduce((s, f) => s + f(i), 0))), h: L.map(i => Math.round(26 + q.reduce((s, f) => s + f(i), 0))) }) }
  const nuevo = mapa => ({ id: 'm' + Date.now().toString(36), n: '', mapa, semilla: Math.floor(Math.random() * 120), metros: 3000, curvas: 1, cuestas: 1, via: sorpresa(3000), vueltas: 2, puntos: null, dib: null, largo: 0 })
  const apunta = () => { antes.push(JSON.stringify(c.via)); antes = antes.slice(-30) }
  function talla() { const r = lienzo.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1), W = Math.round(r.width * d), H = Math.round(r.height * d); if (W && (lienzo.width !== W || lienzo.height !== H)) { lienzo.width = W; lienzo.height = H } return d }
  const M = 26, X = (i, d) => M * d + (lienzo.width - 2 * M * d) * i / (c.via.v.length - 1), Y = q => lienzo.height / 2 - (q - medio()) / alto() * (lienzo.height * .92) * (que === 'v' ? -1 : 1)
  function pintar() {
    const g = !campo(); $('taller-campo').hidden = g; $('taller-barrio').hidden = !g; for (const b of $('taller-mapas').children) b.setAttribute('aria-pressed', b.value === c.mapa)
    $('taller-correr').disabled = $('taller-guardar').disabled = g && !c.puntos; if (g) { $('taller-vuelta').innerHTML = ''; if (c.dib) { const xs = c.dib.map(p => p[0]), ys = c.dib.map(p => -p[1]), a = Math.min(...xs), b = Math.min(...ys), w = Math.max(...xs) - a, h = Math.max(...ys) - b, m = Math.max(w, h) * .06; $('taller-vuelta').innerHTML = `<svg viewBox="${a - m} ${b - m} ${w + 2 * m} ${h + 2 * m}"><path d="M${c.dib.map(p => p[0].toFixed(0) + ' ' + (-p[1]).toFixed(0)).join('L')}Z" style="stroke-width:${Math.max(w, h) / 45}"/></svg>` } $('taller-largo').textContent = c.puntos ? `Vuelta de ${km(c.largo)}` : 'Toca las calles por las que quieres pasar y el juego cierra la vuelta.'; return void ($('taller-calles').textContent = c.puntos ? 'Volver a dibujar' : 'Abrir el mapa') }
    for (const [b, k] of [['taller-curvas', 'v'], ['taller-cuestas', 'h']]) $(b).setAttribute('aria-pressed', que === k)
    $('taller-metros').value = c.metros / 1000; $('taller-metros-v').textContent = km(c.metros); $('taller-saltos').value = String(c.cuestas); $('taller-atras').disabled = !antes.length
    const d = talla(), W = lienzo.width, H = lienzo.height, l = c.via[que], N = l.length; if (!W) return
    x.clearRect(0, 0, W, H); x.lineJoin = x.lineCap = 'round'; x.strokeStyle = '#ffffff1f'; x.lineWidth = d; x.fillStyle = '#ffffffb0'; x.font = `${13 * d}px Archivo,Arial,sans-serif`
    for (let k = 0; k <= c.metros; k += c.metros > 4000 ? 1000 : 500) { const i = X(k / CADA, d); x.beginPath(); x.moveTo(i, 0); x.lineTo(i, H); x.stroke(); if (k && k < c.metros - 200) x.fillText(km(k), i + 5 * d, H - 8 * d) }
    const linea = l => { x.beginPath(); l.forEach((q, i) => i ? x.lineTo(X(i, d), Y(q)) : x.moveTo(X(0, d), Y(q))) }, tono = getComputedStyle($('taller')).getPropertyValue('--tono')
    if (que === 'h') { linea(l); x.lineTo(X(N - 1, d), H); x.lineTo(X(0, d), H); x.closePath(); x.globalAlpha = .28; x.fillStyle = tono; x.fill(); x.globalAlpha = 1; linea(l); x.strokeStyle = tono; x.lineWidth = 5 * d; x.stroke() }
    else { linea(l); x.strokeStyle = '#0b0d10'; x.lineWidth = 22 * d; x.stroke(); x.strokeStyle = tono; x.lineWidth = 16 * d; x.stroke(); x.setLineDash([9 * d, 12 * d]); x.strokeStyle = '#0b0d10aa'; x.lineWidth = 2 * d; x.stroke(); x.setLineDash([]) }
    x.fillStyle = '#fff'; x.beginPath(); x.arc(X(0, d), Y(l[0]), 9 * d, 0, 7); x.fill(); { const a = X(N - 1, d), b = Y(l[N - 1]), k = 6 * d; for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) { x.fillStyle = (i + j) % 2 ? '#fff' : '#0b0d10'; x.fillRect(a - k + j * k, b - 3 * k + i * k, k, k) } }
  }
  // El dedo manda en la altura de cada punto por el que pasa; al soltar se suaviza lo que un coche no podría tomar
  const donde = e => { const r = lienzo.getBoundingClientRect(), d = lienzo.width / r.width, i = ((e.clientX - r.left) * d - M * d) / (lienzo.width - 2 * M * d) * (c.via.v.length - 1), q = (lienzo.height / 2 - (e.clientY - r.top) * d) / (lienzo.height * .92) * alto() * (que === 'v' ? -1 : 1) + medio(); return [Math.min(c.via.v.length - 1, Math.max(0, i)), Math.min(medio() + alto() / 2, Math.max(medio() - alto() / 2, q))] }
  lienzo.onpointerdown = e => { lienzo.setPointerCapture(e.pointerId); apunta(); traza = donde(e); c.via = { ...c.via, [que]: [...c.via[que]] }; mueve(e) }
  const mueve = e => { if (!traza) return; const [i1, q1] = donde(e), [i0, q0] = traza, a = Math.round(Math.min(i0, i1)), b = Math.round(Math.max(i0, i1)); for (let i = a; i <= b; i++) { const t = Math.abs(i1 - i0) < 1e-6 ? 1 : Math.min(1, Math.max(0, (i - i0) / (i1 - i0))); c.via[que][i] = q0 + (q1 - q0) * t } traza = [i1, q1]; pintar() }
  lienzo.onpointermove = mueve; lienzo.onlostpointercapture = () => { if (!traza) return; traza = null; c.via = domar(c.via); pintar() }
  const boton = (id, f) => { $(id).onclick = f }
  boton('taller-curvas', () => { que = 'v'; pintar() }); boton('taller-cuestas', () => { que = 'h'; pintar() }); boton('taller-atras', () => { c.via = JSON.parse(antes.pop()); c.metros = (c.via.v.length - 1) * CADA; pintar() })
  boton('taller-recta', () => { apunta(); c.via = { ...c.via, [que]: c.via[que].map(() => 0) }; pintar() }); boton('taller-azar', () => { apunta(); c.via = sorpresa(c.metros); c.semilla = Math.floor(Math.random() * 120); pintar() })
  // Al cambiar el largo se conserva el dibujo: se recorta o se le añade recta
  $('taller-metros').oninput = e => { const metros = Math.round(e.target.value * 1000 / CADA) * CADA, n = puntos(metros), cabe = l => domar({ v: Array.from({ length: n }, (_, i) => l[Math.min(i, l.length - 1)]), h: Array(n).fill(0) }).v, h = Array.from({ length: n }, (_, i) => c.via.h[Math.min(i, c.via.h.length - 1)]); c.metros = metros; c.via = domar({ v: cabe(c.via.v), h }); pintar() }
  $('taller-saltos').onchange = e => { c.cuestas = +e.target.value }; $('taller-vueltas').onchange = e => { c.vueltas = +e.target.value }; $('taller-nombre').oninput = e => { c.n = e.target.value }
  $('taller-mapas').append(...Object.keys(mapas).map(m => { const b = document.createElement('button'), i = new Image(); b.value = m; b.type = 'button'; i.src = foto(m, true); i.alt = ''; b.append(i, mapas[m].titulo); b.onclick = () => { c.mapa = m; $('taller').dataset.mapa = m; pintar() }; return b }))
  boton('taller-calles', async () => { nota('Abriendo el mapa…'); try { await dibujar(p => { nota(''); if (p) Object.assign(c, p); pintar() }) } catch { nota('No se ha podido abrir el mapa. Revisa la conexión.') } })
  const cierra = () => { $('taller').hidden = true; volver?.focus?.() }
  function acaba(correr) {
    const r = limpio(campo() ? { ...c, puntos: undefined } : c); if (!r) return nota('Falta dibujar la vuelta.'); const k = mios.findIndex(o => o.id === r.id); if (k < 0 && mios.length >= TOPE) return nota(`Ya tienes ${TOPE} circuitos. Borra alguno para guardar otro.`)
    if (!r.n || r.n === 'Mi circuito') r.n = 'Circuito ' + (k < 0 ? mios.length + 1 : k + 1); k < 0 ? mios.unshift(r) : mios[k] = r; const bien = guardar(); cierra(); alGuardar(r, correr, bien ? '' : 'Este visor no deja guardar: el circuito dura hasta que cierres el juego.')
  }
  boton('taller-guardar', () => acaba(false)); boton('taller-correr', () => acaba(true)); boton('cerrar-taller', cierra); addEventListener('resize', () => { if (!$('taller').hidden) pintar() })
  return {
    get mios() { return mios }, borrar(id) { mios = mios.filter(o => o.id !== id); guardar() },
    // Sin circuito, empieza uno nuevo en ese mapa. Los de antes, que solo tenían curvas y cuestas a ojo, se pasan a dibujo
    abrir(q, mapa = 'desierto') {
      volver = document.activeElement; c = q ? { ...nuevo(q.mapa), ...structuredClone(q) } : nuevo(mapa); if (q && campo() && !q.via) { const m = Math.min(6000, Math.max(1200, Math.round(q.metros / CADA) * CADA)), r = recorrido(mapaDe(mapas[q.mapa], q), q.semilla, m, puntos(m)), a = r.linea[0][1]; Object.assign(c, { metros: m, via: domar({ v: r.linea.map(p => Math.round(p[1] - a)), h: r.linea.map(() => 0) }) }) }
      que = 'v'; antes = []; nota(''); $('taller-titulo').textContent = q ? 'Editar circuito' : 'Crear circuito'; $('taller-nombre').value = q?.n ?? ''; $('taller-vueltas').value = String(c.vueltas); $('taller').dataset.mapa = c.mapa; $('taller').hidden = false; pintar(); $('cerrar-taller').focus({ preventScroll: true })
    },
  }
}
