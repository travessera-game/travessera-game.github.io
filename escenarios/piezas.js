// Ayudas para construir plantas, rocas y edificios: varias piezas de color fundidas en una sola malla.
import { InstancedBufferAttribute, BufferGeometry, Float32BufferAttribute, Color, BoxGeometry, ConeGeometry, CylinderGeometry, IcosahedronGeometry } from 'three'

export function juntar(partes) {
  const pos = [], nor = [], col = []
  for (const [g, color] of partes) {
    const s = g.index ? g.toNonIndexed() : g, c = new Color(color), { position: p, normal: n } = s.attributes
    for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); col.push(c.r, c.g, c.b) }
  }
  return new BufferGeometry()
    .setAttribute('position', new Float32BufferAttribute(pos, 3))
    .setAttribute('normal', new Float32BufferAttribute(nor, 3))
    .setAttribute('color', new Float32BufferAttribute(col, 3))
}
export const vueltas = (n, f) => Array.from({ length: n }, (_, i) => f(i * 2 * Math.PI / n, i))
export const bola = (r, x, y, z, alto = .7, detalle = 1) => new IcosahedronGeometry(r, detalle).scale(1, alto, 1).translate(x, y, z)
export const cono = (r, h, y, lados = 7) => new ConeGeometry(r, h, lados).translate(0, y, 0)
export const tubo = (arriba, abajo, h, y, lados = 6) => new CylinderGeometry(arriba, abajo, h, lados).translate(0, y, 0)
export const caja = (ancho, alto, fondo, x, y, z) => new BoxGeometry(ancho, alto, fondo).translate(x, y, z)
// Troncos y raíces con la corteza de vegetal.js
export function leno(partes) {
  const pos = [], nor = [], uv = [], veg = []
  for (const g of partes) { const s = g.toNonIndexed(), { position: p, normal: n, uv: t } = s.attributes; pos.push(...p.array); nor.push(...n.array); for (let i = 0; i < p.count; i++) { uv.push(t.getX(i) * 5, t.getY(i) * 16); veg.push(.85, 0, 0, .5) } }
  const g = new BufferGeometry(); for (const [k, a, l] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['aVeg', veg, 4]]) g.setAttribute(k, new Float32BufferAttribute(a, l))
  return g.setAttribute('aTramo', new InstancedBufferAttribute(new Float32Array([0, 1e6]), 2, false, 1e6))
}
// Poste de borde de pista
export const estaca = juntar([[tubo(.06, .06, 3.2, 1.1), 0xc8161d], [tubo(.066, .066, .4, 2.0), 0xf2f2ee], [tubo(.066, .066, .22, 2.58), 0xf2f2ee]])
// Poste de la luz de madera, con su cruceta y sus aisladores
export const poste = juntar([[tubo(.10, .15, 9.5, 4.2, 8), 0x3b2c20], [caja(2.1, .13, .13, 0, 8.3, 0), 0x35271c], [caja(1.5, .11, .11, 0, 7.5, 0), 0x35271c], ...[-.95, -.35, .35, .95].map(x => [tubo(.05, .06, .2, 0).translate(x, 8.47, 0), 0xb9c4c2]), ...[-.65, .65].map(x => [tubo(.05, .06, .2, 0).translate(x, 7.66, 0), 0xb9c4c2])])
// Torre de alta tensión: cuatro patas que se juntan, celosía y tres crucetas
export const torre = (() => { const v = (a, b, g = .07) => { const [ax, ay, az] = a, [bx, by, bz] = b, l = Math.hypot(bx - ax, by - ay, bz - az), c = new BoxGeometry(g, l, g); c.rotateX(Math.acos((by - ay) / l)).rotateY(Math.atan2(bx - ax, bz - az)); return [c.translate((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2), 0x4a4d50] }
  const r = y => y < 17 ? 3.1 - y * .135 : .8, e = [[-1, -1], [1, -1], [1, 1], [-1, 1]], p = ([x, z], y) => [x * r(y), y, z * r(y)], Y = [-1, 4.5, 9, 13, 17, 20, 23, 26], t = []
  for (let i = 1; i < Y.length; i++) e.forEach((a, k) => { const b = e[(k + 1) % 4]; t.push(v(p(a, Y[i - 1]), p(a, Y[i]), .16), v(p(a, Y[i - 1]), p(b, Y[i])), v(p(b, Y[i - 1]), p(a, Y[i])), v(p(a, Y[i]), p(b, Y[i]))) })
  for (const [y, l] of [[17, 7.5], [20.5, 6.2], [24, 4.8]]) for (const s of [-1, 1]) t.push(v([s * .8, y, .8], [s * l, y + .5, 0], .1), v([s * .8, y, -.8], [s * l, y + .5, 0], .1), v([s * .8, y + 1.8, 0], [s * l, y + .5, 0], .1), [tubo(.09, .09, 1.5, 0).translate(s * l, y - .3, 0), 0x8fa3a0])
  return juntar(t) })()
export const baliza = juntar([[tubo(.07, .07, 3.4, 1.2), 0xf06a1e], [tubo(.08, .08, .35, 2.2), 0x1d2126], [tubo(.08, .08, .35, 1.3), 0x1d2126]])
