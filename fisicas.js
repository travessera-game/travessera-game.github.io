// Reglas de la carrera y conducción, sin nada de dibujo. Las posiciones se explican en trazado.js.
import { centro, rumbo, curvatura, mapaActual, zona, fijarTrazado, rioCerca, humedad, azar, casilla, empiezo } from './trazado.js'
import { crearSuelo } from './relieve.js'
// A pie, la bota aplasta la nieve pero no llega al suelo
const conNieve = (p, mapa) => ({ ...p, enMalla: (d, s) => p.enMalla(d, s) + p.capa(d, s) * Math.max(0, (mapa.pisa ?? .34) - p.flota(d, s)) })
// flota = parte de la capa que aguanta el peso del coche: en la arena y el barro no baja hasta el suelo firme
const conCapa = (suelo, solidos, mapa) => ({ ...suelo, enMalla: (d, s) => suelo.enMalla(d, s) + (mapa.flota ? suelo.capa(d, s) * suelo.flota(d, s) : 0) + (Math.abs(d) > mapa.mediaPista - 1 ? solidos.bulto(centro(s) + d, s) : 0) })
import { crearSolidos } from './reparto.js'
import { avanzarTurbo, sitiosTurbo } from './turbo.js'
import { conducir } from './fisicas_ciudad.js'
import { NEUTRO, inicial, resolver } from './garaje.js'
import { conducirReal, RALI } from './dinamica.js'

const GOMA = 7
export const V_MAX = 62, GRAVEDAD = 18
const limitar = (n, a, b) => Math.min(b, Math.max(a, n))
const frenar = (c, cuanto, dt) => { c.v -= c.v * Math.min(1, cuanto * dt) }

// Modo libre en los mapas de campo: la misma conducción que en la ciudad, con marcha atrás y sin pista obligatoria
const LIBRE = 150, SALIDA = 2000 // metros a cada lado de la pista, y dónde se empieza
function nuevoLibre(mapa) {
  fijarTrazado(mapa); const ancho = { ...mapa, limite: LIBRE }, suelo = crearSuelo(mapa), solidos = crearSolidos(ancho, suelo), s = SALIDA, ang = rumbo(s)
  const pisado = conCapa(suelo, solidos, mapa)
  const tipos = { pista: { agarre: mapa.agarre * 1.1, frena: .9, roce: 0, sucio: .006 }, barro: { agarre: 2.6, frena: .6, roce: .2, sucio: .05 }, fuera: { agarre: mapa.agarre * .8, frena: .7, roce: mapa.blando * .55, sucio: .02 }, charco: { agarre: mapa.agarreCharco, frena: .4, roce: mapa.frenoCharco * .8, sucio: .1 }, rio: { agarre: 3, frena: .6, roce: .8, sucio: -.3 } }
  const campo = { punta: V_MAX * .8, empuje: 15, superficie: (x, s) => tipos[zona({ x, s }) ?? (humedad(x, s) > .5 ? 'barro' : Math.abs(x - centro(s)) > mapa.mediaPista ? 'fuera' : 'pista')], hay: (x, s) => Math.abs(x - centro(s)) < LIBRE && s > 400, chocar: solidos.chocar }
  const c = { s, d: 0, x: centro(s), y: suelo.enMalla(0, s), vy: 0, aire: false, ang, dir: ang, v: 0, giro: 0, cabeceo: 0, balanceo: 0, zona: null, sucio: .15 }
  return { mapa, suelo, pisado, hundido: conNieve(pisado, mapa), solidos, campo, modo: 'libre', coches: [c], espera: 0 }
}

export const DISTANCIAS = { Corta: { metros: 3000, vueltas: 1 }, Media: { metros: 6500, vueltas: 3 }, Larga: { metros: 12000, vueltas: 5 } }
export const nuevaSemilla = () => Math.floor(Math.random() * 120)
export { empiezo }

// op: { distancia, semilla, amigos: cuántos corren en la sala, sitio: mi puesto en la parrilla }
export function nuevaCarrera(mapa, modo, op = {}) {
  if (modo === 'libre') return conAmigos(nuevoLibre(mapa), op)
  fijarTrazado(mapa)
  const suelo = crearSuelo(mapa), carril = Math.min(4, mapa.mediaPista * .45)
  // coches[0] es el jugador y sale el último. solo = contrarreloj: nadie más, y el fantasma si lo hay
  const s0 = empiezo(mapa, op.semilla), coches = Array.from({ length: op.solo ? 1 : op.amigos ?? 6 }, (_, i) => {
    const p = op.amigos ? (i + op.sitio) % op.amigos : i, s = s0 + (op.amigos ? Math.floor(p / 2) * 9 : i * 9), d = p % 2 ? carril : -carril, ang = rumbo(s)
    return { s, d, x: centro(s) + d, y: suelo.enMalla(d, s), vy: 0, aire: false, ang, dir: ang, v: 0, giro: 0, cabeceo: 0, balanceo: 0, carril: d, zona: null, i, ...(i ? rival(mapa, i, op.facil) : {}), ...(op.amigos && i ? { remoto: true } : {}) }
  })
  // El dibujo usa suelo; los coches, además, notan las piedras pequeñas
  const solidos = crearSolidos(mapa, suelo), pisado = conCapa(suelo, solidos, mapa)
  if (op.fantasma) coches.push(espectro(coches[0]))
  const metros = op.metros ?? DISTANCIAS[op.distancia]?.metros; solidos.ponerTorres(s0 + 62, ...metros ? [s0 + 62 + metros] : [])
  return { mapa, suelo, pisado, hundido: conNieve(pisado, mapa), solidos, coches, espera: 3, reloj: 0, solo: op.solo, facil: op.facil && !op.solo, salida: s0 + 62, meta: metros ? s0 + 62 + metros : 0 }
}
export const espectro = c => ({ ...c, i: 1, remoto: true, fantasma: true })
// Por libre con amigos: sus coches van detrás del mío en la lista y los mueve la red
export function conAmigos(carrera, op) {
  const yo = carrera.coches[0]; carrera.reloj = 0
  for (let i = 1; i < (op.amigos ?? 1); i++) carrera.coches.push({ ...yo, i, remoto: true })
  if (op.sitio && !carrera.plano) { yo.s += op.sitio * 8; yo.x = centro(yo.s); yo.y = carrera.suelo.enMalla(0, yo.s) }
  return carrera
}

// Clasificación: primero los que han llegado, por tiempo; luego, por distancia
export const orden = c => c.coches.filter(o => !o.fantasma).sort((a, b) => (a.fin || 1e9) - (b.fin || 1e9) || (c.plano ? b.u - a.u : b.s - a.s))
export const puesto = c => orden(c).indexOf(c.coches[0]) + 1

// Nivel fácil: el volante acompaña la curva por el carril en que vas, el coche agarra un poco más y a fondo el morro no se va. Con el mando a tope siempre se le gana
export const ayudar = (mando, giro) => ({ ...mando, ayuda: true, giro: limitar(mando.giro + giro * .7, -1, 1) })

export function avanzar(carrera, mando, dt) {
  const { mapa, coches } = carrera
  if (carrera.campo) {
    const c = coches[0]; carrera.reloj += dt; c.zona = c.aire ? null : zona(c); conducir(c, mando, carrera.campo, dt); ladera(c, mapa, dt); { const [ex, es] = carrera.solidos.chocar(c.x, c.s, .95); c.x += ex; c.s += es } // resbalar por la duna no mete el coche en una roca
    c.humedad = humedad(c.x, c.s); avanzarTurbo(carrera, mando.turbo, carrera.campo.punta, dt); c.d = c.x - centro(c.s); for (const o of coches) apoyar(o, carrera.pisado, dt); return
  }
  if (carrera.espera > 0) { if (!carrera.esperando) carrera.espera -= dt }
  else {
    carrera.reloj += dt; if (coches[0].fin) mando = { giro: piloto(coches[0]).giro, gas: coches[0].v > 16 ? -.35 : .2 } // pasada la meta, sigue solo y despacio
    for (const c of coches) c.zona = c.aire ? null : zona(c)
    coches[0].sinVuelco = carrera.facil; const sAntes = coches[0].s; if (carrera.facil && !coches[0].fin) mando = ayudar(mando, piloto(coches[0], .8, limitar(coches[0].d, -mapa.mediaPista * .6, mapa.mediaPista * .6)).giro)
    moverJugador(coches[0], mando, mapa, dt)
    chocarRocas(coches[0], sAntes, carrera.solidos, mapa, dt)
    for (const r of coches) if (r.i && !r.remoto) { const s = r.s; moverJugador(r, mandoRival(r, coches, mapa), mapa, dt); if (!r.fin && !r.aire && r.v > 12 && !carrera.facil) r.v += GOMA * limitar((coches[0].s - r.s - 12) / 60, 0, 1) * dt; /* si vas escapado, aprietan */ chocarRocas(r, s, carrera.solidos, mapa, dt) }
    rebufo(coches, dt); choques(coches, mapa.limite); avanzarTurbo(carrera, mando.turbo && !coches[0].fin, V_MAX, dt)
    if (carrera.meta) for (const c of coches) if (!c.fin && !c.remoto && c.s >= carrera.meta) { c.fin = carrera.reloj - Math.min(dt, (c.s - carrera.meta) / Math.max(1, c.v)); if (!c.i) carrera.fin = puesto(carrera) }
  }
  for (const c of coches) apoyar(c, carrera.pisado, dt)
}

// Conducción automática para la pantalla de inicio
// habil: 1 = apura al máximo lo que agarra el coche; carril = metros a un lado del centro por donde quiere ir
const MIRA = [6, 18, 32, 48, 66, 88, 115, 150]
export function piloto(c, habil = .8, carril = 0) {
  const m = mapaActual(), lat = lateral(m, c.tune ?? NEUTRO, c.humedad ?? 0) * .82 * habil * Math.min(1, .62 + .06 * m.agarre) * (c.campo ? 1.5 : 1), freno = c.campo ? lat * .75 : (m.frena ?? FRENA) * .8; let tope = 99
  for (const a of MIRA) { const v2 = lat / Math.max(1e-4, Math.abs(curvatura(c.s + a * Math.cos(rumbo(c.s))))); tope = Math.min(tope, Math.sqrt(v2 + 2 * freno * Math.max(0, a - 8 - c.v * .1))) }
  const agarra = m.agarre * (c.tune?.agarre ?? 1), l = 7 + c.v * (.3 + .35 / agarra), s = c.s + l * Math.cos(rumbo(c.s)), rumboA = Math.atan2(centro(s) + carril - c.x, s - c.s)
  c.recta = tope > c.v + 14 // sin curva a la vista: buen sitio para el turbo
  return { gas: c.v < tope - 1 ? 1 : c.v > tope + .5 ? -limitar((c.v - tope) / 5, .15, 1) : 0, giro: limitar((rumboA - c.dir) * 2.6 - (c.ang - c.dir) * 1.3, -1, 1) }
}
// Lo que se puede girar: deprisa manda el agarre lateral (m/s²), no el volante
const LATERAL = 15, FRENA = 26, lateral = (m, t, humeda) => (m.lateral ?? LATERAL) * t.agarre * (1 - .3 * humeda)

// En la cara inclinada de una duna la arena cede y el coche se va hacia abajo
function ladera(c, mapa, dt) {
  if (!mapa.suelta || c.aire || Math.abs(c.balanceo) < .1) return
  const cae = -(c.balanceo - Math.sign(c.balanceo) * .1) * GRAVEDAD * .3 * dt, x = c.x + Math.cos(c.ang) * cae, s = c.s - Math.sin(c.ang) * cae, d = x - centro(s)
  if (Math.abs(d) < Math.abs(c.d) || Math.abs(d) < mapa.limite - 1) { c.x = x; c.s = s; c.d = d }
}
// El mismo agarre por mapa que usan los rivales, pasado por el modelo de neumáticos
// Golpe frontal a más de 85 km/h: el coche sale dando vueltas de campana y cae de pie. En Fácil no pasa. vehiculos.js dibuja el giro
const volcar = (c, lado) => { if (c.campo && c.v > 23.5 && !c.vuelco && !c.sinVuelco) { const n = c.v > 38 ? 2 : 1; c.vuelco = { t: 0, n, dura: .75 + .6 * n, lado }; c.vy = 4 + n; c.y += .06; c.aire = true } }
function pilotar(c, mando, mapa, punta, dt) {
  if (c.vuelco) { const q = c.vuelco; q.t += dt; mando = { gas: 0, giro: 0 }; c.limpio = false; if (!c.aire) c.v = Math.max(5, c.v - 10 * dt); if (q.t >= q.dura) { c.vuelco = null; c.r = 0; c.ang = c.dir = rumbo(c.s); c.golpe = Math.max(c.golpe ?? 0, 8) } }
  const t = c.tune ?? NEUTRO, via = rumbo(c.s); c.campo = true
  if (!c.aire) {
    if (Math.abs(c.d) > mapa.mediaPista) frenar(c, .75 * (mapa.salirse ?? mapa.blando) * t.blando, dt)
    c.humedad = humedad(c.x, c.s); if (c.humedad) frenar(c, .15 * c.humedad, dt)
    if (c.zona) frenar(c, c.zona === 'rio' ? .35 : mapa.frenoCharco, dt)
    if (c.golpe > 2) c.firme = .9
    c.flojo = Math.max(0, (c.flojo ?? 0) - dt); c.firme = Math.max(0, (c.firme ?? 0) - dt)
    if (c.firme) { const k = Math.min(1, 2.2 * dt * (1 - Math.abs(mando.giro))); c.ang += (via - c.ang) * k; c.dir += (via - c.dir) * k; c.r = (c.r ?? 0) * (1 - k) } // tras un golpe el coche se asienta enseguida
    ladera(c, mapa, dt)
  }
  const liso = c.zona === 'charco' ? .45 + .5 * Math.min(1, mapa.agarreCharco / mapa.agarre) : 1
  const suelo = { mu: lateral(mapa, NEUTRO, c.humedad ?? 0) / 9.81 * 1.02 * liso * (c.flojo ? .7 : 1) * (c.firme ? 1.2 : 1) * (mando.ayuda ? 1.3 : 1), rig: mapa.rigidez ?? 6.5, roce: .03 + .05 * (mapa.suelta ?? 0), sucio: 0 }
  conducirReal(c, mando, { ficha: RALI, empuje: 18.5, punta, sinAtras: true, superficie: () => suelo }, dt, () => {})
  c.limpio = false // en el campo siempre se levanta algo
  // No se puede dar la vuelta: siempre a menos de ~49° de la pista, y nunca hacia atrás
  const a = limitar(c.ang, via - .85, via + .85); if (a !== c.ang) { c.ang = a; c.r = 0; c.volante *= .8 } // contra el tope, las ruedas se enderezan: girarlas solo frenaría
  c.dir = limitar(c.dir, via - .85, via + .85); c.v = Math.max(0, c.impulso > 0 ? c.v : Math.min(c.v, punta * 1.03))
}
function moverJugador(c, mando, mapa, dt) {
  const t = c.tune ?? NEUTRO, punta = V_MAX * t.punta
  const real = !c.i && !c.remoto // quien juega lleva neumáticos, pesos y marchas de verdad (dinamica.js); los rivales, el modelo sencillo con el mismo agarre
  if (real) pilotar(c, mando, mapa, punta, dt)
  else if (!c.aire) {
    if (mando.gas > 0) c.v += 17 * t.acelera * mando.gas * (1 - c.v / punta) * dt
    else if (mando.gas < 0) c.v += (mapa.frena ?? FRENA) * mando.gas * dt
    else c.v -= 7 * dt
    if (c.v > 3) c.v -= 9 * Math.sin(c.cabeceo) * dt // cuesta arriba cuesta, cuesta abajo ayuda
    if (Math.abs(c.d) > mapa.mediaPista) frenar(c, (mapa.salirse ?? mapa.blando) * t.blando, dt) // en carrera; por libre cuenta «blando»
    c.humedad = humedad(c.x, c.s); if (c.humedad) frenar(c, .15 * c.humedad, dt)
    if (mapa.suelta) frenar(c, mapa.suelta * .3 * Math.abs(c.giro), dt) // girar en arena clava el morro y frena
    if (c.zona) frenar(c, c.zona === 'rio' ? .35 : mapa.frenoCharco, dt)
    c.v = Math.max(0, c.v)

    c.giro += (mando.giro - c.giro) * Math.min(1, 9 * dt); c.flojo = Math.max(0, (c.flojo ?? 0) - dt)
    if (c.golpe > 2) c.firme = .9 // tras un golpe el coche se asienta enseguida: agarra más y endereza el morro, para que se note pero no acabe fuera
    c.firme = Math.max(0, (c.firme ?? 0) - dt)
    const via = rumbo(c.s), mano = mando.mano ? 1 : 0; if (c.firme) c.ang += (via - c.ang) * Math.min(1, 2.2 * dt * (1 - Math.abs(mando.giro))); if (mano) c.v = Math.max(0, c.v - 11 * dt)
    // No se puede dar la vuelta: siempre a menos de ~63° de la pista
    c.ang = limitar(c.ang + c.giro * Math.min(1.25, lateral(mapa, t, c.humedad) * (c.zona === 'charco' ? .7 : 1) * (mando.ayuda ? 1.25 : 1 - (mapa.subvira ?? 0) * Math.max(0, mando.gas) * Math.abs(c.giro)) / Math.max(1, c.v)) * (1 + .5 * mano) * Math.min(1, c.v / 12) * dt, via - 1.1, via + 1.1)
    c.dir += (c.ang - c.dir) * Math.min(1, (c.zona === 'charco' ? mapa.agarreCharco : mapa.agarre + (2.4 - mapa.agarre) * c.humedad) * t.agarre * (1 - (mapa.suelta ?? 0) * Math.max(0, mando.gas) * Math.abs(c.giro)) * (mano ? .28 : 1) * (c.flojo ? .6 : 1) * (c.firme ? Math.max(2.2, 9 / mapa.agarre) : 1) * dt)
    { const patina = Math.abs(Math.sin(c.ang - c.dir)); if (patina > .12) c.v -= c.v * (patina - .12) * .55 * dt } // de lado se pierde velocidad
    ladera(c, mapa, dt)
  } else c.ang = limitar(c.ang + mando.giro * .3 * dt, rumbo(c.s) - 1.1, rumbo(c.s) + 1.1) // en el aire apenas se corrige el morro
  // La suciedad crece al rodar, más fuera de la pista y en los charcos; el río lava
  c.sucio = limitar((c.sucio ?? .2) + c.v * dt * (Math.abs(c.d) > mapa.mediaPista ? 6e-4 : 1.5e-4) + (c.zona === 'charco' ? .9 : c.zona === 'rio' ? -.5 : 0) * dt, 0, 1)
  c.s += c.v * Math.cos(c.dir) * dt
  c.x += c.v * Math.sin(c.dir) * dt
  c.d = c.x - centro(c.s)
  if (Math.abs(c.d) > mapa.limite) {
    c.d = Math.sign(c.d) * mapa.limite
    c.x = centro(c.s) + c.d
    frenar(c, 2.6, dt)
    const v = rumbo(c.s)
    c.ang += (v - c.ang) * Math.min(1, (c.campo ? 14 : 5) * dt) // con neumáticos de verdad, seguir apuntando a la pared se come la velocidad
    c.dir = v
  }
}

/* Rocas macizas. De lado, el coche roza y resbala; de frente, se para y va rodeando la roca hacia la pista.
   Aquí no hay marcha atrás, y hacia la pista siempre hay salida: por eso nunca se queda encajado. sAntes = s del paso anterior */
function chocarRocas(c, sAntes, solidos, mapa, dt) {
  c.pegado = Math.max(0, (c.pegado ?? 0) - dt)
  if (Math.abs(c.d) < mapa.mediaPista - 3 || c.aire && c.alzado > 2.5) return
  const ocupa = ([rx, rs, r], s, d) => {
    const R = r + .92, ds = Math.max(0, Math.abs(s - rs) - 1.25), dr = rx - centro(rs)
    return ds < R ? { dr, w: Math.sqrt(R * R - ds * ds), flanco: ds < R * .6, e: Math.sqrt(R * R - ds * ds) - Math.abs(d - dr) } : { e: 0 }
  }
  const todas = [...solidos.macizas(c.s)]
  for (let vez = 0; vez < 4; vez++) {
    let toca = false
    for (const o of todas) {
      const { e, dr, w, flanco } = ocupa(o, c.s, c.d)
      if (!(e > 1e-4)) continue
      toca = true
      const fuera = Math.sign(dr) * (Math.abs(dr) + w), cabe = Math.abs(c.d) > Math.abs(dr) && Math.abs(fuera) < mapa.limite && !todas.some(p => p !== o && ocupa(p, c.s, fuera).e > 1e-4)
      const libre = cabe ? fuera : Math.sign(dr) * (Math.abs(dr) - w), via = rumbo(c.s)
      if (flanco || e < .4) { // roce
        const hacia = Math.sin(c.dir - via) * Math.sign(libre - c.d)
        if (hacia < 0) { c.golpe = -hacia * c.v; c.v *= Math.max(.5, 1 + hacia * 2.4 * Math.min(1, c.v / 14)); c.dir = via; c.ang += (via - c.ang) * (c.campo ? .6 : .3) }
        c.d = libre
      } else {
        if (!(c.pegado > 0)) { volcar(c, dr < c.d ? 1 : -1); c.golpe = c.v; c.v = Math.max(Math.min(c.v, 10), c.v * .4) } // se paga una vez por golpe, no en cada paso
        c.pegado = .5; c.s = sAntes; c.dir = via; c.ang += (via - c.ang) * Math.min(1, (c.campo ? 16 : 6) * dt); if (c.campo) c.r = 0
        c.d += Math.sign(libre - c.d) * Math.min(Math.abs(libre - c.d), 14 * dt); vez = 4
      }
      c.x = centro(c.s) + c.d
    }
    if (!toca) return
  }
}

// Cinco rivales con su coche y su mano: conducen con las mismas reglas que el jugador (moverJugador), así que el barro, las cuestas y las curvas les cuestan igual
// Llevan el coche de serie de ese mapa, con las mismas ruedas que le tocan al jugador
function rival(mapa, i, facil) {
  const t = resolver(inicial(), mapa.vehiculos[i], mapa.titulo.toLowerCase()).tune, n = mapa.nivel ?? 1, k = facil ? .72 : 1
  return { habil: (.74 + .045 * i) * n, tune: { ...t, punta: t.punta * (.955 + .012 * i) * n * k, acelera: t.acelera * (1 + .012 * i) * n * k } }
}
function mandoRival(r, coches, mapa) {
  if (r.fin) return { giro: piloto(r).giro, gas: r.v > 14 ? -.4 : .3 }
  const yo = coches[0], k = casilla(r.s + 120), pasado = azar(k * 7.3 + r.i * 3.1) < .16 ? 1.45 : 1 // de vez en cuando llega pasado a una frenada y se abre
  const pelea = 1 - limitar((r.s - yo.s) / 700, -.05, .07) // muy por delante levanta un poco; muy por detrás, apura
  const delante = coches.find(o => o !== r && !o.fantasma && o.s > r.s && o.s - r.s < 18 && Math.abs(o.d - r.carril) < 3)
  if (delante) r.carril = (delante.d > 0 ? -1 : 1) * Math.min(4.5, mapa.mediaPista * .5)
  // Sin nadie delante y con sitio, se tira a por la botella; al pasarla sigue por ahí
  else if ((r.turbo ?? 0) < 2 && r.recta) { const b = sitiosTurbo({ mapa }, r, 70, -12)[0]; if (b) r.carril = limitar(b.x - centro(b.s), -mapa.mediaPista * .8, mapa.mediaPista * .8) }
  const m = piloto(r, r.habil * pasado * pelea, r.carril); if (m.gas > 0) m.gas *= Math.min(1, pelea); return m
}

// Altura, inclinación y saltos: si el suelo cae más rápido que la gravedad, el coche vuela
export function apoyar(c, suelo, dt) {
  const y = suelo.enMalla(c.x - centro(c.s), c.s), libre = c.vy - GRAVEDAD * dt
  if (c.y + libre * dt > y + .04) { c.vy = libre; c.y += libre * dt; c.alzado = c.y - y; c.aire = c.alzado > .25 }
  else {
    // Caer mal cuesta velocidad y, un momento, agarre: cuenta lo que choca contra el suelo, no lo que se cae a favor de la cuesta
    const sube = dt ? limitar((y - c.y) / dt, -12, 12) : 0; if (c.aire && !c.remoto) { const seco = Math.max(0, c.v * Math.sin(c.cabeceo) * .5 - c.vy - 3); if (seco > 2) { c.flojo = Math.min(.3, seco * .035); c.v *= 1 - Math.min(.07, seco * .006); c.golpe = Math.max(c.golpe ?? 0, seco) } }
    c.vy = sube; c.y = y; c.aire = false
  }
  const sen = Math.sin(c.ang), cos = Math.cos(c.ang), en = (l, a) => {
    const s = c.s + l * cos - a * sen
    return suelo.enMalla(c.x + l * sen + a * cos - centro(s), s)
  }
  const k = Math.min(1, (c.aire ? 1.5 : 10 * (c.tune?.muelle ?? 1)) * dt)
  c.cabeceo += (Math.atan((en(1.4, 0) - en(-1.4, 0)) / 2.8) - c.cabeceo) * k
  c.balanceo += (Math.atan((en(0, .9) - en(0, -.9)) / 1.8) - c.balanceo) * k
  // Levanta la carrocería lo justo para que ninguna rueda quede dentro del suelo
  c.alza = 0
  if (!c.aire) for (const l of [1.3, -1.3]) for (const a of [.85, -.85]) c.alza = Math.max(c.alza, en(l, a) - c.y - l * Math.sin(c.cabeceo) - a * Math.sin(c.balanceo))
}

// Detrás de otro coche hay menos aire que empujar
export function rebufo(coches, dt) {
  for (const c of coches) {
    if (c.remoto || c.aire || c.v < 20) { c.chupa = 0; continue }
    const cerca = coches.some(o => { if (o === c || o.fantasma) return false; const dx = o.x - c.x, ds = o.s - c.s, l = dx * Math.sin(c.dir) + ds * Math.cos(c.dir), a = dx * Math.cos(c.dir) - ds * Math.sin(c.dir); return l > 4.5 && l < 24 && Math.abs(a) < 1.8 && o.v > 15 })
    c.chupa = Math.max(0, Math.min(1, (c.chupa ?? 0) + (cerca ? 1.4 : -2.2) * dt)); if (!c.i) c.v += 3.2 * c.chupa * dt
  }
}
// Choque entre dos coches: se separan, se reparten la velocidad en la dirección del golpe según lo que pesan y el toque de lado desvía el morro
function choques(coches, limite) {
  coches.forEach((a, i) => coches.slice(i + 1).forEach(b => {
    if (a.fantasma || b.fantasma) return
    const ds = b.s - a.s, dx = b.x - a.x
    if (Math.abs(ds) > 4.2 || Math.abs(dx) > 2.2 || Math.abs(a.y - b.y) > 1.5) return
    const lado = dx < 0 ? -1 : 1, deLado = (2.2 - Math.abs(dx)) / 2.2 < (4.2 - Math.abs(ds)) / 4.2, empuje = (2.2 - Math.abs(dx)) / 2 * lado
    for (const [c, e] of [[a, -empuje], [b, empuje]]) { c.d = limitar(c.d + e, -limite, limite); c.x = centro(c.s) + c.d }
    if (deLado) { const cruce = Math.max(0, (a.v * Math.sin(a.dir) - b.v * Math.sin(b.dir)) * lado); if (cruce > .5) for (const [c, k] of [[a, -1], [b, 1]]) if (!c.remoto) { c.ang += k * lado * Math.min(.04, cruce * .008) * (c.i ? 1 : .25); c.v *= 1 - Math.min(.03, cruce * .004); if (!c.i) c.golpe = Math.max(c.golpe ?? 0, cruce) } }
    else {
      const detras = ds > 0 ? a : b, otro = ds > 0 ? b : a, dv = detras.v - otro.v; if (dv <= 0) return
      const pd = detras.tune?.peso ?? 1, po = otro.tune?.peso ?? 1; detras.v -= dv * (detras.i ? 1.24 : .85) * po / (pd + po); if (!otro.remoto) otro.v += dv * (detras.i ? .5 : 1) * pd / (pd + po) // al jugador ni lo clavan ni lo lanzan
      if (!detras.i) detras.golpe = Math.max(detras.golpe ?? 0, dv)
    }
  }))
}
