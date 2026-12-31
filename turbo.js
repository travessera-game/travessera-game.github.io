// Turbo: se recoge en la pista, se guardan hasta tres y se gasta cuando se quiere. Sin dibujo; la botella que se ve está en turbo_vista.js
import { centro, azar } from './trazado.js'
export const CABEN = 3, DURA = 2.4
const CADA = 210, VUELVE = 9

// Los sitios más cercanos: [{ id, x, s }]. En los mapas de campo salen de la distancia recorrida; en Gràcia, del circuito
export function sitiosTurbo(carrera, c, delante = 420, detras = 30) {
  const { mapa, plano } = carrera
  if (plano) {
    if (carrera.modo === 'libre') return []
    const k = plano.circuito, l = carrera.sitiosT ??= Array.from({ length: Math.floor(k.largo / CADA) }, (_, i) => { const n = Math.floor((i + .5) * CADA / k.paso) % k.p.length, [ax, ay] = k.p[n], [bx, by] = k.p[(n + 1) % k.p.length], h = Math.hypot(bx - ax, by - ay) || 1, o = (azar(i) - .5) * Math.max(0, k.libre[n] - 1.2) * 1.4; return { id: i, u: n * k.paso, d: o, x: ax + (by - ay) / h * o, s: ay - (bx - ax) / h * o } })
    return l.filter(p => Math.hypot(p.x - c.x, p.s - c.s) < 160)
  }
  const r = []
  for (let k = Math.floor((c.s - detras) / CADA) - 1; k * CADA < c.s + delante; k++) { const s = k * CADA + 60 * azar(k + .7); if (s > c.s - detras && s < c.s + delante) r.push({ id: k, s, x: centro(s) + (azar(k * 1.7) - .5) * mapa.mediaPista * 1.5 }) }
  return r
}
export const hayTurbo = (carrera, id) => (carrera.tomados?.get(id) ?? -99) + VUELVE < (carrera.reloj ?? 0)

// pide: el jugador acaba de pulsar turbo. punta: velocidad máxima normal del mapa
export function avanzarTurbo(carrera, pide, punta, dt) {
  carrera.tomados ??= new Map()
  const yo = carrera.coches[0], lejos = c => carrera.plano ? (c.u ?? 0) - (yo.u ?? 0) : c.s - yo.s // el que ya va escapado no gasta turbo: así la carrera sigue viva
  carrera.coches.forEach((c, i) => {
    if (c.remoto || !i && c.modelo) return
// Cada coche tiene sus botellas: que un rival coja la suya no te quita la tuya. Cuenta cuando la toca la carrocería
    const cogidos = i ? c.tomados ??= new Map() : carrera.tomados, sen = Math.sin(c.ang), cos = Math.cos(c.ang)
    if ((!c.aire || i === 0) && (c.turbo ?? 0) < CABEN) for (const p of sitiosTurbo(carrera, c, 12, 12)) {
      const dx = p.x - c.x, ds = p.s - c.s; if (Math.abs(dx * cos - ds * sen) < 1.9 && Math.abs(dx * sen + ds * cos) < 1.5 && (cogidos.get(p.id) ?? -99) + VUELVE < carrera.reloj) { cogidos.set(p.id, carrera.reloj); c.turbo = (c.turbo ?? 0) + 1; c.recoge = true }
    }
    if (c.turbo > 0 && !(c.impulso > 0) && (i ? c.recta !== false && !carrera.facil && lejos(c) < 80 && Math.random() < (c.v < punta * 1.05 ? 1.3 : .3) * dt : pide)) { c.turbo--; c.impulso = DURA; c.enciende = true }
    if (c.impulso > 0) { c.impulso = Math.max(0, c.impulso - dt); if (!c.aire && c.v > -1) c.v += Math.max(0, 1 - c.v / (punta * 1.4)) * 46 * dt }
  })
}
