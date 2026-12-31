// El jugador a pie: bajar del coche, andar, correr y volver a subir. Usa los mismos campos que un coche para que la cámara y el resto lo sigan igual.
import { centro } from './trazado.js'
const RADIO = .3, corto = a => a - 6.283185 * Math.round(a / 6.283185), ALCANCE = 2.7
export const PASO = 1.7, CARRERA = 5

// Al lado del conductor; si hay pared, al otro lado, y si no, detrás. null = no hay sitio
export function bajarse(c, plano, suelo) {
  const sen = Math.sin(c.ang), cos = Math.cos(c.ang)
  for (const [l, d] of [[0, -1.45], [0, 1.45], [-2.7, 0], [2.7, 0]]) {
    const x = c.x + sen * l + cos * d, s = c.s + cos * l - sen * d
    if (!plano.hay(x, s) || Math.hypot(...plano.chocar(x, s, RADIO)) > .02 || pared(plano, c, x, s)) continue
    return { pie: true, x, s, ang: c.ang, dir: c.ang, y: suelo.enMalla(x - centro(s), s), v: 0, tipo: 2, escala: 1, colores: [.1, .3, .45, .1, .5], clip: 'Parado', antes: 'Parado', fase: 0, faseAntes: 0, mezcla: 1 }
  }
  return null
}
// Un hueco al otro lado de un muro fino no vale
const pared = (plano, c, x, s) => { for (let k = .2; k < 1; k += .2) if (Math.hypot(...plano.chocar(c.x + (x - c.x) * k, c.s + (s - c.s) * k, .1)) > .01) return true; return false }
export const cercaDe = (p, c, largo = 4.2) => { const dx = p.x - c.x, ds = p.s - c.s, l = dx * Math.sin(c.ang) + ds * Math.cos(c.ang); return Math.hypot(dx - Math.sin(c.ang) * Math.max(-1.6, Math.min(1.6, l)), ds - Math.cos(c.ang) * Math.max(-1.6, Math.min(1.6, l))) < ALCANCE }

// camara = hacia dónde mira la cámara: se anda en la dirección que se pulsa. Sin ella (volante), se gira como un coche. apunta: anda de lado sin dejar de mirar al frente
export function andar(p, mando, corre, coche, plano, suelo, dt, camara, apunta) {
  let meta
  if (camara === undefined) { p.ang = p.dir = corto(p.ang + mando.giro * 2.6 * dt); meta = mando.gas > 0 ? mando.fino ? mando.gas * CARRERA : corre ? CARRERA : PASO : mando.gas * 1.1 }
  else {
    const m = Math.min(1, Math.hypot(mando.giro, mando.gas)), quiere = camara + Math.atan2(mando.giro, mando.gas); meta = m < .12 ? 0 : (apunta ? 1.2 : corre ? CARRERA + .4 : 1.95) * m
    const f = corto((apunta ? camara : quiere) - p.ang); if (meta || apunta) p.ang = corto(p.ang + f * Math.min(1, 11 * dt)); p.dir = meta ? corto(p.dir + corto(quiere - p.dir) * Math.min(1, 11 * dt)) : p.ang; if (!apunta && Math.abs(f) > 1.6) meta *= .35
  }
  p.v += (meta - p.v) * Math.min(1, 9 * dt); if (Math.abs(p.v) < .03) p.v = 0
  const pasos = Math.ceil(Math.abs(p.v) * dt / .15) || 1
  for (let k = 0; k < pasos; k++) {
    const nx = p.x + Math.sin(p.dir) * p.v * dt / pasos, ns = p.s + Math.cos(p.dir) * p.v * dt / pasos
    if (!plano.hay(nx, ns)) break
    p.x = nx; p.s = ns
    const [ex, es] = plano.chocar(p.x, p.s, RADIO); p.x += ex; p.s += es
    for (const q of Array.isArray(coche) ? coche : [coche]) if (Math.abs(q.x - p.x) < 9 && Math.abs(q.s - p.s) < 9) for (let l = (q.largo ?? 4.4) / 2 - .95; l >= 1 - (q.largo ?? 4.4) / 2; l -= 1.15) { const coche = q, cx = coche.x + Math.sin(coche.ang) * l, cs = coche.s + Math.cos(coche.ang) * l, d = Math.hypot(p.x - cx, p.s - cs) || .01, m = .95 + RADIO - d; if (m > 0) { p.x += (p.x - cx) / d * m; p.s += (p.s - cs) / d * m } }
  }
  const y = suelo.enMalla(p.x - centro(p.s), p.s); p.y += (y - p.y) * Math.min(1, 14 * dt)
  const a = Math.abs(p.v), clip = apunta ? a < .15 ? 'Apuntar' : 'ApuntarAndar' : a < .15 ? 'Parado' : a < 2.2 ? 'Caminar' : p.armado ? 'CorrerArma' : 'Prisa'
  if (clip !== p.clip) { p.antes = p.clip; p.faseAntes = p.fase; p.clip = clip; p.mezcla = 0 }
  p.mezcla = Math.min(1, p.mezcla + dt / .2); p.fase += dt * (clip === 'Parado' || clip === 'Apuntar' ? 1 : p.v / (clip === 'Caminar' ? 1.22 : clip === 'ApuntarAndar' ? .9 : 2.47))
}
