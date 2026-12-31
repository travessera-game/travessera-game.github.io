// Circuitos con nombre: los que propone el juego, los que crea cada uno y los dos del día. Sin dibujo.
// De campo: { id, n, mapa, semilla, metros, curvas, cuestas } (curvas y cuestas multiplican las del mapa). De Gràcia: { id, n, mapa: 'gracia', puntos: [[x, y]…] | null (el de siempre), vueltas }
import { azar } from './aparcados_lado.js'
import { empiezo } from './trazado.js'
const campo = (id, n, mapa, semilla, metros, curvas = 1, cuestas = 1) => ({ id, n, mapa, semilla, metros, curvas, cuestas }), barrio = (id, n, vueltas, puntos = null) => ({ id, n, mapa: 'gracia', vueltas, puntos })
export const PROPUESTOS = [
  campo('d1', 'La recta del bidón', 'desierto', 12, 3000, .5, .8), campo('d2', 'Mar de dunas', 'desierto', 47, 4500, 1, 1.35), campo('d3', 'La serpiente', 'desierto', 83, 6000, 1.45, 1),
  campo('j1', 'Vado del río', 'jungla', 21, 3000), campo('j2', 'Raíces', 'jungla', 66, 4500, 1.4, 1.2), campo('j3', 'La gran travesía', 'jungla', 95, 8000, 1.1, 1.3),
  campo('n1', 'Bajada blanca', 'nieve', 9, 3000, .7, 1.3), campo('n2', 'Placas de hielo', 'nieve', 52, 4500, 1.2, 1), campo('n3', 'El puerto', 'nieve', 101, 7000, 1.45, 1.4),
  barrio('g1', 'Vuelta clásica', 2), barrio('g2', 'De la Travessera a Lesseps', 1, [[451, -709], [1, -13], [74, 173], [664, -532]]),
  barrio('g3', 'Los dos torrentes', 1, [[664, -532], [74, 173], [522, 443], [1023, -241]]), barrio('g4', 'La gran vuelta', 1, [[451, -709], [1, -13], [646, 547], [1062, -53], [1130, -153]]),
]
const LIM = { semilla: [0, 119], metros: [1000, 15000], curvas: [.3, 1.5], cuestas: [.3, 1.5], vueltas: [1, 5] }, entre = (v, [a, b]) => Math.min(b, Math.max(a, Number.isFinite(+v) ? +v : a))
// Carretera dibujada con el dedo: un lateral y una altura cada CADA metros. Se suaviza hasta que un coche pueda tomarla
export const CADA = 60
const suaviza = (l, salto, dobla) => {
  let v = [...l]
  for (let k = 0; k < 400; k++) {
    let mal = 0; const paso = i => { const d = v[i + 1] - v[i], e = Math.abs(d) - salto; if (e > .5) { mal = 1; const m = Math.sign(d) * e / 2; v[i] += m; v[i + 1] -= m } }
    for (let i = 0; i < v.length - 1; i++) paso(i); for (let i = v.length - 2; i >= 0; i--) paso(i)
    for (let i = 1; i < v.length - 1; i++) { const q = v[i - 1] - 2 * v[i] + v[i + 1], e = Math.abs(q) - dobla; if (e > .5) { mal = 1; const m = Math.sign(q) * e / 4; v[i] += 2 * m; v[i - 1] -= m; v[i + 1] -= m } }
    if (!mal) break
  }
  return v.map(Math.round)
}
const suave = (l, salto, dobla) => l.every((q, i) => Math.abs(q) < 3000 && (!i || Math.abs(q - l[i - 1]) <= salto) && (i < 2 || Math.abs(q - 2 * l[i - 1] + l[i - 2]) <= dobla))
export const domar = ({ v, h }) => suave(v, 41, 57) && suave(h, 12, 12) ? { v, h } : ({ v: suaviza(v.map(x => entre(x, [-2000, 2000])), 38, 52), h: suaviza(h.map(x => entre(x, [-60, 120])), 9, 7) })
// Lo guardado en el navegador puede venir roto o de otra versión
export function limpio(c) {
  if (!c || !['desierto', 'jungla', 'nieve', 'gracia'].includes(c.mapa)) return null
  const r = { id: String(c.id), n: String(c.n ?? '').trim().slice(0, 28) || 'Mi circuito', mapa: c.mapa }
  if (c.mapa !== 'gracia') {
    Object.assign(r, { semilla: Math.round(entre(c.semilla, LIM.semilla)), metros: entre(c.metros, LIM.metros), curvas: entre(c.curvas, LIM.curvas), cuestas: entre(c.cuestas, LIM.cuestas) }); if (!c.via) return r
    const metros = Math.round(entre(c.metros, [1200, 6000]) / CADA) * CADA, n = metros / CADA + 1, bien = l => Array.isArray(l) && l.length === n && l.every(Number.isFinite)
    return bien(c.via.v) && bien(c.via.h) ? { ...r, metros, via: domar(c.via) } : r
  }
  const puntos = c.puntos && c.puntos.filter(p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite)).slice(0, 24); return puntos && puntos.length < 3 ? null : { ...r, puntos: puntos ?? null, vueltas: Math.round(entre(c.vueltas, LIM.vueltas)), ...puntos && Array.isArray(c.dib) && c.dib.length > 3 && c.dib.length < 90 && c.dib.every(p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite)) ? { dib: c.dib, largo: entre(c.largo, [100, 30000]) } : {} }
}
export const mapaDe = (mapa, c) => !c || mapa.ciudad ? mapa : c.via ? { ...mapa, curvas: 0, quiebro: 0, via: { desde: empiezo(mapa, c.semilla) + 62, paso: CADA, ...c.via }, desnivel: (mapa.desnivel ?? 0) * .35, dunas: mapa.dunas && mapa.dunas * Math.min(1.25, c.cuestas), salto: mapa.salto && mapa.salto * c.cuestas } : { ...mapa, curvas: (mapa.curvas ?? 1) * c.curvas, quiebro: mapa.quiebro * Math.min(1.25, .5 + .5 * c.curvas), desnivel: (mapa.desnivel ?? 0) * c.cuestas, dunas: mapa.dunas && mapa.dunas * Math.min(1.25, c.cuestas), salto: mapa.salto && mapa.salto * c.cuestas }

// El día cambia a medianoche de aquí, para todo el mundo a la vez: un solo circuito, el mismo para todos
export const hoy = (d = new Date()) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Madrid' }).format(d)
export function delDia(dia) {
  const k = [...dia].reduce((h, q) => Math.imul(h ^ q.charCodeAt(0), 16777619) >>> 0, 2166136261) % 99991, c = PROPUESTOS[Math.floor(azar(k, 1, 1) * PROPUESTOS.length)]
  return { ...c, ...c.mapa !== 'gracia' && { semilla: Math.floor(azar(k, 3, 0) * 120) }, id: dia + '-1', diario: true }
}

// Puntos tocados en el mapa → vuelta cerrada por las calles reales. null si no sale nada que se pueda correr
export function caminoCerrado(puntos, rutas) {
  const o = []; for (let i = 0; i < puntos.length; i++) { const r = rutas(...puntos[i], ...puntos[(i + 1) % puntos.length], 2); if (!r) return null; for (const p of r) if (!o.length || Math.hypot(p[0] - o.at(-1)[0], p[1] - o.at(-1)[1]) > .5) o.push(p) }
  // Ir y volver por la misma calle sería una media vuelta en seco: esos rabos se quitan
  const igual = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < .6
  for (let k = true; k && o.length > 2;) { k = false; for (let i = 0; i < o.length && o.length > 2; i++) { const n = o.length; if (igual(o[i], o[(i + 1) % n])) { o.splice(i, 1); k = true; i-- } else if (igual(o[(i + n - 1) % n], o[(i + 1) % n])) { o.splice(i, 1); k = true; i-- } } }
  return o.length > 3 ? o : null
}
export const largoDe = p => p.reduce((s, q, i) => { const r = p[(i + 1) % p.length]; return s + Math.hypot(r[0] - q[0], r[1] - q[1]) }, 0)
// Lo mismo que hace montar.mjs con el circuito de siempre, pero con el ancho de las calles en vez de las paredes, que aquí aún no están cargadas
export function crearCircuito(camino, plano) {
  const paso = (q, m) => { const o = [], n = q.length; let r = 0; for (let i = 0; i < n; i++) { const [ax, ay] = q[i], [bx, by] = q[(i + 1) % n], l = Math.hypot(bx - ax, by - ay); let t = r; for (; t < l; t += m) o.push([ax + (bx - ax) * t / l, ay + (by - ay) * t / l]); r = t - l } return o }
  let C = paso(camino, 2); const vecino = (C, i, k) => C[(i + k + C.length) % C.length]
  for (let k = 0; k < 14; k++) C = C.map((p, i) => { const a = vecino(C, i, -1), c = vecino(C, i, 1); return [(a[0] + 2 * p[0] + c[0]) / 4, (a[1] + 2 * p[1] + c[1]) / 4] })
  C = paso(C, 2); const n = C.length, largo = largoDe(C)
  const libre = C.map(([x, y]) => Math.min(9, Math.max(1.5, .7 - plano.calle(x, y).borde))), v = C.map((p, i) => { const a = vecino(C, i, -4), c = vecino(C, i, 4); let g = Math.abs(Math.atan2(c[0] - p[0], c[1] - p[1]) - Math.atan2(p[0] - a[0], p[1] - a[1])); if (g > Math.PI) g = 2 * Math.PI - g; return Math.min(36, Math.sqrt(9 / Math.max(g / 8, .004))) })
  for (let k = 0; k < 2; k++) for (let i = n - 1; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[(i + 1) % n] ** 2 + 40))
  return { paso: largo / n, largo, p: C, libre, v }
}
