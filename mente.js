// La cabeza de cada persona. Cada una nace con su carácter y su oficio, ve y oye lo que pasa cerca, lo recuerda y decide por su cuenta:
// huir, plantar cara, pelear, llamar a la policía, grabarlo, ayudar a quien ha caído... y, si no pasa nada, vive su día.
// Solo cuentas, sin dibujo. Ángulos: 0 = norte (+y), positivo hacia el este (+x). Un suceso: { tipo, x, y, t, autor, victima }
const TAU = Math.PI * 2, limitar = (n, a, b) => Math.min(b, Math.max(a, n)), corto = a => a - TAU * Math.round(a / TAU)
export const esMenor = p => p.tipo === 10 || p.tipo === 11
export const GRAVE = { disparo: 1, arma: .62, golpe: .5, robo: .55, atropello: .85, caido: .5, choque: .35, claxon: .14 }, OIDO = { disparo: 85, arma: 14, golpe: 24, robo: 30, atropello: 40, caido: 18, choque: 35, claxon: 22 }
const OFICIOS = ['camarera', 'estudiante', 'jubilado', 'repartidor', 'profesora', 'músico', 'enfermera', 'albañil', 'diseñadora', 'panadero', 'informático', 'florista', 'actriz', 'mecánico', 'librera', 'cocinero']
const NOMBRES = { h: ['Marc', 'Jordi', 'Pau', 'Oriol', 'Arnau', 'Quim', 'Iván', 'Samir', 'Álex', 'Biel'], m: ['Laia', 'Marta', 'Núria', 'Carla', 'Júlia', 'Berta', 'Aina', 'Lucía', 'Fátima', 'Clara'] }
const FRASES = {
  miedo: ['¡Socorro!', '¡Que va armado!', '¡Corre, corre!', '¡Ay, mare meva!', '¡No me hagas nada!'], pelea: ['¿A mí? ¡Ven aquí!', '¡Te vas a enterar!', '¡Ahora verás!', '¡Vine cap aquí!'], bronca: ['¡Eh! ¿Qué haces?', '¡Déjale en paz!', '¡Pero tú de qué vas!', '¡Prou, home!'],
  llama: ['¿Policía? Vengan rápido.', 'Sí, a Gràcia. ¡Ahora mismo!', 'Están pegando a alguien.'], graba: ['Esto lo subo.', 'Madre mía, qué fuerte.', 'No me lo creo…'], ayuda: ['¿Estás bien?', 'Tranquilo, ya pasó.', 'Dame la mano.'], rinde: ['¡Vale, vale! ¡Tranquilo!', '¡Toma, llévatelo!'],
  coche: ['¡Mi coche!', '¡Eh, que es mío!', '¡Al ladrón!'], claxon: ['¡Que ya va!', '¡Tranquil, home!', '¿Qué prisa tienes?'], hola: ['Bon dia!', '¿Qué tal?', 'Hola, hola.', 'Buenas.'],
  charla: ['Pues ayer cené en la plaza…', '¿Has visto cómo está el alquiler?', 'Este finde hay concierto.', 'Quedamos a las nueve.', '¡No me digas!', 'El café de la esquina, buenísimo.', 'Voy tarde, como siempre.', 'Hoy hace un día perfecto.', 'La Festa Major es lo mejor.'],
  escaparate: ['Mira qué bonito…', 'Uy, qué precio.', 'Esto me lo compro.'], golpe: ['¡Ay!', '¡Au!', '¡Uf!'], alto: ['¡Alto, policía!', '¡Al suelo!', '¡Quieto ahí!'], quieto: ['No te muevas.', 'Queda detenido.'],
}
export const di = (p, clave, azar, dura = 2.8) => { const l = FRASES[clave]; p.dice = { txt: l[Math.floor(azar() * l.length)], queda: dura } }

export function nacerMente(p, azar) {
  const m = p.tipo === 4 || p.tipo === 5 || p.tipo === 6 || p.tipo === 7 || p.tipo === 9 || p.tipo === 13, mayor = p.tipo === 8 || p.tipo === 9, l = NOMBRES[m ? 'm' : 'h']
  p.nombre = l[Math.floor(azar() * l.length)]; p.oficio = p.poli ? 'policía' : esMenor(p) ? 'peque' : mayor ? 'jubilado' : OFICIOS[Math.floor(azar() * OFICIOS.length)]
  // valor: aguanta el miedo; genio: salta a la mínima; civico: llama y ayuda; curioso: se acerca a mirar; social: habla con cualquiera
  p.caracter = { valor: p.poli ? 1 : esMenor(p) ? 0 : azar() * (mayor ? .6 : 1), genio: azar(), civico: azar(), curioso: azar(), social: azar() }
  p.vida = p.aguante = p.poli ? 110 : esMenor(p) ? 1e9 : (mayor ? 55 : 75) + p.caracter.valor * 30; p.dinero = Math.round(5 + azar() * 60); p.recuerda = { miedo: 0, manias: 0 }; p.piensa = azar() * 8; p.oye = 0; p.golpeT = 0
}

/* m: { gente, plano, coches, sucesos, azar, poner(p, clip), jugador, denuncia(p), pegar(p, a quién, daño), fiesta, disparar(p, a) }  jugador: { x, y, ang, v, pie, arma, apunta, ko } o null */
export function crearMentes(m) {
  const { azar, plano, poner } = m, dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
  // Andar a un sitio cualquiera, fuera de la red de aceras, sin atravesar paredes
  function ir(p, x, y, vel, dt, clip) {
    const a = Math.atan2(x - p.x, y - p.y), f = corto(a - p.ang); p.giroV = limitar(f * 6, -5, 5); p.ang = corto(p.ang + p.giroV * dt)
    const meta = Math.abs(f) > 1.3 ? vel * .3 : vel; p.v += limitar(meta - p.v, -9 * dt, 7 * dt); mueve(p, Math.sin(p.ang) * p.v * dt, Math.cos(p.ang) * p.v * dt)
    p.vClip = p.v; poner(p, clip ?? (p.v < .15 ? 'Parado' : p.v < .95 ? 'Pasear' : p.v < 1.95 ? 'Caminar' : 'Prisa')); return Math.hypot(x - p.x, y - p.y)
  }
  function mueve(p, dx, dy) { const ox = p.x, oy = p.y; p.x += dx; p.y += dy; const [ex, ey] = plano.chocar(p.x, p.y, .28); p.x += ex; p.y += ey; if (Math.hypot(...plano.chocar(p.x, p.y, .1)) > .05) { p.x = ox; p.y = oy } for (const c of m.coches()) empujaCoche(p, c) }
  function empujaCoche(p, c) { const dx = p.x - c.x, dy = p.y - c.y; if (Math.abs(dx) > 8 || Math.abs(dy) > 8) return; const s = Math.sin(c.ang), k = Math.cos(c.ang), a = dx * s + dy * k, b = dx * k - dy * s, ha = (c.largo ?? 4.2) / 2 + .3, hb = (c.ancho ?? 1.8) / 2 + .3; if (Math.abs(a) > ha || Math.abs(b) > hb) return; const ea = ha - Math.abs(a), eb = hb - Math.abs(b); if (ea < eb) { p.x += s * ea * Math.sign(a); p.y += k * ea * Math.sign(a) } else { p.x += k * eb * Math.sign(b || 1); p.y -= s * eb * Math.sign(b || 1) } }
  const mirar = (p, x, y, dt) => { const f = corto(Math.atan2(x - p.x, y - p.y) - p.ang); p.giroV = 0; p.ang = corto(p.ang + limitar(f, -5 * dt, 5 * dt)); p.v = Math.max(0, p.v - 8 * dt); return Math.abs(f) }
  // Por dónde huir: de ocho rumbos, el que más aleja y más calle tiene
  function salida(p, de) { let mejor = 0, nota = -9; const lejos = Math.atan2(p.x - de.x, p.y - de.y); for (let i = 0; i < 8; i++) { const a = lejos + (i - 3.5) * .62, l = plano.rayo(p.x, p.y, Math.sin(a), Math.cos(a), 24), n = Math.cos(a - lejos) + l / 14 + azar() * .3; if (n > nota) { nota = n; mejor = a } } return [p.x + Math.sin(mejor) * 22, p.y + Math.cos(mejor) * 22] }
  const quien = a => a === 'jugador' ? m.jugador() : a
  const plan = (p, que, hasta, extra) => { p.plan = { que, hasta, t: 0, ...extra }; if (p.con) p.con = undefined; p.modo = 'anda' }

  function decidir(p, e) {
    const c = p.caracter, d = dist(p, e), g = GRAVE[e.tipo] * (e.victima === p ? 1.5 : 1) * (1 - .5 * d / OIDO[e.tipo]), autor = quien(e.autor)
    if (p.poli || e.autor === p) return
    p.recuerda.miedo = Math.min(1.5, p.recuerda.miedo + g * .6); if (e.victima === p) p.recuerda.manias = 1
    const pelea = ['pelea', 'encara'].includes(p.plan?.que), armado = autor?.arma && autor.arma !== 'punos'
    if (esMenor(p)) return plan(p, 'huye', 9, { de: e })
    if (e.tipo === 'claxon') { if (d < 9 && !p.plan && azar() < c.genio * .5) { di(p, 'claxon', azar); plan(p, 'mira', 1.6, { x: e.x, y: e.y }) } return }
    const miedo = g * (1.25 - c.valor) + p.recuerda.miedo * .35 * (1 - c.valor) + (armado ? .28 : 0)
    if (e.victima === p && autor) {
      if (e.tipo === 'arma') { if (c.valor > .9 && c.genio > .7) { di(p, 'pelea', azar); return plan(p, 'pelea', 16, { a: e.autor }) } di(p, 'rinde', azar); return plan(p, 'rinde', 4.5, { a: e.autor }) }
      if (c.valor * .6 + c.genio * .7 > .62 + (armado ? .3 : 0)) { di(p, e.tipo === 'robo' ? 'coche' : 'pelea', azar); return plan(p, 'pelea', 22, { a: e.autor }) }
      di(p, e.tipo === 'robo' ? 'coche' : 'miedo', azar); return plan(p, 'huye', 10, { de: autor, luego: c.civico > .35 ? 'llama' : null, contra: e.autor })
    }
    if (pelea && p.plan.que === 'pelea') return
    if (miedo > .52) { if (p.plan?.que !== 'huye') { if (azar() < .45) di(p, 'miedo', azar); plan(p, 'huye', 7 + azar() * 5, { de: autor ?? e, luego: c.civico > .55 ? 'llama' : c.curioso > .75 ? 'graba' : null, contra: e.autor }) } return }
    if (p.plan && !['mira', 'charla', 'escaparate', 'movil'].includes(p.plan.que)) return
    if (e.tipo === 'golpe' || e.tipo === 'robo') if (d < 14 && c.valor > .72 && c.civico > .5) { di(p, 'bronca', azar); return plan(p, c.genio > .6 ? 'pelea' : 'encara', 10, { a: e.autor }) }
    if (c.civico > .6 && GRAVE[e.tipo] > .45) return plan(p, 'llama', 6.5, { contra: e.autor, x: e.x, y: e.y })
    if (c.curioso > .5 && d > 5) { if (azar() < .5) di(p, 'graba', azar); return plan(p, 'graba', 6 + azar() * 6, { x: e.x, y: e.y }) }
    plan(p, 'mira', 2 + azar() * 3, { x: e.x, y: e.y })
  }

  const HACER = {
    huye(p, q, dt) {
      if (!q.meta || q.t > (q.otra ?? 0)) { q.meta = salida(p, quien(q.de) ?? q.de); q.otra = q.t + 1.6 }
      ir(p, ...q.meta, (3 + p.caracter.genio * 1.2) * (p.tipo === 8 || p.tipo === 9 ? .62 : 1) * p.escala, dt, p.recuerda.miedo > .7 && q.t < 5 ? 'Panico' : 'Prisa')
      if (q.t > q.hasta) q.luego ? plan(p, q.luego, 6.5, { contra: q.contra, x: (quien(q.de) ?? q.de).x, y: (quien(q.de) ?? q.de).y }) : p.plan = { que: 'vuelve', t: 0, hasta: 20 }
    },
    llama(p, q, dt) { if (!q.dicho) { q.dicho = true; di(p, 'llama', azar, 3.5) } if (q.x !== undefined) mirar(p, q.x, q.y, dt); poner(p, 'Llamar'); if (q.t > q.hasta) { m.denuncia(p, q.contra); fin(p) } },
    graba(p, q, dt) { mirar(p, q.x, q.y, dt); poner(p, 'Grabar'); if (q.t > q.hasta) fin(p) },
    mira(p, q, dt) { mirar(p, q.x, q.y, dt); poner(p, 'Esperar'); if (q.t > q.hasta) fin(p) },
    rinde(p, q, dt) { const a = quien(q.a); if (a) mirar(p, a.x, a.y, dt); poner(p, 'ManosArriba'); if (p.dinero && q.t > .9 && a) { m.soltar(p); p.dinero = 0 } if (q.t > q.hasta || !a) plan(p, 'huye', 9, { de: a ?? p, luego: 'llama', contra: q.a }) },
    encara(p, q, dt) { const a = quien(q.a); if (!a || q.t > q.hasta) return fin(p); if (dist(p, a) > 3.2) ir(p, a.x, a.y, 2.4, dt); else { mirar(p, a.x, a.y, dt); poner(p, 'Amenazar') } if (q.t > 5 && !q.dicho) { q.dicho = true; di(p, 'bronca', azar) } },
    pelea(p, q, dt) {
      const a = quien(q.a); if (!a || a.ko || a.vida <= 0 || a.pie === false && q.t > 4 || dist(p, a) > 26 || q.t > q.hasta) return fin(p)
      if (p.vida < p.aguante * .3 && p.caracter.valor < .8) return plan(p, 'huye', 9, { de: a, luego: 'llama', contra: q.a })
      const d = dist(p, a); p.golpeT -= dt; if (q.dur > 0) { q.dur -= dt; if (!q.dio && q.dur < q.mitad) { q.dio = true; if (dist(p, a) < 1.35) m.pegar(p, q.a, q.dano) } return void mirar(p, a.x, a.y, dt) }
      if (d > 1.05) ir(p, a.x, a.y, d > 4 ? 3.4 : 1.6, dt)
      else { mirar(p, a.x, a.y, dt); if (p.golpeT < 0) { const k = azar(), [clip, dur, dano] = k < .45 ? ['Golpear', .5, 9] : k < .8 ? ['Golpear2', .45, 7] : ['Patada', .75, 14]; poner(p, clip); p.fase = 0; Object.assign(q, { dur, mitad: dur * .62, dio: false, dano }); p.golpeT = .5 + azar() * 1.1 * (1.3 - p.caracter.genio) } else poner(p, 'Guardia') }
    },
    ayuda(p, q, dt) { const a = q.a; if (!a.ko && q.t > 2 || q.t > q.hasta || !m.gente().includes(a)) return fin(p); if (dist(p, a) > 1.1) ir(p, a.x, a.y, 2.2, dt); else { mirar(p, a.x, a.y, dt); if (!q.dicho) { q.dicho = true; di(p, 'ayuda', azar); a.ko = Math.min(a.ko ?? 0, 2.5) } poner(p, 'Recoger') } },
    charla(p, q, dt) { const a = q.a; if (q.t > q.hasta || a.plan?.que !== 'charla' || a.plan.a !== p) return fin(p); if (dist(p, a) > 1.25 && q.t < 6) return void ir(p, a.x, a.y, 1.1, dt); mirar(p, a.x, a.y, dt); q.turno = (q.turno ?? 0) - dt; if (q.lleva) { poner(p, 'Hablar'); if (q.turno < 0) { q.lleva = false; a.plan.lleva = true; a.plan.turno = 2.6 + azar() * 2.4; if (azar() < .6) di(a, 'charla', azar, 2.6) } } else poner(p, 'Escuchar') },
    escaparate(p, q, dt) { if (dist(p, q) > .5 && q.t < 5) return void ir(p, q.x, q.y, 1.1, dt); mirar(p, q.mx, q.my, dt); poner(p, q.t % 7 > 4.5 ? 'Movil' : 'Parado'); if (!q.dicho && azar() < dt * .3) { q.dicho = true; di(p, 'escaparate', azar) } if (q.t > q.hasta) fin(p) },
    baila(p, q, dt) { p.v = 0; p.ang = corto(p.ang + Math.sin(q.t * .8) * dt * .5); poner(p, q.t % 9 > 7 ? 'Animar' : 'Bailar'); if (q.t > q.hasta) fin(p) },
    saluda(p, q, dt) { const a = quien(q.a); if (a) mirar(p, a.x, a.y, dt); poner(p, 'Saludar'); if (!q.dicho) { q.dicho = true; di(p, 'hola', azar, 2) } if (q.t > q.hasta) fin(p) },
    corre(p, q) { p.ritmoAntes ??= p.ritmo; p.ritmo = 2.6; if (q.t > q.hasta) { p.ritmo = p.ritmoAntes; p.ritmoAntes = undefined; p.plan = null } return true }, // llega tarde: sigue su camino, pero corriendo
    vuelve(p, q, dt, red) { const A = red.pos(p.a), B = red.pos(p.b), l = (B.x - A.x) ** 2 + (B.y - A.y) ** 2 || 1, u = limitar(((p.x - A.x) * (B.x - A.x) + (p.y - A.y) * (B.y - A.y)) / l, 0, 1), x = A.x + (B.x - A.x) * u, y = A.y + (B.y - A.y) * u; if (ir(p, x, y, p.ritmo * 1.1, dt) < 1.2) p.plan = null; else if (q.t > q.hasta) p.fuera = true },
  }
  const fin = p => { p.plan = p.a === undefined ? null : { que: 'vuelve', t: 0, hasta: 25 } }

  // Lo que hace cuando no pasa nada: cada cual según es
  function vivir(p) {
    const c = p.caracter, r = azar(), j = m.jugador()
    if (m.fiesta() && r < .3 * c.social + .08) return plan(p, 'baila', 8 + azar() * 14)
    if (j?.pie && !j.ko && dist(p, j) < 4 && c.social > .55 && p.recuerda.miedo < .1 && !p.saludado) { p.saludado = true; return plan(p, 'saluda', 1.8, { a: 'jugador' }) }
    if (r < c.social * .75) { const o = m.gente().find(q => q !== p && !q.plan && !q.clave && !q.con && q.a !== undefined && q.modo === 'anda' && !esMenor(q) && !q.poli && !q.ko && q.caracter?.social > .3 && dist(p, q) < 7); if (o && !esMenor(p)) { const t = 9 + azar() * 16; plan(p, 'charla', t, { a: o, lleva: true, turno: 3 }); plan(o, 'charla', t, { a: p, lleva: false }); return di(p, 'charla', azar, 2.8) } }
    if (r > .86) return plan(p, 'corre', 8 + azar() * 12)
    if (r > .5 && !esMenor(p)) for (const s of [1, -1]) { const a = p.ang + s * 1.5708, l = plano.rayo(p.x, p.y, Math.sin(a), Math.cos(a), 6); if (l < 5) return plan(p, 'escaparate', 6 + azar() * 9, { x: p.x + Math.sin(a) * (l - .8), y: p.y + Math.cos(a) * (l - .8), mx: p.x + Math.sin(a) * 9, my: p.y + Math.cos(a) * 9 }) }
  }

  return {
    ir, mirar, decidir, dist,
    // Devuelve true si se ocupa de moverla; si no, sigue su paseo normal
    pensar(p, dt, red) {
      if (!p.caracter) nacerMente(p, azar)
      if (p.dice && (p.dice.queda -= dt) < 0) p.dice = null
      if (p.aturdido > 0) { p.aturdido -= dt; if (p.ko) { /* cae abajo */ } else { p.v = 0; return true } }
      if (p.ko) { // en el suelo: al rato se levanta y se marcha
        p.v = 0; p.ko -= dt; if (p.empuje) { p.empuje *= Math.exp(-3 * dt); mueve(p, Math.sin(p.empAng) * p.empuje * dt, Math.cos(p.empAng) * p.empuje * dt); if (p.empuje < .1) p.empuje = 0 }
        if (p.ko > 1.7) poner(p, p.clip === 'Caer' && p.fase < .94 ? 'Caer' : 'Tumbado'); else if (p.ko > 0) poner(p, 'Alzarse')
        else { p.ko = null; p.vida = p.aguante * .6; const j = m.jugador(); if (p.poli) return true; plan(p, 'huye', 8, { de: j ?? p, luego: p.caracter.civico > .3 ? 'llama' : null, contra: 'jugador' }) }
        return true
      }
      if (p.a === undefined && !p.clave && !p.poli) { const n = red.cerca?.(p.x, p.y); if (!n) { p.fuera = true; return true } [p.a, p.b] = n } // se ha levantado de la terraza o lo han sacado del coche
      p.recuerda.miedo = Math.max(0, p.recuerda.miedo - dt * .02)
      for (const e of m.sucesos) if (e.n > p.oye && dist(p, e) < OIDO[e.tipo]) decidir(p, e)
      p.oye = m.ultimo()
      if (p.poli) return m.patrulla(p, dt)
      if (p.clave) { if (!p.plan) return false; p.clave = undefined; p.silla = false }
      if (!p.plan) {
        p.piensa -= dt; if (p.con || p.modo !== 'anda' || red.tipo(p.a, p.b) === 1) return false
        if (p.piensa < 0) { p.piensa = 6 + azar() * 22; const caido = p.caracter.civico > .45 && !esMenor(p) && m.gente().find(q => q.ko > 3 && !q.atendido && dist(p, q) < 16); if (caido) { caido.atendido = true; plan(p, 'ayuda', 14, { a: caido }) } else vivir(p) }
        if (!p.plan) return false
      }
      const q = p.plan; q.t += dt; return !HACER[q.que](p, q, dt, red)
    },
  }
}
