// Tráfico de Gràcia: coches que siguen las calles reales en su sentido, guardan distancia, ceden en los cruces y paran ante personas y coches.
// Solo cuentas; el dibujo está en trafico_vista.js. Ángulos: 0 = norte, positivo hacia el este.
import { paso } from './aparcados_lado.js'
export const MOTOS = new Set(['scooter', 'maxi', 'moto', 'bici'])
export const MODELOS = { // largo y ancho en metros; peso = cuántos salen
  hatchback: { largo: 4, ancho: 1.8, peso: 5 }, urbano: { largo: 4.1, ancho: 1.8, peso: 4 }, suv: { largo: 4.4, ancho: 1.85, peso: 3 }, furgoneta: { largo: 4.5, ancho: 1.85, peso: 3 },
  taxi: { largo: 4, ancho: 1.8, peso: 5, grande: true }, bus: { largo: 12.4, ancho: 2.5, peso: 1.6, grande: true }, ambulancia: { largo: 7.4, ancho: 2.2, peso: .3, grande: true },
  scooter: { largo: 1.95, ancho: .8, peso: 3 }, maxi: { largo: 1.95, ancho: .8, peso: 2 }, moto: { largo: 1.95, ancho: .75, peso: 1.5 }, monovolumen: { largo: 5, ancho: 1.95, peso: 1.2 }, bici: { largo: 1.8, ancho: .6, peso: 0 }, // las bicis solo salen de su estación
}
const CLASE = { primary: 13, secondary: 12, tertiary: 10, residential: 7.5, unclassified: 7.5, primary_link: 9, secondary_link: 8, tertiary_link: 8, trunk: 13, trunk_link: 9 }, GORDA = /primary|secondary|trunk/
const limitar = (n, a, b) => Math.min(b, Math.max(a, n)), corto = a => a - 6.283185 * Math.round(a / 6.283185)

// Calles -> tramos de un solo sentido entre nodos. Los que no llevan a ninguna parte se quitan: ningún coche se queda sin salida
export function redTrafico(red) {
  const clave = p => Math.round(p[0] * 5) + '_' + Math.round(p[1] * 5), usos = new Map(), vias = red.filter(v => CLASE[v.c] && !v.unica && v.p.length > 1)
  for (const v of vias) v.p.forEach((p, i) => usos.set(clave(p), (usos.get(clave(p)) ?? 0) + (i && i < v.p.length - 1 ? 1 : 2)))
  let tramos = []
  const poner = (v, p, inverso) => {
    const total = v.ancho[0] + v.ancho[1], doble = v.sentido === 'no', { centro, ancho } = paso(v), medio = inverso ? -centro : centro, carriles = !doble && GORDA.test(v.c) && ancho > 6 ? [-ancho / 4, ancho / 4] : null
    // Desvío a la derecha del eje: media calzada si es de dos sentidos; si no, el centro de lo que dejan los aparcados
    const libre = medio + (doble ? Math.max(1.15, ancho / 4) : 0)
    const u = [0]; for (let i = 1; i < p.length; i++) u.push(u[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]))
    if (u.at(-1) > .5) tramos.push({ p, u, largo: u.at(-1), a: clave(p[0]), b: clave(p.at(-1)), n: v.n, v: CLASE[v.c], gorda: GORDA.test(v.c) || v.c === 'tertiary', ancho: total, sitios: carriles ? carriles.map(c => c + medio) : [libre] })
  }
  for (const v of vias) {
    let i0 = 0
    for (let i = 1; i < v.p.length; i++) if (i === v.p.length - 1 || usos.get(clave(v.p[i])) > 1) { const q = v.p.slice(i0, i + 1); i0 = i; if (v.sentido !== '-1') poner(v, q, false); if (v.sentido === 'no' || v.sentido === '-1') poner(v, [...q].reverse(), true) }
  }
  const salen = () => { const m = new Map(); for (const t of tramos) { if (!m.has(t.a)) m.set(t.a, []); m.get(t.a).push(t) } return m }
  const rumbo = (t, fin) => { const p = fin ? t.p.slice(-2) : t.p; return Math.atan2(p[1][0] - p[0][0], p[1][1] - p[0][1]) }
  for (let n = -1; n !== tramos.length;) {
    n = tramos.length; const m = salen()
    for (const t of tramos) t.sig = (m.get(t.b) ?? []).map(s => ({ t: s, g: corto(rumbo(s) - rumbo(t, true)) })).filter(s => Math.abs(s.g) < 2.5) // sin cambios de sentido
    tramos = tramos.filter(t => t.sig.length)
  }
  const grado = new Map(); for (const t of tramos) for (const k of [t.a, t.b]) grado.set(k, (grado.get(k) ?? new Set()).add(t))
  // Los nodos muy juntos (cruce de dos calzadas, plazas) son un solo cruce: el turno es de todo el grupo
  const raiz = new Map(), de = k => { while (raiz.get(k) !== undefined && raiz.get(k) !== k) k = raiz.get(k); return k }
  for (const t of tramos) if (t.largo < 28) raiz.set(de(t.a), de(t.b))
  const grupo = new Map(); for (const t of tramos) { t.A = de(t.a); t.B = de(t.b); if (t.A !== t.B) for (const [k, q] of [[t.A, 'sale'], [t.B, 'entra']]) { if (!grupo.has(k)) grupo.set(k, { entra: 0, sale: 0 }); grupo.get(k)[q]++ } }
  for (const t of tramos) t.cruce = t.A !== t.B && grupo.get(t.B).entra > 1
  // Línea de parada: antes del ancho de la calle que cruza
  for (const t of tramos) t.parada = Math.min(t.largo * .8, Math.max(0, ...[...grado.get(t.b)].filter(o => o !== t && o.p !== t.p && Math.abs(Math.sin(rumbo(o, o.b === t.b) - rumbo(t, true))) > .5).map(o => o.ancho / 2)) + 1.5)
  return tramos
}
const enTramo = (t, d, lado, fuera = {}) => {
  let i = 1; while (i < t.u.length - 1 && t.u[i] < d) i++
  const [ax, ay] = t.p[i - 1], [bx, by] = t.p[i], l = t.u[i] - t.u[i - 1] || 1, k = (d - t.u[i - 1]) / l, ux = (bx - ax) / l, uy = (by - ay) / l
  fuera.x = ax + (bx - ax) * k + uy * lado; fuera.y = ay + (by - ay) * k - ux * lado; fuera.ang = Math.atan2(ux, uy); return fuera
}

export function crearTrafico(red, cuantos, azar = Math.random) {
  const tramos = redTrafico(red), coches = [], turnos = new Map(), colas = new Map(), nombres = Object.keys(MODELOS), pesos = nombres.reduce((s, n) => s + MODELOS[n].peso, 0)
  let reloj = 0, serie = 0
  const elegir = t => { const w = t.sig.map(s => (Math.abs(s.g) < .5 ? 4 : 1) * s.t.v * (s.t.n === t.n ? 2 : 1)); let r = azar() * w.reduce((a, b) => a + b, 0); return t.sig[w.findIndex(x => (r -= x) <= 0)]?.t ?? t.sig[0].t }
  const sitio = (t, i) => t.sitios[Math.min(i, t.sitios.length - 1)]
  function nacer(foco, primera) {
    for (let k = 0; k < 12; k++) {
      const t = tramos[Math.floor(azar() * tramos.length)], d = azar() * t.largo, carril = Math.floor(azar() * 2), q = enTramo(t, d, sitio(t, carril)), e = Math.hypot(q.x - foco.x, q.y - foco.y)
      if (e > 230 || e < (primera ? 25 : 90) || coches.some(c => Math.hypot(c.x - q.x, c.y - q.y) < 16)) continue
      let r = azar() * pesos, n = nombres.find(n => (r -= MODELOS[n].peso) <= 0) ?? 'urbano'; if (n === 'bus' && !t.gorda) n = 'hatchback'
      const c = { id: serie++, modelo: n, ...MODELOS[n], tinte: azar(), x: q.x, y: q.y, ang: q.ang, v: t.v * .6, t, d, carril, giro: 0, rueda: 0, parado: 0, prisa: .85 + azar() * .3 }; c.sig = elegirPara(c, t); coches.push(c); return
    }
  }
  const elegirPara = (c, t) => { if (c.modelo !== 'bus') return elegir(t); const g = t.sig.filter(s => s.t.gorda); return (g.sort((a, b) => Math.abs(a.g) - Math.abs(b.g))[0] ?? { t: elegir(t) }).t }
  // Punto del recorrido a m metros por delante, aunque caiga en el tramo siguiente
  const P = {}, delante = (c, m) => { let t = c.t, d = c.d + m, s = c.sig; if (d > t.largo) { d -= t.largo; t = s; if (d > t.largo) d = t.largo } return enTramo(t, d, sitio(t, c.carril), P) }
  const soltar = c => { if (c.turno) { const q = turnos.get(c.turno); q?.dentro.delete(c); if (q && !q.dentro.size) turnos.delete(c.turno); c.turno = null } }
  function mover(c, dt, otros, gente) {
    if (c.retenido) { c.v = Math.max(0, c.v - 14 * dt); c.freno = true; return }
    const mitad = c.largo / 2, sen = Math.sin(c.ang), cos = Math.cos(c.ang)
    let meta = Math.min(c.t.v, c.t.largo - c.d < 12 ? c.sig.v + 1.5 : 99) * c.prisa
    // Curva: cuanto más se tuerce el recorrido por delante, más despacio
    const q1 = delante(c, 5 + c.v * .9), tuerce = Math.abs(corto(Math.atan2(q1.x - c.x, q1.y - c.y) - c.ang)); meta = Math.min(meta, Math.max(2.4, 13 - tuerce * 17))
    let hueco = 99; c.pisa = false; const holgura = c.parado > 5 ? -.35 : .25; c.libra = c.parado > 6 + c.id % 7 ? 3 : Math.max(0, (c.libra ?? 0) - dt)
    for (const o of otros) {
      if (o === c || o.id === c.id && o.id !== undefined) continue
      const dx = o.x - c.x, dy = o.y - c.y; if (Math.abs(dx) > 40 || Math.abs(dy) > 40) continue
      const l = dx * sen + dy * cos, w = Math.abs(dx * cos - dy * sen), cruza = Math.abs(Math.sin(o.ang - c.ang)), medio = (o.largo ?? 4.2) / 2 * (1 - cruza) + (o.ancho ?? 1.8) / 2 * cruza, ancho = (o.ancho ?? 1.8) / 2 * (1 - cruza) + (o.largo ?? 4.2) / 2 * cruza
      if (Math.abs(l) < (c.largo + (o.largo ?? 4.2)) / 2 * .8 && w < 1.3) c.pisa = true
      if (c.libra > 0 && (c.turno || c.t.A === c.t.B) && !(o.libra > 0 && o.id < c.id) && cruza > .3 && o.id !== undefined && o.v < .5) continue // atasco en cruz: pasa el que más lleva esperando
      if (l > 0 && w < ancho + c.ancho / 2 + (Math.cos(o.ang - c.ang) > -.8 ? holgura : holgura - .15)) hueco = Math.min(hueco, l - mitad - medio)
    }
    for (const p of gente) { const dx = p.x - c.x, dy = p.y - c.y, l = dx * sen + dy * cos; if (l > 0 && l < 22 && Math.abs(dx * cos - dy * sen) < c.ancho / 2 + .55) hueco = Math.min(hueco, l - mitad - .8) }
    // Cruce: entra quien tiene el turno, y los que vienen detrás de él por la misma calle
    const falta = c.t.largo - c.d
    if (c.t.cruce && c.turno !== c.t.B && falta < c.t.parada + 5 + mitad + c.v * 1.3) {
      const q = turnos.get(c.t.B), lleno = coches.some(o => o !== c && o.t === c.sig && o.v < 1.2 && o.d < c.largo + o.largo / 2 + 5) // si la salida está llena, no se bloquea el cruce
      if (lleno) hueco = Math.min(hueco, falta - mitad - c.t.parada + 1.8)
      else { // por orden de llegada; quien lleva más de un segundo sin pedirlo pierde el sitio
        const cola = (colas.get(c.t.B) ?? []).filter(x => reloj - x.vez < 1), mio = cola.find(x => x.t === c.t); if (mio) mio.vez = reloj; else cola.push({ t: c.t, vez: reloj }); colas.set(c.t.B, cola)
        if (q ? q.t === c.t && cola.length < 2 : cola[0].t === c.t) { soltar(c); const r = q ?? { t: c.t, dentro: new Set() }; r.dentro.add(c); turnos.set(c.t.B, r); c.turno = c.t.B; colas.set(c.t.B, cola.filter(x => x.t !== c.t)) }
      }
      if (c.turno !== c.t.B) hueco = Math.min(hueco, falta - mitad - c.t.parada + 1.8)
    }
    meta = Math.min(meta, Math.sqrt(2 * 3.2 * Math.max(0, hueco - 1.8)))
    c.v = Math.max(0, c.v + limitar(meta - c.v, -(hueco < 3 ? 12 : 6) * dt, 2.4 * dt)); if (meta < .05 && c.v < .15) c.v = 0
    c.parado = c.v < .3 ? c.parado + dt : 0; c.freno = meta < c.v - .3 || c.v < .3
    // Dirección: persigue un punto del recorrido, como un conductor
    const mira = 2.6 + c.largo * .35 + c.v * .35, q = delante(c, mira), e = corto(Math.atan2(q.x - c.x, q.y - c.y) - c.ang), k = 2 * Math.sin(e) / Math.max(2, Math.hypot(q.x - c.x, q.y - c.y)), radio = c.modelo === 'bus' ? .15 : .32
    c.giro += (limitar(k, -radio, radio) - c.giro) * Math.min(1, 8 * dt); c.ang = corto(c.ang + c.giro * c.v * dt); c.x += Math.sin(c.ang) * c.v * dt; c.y += Math.cos(c.ang) * c.v * dt; c.rueda += c.v * dt
    // Avance: proyección sobre el recorrido
    const r = enTramo(c.t, c.d, sitio(c.t, c.carril)); c.d += limitar((c.x - r.x) * Math.sin(r.ang) + (c.y - r.y) * Math.cos(r.ang), Math.hypot(c.x - r.x, c.y - r.y) < 5 ? c.v * dt * .35 : 0, c.v * dt * 1.6)
    c.perdido = Math.hypot(c.x - r.x, c.y - r.y) > 8 ? (c.perdido ?? 0) + dt : 0
    if (c.d >= c.t.largo - .05) { c.d = 0; c.t = c.sig; c.sig = elegirPara(c, c.t) }
    if (c.turno && c.t.B !== c.turno && c.t.A !== c.t.B && c.d > mitad + 3) soltar(c)
  }
  return {
    coches, tramos, turnos,
    poner(n) { cuantos = n }, quitar(c) { const i = coches.indexOf(c); if (i >= 0) { soltar(c); coches.splice(i, 1) } },
    // foco: el jugador { x, y }; otros: coches que no son tráfico { x, y, ang, v, largo }; gente: [{ x, y }]
    avanzar(foco, otros, gente, dt) {
      reloj += dt; const primera = !coches.length
      for (let i = coches.length - 1; i >= 0; i--) { const c = coches[i], e = Math.hypot(c.x - foco.x, c.y - foco.y); if (e > 270 && !c.especial || c.perdido > 2 || i >= cuantos || c.parado > 25 && e > 60 || c.parado > (c.turno ? 14 : 40) && e > 22 || c.parado > 60 && e > 9 || c.parado > 4 && e > 45 && c.pisa) { soltar(c); coches.splice(i, 1) } }
      for (let k = primera ? cuantos : 1; k > 0 && coches.length < cuantos; k--) nacer(foco, primera)
      const todos = [...coches, ...otros]; for (const c of coches) mover(c, dt, todos, gente)
    },
  }
}
// El coche del jugador no atraviesa a los del tráfico: rectángulo contra tres círculos
export function chocarTrafico(yo, coches) {
  let golpe = 0
  for (const c of coches) {
    const dx = yo.x - c.x, dy = yo.s - c.y; if (Math.abs(dx) > 10 || Math.abs(dy) > 10) continue
    const sen = Math.sin(c.ang), cos = Math.cos(c.ang)
    for (const l of [1.25, 0, -1.2]) {
      const px = dx + Math.sin(yo.ang) * l, py = dy + Math.cos(yo.ang) * l, a = px * sen + py * cos, b = px * cos - py * sen, ha = c.largo / 2 + .85, hb = c.ancho / 2 + .85; if (Math.abs(a) > ha || Math.abs(b) > hb) continue
      const ea = ha - Math.abs(a), eb = hb - Math.abs(b), [nx, ny, e] = ea < eb ? [sen * Math.sign(a), cos * Math.sign(a), ea] : [cos * Math.sign(b), -sen * Math.sign(b), eb]
      yo.x += nx * e; yo.s += ny * e; const vn = (Math.sin(yo.dir) * yo.v - sen * c.v) * nx + (Math.cos(yo.dir) * yo.v - cos * c.v) * ny
      if (vn < 0) { golpe = Math.max(golpe, -vn); const s = Math.sin(yo.dir) * nx + Math.cos(yo.dir) * ny; yo.v -= vn * s * 1.1; yo.v *= .98; c.v = Math.max(0, c.v + ((sen * nx + cos * ny) * vn) * .5) }
    }
  }
  return golpe
}
