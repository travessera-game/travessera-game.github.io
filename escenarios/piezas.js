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
export const baliza = juntar([[tubo(.07, .07, 3.4, 1.2), 0xf06a1e], [tubo(.08, .08, .35, 2.2), 0x1d2126], [tubo(.08, .08, .35, 1.3), 0x1d2126]])
