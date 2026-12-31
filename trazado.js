// El recorrido infinito, sin nada de dibujo: curvas, desniveles, saltos, charcos y ríos.
// s = metros recorridos, x = lateral en el mundo (+ derecha), d = distancia lateral al centro del camino.
let T = { curvas: 1, desnivel: 0 }
export const fijarTrazado = mapa => { T = mapa }

export const azar = n => { const v = Math.sin(n * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v) }

// Hay tramos rápidos y tramos revirados: las curvas grandes y las cortas crecen y menguan a lo largo del camino. terreno.js repite esta cuenta
const largas = s => 58 + 34 * Math.sin(s / 710 + .6), cortas = s => 27 + 15 * Math.sin(s / 430 + 2)
// Curvas de frenada: cada 760 m la pista se desvía de golpe a un lado y en la siguiente vuelve. T.quiebro = metros que se desvía.
// Las mismas para dibujar, conducir y poner los carteles: { s: dónde empieza, l: cuánto dura, lado: 1 derecha, -1 izquierda }
const CADA_Q = 760
export function frenada(k) {
  const l = 74 + 40 * azar(k * 1.7 + .9); let s = k * CADA_Q + 360 + 50 * azar(k + .2); const r = rioCerca(s + l / 2) - s - l / 2
  if (Math.abs(r) < 120) s -= Math.sign(r || 1) * (120 - Math.abs(r)) // nunca en mitad del río
  return { s, l, lado: k & 1 ? -1 : 1 }
}
export const casilla = s => Math.floor(s / CADA_Q)
const quiebro = s => { const f = frenada(casilla(s)), t = Math.min(1, Math.max(0, (s - f.s) / f.l)), y = t * t * (3 - 2 * t); return f.lado > 0 ? y : 1 - y }
const quiebroD = s => { const f = frenada(casilla(s)), t = (s - f.s) / f.l; return t > 0 && t < 1 ? f.lado * 6 * t * (1 - t) / f.l : 0 }
// 1 al llegar a una frenada y dentro de ella: ahí se aplanan dunas y saltos, que en el aire no se frena
const llano = s => { if (!T.quiebro) return 0; const f = frenada(casilla(s)), a = Math.min(1, Math.max(0, (s - f.s + 190) / 60)), b = Math.min(1, Math.max(0, (f.s + f.l + 60 - s) / 60)); return Math.min(a, b) }
// Carretera dibujada por un jugador: T.via = { desde, paso, v: laterales, h: alturas }, un punto cada «paso» metros. terreno.js repite esta cuenta
const punto = (l, i) => l[Math.min(l.length - 1, Math.max(0, i))]
function curva(l, s, deriva) {
  const u = (s - T.via.desde) / T.via.paso, i = Math.floor(u), t = u - i, a = punto(l, i - 1), b = punto(l, i), c = punto(l, i + 1), d = punto(l, i + 2)
  return deriva ? .5 * (c - a + 2 * (2 * a - 5 * b + 4 * c - d) * t + 3 * (3 * b - a - 3 * c + d) * t * t) / T.via.paso : .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t)
}
export const traza = s => largas(s) * Math.sin(s / 230) + cortas(s) * Math.sin(s / 95)
export const centro = s => T.via ? curva(T.via.v, s) : T.curvas * traza(s) + (T.quiebro ? T.quiebro * quiebro(s) : 0)
export const rumbo = s => T.via ? Math.atan(curva(T.via.v, s, true)) : Math.atan((T.quiebro ? T.quiebro * quiebroD(s) : 0) + T.curvas * (largas(s) / 230 * Math.cos(s / 230) + 34 / 710 * Math.cos(s / 710 + .6) * Math.sin(s / 230) + cortas(s) / 95 * Math.cos(s / 95) + 15 / 430 * Math.cos(s / 430 + 2) * Math.sin(s / 95)))

// Curvatura con signo (1/radio): + gira a la derecha
export const curvatura = s => (rumbo(s + 4) - rumbo(s - 4)) / 8 * Math.cos(rumbo(s))
export const mapaActual = () => T

const cercano = (s, cada, desde) => Math.max(0, Math.round((s - desde) / cada)) * cada + desde
const campana = t => Math.exp(-t * t)
export const rioCerca = s => T.rio ? cercano(s, T.rio, 500) : -1e9

// Cada semilla empieza en otro punto del camino, así que cambian las curvas, las dunas, los charcos y todo lo que hay alrededor
export function empiezo(mapa, semilla = 0) { let s = semilla * 610; while (semilla && mapa.rio && Math.abs(s - cercano(s, mapa.rio, 500)) < 90) s += 30; return s }

export function alturaVia(s) {
  const plano = 1 - llano(s); let y = T.desnivel * (Math.sin(s / 131 + 1) + .45 * Math.sin(s / 57) + .15 * Math.sin(s / 29))
  if (T.via) y += curva(T.via.h, s)
  // Dunas que cruzan el camino: subida larga y tendida, cresta y caída corta, por rachas
  if (T.dunas) { const p = s / 104 + .35 * Math.sin(s / 310), f = p - Math.floor(p), h = f < .68 ? f / .68 : (1 - f) / .32; y += plano * T.dunas * h * h * (3 - 2 * h) * (.45 + .55 * campana((Math.sin(s / 370 + 1.2) - 1) * 1.1)) }
  if (T.salto) y += plano * T.salto * campana((s - cercano(s, 520, 330)) / 15)
  if (T.rio) y -= 1.5 * campana((s - rioCerca(s)) / 11)
  return y
}
export const alturaRio = s => alturaVia(s) + .75

export const cadaCharco = () => T.cada ?? 420
export const charco = k => {
  const s = k * cadaCharco() + 200, e = .7 + .6 * azar(k + .3), [rx, rs] = T.charco
  return { s, x: centro(s) + (azar(k) - .5) * T.mediaPista, rx: rx * e, rs: rs * e }
}
// Barro (0 a 1): solo alrededor de los charcos y en las orillas del río; lo demás es tierra. terreno.js repite esta cuenta
export function humedad(x, s) {
  if (!T.barro) return 0
  const p = charco(Math.round((s - 200) / cadaCharco())), f = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return 1 - t * t * (3 - 2 * t) }
  return Math.max(f(1.1, 2.7, Math.hypot((s - p.s) / p.rs, (x - p.x) / p.rx)), f(9, 30, Math.abs(s - rioCerca(s))))
}
// Qué se pisa: 'charco', 'rio' o nada
export function zona(c) {
  if (Math.abs(c.s - rioCerca(c.s)) < 8) return 'rio'
  const p = charco(Math.round((c.s - 200) / cadaCharco()))
  return ((c.s - p.s) / p.rs) ** 2 + ((c.x - p.x) / p.rx) ** 2 < 1 ? 'charco' : null
}
