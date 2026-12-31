// Une la acción, las misiones, el sonido y el marcador con el bucle del juego. main.js solo le dice qué coche y qué persona lleva el jugador.
import { Matrix4, Vector3 } from 'three'
import { crearAccion, ARMAS } from './accion.js'
import { crearMisiones } from './misiones.js'
import { crearVistaAccion } from './accion_vista.js'
import { crearSonido, EMISORAS } from './sonido.js'
import { crearRutas } from './ruta.js'
import { NEUTRO } from './garaje.js'
import { centro, rumbo } from './trazado.js'
import { cercaDe } from './andar.js'
const CLAVE = 'carrera-partida', GESTOS = { saludar: ['Saludar', 1.8], bailar: ['Bailar', 5], animar: ['Animar', 2.4], manos: ['ManosArriba', 3] }
// Cómo se conduce cada modelo del tráfico
const TALANTE = { hatchback: { punta: 1, acelera: .95 }, urbano: { punta: .92, acelera: .85 }, suv: { punta: 1.02, acelera: .9, vuelco: 1.5 }, furgoneta: { punta: .85, acelera: .72, vuelco: 1.6 }, taxi: { punta: 1.05, acelera: 1.05 }, bus: { punta: .62, acelera: .42, vuelco: 1.4, agarre: .85 }, ambulancia: { punta: .95, acelera: .85, vuelco: 1.6 }, monovolumen: { punta: .95, acelera: .9, vuelco: 1.5 }, bici: { punta: 1, acelera: 1 }, scooter: { punta: .9, acelera: .95 }, maxi: { punta: 1.1, acelera: 1.05 }, moto: { punta: .85, acelera: .95 }, policia: { punta: 1.25, acelera: 1.4, agarre: 1.15 } }
const NOMBRE = { hatchback: 'el turismo', urbano: 'el turismo', suv: 'el todoterreno', furgoneta: 'la furgoneta', taxi: 'el taxi', bus: 'el autobús', ambulancia: 'la ambulancia', policia: 'el coche patrulla', monovolumen: 'el monovolumen', bici: 'la bici', scooter: 'el scooter', maxi: 'el maxiscooter', moto: 'la moto' }
const REGALOS = [['bate', 580, -470], ['pistola', 672, -420], ['vida', 640, -160], ['escopeta', 960, -372], ['vida', 300, -690], ['pistola', -40, 118], ['bate', 640, -640], ['vida', 940, 590], ['escopeta', 470, -225]]

// En el modo libre no hay misiones que ofrecer
const SIN_MISIONES = { activa: null, sitios: [], ofrece: () => null, estado: () => null, marcas: () => [], avanzar() {}, dejar() {} }

export function crearPartida(escena, almacen, hud, vista) {
  let guardado = { dinero: 0, hechas: {} }; try { guardado = { ...guardado, ...JSON.parse(almacen.getItem(CLAVE)) } } catch {}
  const guardar = () => { try { almacen.setItem(CLAVE, JSON.stringify(guardado)) } catch {} }
  const ver = crearVistaAccion(escena), sonido = crearSonido(), mano = new Matrix4(), punta = new Vector3()
  let A, M, carrera, sim, trafico, ciudad, flota = [], guion = null, gente = [], regalos = [], t = 0, pie = null, tocadas = [], fundido = 0, rutaMision = null, claveRuta = '', rutas, lugar = () => null, propia, tema = 'Normal', poner = () => {}, gta = false
  const enCampo = (ds, d) => { const s = propia.s0 + ds; return [centro(s) + d, s] }
  const alSuelo = (x, y) => { let m = null; for (const r of [0, 9, 18, 30, 45]) { for (let a = 0; a < 6.2; a += r ? .8 : 9) { const X = x + Math.sin(a) * r, Y = y + Math.cos(a) * r, c = carrera.plano.calle(X, Y); if (c.tramo && !c.via.unica) { const q = c.tramo, dx = q.bx - q.ax, dy = q.by - q.ay, u = Math.min(1, Math.max(0, ((X - q.ax) * dx + (Y - q.ay) * dy) / (dx * dx + dy * dy || 1))); m = [q.ax + dx * u, q.ay + dy * u]; break } } if (m) return m } return [x, y] }
  const pagar = n => { A.J.dinero += n; guardado.dinero = A.J.dinero; guardar() }
  const alto = (x, y) => carrera.plano ? carrera.plano.enMalla(x, y) : carrera.pisado ? carrera.pisado.enMalla(x - centro(y), y) : carrera.suelo.enMalla(x - centro(y), y)

  function subir(estado) { // cambia de coche: el que se deja se queda donde está
    const yo = carrera.coches[0]; if (yo !== estado) { if (!flota.includes(yo)) flota.push(yo); yo.v = 0; carrera.coches[0] = estado } const i = flota.indexOf(estado); if (i >= 0) flota.splice(i, 1); estado.vacio = false; pie = null; vista.reiniciar(estado)
  }
  const nuevoEstado = c => ({ ...propia.base, i: 0, modelo: c.modelo, tinte: c.tinte, pintura: c.pintura, largo: c.largo, ancho: c.ancho, rueda: c.rueda ?? 0, x: c.x, s: c.s ?? c.y, y: alto(c.x, c.s ?? c.y), ang: c.ang, dir: c.ang, v: 0, tune: { ...NEUTRO, ...TALANTE[c.modelo] }, esPoli: c.modelo === 'policia' })
  const libre = () => !guion && !(A.J.ko > 0)

  // Entrar en un coche: el propio, uno que dejaste, uno del tráfico (hay que sacar a quien lo lleva) o uno aparcado
  function opcion() {
    if (!pie || !A) return null
    const suyo = [carrera.coches[0], ...flota].filter(c => cercaDe(pie, c, c.largo)).sort((a, b) => Math.hypot(a.x - pie.x, a.s - pie.s) - Math.hypot(b.x - pie.x, b.s - pie.s))[0]; if (suyo) return { txt: suyo.modelo ? `Subir: ${NOMBRE[suyo.modelo]}` : 'Subir a tu coche', hacer: () => entrar(suyo) }
    if (!carrera.plano) return null
    if (!gta) { const p = ciudad.aparcadoCerca(pie.x, pie.s); return p ? { txt: `Coger ${NOMBRE[p.q.n.slice(6)]}`, hacer: () => coger(p) } : null }
    const q = A.cochePara(); if (q) return { txt: q.dentro ? `Sacar al conductor: ${NOMBRE[q.c.modelo]}` : `Llevarte ${NOMBRE[q.c.modelo]}`, hacer: () => q.dentro ? robar(q) : llevar(q) }
    const p = ciudad.aparcadoCerca(pie.x, pie.s); return p ? { txt: `Llevarte ${NOMBRE[p.q.n.slice(6)]}`, hacer: () => forzar(p) } : null
  }
  const mira = c => { pie.ang = pie.dir = Math.atan2(c.x - pie.x, (c.s ?? c.y) - pie.s) }
  function entrar(c) { mira(c); A.gesto('Entrar', .8); sonido.toca('puerta'); guion = { t: 0, pasos: [[.75, () => { subir(c); sonido.toca('puerta') }]] } }
  function robar({ c, px, py }) {
    c.retenido = true; mira({ x: px + (c.x - px) * .5, y: py + (c.y - py) * .5 }); A.gesto('Puerta', .55); sonido.toca('puerta')
    let dentro; guion = { t: 0, pasos: [[.5, () => A.gesto('Tirar', .85)], [.95, () => { dentro = A.sacar({ c, px, py }); sonido.toca('golpe') }], [1.4, () => A.gesto('Entrar', .7)], [2.05, () => { quitar(c); subir(nuevoEstado(c)); sonido.toca('puerta'); if (c.modelo === 'taxi' || c.modelo === 'bus') hud.aviso(`Ahora llevas ${NOMBRE[c.modelo]}`) }]] }
  }
  function llevar({ c }) { mira(c); A.gesto('Puerta', .55); sonido.toca('puerta'); guion = { t: 0, pasos: [[.6, () => A.gesto('Entrar', .7)], [1.2, () => { quitar(c); subir(nuevoEstado(c)) }]] } }
  function forzar(p) { mira(p); A.gesto('Batear', .6); guion = { t: 0, pasos: [[.3, () => { sonido.toca('choque'); sonido.toca('alarma'); A.suceso('robo', p.x, p.y, 'jugador') }], [.8, () => A.gesto('Entrar', .7)], [1.45, () => { const c = ciudad.quitarAparcado(p); if (c) subir(nuevoEstado(c)) }]] } }
  // En modo libre se coge prestado lo que hay aparcado: ni alarma ni policía
  function coger(p) { mira(p); A.gesto('Entrar', .8); sonido.toca('puerta'); guion = { t: 0, pasos: [[.75, () => { const c = ciudad.quitarAparcado(p); if (c) subir(nuevoEstado(c)) }]] } }
  function quitar(c) { const i = A.patrullas.indexOf(c); if (i >= 0) A.patrullas.splice(i, 1); else trafico.quitar(c) }

  return {
    sonido, guardado, get accion() { return A }, get misiones() { return M }, get flota() { return flota }, get guion() { return guion }, get pie() { return pie },
    premio(n) { guardado.dinero = Math.max(0, guardado.dinero + n); guardar() },
    tema(v) { tema = v; sonido.lluvia(v === 'Lluvia' ? .6 : v === 'Tormenta' ? 1 : 0) },
    empezar(c, d) { // d: { sim, trafico, ciudad, mapa }
      carrera = c; ({ trafico, ciudad } = d); flota = []; guion = null; pie = null; tocadas = []; t = 0; rutaMision = null; claveRuta = ''; A = M = null; gta = Boolean(d.gta); hud.empezar(Boolean(d.libre), gta); if (!d.libre) return
      const yo = c.coches[0]; propia = { base: { ...yo }, s0: yo.s }; gente = []
      const plano = c.plano ?? { ...c.campo, rayo: (x, y, dx, dy, max) => max }, S = () => d.sim(), ent = p => { const q = { v: 0, clip: 'Parado', antes: 'Parado', fase: 0, faseAntes: 0, mezcla: 1, modo: 'anda', cuenta: 0, giroV: 0, compas: 0, colores: Array.from({ length: 5 }, Math.random), tipo: 0, escala: 1, ...p }; gente.push(q); return q }
      if (c.plano) rutas ??= crearRutas(c.plano.red)
      A = crearAccion({ plano, gente: () => S()?.gente ?? gente, coches: () => c.plano ? trafico.coches() : [], anadir: p => S()?.anadir(p) ?? ent(p), poner: (p, k) => S()?.poner(p, k), tema: () => tema, rutas: (...a) => rutas(...a), calma: !gta }); A.J.dinero = guardado.dinero; S()?.conMente(A.mentes)
      if (gta) { Object.assign(A.J.balas, guardado.balas); Object.assign(A.J.tiene, guardado.tiene) }
      const matones = (n, x, y) => Array.from({ length: n }, (_, i) => { const p = S().anadir({ x: x + Math.cos(i * 2.1) * 2, y: y + Math.sin(i * 2.1) * 2, ang: i, tipo: [0, 1, 3][i % 3], escala: 1.04 }); A.mentes.pensar(p, 0, S().red); Object.assign(p.caracter, { valor: .95, genio: .9 }); p.plan = { que: 'pelea', a: 'jugador', t: 0, hasta: 200 }; p.maton = true; return p })
      if (!gta) { M = SIN_MISIONES; regalos = []; return }
      M = crearMisiones({ mapa: d.mapa, guardado, J: A.J, alSuelo, enCampo, matones, delito: A.delito, pagar, tocada: p => { const i = tocadas.findIndex(q => Math.hypot(q[0] - p[0], q[1] - p[1]) < 1.6); if (i >= 0) tocadas.splice(i, 1); return i >= 0 }, avisar: hud.titular, bien: sonido.toca, sigueVivo: q => trafico.coches().includes(q),
        cocheSeguir() { const j = A.jugador(), l = trafico.coches().filter(q => q.modelo !== 'bus').sort((a, b) => Math.hypot(a.x - j.x, a.y - j.y) - Math.hypot(b.x - j.x, b.y - j.y))[0]; if (l) { l.prisa = 1.7; l.pintura = [.8, .8, .78]; l.especial = true } return l ?? { x: 1e9, y: 0 } } })
      regalos = c.plano ? REGALOS.map(([que, x, y]) => ({ que, p: alSuelo(x, y), falta: 0 })) : [['bate', 26, 5], ['pistola', 60, -6], ['vida', 190, 8], ['escopeta', 330, -9]].map(([que, s, d]) => ({ que, p: enCampo(s, d), falta: 0 }))
    },
    bajar(p) { pie = p; if (p) sonido.toca('puerta') },
    opcion: () => libre() ? opcion() : null,
    usar() { const o = libre() && opcion(); if (o) o.hacer(); return Boolean(o) },
    // Aceptar o dejar la misión
    mision() { if (!M || !libre()) return; if (M.activa) return M.dejar(); const j = A.jugador(), q = M.ofrece(j); if (q) M.empezar(q) },
    gesto(n) { if (pie && libre() && !A.J.gesto) A.gesto(...GESTOS[n]) }, claxon() { if (!pie && A && libre()) { sonido.toca('claxon'); A.claxon() } }, radio() { if (!pie) hud.aviso(sonido.emisora()) },
    arma(k) { if (!A || !gta) return; A.cambiarArma(k); sonido.toca('recarga') },
    atacar() { if (!A || !gta || !pie || !libre()) return; const antes = A.J.balas[A.J.arma]; if (A.atacar() && ARMAS[A.J.arma].fuego) { sonido.toca('tiro'); vista.sacude(A.J.arma === 'escopeta' ? .05 : .025); const w = ARMAS[A.J.arma], ds = M?.activa && M.estado()?.dianas; for (const q of ds ?? []) { const dx = q.p[0] - pie.x, dy = q.p[1] - pie.s, d = Math.hypot(dx, dy); if (q.viva && d < w.alcance + 10 && Math.abs(Math.atan2(dx, dy) - pie.ang) % 6.283 < .18) { tocadas.push(q.p); break } } } else if (A.J.arma !== antes) for (const q of M?.estado()?.dianas ?? []) if (q.viva && Math.hypot(q.p[0] - pie.x, q.p[1] - pie.s) < 2.1) tocadas.push(q.p) },
    // Antes de mover al jugador: devuelve true si no puede moverse
    quieto(dt) {
      if (!A) return false
      if (guion) { guion.t += dt; while (guion?.pasos.length && guion.t >= guion.pasos[0][0]) guion.pasos.shift()[1](); if (guion && !guion.pasos.length) guion = null }
      return Boolean(guion) || A.J.ko > 0 || Boolean(A.J.gesto && !['Golpeado', 'Disparar', 'Saludar'].includes(A.J.gesto.clip))
    },
    // e: { yo, base, dt, mando, apunta, hueso, sitioDe, camara, tactil }
    mover(e) {
      this.choque = Math.max(0, (this.choque ?? 0) - e.dt)
      if (!A) { // en carrera: mismos golpes, derrapes y sacudidas, sin daño
        const c = e.yo, golpe = c.golpe ?? 0; if (e.jugando && golpe > 2.5 && !this.choque) { sonido.toca(golpe > 7 ? 'choque' : 'golpe'); this.choque = .25; vista.sacude(Math.min(.09, .02 + golpe * .004)) }
        sonido.mover({ dentro: true, v: c.v, gas: e.mando.gas, patina: c.aire ? 0 : Math.abs(Math.sin(c.ang - c.dir) * c.v), tierra: !carrera.plano, ciudad: Boolean(carrera.plano), silencio: !e.jugando }, e.dt); return
      }
      const { yo, dt } = e; t += dt; const J = A.J, foco = pie ?? yo, j0 = J.dinero
      A.apuntar(Boolean(e.apunta && pie && libre())); const fin = A.avanzar(yo, pie, dt); if (J.gesto && pie) { const g = J.gesto; if (pie.clip !== g.clip) { pie.antes = pie.clip; pie.faseAntes = pie.fase; pie.mezcla = 0; pie.clip = g.clip } pie.fase = g.t }
      if (J.dinero !== j0) { guardado.dinero = J.dinero; guardar() }
      if (fin) { fundido = 1; M.activa && M.dejar(fin === 'detenido' ? 'Te han detenido' : 'Has quedado fuera de combate'); hud.aviso(`${fin === 'detenido' ? 'Sales de comisaría' : 'Ya estás en pie'}. Pagas ${J.multa} €`); guion = null; if (pie) { pie.clip = 'Parado'; pie.fase = 0 } if (carrera.plano) { const p = alSuelo(...(fin === 'detenido' ? [300, -690] : [-57, 130])); e.llevar(p) } }
      // Regalos por la calle
      const cosas = []; for (const r of regalos) { r.falta = Math.max(0, r.falta - dt); if (r.falta) continue; cosas.push({ x: r.p[0], y: r.p[1], que: r.que }); if (Math.hypot(r.p[0] - foco.x, r.p[1] - foco.s) < (pie ? 1.6 : 2.6)) { r.falta = 150; A.dar(r.que); sonido.toca('recoge'); hud.aviso(r.que === 'vida' ? 'Botiquín: +50 de vida' : `Tienes: ${ARMAS[r.que].nombre}`); guardado.tiene = J.tiene; guardado.balas = J.balas; guardar() } }
      const est = { x: foco.x, y: foco.s, v: foco.v, pie: Boolean(pie), modelo: pie ? null : yo.modelo, aire: !pie && yo.aire, baila: J.gesto?.clip === 'Bailar' }
      M.avanzar(est, dt); const s = M.estado()
      // Ruta hasta el objetivo, si es una calle
      const kr = s?.punto && carrera.plano ? `${Math.round(s.punto[0] / 8)},${Math.round(s.punto[1] / 8)},${Boolean(pie)}` : ''; if (kr !== claveRuta) { claveRuta = kr; rutaMision = kr ? rutas(foco.x, foco.s, ...s.punto, Boolean(pie)) : null }
      while (A.efectos.length) { const x = A.efectos.shift(); if (x.tipo === 'sonido') sonido.toca(x.que); else { ver.efecto(x, alto(x.x, x.y), e.base); if (x.tipo === 'golpe') sonido.toca('golpe'); if (x.tipo === 'tiro' && Math.hypot(x.x - foco.x, x.y - foco.s) > 1) sonido.toca('tiro') } }
      while (A.avisos.length) hud.aviso(A.avisos.shift())
      const armados = []; if (pie && J.arma !== 'punos' && !guion && !['Bailar', 'Saludar', 'Animar', 'Caer', 'ManosArriba', 'Tirar', 'Puerta', 'Entrar'].includes(pie.clip)) armados.push({ p: pie, arma: J.arma, sitio: e.sitioDe(pie, true) })
      const lista = carrera.plano ? e.gente : []; for (const p of lista) if (p.poli && ['Apuntar', 'Disparar'].includes(p.clip)) armados.push({ p, arma: 'pistola', sitio: { ...e.sitioDe(p) } })
      ver.mover({ foco, armados, hueso: e.hueso, patrullas: yo.esPoli || flota.some(f => f.esPoli) ? [...A.patrullas, ...[yo, ...flota].filter(f => f.esPoli).map(f => ({ x: f.x, y: f.s, ang: f.ang, vacio: f !== yo || pie }))] : A.patrullas, alto, base: e.base, marcas: M.marcas(), punto: s?.punto, puntos: s?.puntos, dianas: s?.dianas, pie: s?.pie, coger: M.activa?.q.pasos[M.activa.i]?.que === 'coger', botin: [...A.botin, ...cosas], t }, dt)
      let sir = 0; for (const c of A.patrullas) if (!c.vacio) sir = Math.max(sir, 1 - Math.hypot(c.x - foco.x, c.y - foco.s) / 130); if (yo.esPoli && !pie) sir = Math.max(sir, .35)
      const golpe = yo.golpe ?? 0; if (golpe > 5 && !(this.choque > 0)) { sonido.toca('choque'); this.choque = .3; if (!pie) { yo.dano = (yo.dano ?? 0) + golpe * .9; if (golpe > 13) A.herir(golpe * .5); if (carrera.plano) A.suceso('choque', yo.x, yo.s, 'jugador'); vista.sacude(Math.min(.12, golpe * .006)) } }
      const patina = yo.patinan !== undefined ? yo.patinan * 8 * Math.min(1, Math.abs(yo.v) / 4) : Math.abs(Math.atan2(Math.sin(yo.ang - yo.dir), Math.cos(yo.ang - yo.dir)) * yo.v); sonido.mover({ dentro: !pie && yo.modelo !== 'bici', v: yo.v, rpm: yo.rpm, gas: e.mando.gas, patina, ciudad: Boolean(carrera.plano), sirena: Math.max(0, sir), pasos: pie && !J.gesto ? Math.abs(pie.v) : 0, silencio: !e.jugando, grave: yo.modelo === 'bus' }, dt)
      fundido = Math.max(0, fundido - dt * .7)
      hud.pintar({ J, arma: ARMAS[J.arma], pie: Boolean(pie), mision: s, ofrece: M.ofrece(est) && M.sitios.find(q => q.q === M.ofrece(est)).q, opcion: this.opcion() ?? (!pie && libre() && Math.abs(yo.v) < 2.5 && !yo.aire ? { txt: 'Bajarte' } : null), dano: pie ? 0 : yo.dano ?? 0, fundido, ko: J.ko > 0 ? J.motivo : null, radio: null, gente: lista, foco, camara: e.camara, sitioDe: e.sitioDe, apunta: J.apunta, blanco: J.apunta ? A.blanco(pie.ang, ARMAS[J.arma].alcance, .55) : null }, dt)
      if (yo.dano > 100 && !pie) { yo.averia = true }
      return rutaMision
    },
    get ruta() { return rutaMision }, marcas: () => M?.marcas() ?? [], objetivo: () => M?.estado()?.punto ?? null, punta, mano,
  }
}
