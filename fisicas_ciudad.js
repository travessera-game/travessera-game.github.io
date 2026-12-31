// Conducción en el barrio: se puede ir a cualquier parte, dar la vuelta y chocar. Los coches usan los mismos campos que en
// fisicas.js, con x = este y s = norte, así que la cámara, el polvo y los vehículos funcionan igual en todos los mapas.
import { fijarTrazado } from './trazado.js'
import { apoyar, ayudar, conAmigos, espectro, puesto, rebufo, DISTANCIAS } from './fisicas.js'
import { avanzarTurbo } from './turbo.js'
import { NEUTRO } from './garaje.js'
import { conducirReal } from './dinamica.js'

export const V_CIUDAD = 42 // m/s
// Cómo responde cada suelo: agarre bajo = derrapa; frena = eficacia del freno; roce = cuánto retiene
const SUELOS = { asfalto: { agarre: 8.5, frena: 1, roce: 0, sucio: .0006 }, adoquin: { agarre: 5.5, frena: .8, roce: .03, sucio: .002 }, acera: { agarre: 6, frena: .85, roce: .22, sucio: .012 } }
const limitar = (n, a, b) => Math.min(b, Math.max(a, n)), corto = a => a - 6.283185 * Math.round(a / 6.283185)

export function nuevaCarreraCiudad(mapa, plano, modo, op = {}) {
  fijarTrazado({ curvas: 0, desnivel: 0, charco: [1, 1], mediaPista: 1 })
  const c = plano.circuito, n = c.p.length, base = { y: 0, vy: 0, aire: false, v: 0, giro: 0, cabeceo: 0, balanceo: 0, zona: null, limpio: true, sucio: 0 }
  const coches = Array.from({ length: modo === 'libre' || op.solo ? 1 : op.amigos ?? 6 }, (_, i) => {
    // El jugador (0) sale el último de la parrilla; con amigos, en el sitio que toque
    const p = op.amigos ? (i + op.sitio) % op.amigos : i, u = (n - 4 * (6 - p) + n) % n, lado = (p % 2 ? 1 : -1) * Math.min(1.3, c.libre[u] - 1), q = enCircuito(c, u * c.paso, lado)
    return { ...base, i, ...(op.amigos && i ? { remoto: true } : {}), u: -4 * (6 - p) * c.paso, d: lado, carril: lado, ritmo: (.83 + i * .035) * (op.facil ? .81 : 1), x: q.x, s: q.y, ang: q.ang, dir: q.ang, y: plano.enMalla(q.x, q.y) }
  })
  if (op.fantasma) coches.push(espectro(coches[0]))
  const carrera = { solo: op.solo, facil: op.facil && !op.solo && modo !== 'libre', mapa, suelo: plano, plano, modo, coches, espera: modo === 'libre' ? 0 : 3, lista: false, fin: 0, reloj: 0, vueltas: op.vueltas ?? DISTANCIAS[op.distancia]?.vueltas ?? 3 }
  if (modo !== 'libre') return carrera
  if (op.sitio) { const q = enCircuito(c, (n - 24) * c.paso + op.sitio * 7, coches[0].d); Object.assign(coches[0], { x: q.x, s: q.y, ang: q.ang, dir: q.ang, y: plano.enMalla(q.x, q.y) }) }
  return conAmigos(carrera, op)
}

// Punto del circuito a u metros de la salida, desplazado a la derecha
export function enCircuito({ p, paso }, u, lado = 0) {
  const n = p.length, f = ((u / paso) % n + n) % n, i = Math.floor(f), t = f - i, [ax, ay] = p[i % n], [bx, by] = p[(i + 1) % n], [cx, cy] = p[(i + 2) % n], [zx, zy] = p[(i + n - 1) % n]
  const a0 = Math.atan2(bx - zx, by - zy), ang = a0 + corto(Math.atan2(cx - ax, cy - ay) - a0) * t
  return { x: ax + (bx - ax) * t + Math.cos(ang) * lado, y: ay + (by - ay) * t - Math.sin(ang) * lado, ang }
}

export const vuelta = c => limitar(Math.floor(c.coches[0].u / c.plano.circuito.largo) + 1, 1, c.vueltas)

export function avanzarCiudad(carrera, mando, dt) {
  const { coches, plano } = carrera
  if (!carrera.lista) return
  if (carrera.espera > 0) { if (!carrera.esperando) carrera.espera -= dt }
  else {
    carrera.reloj += dt
    const c = coches[0]; c.tunel = plano.tunel?.de(c.x, c.s, c.y, c.tunel) ?? null
    if (carrera.facil) { const k = plano.circuito, q = enCircuito(k, c.u + 7 + Math.abs(c.v) * .5, limitar(c.d, -1.5, 1.5)); mando = ayudar(mando, limitar(corto(Math.atan2(q.x - c.x, q.y - c.s) - c.dir) * 2.6, -1, 1)) }
    if (carrera.modo === 'libre') conducirReal(c, mando, c.tunel ?? plano, dt, desplazar); else conducir(c, c.fin ? { gas: c.v > 3 ? -.4 : 0, giro: mando.giro } : mando, c.tunel ?? plano, dt)
    if (carrera.modo !== 'libre') {
      seguirVuelta(coches[0], plano.circuito)
      for (const r of coches.slice(1)) if (r.fantasma) continue; else if (r.remoto) seguirVuelta(r, plano.circuito); else rival(r, coches, plano.circuito, dt, carrera.sitiosT)
      rebufo(coches, dt); topes(coches.filter(c => !c.fantasma), plano)
      avanzarTurbo(carrera, mando.turbo && !coches[0].fin, V_CIUDAD, dt)
      for (const c of coches) if (!c.fin && !c.remoto && c.u >= plano.circuito.largo * carrera.vueltas) { c.fin = carrera.reloj - Math.min(dt, (c.u - plano.circuito.largo * carrera.vueltas) / Math.max(1, c.v)); if (!c.i) carrera.fin = puesto(carrera) }
    }
  }
  for (const c of coches) apoyar(c, { enMalla: (x, y) => (c.tunel ?? plano).enMalla(x, y) }, dt)
}

export function conducir(c, mando, plano, dt) {
  const suelo = plano.superficie(c.x, c.s), s = SUELOS[suelo] ?? suelo, t = c.tune ?? NEUTRO, punta = (plano.punta ?? V_CIUDAD) * t.punta, signo = Math.sign(c.v) || 1
  c.sucio = limitar(c.sucio + s.sucio * Math.abs(c.v) * dt / 5, 0, 1)
  if (!c.aire) {
    // gas y freno pueden ser parciales (pedales)
    const gas = Math.max(0, mando.gas) * (c.averia ? .25 : 1), freno = Math.max(0, -mando.gas)
    if (gas) c.v += (c.v < 0 ? 26 : (plano.empuje ?? 13) * t.acelera * (1 - c.v / punta)) * gas * dt
    if (freno) { if (c.v > .4) c.v = Math.max(0, c.v - 30 * s.frena * freno * dt); else c.v = Math.max(-9, c.v - 7 * freno * dt) }
    if (!gas && !freno) c.v -= signo * Math.min(Math.abs(c.v), 4 * dt)
    c.v -= c.v * Math.min(1, s.roce * t.blando * dt)
    if (Math.abs(c.v) > 1) c.v -= 9 * Math.sin(c.cabeceo) * dt
    c.giro += (mando.giro - c.giro) * Math.min(1, (mando.fino ? 20 : 8) * dt)
    // Radio mínimo de unos 5 m; a más velocidad, menos giro
    c.ang = corto(c.ang + c.giro * Math.min(1.9, Math.abs(c.v) / 5) / (1 + Math.abs(c.v) / 24) * signo * dt)
    const patina = corto(c.ang - c.dir)
    c.dir = corto(c.dir + patina * Math.min(1, s.agarre * t.agarre * (mando.mano ? .22 : 1) * dt)); if (mando.mano) c.v -= Math.sign(c.v) * Math.min(Math.abs(c.v), 5 * dt)
    c.v -= c.v * Math.min(1, Math.abs(patina) * .7 * dt)
    c.limpio = !plano.punta && Math.abs(patina) * Math.abs(c.v) < 2.2 && !(freno > .5 && c.v > 9)
  }
  desplazar(c, plano, dt)
}

function desplazar(c, plano, dt) {
  const pasos = Math.ceil(Math.abs(c.v) * dt / .4) || 1
  for (let k = 0; k < pasos; k++) {
    const nx = c.x + Math.sin(c.dir) * c.v * dt / pasos, ny = c.s + Math.cos(c.dir) * c.v * dt / pasos
    if (!plano.hay(nx, ny)) { c.v = 0; break } // final del barrio
    const ox = c.x, os = c.s, dentro = plano.punta ? Math.hypot(...plano.chocar(ox, os, .6)) : 0
    c.x = nx; c.s = ny; paredes(c, plano)
    // Entre dos troncos pegados: si cada paso lo encaja más, no entra. Siempre puede salir por donde vino
    if (plano.punta) { const e = Math.hypot(...plano.chocar(c.x, c.s, .6)); if (e > .05 && e > dentro) { c.x = ox; c.s = os; c.v = 0; break } }
  }
}

function paredes(c, plano) {
  const sen = Math.sin(c.ang), cos = Math.cos(c.ang)
  for (const l of [1.25, -1.2]) {
    const [ex, ey] = plano.chocar(c.x + sen * l, c.s + cos * l, .92), e = Math.hypot(ex, ey)
    if (e < 1e-4) continue
    c.x += ex; c.s += ey
    const nx = ex / e, ny = ey / e, vx = Math.sin(c.dir) * c.v, vy = Math.cos(c.dir) * c.v, vn = vx * nx + vy * ny
    c.ang = corto(c.ang + (ex * cos - ey * sen) * Math.sign(l) * .35) // la pared empuja el morro o la cola
    if (vn >= 0) continue
    const wx = vx - vn * 1.15 * nx, wy = vy - vn * 1.15 * ny, signo = Math.sign(c.v) || 1
    c.v = signo * Math.hypot(wx, wy) * .985
    if (Math.abs(c.v) > .3) c.dir = Math.atan2(wx * signo, wy * signo)
  }
}

// Avance en el circuito: solo cuenta si se va por él, sin atajos
function seguirVuelta(c, circ) {
  let mejor = 14, u = c.u
  for (let k = -8; k <= 16; k++) { const q = enCircuito(circ, c.u + k * 2), d = Math.hypot(q.x - c.x, q.y - c.s); if (d < mejor) { mejor = d; u = c.u + k * 2 } }
  c.u += (u - c.u) * .5
}

function rival(r, coches, circ, dt, sitios) {
  const n = circ.p.length, i = ((Math.floor(r.u / circ.paso) % n) + n) % n, yo = coches[0]
  // Aflojan si van muy por delante y aprietan si se quedan atrás
  let meta = circ.v[i] * r.ritmo * (1 - limitar((r.u - yo.u) / 400, -.2, .18))
  const delante = coches.find(o => o !== r && o.u > r.u && o.u - r.u < 7 + r.v * .5 && Math.abs((o.d ?? 0) - r.carril) < 1.7)
  if (delante) { r.carril = -Math.sign(delante.d || r.carril || 1) * 1.3; if (Math.abs(delante.d - r.d) < 1.7) meta = Math.min(meta, Math.max(0, delante.v) + (delante.u - r.u - 5) * .8) }
  // Con sitio en el depósito, se arrima a la botella que viene
  else if ((r.turbo ?? 0) < 2 && sitios) { const v = ((r.u % circ.largo) + circ.largo) % circ.largo, b = sitios.find(p => p.u > v && p.u - v < 45); if (b) r.carril = b.d }
  r.recta = circ.v[i] > 24 && circ.v[(i + 8) % n] > 24; const turbo = r.impulso > 0; if (turbo) meta *= 1.22
  r.v = Math.max(0, r.v + limitar(meta - r.v, -22 * dt, (turbo ? 20 : 9) * dt))
  const hueco = Math.max(0, circ.libre[i] - 1.05), lat = limitar((limitar(r.carril, -hueco, hueco) - r.d) * 1.6, -3, 3) * Math.min(1, r.v / 8)
  r.d += lat * dt; r.u += r.v * dt
  const q = enCircuito(circ, r.u, r.d), antes = r.ang
  r.x = q.x; r.s = q.y; r.ang = r.dir = q.ang + Math.atan2(lat, Math.max(r.v, 6))
  r.giro += (limitar(corto(r.ang - antes) / Math.max(dt, .001) * .8, -1, 1) - r.giro) * Math.min(1, 6 * dt)
}

function topes([yo, ...rivales], plano) {
  const circ = plano.circuito, q = enCircuito(circ, yo.u); yo.d = (yo.x - q.x) * Math.cos(q.ang) - (yo.s - q.y) * Math.sin(q.ang)
  for (const r of rivales) {
    const dx = yo.x - r.x, dy = yo.s - r.s, l = dx * Math.sin(r.ang) + dy * Math.cos(r.ang), d = dx * Math.cos(r.ang) - dy * Math.sin(r.ang)
    if (Math.abs(l) > 3.9 || Math.abs(d) > 1.85) continue
    if (Math.abs(l) > 3 && Math.abs(d) < 1.3) { // golpe por detrás o por delante
      const e = (3.9 - Math.abs(l)) * Math.sign(l); yo.x += Math.sin(r.ang) * e; yo.s += Math.cos(r.ang) * e
      if (l < 0) { const dv = yo.v - r.v; if (dv > 0) { yo.golpe = Math.max(yo.golpe ?? 0, dv); yo.v -= dv * .7; r.v += dv * .25 } } else { r.v = Math.min(r.v, Math.max(0, yo.v) * .9); yo.v += .4 }
    } else { const e = (1.85 - Math.abs(d)) * Math.sign(d || 1); yo.x += Math.cos(r.ang) * e * .6; yo.s -= Math.sin(r.ang) * e * .6; r.d -= e * .4 }
    paredes(yo, plano)
  }
}
