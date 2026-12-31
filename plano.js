// El barrio real para las físicas: alturas, calles y paredes. x = este, y = norte, en metros desde la plaça de Lesseps.
// Los datos salen de Blender (scripts/alturas.py, construir_gracia.py y exportar.py).
import { suave } from './ruido.js'
export const LADO = 120 // metros de cada sector
const CELDA = 10, clave = (x, y) => Math.floor(x / CELDA) * 4096 + Math.floor(y / CELDA)
export const sectorDe = (x, y) => Math.floor(x / LADO) + '_' + Math.floor(y / LADO)

export function crearPlano({ red, alturas, cotas, circuito }) {
  const vias = new Map(), muros = new Map(), sectores = new Map()
  const guardar = (mapa, x0, y0, x1, y1, margen, dato) => {
    for (let i = Math.floor((Math.min(x0, x1) - margen) / CELDA); i <= Math.floor((Math.max(x0, x1) + margen) / CELDA); i++)
      for (let j = Math.floor((Math.min(y0, y1) - margen) / CELDA); j <= Math.floor((Math.max(y0, y1) + margen) / CELDA); j++) {
        const k = i * 4096 + j; if (!mapa.has(k)) mapa.set(k, []); mapa.get(k).push(dato)
      }
  }
  red.forEach(via => { for (let i = 1; i < via.p.length; i++) { const [ax, ay] = via.p[i - 1], [bx, by] = via.p[i]; guardar(vias, ax, ay, bx, by, 13, { via, ax, ay, bx, by }) } })

  function altura(x, y) {
    const u = (x - alturas.x0) / alturas.paso, v = (y - alturas.y0) / alturas.paso, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, H = (i, j) => { const h = cotas[Math.min(alturas.h - 1, Math.max(0, j)) * alturas.w + Math.min(alturas.w - 1, Math.max(0, i))]; return h === -32768 ? 0 : h / 100 }
    return (H(i, j) * (1 - a) + H(i + 1, j) * a) * (1 - b) + (H(i, j + 1) * (1 - a) + H(i + 1, j + 1) * a) * b
  }
  // Calle más cercana; borde < 0 = dentro de la calzada
  function calle(x, y) {
    let mejor = null, borde = 1e9, dist = 1e9
    for (const t of vias.get(clave(x, y)) ?? []) {
      const dx = t.bx - t.ax, dy = t.by - t.ay, L2 = dx * dx + dy * dy || 1, u = Math.min(1, Math.max(0, ((x - t.ax) * dx + (y - t.ay) * dy) / L2))
      const ex = x - t.ax - dx * u, ey = y - t.ay - dy * u, d = Math.hypot(ex, ey), b = d - t.via.ancho[ey * dx - ex * dy > 0 ? 0 : 1]
      if (b < borde) { borde = b; mejor = t; dist = d }
    }
    return { via: mejor?.via, tramo: mejor, borde, dist }
  }
  const superficie = (x, y) => { const c = calle(x, y); return c.borde > .2 ? 'acera' : c.via.unica ? 'adoquin' : 'asfalto' }

  return {
    red, circuito, altura, calle, superficie,
    // Altura de rodadura: la acera queda 13 cm por encima, con el bordillo en rampa corta
    enMalla: (x, y) => altura(x, y) + .07 + .13 * suave(-.1, .5, calle(x, y).borde),
    hay: (x, y) => sectores.has(sectorDe(x, y)),
    ponerSector(id, [cx, cy], bloques) {
      if (sectores.has(id)) return
      const suyos = new Set()
      for (const { p, abierto } of bloques) p.forEach(([x0, y0], i) => { if (abierto && i === p.length - 1) return; const [x1, y1] = p[(i + 1) % p.length], t = [x0 + cx, y0 + cy, x1 + cx, y1 + cy]; suyos.add(t); guardar(muros, ...t, .5, t) })
      sectores.set(id, suyos)
    },
    // Quita las paredes de un coche aparcado: solo las que caben enteras en un círculo
    quitarMuros(x, y, r) { const k0 = clave(x, y); for (const [k, l] of muros) { if (Math.abs(Math.floor(k / 4096) - Math.floor(k0 / 4096)) > 2) continue; const q = l.filter(([ax, ay, bx, by]) => Math.hypot(ax - x, ay - y) > r || Math.hypot(bx - x, by - y) > r); if (q.length !== l.length) muros.set(k, q) } },
    quitarSector(id) {
      const suyos = sectores.get(id); if (!suyos) return
      sectores.delete(id)
      for (const [k, l] of muros) { const q = l.filter(t => !suyos.has(t)); if (q.length) muros.set(k, q); else muros.delete(k) }
    },
    // Cuánto hay que mover un círculo para sacarlo de las paredes
    chocar(x, y, r) {
      let sx = 0, sy = 0
      for (const dx of [-r, r]) for (const dy of [-r, r]) for (const [ax, ay, bx, by] of muros.get(clave(x + dx, y + dy)) ?? []) {
        const ex = bx - ax, ey = by - ay, u = Math.min(1, Math.max(0, ((x + sx - ax) * ex + (y + sy - ay) * ey) / (ex * ex + ey * ey || 1))), px = x + sx - ax - ex * u, py = y + sy - ay - ey * u, d = Math.hypot(px, py)
        if (d < r && d > 1e-6) { sx += px / d * (r - d); sy += py / d * (r - d) }
      }
      return [sx, sy]
    },
    // Metros libres en una dirección, para que la cámara no atraviese edificios
    rayo(x, y, dx, dy, max) {
      let t = max; const vistos = new Set()
      for (let m = 0; m <= max; m += CELDA / 2) for (const s of muros.get(clave(x + dx * m, y + dy * m)) ?? []) {
        if (vistos.has(s)) continue
        vistos.add(s)
        const [ax, ay, bx, by] = s, ex = bx - ax, ey = by - ay, det = dx * ey - dy * ex
        if (Math.abs(det) < 1e-9) continue
        const u = ((ax - x) * ey - (ay - y) * ex) / det, w = ((ax - x) * dy - (ay - y) * dx) / det
        if (u > 0 && u < t && w >= 0 && w <= 1) t = u
      }
      return t
    },
  }
}
