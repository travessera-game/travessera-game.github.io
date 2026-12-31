// Comportamiento de los peatones, sin nada de dibujo: caminar, cruzar con cuidado, pararse, charlar, sentarse y apartarse del coche.
// Ángulos: 0 = hacia +y, positivo hacia +x. Los coches llegan como { x, y, ang, v }.
import { PASO_CEBRA, PEATONAL } from './peatones_red.js'
const TAU = Math.PI * 2, limitar = (n, a, b) => Math.min(b, Math.max(a, n)), giro = a => a - TAU * Math.round(a / TAU)
const VEL = { Pasear: .77, Caminar: 1.22, Prisa: 2.47, Panico: 3.1, CorrerArma: 2.47, ApuntarAndar: .9 }, UNA_VEZ = { Parar: .5, Sentarse: 1.29, Levantarse: 1.29, Golpear: .5, Golpear2: .45, Patada: .75, Batear: .65, Disparar: .3, Golpeado: .5, Caer: .95, Alzarse: 1.7, Puerta: .7, Tirar: .9, Entrar: .9, Recoger: .9 }
export const TIPOS = 12, CERCA = 45, LEJOS = 250

export function crearPeatones(red, cuantos, azar = Math.random) {
  const gente = []
  let sembrado = false, reloj = 0, mentes = null

  function persona(extra) {
    const tipo = Math.floor(azar() * TIPOS), nino = tipo >= 10, mayor = tipo === 8 || tipo === 9
    return {
      tipo, escala: nino ? .66 + azar() * .14 : .94 + azar() * .12, ritmo: (mayor ? .75 : nino ? 1.05 : 1) * (.85 + azar() * .5), lado: (azar() * 2 - 1) * red.holgura, giroV: 0, compas: azar() * 6,
      colores: Array.from({ length: 5 }, azar), v: 0, clip: 'Parado', fase: azar() * 5, antes: 'Parado', faseAntes: 0, mezcla: 1, modo: 'anda', cuenta: 0, ...extra,
    }
  }
  function poner(p, clip) {
    if (p.clip === clip) return
    // Entre pasos se conserva el pie que toca, para que no dé saltos
    const sigue = VEL[p.clip] && VEL[clip]
    p.antes = p.clip; p.faseAntes = p.fase; p.clip = clip; p.mezcla = 0
    if (!sigue) p.fase = UNA_VEZ[clip] ? 0 : azar() * 2
  }
  function siguiente(p) {
    const v = red.vecinos(p.b).filter(n => n !== p.a)
    if (!v.length) return p.a
    // Sigue más o menos recto; a veces cruza o dobla la esquina
    const o = red.pos(p.b), d = red.pos(p.a), rumbo = Math.atan2(o.x - d.x, o.y - d.y)
    let mejor = v[0], nota = -9
    for (const n of v) { const q = red.pos(n), t = Math.cos(giro(Math.atan2(q.x - o.x, q.y - o.y) - rumbo)) + azar() * 1.6 - (red.tipo(p.b, n) === PASO_CEBRA ? .3 : 0); if (t > nota) { nota = t; mejor = n } }
    return mejor
  }
  function nacer(foco, inicio) {
    const n = red.sembrar(foco, azar, inicio)
    if (n === null || n === undefined) return
    const v = red.vecinos(n).filter(m => red.tipo(n, m) !== PASO_CEBRA)
    if (!v.length) return
    const b = v[Math.floor(azar() * v.length)], A = red.pos(n), B = red.pos(b), t = azar(), ang = Math.atan2(B.x - A.x, B.y - A.y), p = persona({ a: n, b, ang })
    p.x = A.x + (B.x - A.x) * t + Math.cos(ang) * p.lado; p.y = A.y + (B.y - A.y) * t - Math.sin(ang) * p.lado
    if (gente.some(o => Math.hypot(o.x - p.x, o.y - p.y) < 1)) return
    p.v = p.ritmo; p.clip = p.antes = 'Caminar'; gente.push(p)
    // Una de cada tres personas va acompañada
    if (!red.infinita && azar() < .32) { const s = azar() < .5 ? 1 : -1, q = persona({ con: p, junto: s, ang, ritmo: p.ritmo }); if (q.tipo === p.tipo) q.tipo = (q.tipo + 1) % 10; p.lado = 0; Object.assign(q, { x: p.x + Math.cos(ang) * .62 * s, y: p.y - Math.sin(ang) * .62 * s, v: p.v, clip: 'Caminar', antes: 'Caminar', fase: p.fase + .5 }); gente.push(q) }
  }

  // ¿Da tiempo a cruzar de A a B? Cuenta con que un coche que rueda puede acelerar
  function seguro(A, B, coches, ritmo) {
    const largo = Math.hypot(B.x - A.x, B.y - A.y), T = largo / Math.max(1, ritmo) + 2, mx = (A.x + B.x) / 2, my = (A.y + B.y) / 2
    return coches.every(c => {
      const dx = mx - c.x, dy = my - c.y, delante = dx * Math.sin(c.ang) + dy * Math.cos(c.ang), lateral = Math.abs(dx * Math.cos(c.ang) - dy * Math.sin(c.ang))
      if (lateral > largo / 2 + 3 || delante < -5) return true
      return c.v < .5 ? delante > 7 : delante > (c.v + 6) * T + 6
    })
  }

  // El acompañante va al lado; si la acera se estrecha o hay que rodear a alguien, se queda medio paso atrás
  function acompanar(p, dt, vecinos) {
    const l = p.con, ux = Math.sin(l.ang), uy = Math.cos(l.ang), atras = vecinos.some(q => q !== p && q !== l && q.con !== p && Math.hypot(q.x - l.x - uy * p.junto * .62, q.y - l.y + ux * p.junto * .62) < .7) ? .75 : 0
    p.atras = (p.atras ?? 0) + (atras - (p.atras ?? 0)) * Math.min(1, 2.5 * dt)
    const s = p.junto * (.62 - p.atras * .5), tx = l.x + uy * s - ux * p.atras + ux * l.v * .5, ty = l.y - ux * s - uy * p.atras + uy * l.v * .5, dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy)
    const anda = l.v > .12 || d > .5, mira = anda ? Math.atan2(dx, dy) : Math.atan2(l.x - p.x, l.y - p.y); girar(p, d < .05 && anda ? l.ang : mira, dt)
    const meta = anda ? Math.min(3, Math.max(0, Math.cos(giro(mira - p.ang))) * d * 2) : 0; p.v += limitar(meta - p.v, -4.5 * dt, 3 * dt); p.x += Math.sin(p.ang) * p.v * dt; p.y += Math.cos(p.ang) * p.v * dt
    poner(p, p.v < .12 ? (l.clip === 'Movil' ? 'Hablar' : 'Escuchar') : p.v < .95 ? 'Pasear' : p.v < 1.95 ? 'Caminar' : 'Prisa'); p.vClip = p.v
  }
  // El cuerpo gira con inercia, no a golpes
  function girar(p, quiere, dt) { const f = giro(quiere - p.ang); p.giroV += (limitar(f * 4.2, -2.6, 2.6) - p.giroV) * Math.min(1, 9 * dt); p.ang = giro(p.ang + p.giroV * dt); return f }

  function mover(p, coches, dt, vecinos) {
    p.cuenta -= dt; p.compas += dt
    const A = red.pos(p.a), B = red.pos(p.b), L = Math.hypot(B.x - A.x, B.y - A.y) || 1, ux = (B.x - A.x) / L, uy = (B.y - A.y) / L
    const cruza = red.tipo(p.a, p.b) === PASO_CEBRA, av = (p.x - A.x) * ux + (p.y - A.y) * uy
    let meta = p.ritmo * 1.15 * (1 + .07 * Math.sin(p.compas * .8)), quieto = null, empX = 0, empY = 0

    if (p.modo === 'espera') {
      const C = red.pos(p.c)
      if (p.cuenta < 0 && seguro(B, C, coches, p.ritmo)) { p.modo = 'anda'; p.a = p.b; p.b = p.c; p.c = undefined; return mover(p, coches, dt, vecinos) }
      if (p.cuenta < -18) { p.modo = 'anda'; p.c = undefined; p.b = red.vecinos(p.b).find(n => red.tipo(p.b, n) !== PASO_CEBRA) ?? p.a; p.a = p.b === p.a ? p.a : p.a }
      quieto = 'Esperar'; p.mira = Math.atan2(C.x - B.x, C.y - B.y)
    } else if (p.modo === 'pausa') {
      quieto = p.pausa
      if (p.cuenta < 0) { p.modo = 'anda'; p.cuenta = 15 + azar() * 60 }
    } else {
      if (av > L - .5) {
        const c = p.luego?.de === p.b ? p.luego.a : siguiente(p); p.luego = undefined
        if (red.tipo(p.b, c) === PASO_CEBRA) { p.modo = 'espera'; p.c = c; p.cuenta = .6 + azar(); return }
        p.a = p.b; p.b = c; return
      }
      if (!cruza && p.cuenta < 0) { p.cuenta = 15 + azar() * 60; if (azar() < .3) { p.modo = 'pausa'; p.pausa = azar() < .6 ? 'Movil' : 'Esperar'; p.cuenta = 4 + azar() * 8; p.mira = undefined } }
    }

    // Coches: en el paso se frena antes o se aligera; en la acera, los que pasan muy cerca hacen retirarse
    for (const c of coches) {
      const dx = p.x - c.x, dy = p.y - c.y, s = Math.sin(c.ang), k = Math.cos(c.ang), delante = dx * s + dy * k, lat = dx * k - dy * s
      if (delante < -3 || delante > c.v * 2.2 + 6 || Math.abs(lat) > 6) continue
      const va = (ux * k - uy * s) * Math.sign(lat || 1) // < 0: se mete en la trayectoria del coche
      if (cruza && Math.abs(lat) > 1.9 && va < 0) { meta = 0; quieto = 'Parado' }
      if (Math.abs(lat) < 2.4 && (c.v > .5 || !cruza) && delante < 5 + c.v * 1.3) { // está en medio: sale por el lado más corto
        const e = Math.sign(lat || 1) * 3.4
        if (va < -.2) { empX += k * e; empY -= s * e; meta = 0; quieto = 'Parado' } else if (cruza) { meta = 3.4; quieto = null; empX += k * e * .5; empY -= s * e * .5 } else { empX += k * e * .6; empY -= s * e * .6 }
      }
    }

    // Objetivo unos metros por delante sobre su línea, y rodear a quien esté en medio
    const t = Math.min(L, av + 2.2), lado = p.lado * (red.tipo(p.a, p.b) === PEATONAL ? 4 : 1) // en calles peatonales se reparten a lo ancho
    let ox = A.x + ux * t + uy * lado - p.x, oy = A.y + uy * t - ux * lado - p.y
    // Las esquinas se cogen en curva: al acercarse ya mira hacia la calle siguiente
    if (!quieto && !cruza && L - av < 2.2 && L > 3) {
      if (p.luego?.de !== p.b) p.luego = { de: p.b, a: siguiente(p) }
      if (red.tipo(p.b, p.luego.a) !== PASO_CEBRA) { const C = red.pos(p.luego.a), l = Math.hypot(C.x - B.x, C.y - B.y) || 1, k = Math.min(l, 2.2 - Math.max(0, L - av)); ox += (C.x - B.x) / l * k * .7; oy += (C.y - B.y) / l * k * .7 }
    }
    const od = Math.hypot(ox, oy) || 1; ox /= od; oy /= od
    if (!quieto) for (const q of vecinos) {
      if (q === p || q.con === p) continue
      const dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy)
      if (d > 2.2 || d < .001) continue
      const f = (dx * ux + dy * uy) / d
      if (f < -.2) continue
      const m = (2.2 - d) / 2.2, l = dx * uy - dy * ux > 0 ? -1 : 1 // se aparta al lado contrario
      ox += uy * l * m * .9; oy -= ux * l * m * .9
      if (d < .75 && f > .5) meta = Math.min(meta, .35)
    }
    const falta = girar(p, quieto ? p.mira ?? p.ang : Math.atan2(ox, oy), dt)
    if (quieto) meta = 0
    else if (Math.abs(falta) > 1.1) meta = Math.min(meta, .25)
    p.v += limitar(meta - p.v, -4.5 * dt, 2.2 * dt)
    p.x += Math.sin(p.ang) * p.v * dt + empX * dt; p.y += Math.cos(p.ang) * p.v * dt + empY * dt

    const v = Math.max(p.v, Math.hypot(empX, empY) * .7)
    if (v < .12) poner(p, Math.abs(falta) > .35 ? 'Girar' : quieto ?? 'Parado')
    else if (v < .3 && meta === 0) poner(p, 'Parar')
    else poner(p, v < .95 ? 'Pasear' : v < 1.95 ? 'Caminar' : 'Prisa')
    p.vClip = v
  }

  // Los de terraza se levantan de vez en cuando a estirar las piernas y se vuelven a sentar
  function quietos(p, dt) {
    if (!p.silla) return
    p.cuenta -= dt
    if (p.cuenta > 0) return
    const [clip, dura] = { Sentado: ['Levantarse', 1.29], Levantarse: ['Parado', 4 + azar() * 6], Parado: ['Sentarse', 1.29], Sentarse: ['Sentado', 25 + azar() * 60] }[p.clip]
    poner(p, clip); p.cuenta = dura
  }

  return {
    gente, poner, red,
    conMente(m) { mentes = m },
    // Alguien nuevo en un punto concreto: el conductor al que sacan del coche, un policía...
    anadir({ x, y, ...extra }) { const p = persona(extra); if (extra.tipo === undefined) { p.tipo = Math.floor(azar() * 10); p.escala = .96 + azar() * .1 } const n = red.cerca?.(x, y); if (n && !extra.poli) [p.a, p.b] = n; Object.assign(p, { x, y, suelto: true }); gente.push(p); return p },
    densidad(n) { cuantos = n; const and = gente.filter(p => !p.clave); and.filter(p => !p.suelto).slice(n).forEach(p => gente.splice(gente.indexOf(p), 1)); if (!n) gente.length = 0 },
    vaciar() { gente.length = 0; sembrado = false },
    avanzar(foco, coches, dt, jugador) { // jugador: si va a pie, la gente también lo rodea a él
      reloj -= dt
      if (!cuantos) return
      if (reloj < 0 || !sembrado) { // unas pocas veces por segundo: quién aparece y quién se va
        reloj = .25
        const quieren = new Map(red.fijos(foco).map(f => [f.clave, f]))
        for (let i = gente.length; i--;) { const p = gente[i]; if (p.fuera ? Math.hypot(p.x - foco.x, p.y - foco.y) > 45 : p.clave ? !quieren.delete(p.clave) : Math.hypot(p.x - foco.x, p.y - foco.y) > LEJOS || (red.infinita && p.y < foco.y - 45 && foco.v > 8)) gente.splice(i, 1) }
        for (let i = gente.length; i--;) if (gente[i].con && !gente.includes(gente[i].con)) gente.splice(i, 1)
        for (const f of quieren.values()) gente.push(persona({ ...f, antes: f.clip, cuenta: azar() * 70 }))
        for (let i = 0, n = gente.reduce((s, p) => s + !(p.clave || p.suelto), 0); i < cuantos * 2 && n < cuantos; i++) { const l = gente.length; nacer(foco, !sembrado); n += gente.length - l }
        sembrado = true
      }
      const vecinos = jugador ? [...gente, jugador] : gente
      for (const p of gente) {
        if (mentes?.pensar(p, dt, red)) ; // va a lo suyo
        else if (p.a === undefined && !p.clave) p.fuera = true
        else if (p.clave) quietos(p, dt)
        else if (p.con) acompanar(p, dt, vecinos)
        else mover(p, coches, dt, vecinos)
        p.mezcla = Math.min(1, p.mezcla + dt / .28)
        const paso = VEL[p.clip]
        p.fase += paso ? dt * limitar((p.vClip ?? paso) / (paso * p.escala), .3, 1.8) : dt
        p.faseAntes += dt
      }
    },
  }
}
export const esUnaVez = clip => clip in UNA_VEZ
