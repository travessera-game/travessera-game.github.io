// Coches y motos aparcados junto al bordillo. No salen en las calles del circuito, en los cruces ni donde no quedaría paso.
import { BufferAttribute, BufferGeometry, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { LADO } from './plano.js'
import { azar } from './aparcados_lado.js'
const COLORES = [[.62, .62, .60], [.62, .62, .60], [.30, .31, .33], [.30, .31, .33], [.03, .03, .035], [.03, .03, .035], [.10, .11, .12], [.05, .09, .20], [.32, .03, .03], [.38, .36, .30], [.07, .14, .13]]
const MOTOS = ['scooter', 'scooter', 'maxi', 'moto']
const TIPOS = [['urbano', 2.05], ['suv', 2.2], ['furgoneta', 2.25]]

// Plazas de ciudad/plazas.json (montar.mjs): [x, y, rumbo, 0 coche | 1 moto | 2 en batería | 4 bici, 5 anclaje o 6 tótem de Bicing (scripts/bicing.py; zona 1 = sobre la acera), zona, lado]. Casi todas llenas; las de carga y descarga, la mitad.
// { sector: { coches: [{ n, x, y, u, color, pista }], muros: [{ p, pista }] } }; u = hacia dónde mira; pista = estorba al circuito: solo sale fuera de las carreras
export function repartirAparcados(plano) {
  const S = {}, cel = (x, y) => Math.floor(x / 20) + '_' + Math.floor(y / 20), pista = new Set()
  const publica = (x, y, ang, que, zona) => {
    const fx = Math.sin(ang), fy = Math.cos(ang), ox = (Math.floor(x / LADO) + .5) * LADO, oy = (Math.floor(y / LADO) + .5) * LADO, z = S[Math.floor(x / LADO) + '_' + Math.floor(y / LADO)] ??= { coches: [], muros: [] }, p = pista.has(cel(x, y)), [w, h, d] = que === 4 ? [.2, .85, 0] : que === 5 ? [.07, .07, .98] : [.23, .08, 0]
    z.coches.push({ n: 'COCHE_' + { 4: 'bici', 5: 'anclaje', 6: 'totem' }[que], x, y, u: [fx, fy], color: [1, 1, 1], pista: p, alza: zona ? .13 : 0 })
    z.muros.push({ pista: p, p: [[-w, d - h], [w, d - h], [w, d + h], [-w, d + h]].map(([a, b]) => [x - ox + fy * a + fx * b, y - oy - fx * a + fy * b]) })
  }
  plano.circuito.p.forEach(([x, y]) => { for (const a of [-12, 0, 12]) for (const b of [-12, 0, 12]) pista.add(cel(x + a, y + b)) })
  for (const [x, y, ang, que, zona, lado] of plano.plazas) {
    if (que > 3) { publica(x, y, ang, que, zona); continue }
    const r = azar(x, y, lado); if (r > (que === 1 ? .84 : zona === 3 ? .5 : .91)) continue
    const s = lado ? -1 : 1, ux = Math.sin(ang), uy = Math.cos(ang), color = COLORES[Math.floor(azar(x, y, 8) * COLORES.length)], q = azar(x, y, 7), [t, largo] = zona === 3 ? TIPOS[q < .7 ? 2 : 1] : TIPOS[q < .62 ? 0 : q < .85 ? 1 : 2], px = -uy * s, py = ux * s, tuerce = (azar(x, y, 3) - .5) * .05
    const [vx, vy, n, w, h] = que === 1 ? [px * .94 + ux * .34, py * .94 + uy * .34, 'COCHE_' + MOTOS[Math.floor(azar(x, y, 9) * MOTOS.length)], .3, .95] : que === 2 ? [px * .8 + ux * .6, py * .8 + uy * .6, 'COCHE_' + t, .9, largo] : [ux + uy * tuerce, uy - ux * tuerce, 'COCHE_' + t, .9, largo]
    const id = Math.floor(x / LADO) + '_' + Math.floor(y / LADO), z = S[id] ??= { coches: [], muros: [] }, p = pista.has(cel(x, y)); z.coches.push({ n, x, y, u: [vx, vy], color, pista: p })
    z.muros.push({ pista: p, p: [[-w, -h], [w, -h], [w, h], [-w, h]].map(([a, b]) => [x - (Math.floor(x / LADO) + .5) * LADO + vy * a + vx * b, y - (Math.floor(y / LADO) + .5) * LADO - vx * a + vy * b]) })
  }
  return S
}
// Modelos de scripts/aparcados.mjs y scripts/motos.mjs: color en RGB y, en el alfa, rugosidad (7 bits) y si es chapa que toma el color de la copia (bit alto)
export const cargarAparcados = () => Promise.all(['aparcados.glb', 'motos.glb'].map(f => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(new URL(f, import.meta.url).href))).then(l => {
  const r = {}, v = new Vector3()
  for (const { scene } of l) scene.updateMatrixWorld(true), scene.traverse(o => {
    if (!o.isMesh) return
    const { position: p, normal: n, color: c } = o.geometry.attributes, k = p.count, pos = new Float32Array(k * 3), nor = new Float32Array(k * 3), col = new Float32Array(k * 3), rug = new Float32Array(k), tin = new Float32Array(k)
    for (let i = 0; i < k; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).toArray(pos, i * 3); v.fromBufferAttribute(n, i).normalize().toArray(nor, i * 3); col.set([c.getX(i), c.getY(i), c.getZ(i)], i * 3); const a = Math.round(c.getW(i) * 255); tin[i] = a >> 7; rug[i] = (a & 127) / 127 }
    const [, nombre, l] = /^(COCHE_[a-z_]+)_L(\d)/.exec(o.name), g = new BufferGeometry().setIndex(o.geometry.index)
    for (const [q, a, m] of [['position', pos, 3], ['normal', nor, 3], ['color', col, 3], ['aRug', rug, 1], ['aTinte', tin, 1]]) g.setAttribute(q, new BufferAttribute(a, m))
    if (o.geometry.attributes._eje) g.setAttribute('aEje', o.geometry.attributes._eje)
    ;(r[nombre] ??= [])[l] = g
  })
  return r
})
// Matrices en cuesta: el coche apoya en el asfalto por delante y por detrás
export function posar(plano, l) {
  const m = new Float32Array(l.length * 16), xy = new Float32Array(l.length * 2), c3 = new Float32Array(l.length * 3)
  l.forEach(({ x, y, u: [a, b], color, alza = 0 }, i) => {
    const h = plano.altura(x, y) + .07 + alza, dz = (plano.altura(x + a * 1.3, y + b * 1.3) - plano.altura(x - a * 1.3, y - b * 1.3)) / 2.6, n = Math.hypot(1, dz), f = [a / n, dz / n, -b / n], r = [b, 0, a], w = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]]
    m.set([...r, 0, ...w, 0, -f[0], -f[1], -f[2], 0, x, h, -y, 1], i * 16); xy.set([x, y], i * 2); c3.set(color, i * 3)
  })
  return { m, xy, c3 }
}
