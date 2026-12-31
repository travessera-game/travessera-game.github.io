// Salas para jugar con amigos. Cada página publica su propio estado (presencia) en una sala con código; no hay servidor de juego:
// cada uno manda en su coche y los demás lo dibujan suavizado. Quien crea la sala elige mapa y da la salida. Sin conexión, el juego sigue igual.
import { PROPUESTOS, limpio as limpiaCircuito } from './circuitos.js'
import { DISTANCIAS } from './fisicas.js'
import { HORAS } from './hora.js'
const LETRAS = 'abcdefghjkmnpqrstuvwxyz', CABEN = 6, corto = a => a - 6.283185 * Math.round(a / 6.283185), num = (v, a, b) => Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : 0
export const codigoNuevo = () => Array.from({ length: 4 }, () => LETRAS[Math.floor(Math.random() * LETRAS.length)]).join('')
export const limpiaCodigo = t => String(t ?? '').toLowerCase().replace(/[^a-z]/g, '').slice(0, 4)

// Lo que elige el anfitrión: { mapa, modo, circuito: el suyo entero | null, pista: id | null (al azar), semilla, distancia, hora }. Viene de otra persona: solo pasa lo que existe
export function limpiaEleccion(q) {
  const mio = q?.modo === 'Circuitos' ? limpiaCircuito(q.circuito) : null; if (mio) q = { ...q, mapa: mio.mapa }
  const suyas = PROPUESTOS.filter(c => c.mapa === q?.mapa); if (!suyas.length) return null
  return { mapa: q.mapa, modo: mio ? 'Circuitos' : q.modo === 'Modo libre' ? q.modo : 'Carreras', circuito: mio, pista: suyas.find(c => c.id === q.pista)?.id ?? (q.mapa === 'gracia' ? suyas[0].id : null), semilla: Math.min(119, Math.max(0, Math.floor(+q.semilla) || 0)), distancia: Object.hasOwn(DISTANCIAS, q.distancia) ? q.distancia : 'Corta', hora: HORAS.includes(q.hora) ? q.hora : HORAS[0] }
}
/* avisa: { cambio(estado), empieza(sala, sitio, quienes), salida() }
   La presencia de cada uno: n nombre · a hora a la que creó la sala (solo el anfitrión) · g coche · el lo que va eligiendo el anfitrión · ok ya está listo · sala la carrera que ha lanzado · l ronda ya cargada · e estado del coche */
export function crearAmigos(avisa, pedir = () => globalThis.claude ? claude.use('room') : import('./red_abierta.js').then(m => m.redAbierta())) {
  let red = null, cuarto = null, codigo = null, anfitrion = 0, nombre = 'Jugador', coche = {}, sala = null, ronda = 0, corren = [], cargada = 0, fuera = [], salio = 0, desde = 0
  const gente = () => (cuarto?.peers() ?? []).filter(p => p.kind === 'viewer' && p.presence?.n).sort((a, b) => a.peer < b.peer ? -1 : 1)
  const elAnfitrion = () => gente().filter(p => p.presence.a).sort((a, b) => a.presence.a - b.presence.a)[0]
  const limpio = t => String(t ?? '').replace(/[^\p{L}\p{N} ._-]/gu, '').trim().slice(0, 16) || 'Jugador'
  function mira() {
    const h = elAnfitrion(), s = h?.presence.sala
    if (s && s.ronda > ronda && Array.isArray(s.orden)) {
      const yo = gente().find(p => p.sameTab), sitio = s.orden.indexOf(yo?.peer); ronda = s.ronda
      if (sitio >= 0) { corren = [...s.orden.slice(sitio), ...s.orden.slice(0, sitio)].slice(0, CABEN); sala = s; salio = 0; vistos.clear(); cuarto.presence({ ok: false }).catch(() => {}); avisa.empieza({ ...s }, sitio, corren.length) }
    }
    if (sala && !salio && h?.presence.sala?.va >= ronda) { salio = 1; avisa.salida() }
    // El anfitrión da la salida cuando todos han cargado, o a los 60 s
    if (anfitrion && sala && sala.va !== ronda && ronda && cargada === ronda && (corren.every(p => { const q = gente().find(x => x.peer === p); return !q || q.presence.l === ronda }) || Date.now() - desde > 60000)) { sala = { ...sala, va: ronda }; cuarto.presence({ sala }).catch(() => {}) }
    avisa.cambio(yoSoy())
  }
  const vistos = new Map() // peer → últimos datos con la hora a la que llegaron aquí
  const yoSoy = () => ({ codigo, anfitrion: Boolean(anfitrion), hayAnfitrion: Boolean(elAnfitrion()), jugadores: gente().map(p => ({ n: limpio(p.presence.n), yo: p.sameTab, manda: p.peer === elAnfitrion()?.peer, listo: Boolean(p.presence.ok), corre: Boolean(p.presence.e), g: p.presence.g })), jugando: Boolean(sala), caben: CABEN, eleccion: limpiaEleccion(elAnfitrion()?.presence.el) })
  async function entrar(c, manda) {
    red ??= await pedir(); if (!red) throw new Error('sin-red')
    await salir(); cuarto = await red.join('carrera-' + c); codigo = c; anfitrion = manda ? Date.now() : 0; ronda = cargada = 0; sala = null
    fuera = [cuarto.onPeers(mira, e => { codigo = cuarto = null; avisa.cambio({ ...yoSoy(), error: e.code }) })]
    await cuarto.presence({ n: nombre, g: coche, a: anfitrion || null, el: null, ok: false, sala: null, l: 0, e: null })
    if (!manda) ronda = elAnfitrion()?.presence.sala?.ronda ?? 0 // si ya había una carrera en marcha, se espera a la siguiente
    mira()
  }
  async function salir() { const c = cuarto; fuera.forEach(f => f()); fuera = []; cuarto = codigo = sala = null; corren = []; anfitrion = 0; if (c) await c.leave().catch(() => {}) }
  setInterval(() => { if (cuarto && sala && !salio) mira() }, 500)
  return {
    crear: () => entrar(codigoNuevo(), true), entrar: c => entrar(limpiaCodigo(c), false), salir,
    soy(n, g) { nombre = limpio(n); coche = g; cuarto?.presence({ n: nombre, g }).catch(() => {}) },
    get dentro() { return Boolean(cuarto) }, get jugando() { return Boolean(cuarto && sala) }, estado: yoSoy,
    elige(el) { if (anfitrion) cuarto?.presence({ el }).then(mira).catch(() => {}) }, listo(ok) { cuarto?.presence({ ok }).then(mira).catch(() => {}) },
    // Solo el anfitrión. que: lo elegido (limpiaEleccion)
    lanzar(que) { if (!anfitrion || !cuarto) return; desde = Date.now(); const s = { ...que, ronda: ronda + 1, va: 0, orden: gente().map(p => p.peer).slice(0, CABEN) }; cuarto.presence({ sala: s }).then(mira).catch(() => {}) },
    cargado() { if (cuarto && cargada !== ronda) { cargada = ronda; cuarto.presence({ l: ronda }).catch(() => {}); mira() } },
    dejar() { sala = null; cuarto?.presence({ e: null }).catch(() => {}) },
    ficha: i => { const q = gente().find(p => p.peer === corren[i]); return q ? { n: limpio(q.presence.n), g: q.presence.g } : { n: 'Se ha ido', g: null } },
    // Mi coche para los demás y los suyos para mí. dt en segundos
    mover(carrera, dt, reloj = performance.now()) {
      if (!cuarto || !sala) return
      const r = v => Math.round(v * 100) / 100, c = carrera.coches[0], red = [ronda, r(c.x), r(c.s), r(c.ang), r(c.dir), r(c.v), r(c.giro ?? 0), c.impulso > 0 ? 1 : 0, c.fin ? r(c.fin) : 0, r(c.u ?? 0), r(c.y), c.volante === undefined ? 9 : r(c.volante)]
      cuarto.presence({ e: red }).catch(() => {})
      const todos = gente()
      carrera.coches.forEach((o, i) => {
        if (!o.remoto) return
        const p = todos.find(q => q.peer === corren[i]), e = p?.presence.e
        o.ido = !p; if (!Array.isArray(e) || e[0] !== ronda) { o.v = 0; return }
        let q = vistos.get(corren[i]); if (!q || q.e !== e) { q = { e, t: reloj }; vistos.set(corren[i], q) }
        const [, x, s, ang, dir, v, giro, imp, fin, u, y, vol] = e, T = Math.min(.5, (reloj - q.t) / 1000 + .06), V = num(v, -40, 130), D = num(dir, -9, 9), X = num(x, -1e5, 1e5) + Math.sin(D) * V * T, S = num(s, -1e5, 1e6) + Math.cos(D) * V * T
        o.v = V; o.x += Math.sin(D) * V * dt; o.s += Math.cos(D) * V * dt
        const lejos = Math.hypot(X - o.x, S - o.s), k = lejos > 14 ? 1 : 1 - Math.exp(-7 * dt), ka = lejos > 14 ? 1 : 1 - Math.exp(-10 * dt); o.x += (X - o.x) * k; o.s += (S - o.s) * k; if (lejos > 14 || Math.abs(num(y, -999, 999) - o.y) > 4) o.y = num(y, -999, 999)
        o.ang = corto(o.ang + corto(num(ang, -9, 9) - o.ang) * ka); o.dir = D; o.giro = num(giro, -1.5, 1.5); o.impulso = imp ? .2 : 0; o.fin = num(fin, 0, 1e5) || 0; if (carrera.plano && Math.abs(num(u, -1e3, 1e5) - (o.u ?? 0)) > 30) o.u = num(u, -1e3, 1e5)
        if (vol === 9) delete o.volante; else { o.volante = num(vol, -.7, .7); o.ax ??= 0; o.ay = V * 0 }
      })
    },
  }
}
