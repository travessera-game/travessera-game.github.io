// Lo que pasa en la calle: pelear, armas, sacar a alguien del coche, vida, dinero, estrellas y policía. Solo cuentas; el dibujo va en accion_vista.js.
// El jugador se guarda aquí (J). Las personas son las de peatones_sim.js y su cabeza está en mente.js.
import { crearMentes, nacerMente, esMenor, di } from './mente.js'
import { conducir } from './fisicas_ciudad.js'
const limitar = (n, a, b) => Math.min(b, Math.max(a, n)), corto = a => a - 6.283185 * Math.round(a / 6.283185)
export const ARMAS = {
  punos: { nombre: 'Puños', dano: 17, alcance: 1.45, cada: .42 }, bate: { nombre: 'Bate', dano: 44, alcance: 1.9, cada: .68 },
  pistola: { nombre: 'Pistola', dano: 38, alcance: 38, cada: .34, fuego: true, cargador: 12 }, escopeta: { nombre: 'Escopeta', dano: 96, alcance: 15, cada: .95, fuego: true, cargador: 6 },
}
export const ORDEN_ARMAS = Object.keys(ARMAS)
const SUBE = { golpe: 9, robo: 16, atropello: 26, disparo: 20, arma: 5, caido: 8, poli: 34 }, ESTRELLA = [0, 14, 40, 85, 150, 240]

export function crearAccion({ plano, azar = Math.random, gente, coches, anadir, quitarCoche, poner, tema = () => null, rutas, calma }) {
  const J = { vida: 100, dinero: 0, arma: 'punos', balas: { pistola: 0, escopeta: 0 }, tiene: { punos: true }, calor: 0, estrellas: 0, sinVer: 0, ko: 0, espera: 0, gesto: null, golpeado: 0, cuenta: { golpes: 0, robos: 0, detenido: 0, ko: 0 } }
  const sucesos = [], avisos = [], efectos = [], patrullas = [], botin = []
  let n = 0, reloj = 0, yo = null, pie = null, siguePoli = 0
  const suceso = (tipo, x, y, autor, victima) => { sucesos.push({ n: ++n, tipo, x, y, autor, victima, t: reloj }); if (sucesos.length > 40) sucesos.shift(); if (!calma && autor === 'jugador' && SUBE[tipo]) { const cerca = gente().some(p => p.poli && !p.ko && Math.hypot(p.x - x, p.y - y) < 40); if (cerca) delito(SUBE[tipo]); else J.pendiente = (J.pendiente ?? 0) + SUBE[tipo] } }
  const delito = c => { if (calma) return; J.calor = Math.min(300, J.calor + c); J.sinVer = 0 }
  const jugador = () => pie ? { x: pie.x, y: pie.s, ang: pie.ang, v: pie.v, pie: true, arma: J.arma, apunta: J.apunta, ko: J.ko > 0, vida: J.vida } : yo ? { x: yo.x, y: yo.s, ang: yo.ang, v: yo.v, pie: false, arma: 'punos', ko: J.ko > 0, vida: J.vida } : null
  const obstaculos = () => [...coches(), ...patrullas, ...(yo ? [{ x: yo.x, y: yo.s, ang: yo.ang, largo: yo.largo ?? 4.2, ancho: yo.ancho ?? 1.8 }] : [])]

  // Daño a una persona. No hay sangre ni muertos: cae sin sentido y al rato se levanta. A los niños no se les puede hacer nada
  function pegar(quien, a, dano, desde) {
    if (a === 'jugador') return herir(dano, quien)
    if (esMenor(a) || a.ko) return
    const q = desde ?? quien; a.vida -= dano; efectos.push({ tipo: 'golpe', x: a.x, y: a.y, z: 1.2 })
    if (a.poli && quien === 'jugador') delito(SUBE.poli)
    if (a.vida <= 0) { a.ko = 16 + azar() * 12; a.plan = null; a.con = undefined; a.modo = 'anda'; a.atendido = false; poner(a, 'Caer'); a.fase = 0; a.empAng = Math.atan2(a.x - q.x, a.y - q.y); a.empuje = Math.min(9, 1.2 + dano * .03); a.ang = corto(a.empAng + Math.PI); if (a.clave) a.clave = undefined; soltar(a); suceso('caido', a.x, a.y, quien, a); J.cuenta.ko += quien === 'jugador' }
    else { poner(a, 'Golpeado'); a.fase = 0; a.aturdido = .34; if (a.clave) { a.clave = undefined; a.silla = false } if (azar() < .4) di(a, 'golpe', azar, 1) }
  }
  function herir(dano, quien) { if (calma || J.ko > 0 || J.inmune > 0) return; J.vida = Math.max(0, J.vida - dano); J.golpeado = 1; J.sinCura = 6; if (pie && dano > 6 && !J.gesto) gesto('Golpeado', .35); if (J.vida <= 0) { J.ko = 5; J.motivo = 'caido'; if (pie) gesto('Caer', 9, true) } }
  const gesto = (clip, dura, fijo) => { J.gesto = { clip, t: 0, dura, fijo } }
  const soltar = p => { if (p.dinero) { botin.push({ x: p.x + (azar() - .5), y: p.y + (azar() - .5), que: 'dinero', n: p.dinero, queda: 60 }); p.dinero = 0 } }

  const M = { azar, plano, poner, gente, sucesos, ultimo: () => n, coches: obstaculos, jugador, soltar, fiesta: () => tema() === 'Festa Major', pegar, denuncia(p, contra) { if (contra === 'jugador' && J.pendiente) { delito(J.pendiente); J.pendiente = 0; avisos.push('Alguien ha llamado a la policía') } }, patrulla }
  const mentes = crearMentes(M)

  // --- lo que hace el jugador
  // Blanco automático: el más centrado y cercano delante de la mirada, con la vista libre
  function blanco(ang, alcance, ancho = .5) {
    if (!pie) return null; let m = null, nota = 1e9
    for (const p of gente()) { if (p.ko || esMenor(p)) continue; const dx = p.x - pie.x, dy = p.y - pie.s, d = Math.hypot(dx, dy); if (d > alcance || d < .1) continue; const f = Math.abs(corto(Math.atan2(dx, dy) - ang)); if (f > ancho + .6 / d) continue; const v = d * (1 + f * 3) * (p.plan?.que === 'pelea' || p.poli ? .6 : 1); if (v < nota && plano.rayo(pie.x, pie.s, dx / d, dy / d, d) >= d - .1) { nota = v; m = p } }
    return m
  }
  function atacar() {
    if (!pie || J.ko > 0 || J.espera > 0 || J.gesto?.fijo) return false
    const w = ARMAS[J.arma], b = blanco(pie.ang, w.fuego ? w.alcance : w.alcance + 1.2, w.fuego ? .55 : 1.1)
    if (w.fuego && J.balas[J.arma] <= 0) { avisos.push('Sin balas'); J.espera = .4; return false }
    if (b) pie.ang = pie.dir = Math.atan2(b.x - pie.x, b.y - pie.s)
    J.espera = w.cada; J.cuenta.golpes++
    if (w.fuego) {
      J.balas[J.arma]--; gesto('Disparar', .3); const d = b ? Math.hypot(b.x - pie.x, b.y - pie.s) : w.alcance, largo = Math.min(b ? d : w.alcance, plano.rayo(pie.x, pie.s, Math.sin(pie.ang), Math.cos(pie.ang), w.alcance))
      efectos.push({ tipo: 'tiro', x: pie.x, y: pie.s, ang: pie.ang, largo }); suceso('disparo', pie.x, pie.s, 'jugador', b); if (b && azar() < limitar(1.1 - d / w.alcance * .5, .4, 1)) pegar('jugador', b, w.dano * (J.arma === 'escopeta' ? limitar(1.3 - d / w.alcance, .3, 1) : 1), jugador())
      const c = !b && coches().find(c => { const dx = c.x - pie.x, dy = c.y - pie.s, l = dx * Math.sin(pie.ang) + dy * Math.cos(pie.ang); return l > 0 && l < largo && Math.abs(dx * Math.cos(pie.ang) - dy * Math.sin(pie.ang)) < 1.4 }); if (c) { efectos.push({ tipo: 'chispa', x: c.x, y: c.y, z: .8 }); c.prisa = Math.min(2, (c.prisa ?? 1) * 1.6) }
    } else {
      const patada = J.arma === 'punos' && J.cuenta.golpes % 3 === 0; gesto(J.arma === 'bate' ? 'Batear' : patada ? 'Patada' : J.cuenta.golpes % 2 ? 'Golpear' : 'Golpear2', patada ? .75 : J.arma === 'bate' ? .65 : .48)
      J.golpe = { cuando: patada ? .3 : J.arma === 'bate' ? .3 : .16, dano: patada ? 26 : w.dano, alcance: w.alcance }
    }
    return true
  }
  function apuntar(si) { if (si && !J.apunta && pie && J.arma !== 'punos') { const b = blanco(pie.ang, 14, .5); suceso('arma', pie.x, pie.s, 'jugador', b) } J.apunta = si && ARMAS[J.arma].fuego }

  // Abrir la puerta de un coche: { c, dentro }. dentro = hay alguien al volante
  function cochePara() {
    if (!pie) return null; let m = null, d0 = 3.2
    for (const c of [...coches(), ...patrullas]) { if (Math.abs(c.v) > 3.5) continue; const px = c.x - Math.cos(c.ang) * (c.ancho / 2 + .5) + Math.sin(c.ang) * .3, py = c.y + Math.sin(c.ang) * (c.ancho / 2 + .5) + Math.cos(c.ang) * .3, d = Math.min(Math.hypot(px - pie.x, py - pie.s), Math.hypot(c.x - pie.x, c.y - pie.s) - .4); if (d < d0) { d0 = d; m = { c, px, py, dentro: !c.vacio } } }
    return m
  }
  function sacar(q) { // devuelve la persona que iba dentro, ya en el suelo
    const { c, px, py } = q, p = c.poli ? agente(px, py) : anadir({ x: px - Math.cos(c.ang) * .9, y: py + Math.sin(c.ang) * .9, ang: c.ang - 1.57 }); nacerMente(p, azar)
    p.ko = 3.4; poner(p, 'Caer'); p.fase = .3; p.empAng = c.ang - 1.57; p.empuje = 2.2; p.vida = p.aguante; suceso('robo', px, py, 'jugador', p); p.trasCaer = true; J.cuenta.robos++; return p
  }

  // --- policía
  function agente(x, y) { const p = anadir({ x, y, ang: 0, tipo: azar() < .5 ? 12 : 13, poli: true, escala: 1 }); nacerMente(p, azar); return p }
  function patrulla(p, dt) {
    const j = jugador(), q = p.ley ??= { t: 0 }; q.t += dt; p.golpeT -= dt
    if (!j || J.estrellas === 0 || j.ko) { if (p.a === undefined) { p.fuera = !j || Math.hypot(p.x - j.x, p.y - j.y) > 70; mentes.ir(p, p.x + Math.sin(p.ang) * 5, p.y + Math.cos(p.ang) * 5, 1.2, dt); if (plano.rayo(p.x, p.y, Math.sin(p.ang), Math.cos(p.ang), 3) < 2.5) p.ang += 1.2; return true } return false }
    const d = Math.hypot(j.x - p.x, j.y - p.y), ve = d < 55 && plano.rayo(p.x, p.y, (j.x - p.x) / d, (j.y - p.y) / d, d) >= d - .4; if (ve) { J.sinVer = 0; q.x = j.x; q.y = j.y } else if (q.x === undefined || q.t > 6) { q.t = 0; q.x = j.x + (azar() - .5) * 26; q.y = j.y + (azar() - .5) * 26 }
    if (d > 130) p.fuera = true
    if (!q.dicho && d < 22 && ve) { q.dicho = true; di(p, 'alto', azar) }
    if (ve && j.pie && d < 1.5) { // esposas: si te quedas quieto con pocas estrellas, te detiene; si peleas, pelea
      mentes.mirar(p, j.x, j.y, dt); if (Math.abs(j.v) < 1.2 && !J.gesto && J.estrellas < 4) { q.preso = (q.preso ?? 0) + dt; poner(p, 'Tirar'); if (q.preso > 1.2) detener(p) } else if (p.golpeT < 0) { poner(p, 'Golpear'); p.fase = 0; p.golpeT = 1.1; pegar(p, 'jugador', 8) } else if (p.clip !== 'Golpear' || p.fase > .48) poner(p, 'Guardia')
      return true
    }
    if (ve && !j.pie && d < 3 && Math.abs(j.v) < 1) { q.preso = (q.preso ?? 0) + dt; mentes.mirar(p, j.x, j.y, dt); poner(p, 'Apuntar'); if (q.preso > 2.4) detener(p); return true }
    q.preso = Math.max(0, (q.preso ?? 0) - dt)
    if (ve && J.estrellas >= 3 && d < 26 && d > 5) { mentes.mirar(p, j.x, j.y, dt); poner(p, p.clip === 'Disparar' && p.fase < .29 ? 'Disparar' : 'Apuntar'); if (p.golpeT < 0) { p.golpeT = 1.3 + azar() * 1.6; poner(p, 'Disparar'); p.fase = 0; efectos.push({ tipo: 'tiro', x: p.x, y: p.y, ang: p.ang, largo: d }); suceso('disparo', p.x, p.y, p); if (azar() < (Math.abs(j.v) > 3 ? .3 : .6)) herir(j.pie ? 7 : 4, p) } return true }
    mentes.ir(p, q.x, q.y, 4.3, dt, 'Prisa'); return true
  }
  function detener(p) { if (J.ko > 0) return; di(p, 'quieto', azar); J.ko = 4; J.motivo = 'detenido'; if (pie) gesto('ManosArriba', 9, true) }
  function llegaPatrulla(j) {
    for (let k = 0; k < 10; k++) { const a = azar() * 6.283, r = 75 + azar() * 40, q = plano.calle(j.x + Math.sin(a) * r, j.y + Math.cos(a) * r), t = q.tramo; if (!t || q.via.unica || !plano.hay(t.ax, t.ay) || Math.hypot(t.ax - j.x, t.ay - j.y) < 55) continue
      const ang = Math.atan2(t.bx - t.ax, t.by - t.ay); return patrullas.push({ id: 'poli' + n++, poli: true, modelo: 'policia', x: t.ax, y: t.ay, s: t.ay, ang, dir: ang, v: 0, giro: 0, cabeceo: 0, balanceo: 0, sucio: 0, limpio: true, largo: 4.1, ancho: 1.8, rueda: 0, tinte: 0, vivo: 0, dotacion: 2 }) }
  }
  function persigue(c, j, dt) {
    c.vivo += dt; c.piensa = (c.piensa ?? 0) - dt; const d = Math.hypot(j.x - c.x, j.y - c.s)
    if (J.estrellas === 0 || c.vacio) { c.v *= Math.exp(-2 * dt); return }
    if (c.piensa < 0) { c.piensa = 1.2 + azar() * .5; c.ruta = d > 24 ? rutas(c.x, c.s, j.x, j.y) : null; c.i = 0 }
    let tx = j.x, ty = j.y; if (c.ruta) { while (c.i < c.ruta.length - 1 && Math.hypot(c.ruta[c.i][0] - c.x, c.ruta[c.i][1] - c.s) < 7 + c.v * .5) c.i++; [tx, ty] = c.ruta[c.i] }
    const f = corto(Math.atan2(tx - c.x, ty - c.s) - c.ang), cerca = d < 13 && Math.abs(j.v) < 3, punta = cerca ? 0 : limitar(22 - Math.abs(f) * 22, 4, 13 + J.estrellas * 2)
    c.atasco = Math.abs(c.v) < .6 && !cerca ? (c.atasco ?? 0) + dt : 0; if (c.atasco > 1.6) c.atras = 1.3; c.atras = Math.max(0, (c.atras ?? 0) - dt)
    conducir(c, c.atras ? { gas: -1, giro: -Math.sign(f) } : { gas: c.v < punta - 1 ? 1 : c.v > punta + 1 ? -1 : 0, giro: limitar(f * 2.2, -1, 1) }, plano, dt); c.y = c.s; c.rueda += c.v * dt; c.freno = c.v > punta
    if (cerca && Math.abs(c.v) < 1.5 && c.dotacion) { for (const s of [-1, 1].slice(0, c.dotacion)) agente(c.x + Math.cos(c.ang) * s * 1.6, c.s - Math.sin(c.ang) * s * 1.6); c.dotacion = 0; c.vacio = true; c.dejado = 0 }
  }

  return {
    J, sucesos, avisos, efectos, patrullas, botin, mentes, suceso, atacar, apuntar, blanco, cochePara, sacar, gesto, herir, pegar, delito, agente, jugador,
    cambiarArma(paso = 1) { const l = ORDEN_ARMAS.filter(a => J.tiene[a]); J.arma = l[(l.indexOf(J.arma) + paso + l.length) % l.length]; J.apunta = false; return J.arma },
    dar(que, cuanto = 0) { if (que === 'dinero') J.dinero += cuanto; else if (que === 'vida') J.vida = Math.min(100, J.vida + (cuanto || 50)); else if (ARMAS[que]) { J.tiene[que] = true; if (ARMAS[que].fuego) J.balas[que] += cuanto || ARMAS[que].cargador * 2; J.arma = que } },
    claxon() { const j = jugador(); if (j) suceso('claxon', j.x, j.y, 'jugador') },
    limpiar() { J.calor = J.pendiente = 0; J.estrellas = 0; patrullas.length = 0; for (const p of gente()) if (p.poli) p.fuera = true },
    // yo: estado del coche; pie: el jugador andando o null. Devuelve 'detenido' o 'caido' cuando toca volver a empezar
    avanzar(_yo, _pie, dt) {
      yo = _yo; pie = _pie; reloj += dt; const j = jugador(); J.espera = Math.max(0, J.espera - dt); J.golpeado = Math.max(0, J.golpeado - dt * 1.6); J.inmune = Math.max(0, (J.inmune ?? 0) - dt)
      J.sinCura = Math.max(0, (J.sinCura ?? 0) - dt); if (!J.sinCura && !J.ko && J.vida < 60) J.vida = Math.min(60, J.vida + 5 * dt)
      if (J.gesto && (J.gesto.t += dt) > J.gesto.dura) J.gesto = null
      if (J.golpe && (J.golpe.cuando -= dt) < 0) { const g = J.golpe; J.golpe = null; if (pie) { let dio = false; for (const p of gente()) { const dx = p.x - pie.x, dy = p.y - pie.s, d = Math.hypot(dx, dy); if (!p.ko && !esMenor(p) && d < g.alcance && Math.abs(corto(Math.atan2(dx, dy) - pie.ang)) < .9) { pegar('jugador', p, g.dano, j); suceso('golpe', p.x, p.y, 'jugador', p.ko ? undefined : p); dio = true; if (J.arma !== 'bate') break } } if (dio) efectos.push({ tipo: 'sonido', que: 'golpe' }) } }
      // Atropellos: los niños se apartan siempre
      if (!pie && yo && Math.abs(yo.v) > 3.5) for (const p of gente()) { if (p.ko && p.fase < .5) continue; const dx = p.x - yo.x, dy = p.y - yo.s, s = Math.sin(yo.ang), k = Math.cos(yo.ang), a = dx * s + dy * k, b = dx * k - dy * s; if (Math.abs(a) > (yo.largo ?? 4.2) / 2 + .3 || Math.abs(b) > (yo.ancho ?? 1.8) / 2 + .2) continue; const l = Math.sign(b || 1); if (esMenor(p) || p.ko) { p.x += k * l * .5; p.y -= s * l * .5; continue } pegar('jugador', p, 200, { x: yo.x, y: yo.s }); p.empuje = Math.min(11, Math.abs(yo.v) * .8); suceso('atropello', p.x, p.y, 'jugador', undefined); yo.v *= .82; yo.golpe = Math.max(yo.golpe ?? 0, 6) }
      // Estrellas: suben con las denuncias o si te ve la policía; bajan si te pierden de vista
      if (J.calor > 0 && !J.ko) { J.sinVer += dt; if (J.sinVer > 9) J.calor = Math.max(0, J.calor - dt * (3.2 + J.calor * .03)) }
      if (!J.calor && J.pendiente) J.pendiente = Math.max(0, J.pendiente - dt * .8)
      let e = 0; while (e < 5 && J.calor >= ESTRELLA[e + 1]) e++; if (e > J.estrellas) avisos.push(['', 'La policía te busca', 'Vienen más patrullas', 'Ahora disparan', 'Medio barrio detrás de ti', 'Máxima alerta'][e]); if (!e && J.estrellas) avisos.push('Has despistado a la policía'); J.estrellas = e
      if (j && plano.calle) {
        const polis = gente().filter(p => p.poli && !p.ko).length; siguePoli -= dt
        if (e && siguePoli < 0) { siguePoli = 2.2; if (patrullas.filter(c => !c.vacio).length < [0, 1, 2, 3, 4, 5][e] && polis < e * 2 + 1) llegaPatrulla(j) }
        for (let i = patrullas.length; i--;) { const c = patrullas[i]; persigue(c, j, dt); const d = Math.hypot(c.x - j.x, c.y - j.y); if (c.vacio) c.dejado += dt; if (d > 190 || d > 60 && (!e || c.dejado > 14)) patrullas.splice(i, 1) }
      }
      for (let i = botin.length; i--;) { const b = botin[i]; b.queda -= dt; if (pie && Math.hypot(b.x - pie.x, b.y - pie.s) < 1.1) { this.dar(b.que, b.n); avisos.push(b.que === 'dinero' ? `+${b.n} €` : ARMAS[b.que]?.nombre ?? 'Botiquín'); efectos.push({ tipo: 'sonido', que: 'recoge' }); botin.splice(i, 1) } else if (b.queda < 0) botin.splice(i, 1) }
      if (J.ko > 0 && (J.ko -= dt) <= 0) { const m = J.motivo; J.ko = 0; J.gesto = null; J.vida = 100; J.inmune = 4; const multa = Math.min(J.dinero, Math.round(J.dinero * .1 + (m === 'detenido' ? 50 : 20))); J.dinero -= multa; J.multa = multa; J.cuenta.detenido += m === 'detenido'; this.limpiar(); return m }
      return null
    },
  }
}
