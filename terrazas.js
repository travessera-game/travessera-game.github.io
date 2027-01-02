// Muebles de bar hechos aquí: mesa de aluminio con cuatro sillas, sombrilla cuadrada y pizarra con el menú. Sustituyen a los de biblioteca.glb.
// aTinte 6 = tela o lámina que toma el color de cada terraza (ciudad.js)
import { BoxGeometry, BufferAttribute, BufferGeometry, CatmullRomCurve3, CylinderGeometry, TubeGeometry, Vector3 } from 'three'
const ALU = [.30, .305, .31, .32], NEGRO = [.03, .03, .032, .6], TELA = [1, 1, 1, .82, 6], BLANCO = [.72, .72, .70, .5], MADERA = [.30, .17, .08, .7], PIZARRA = [.025, .035, .03, .9], TIZA = [.75, .74, .68, .9], CERVEZA = [.62, .34, .05, .12], ESPUMA = [.85, .82, .74, .6], CAFE = [.82, .80, .76, .3], HORMIGON = [.36, .35, .33, .9]
function juntar(l) {
  const pos = [], nor = [], col = [], rug = [], tin = []
  for (const [g, c] of l) { const q = g.index ? g.toNonIndexed() : g; pos.push(...q.attributes.position.array); nor.push(...q.attributes.normal.array); for (let i = 0; i < q.attributes.position.count; i++) { col.push(c[0], c[1], c[2]); rug.push(c[3]); tin.push(c[4] ?? 0) } }
  const g = new BufferGeometry(), n = pos.length / 3; for (const [k, a, m] of [['position', pos, 3], ['normal', nor, 3], ['color', col, 3], ['aRug', rug, 1], ['aTinte', tin, 1]]) g.setAttribute(k, new BufferAttribute(new Float32Array(a), m))
  return g.setIndex(Array.from({ length: n }, (_, i) => i))
}
const caja = (w, h, d, x, y, z, rx = 0) => new BoxGeometry(w, h, d).rotateX(rx).translate(x, y, z), cil = (a, b, h, x, y, z, n) => new CylinderGeometry(a, b, h, n).translate(x, y, z), tubo = (r, p, n, k = 5) => new TubeGeometry(new CatmullRomCurve3(p.map(q => new Vector3(...q)), false, 'catmullrom', .3), n, r, k)
function silla(fino) { // mira a -z (hacia la mesa), en el origen
  const l = []
  for (const s of [-1, 1]) { l.push([tubo(.012, [[s * .21, 0, -.20], [s * .205, .45, -.19], [s * .215, .66, -.16], [s * .22, .68, .06], [s * .205, .60, .20]], fino ? 9 : 3, fino ? 5 : 3), ALU], [tubo(.012, [[s * .20, 0, .25], [s * .195, .45, .19], [s * .185, .86, .27]], fino ? 6 : 2, fino ? 5 : 3), ALU]); if (fino) l.push([caja(.04, .016, .20, s * .22, .692, -.05), NEGRO]) }
  l.push([caja(.41, .025, .40, 0, .452, 0), TELA])
  if (fino) { for (let i = 0; i < 6; i++) l.push([caja(.37, .048, .010, 0, .53 + i * .062, .205 + i * .0125, -.19), TELA]); l.push([tubo(.012, [[-.185, .86, .27], [0, .885, .285], [.185, .86, .27]], 5), ALU]) } else l.push([caja(.37, .36, .012, 0, .68, .235, -.19), TELA])
  return l
}
export function mesa(fino) {
  const n = fino ? 24 : 12, l = [[cil(.35, .35, .022, 0, .735, 0, n), ALU], [cil(.335, .335, .004, 0, .748, 0, n), BLANCO], [cil(.028, .028, .70, 0, .37, 0, 8), ALU], [cil(.05, .24, .035, 0, .018, 0, fino ? 20 : 8), ALU]]
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; for (const [g, c] of silla(fino)) l.push([g.rotateY(0).translate(0, 0, .66).rotateY(a), c]) }
  if (fino) l.push([cil(.032, .027, .125, .13, .812, -.1, 10), CERVEZA], [cil(.033, .032, .022, .13, .885, -.1, 10), ESPUMA], [cil(.036, .024, .055, -.15, .778, .08, 10), CAFE], [cil(.062, .062, .008, -.15, .752, .08, 12), CAFE], [caja(.085, .11, .05, 0, .805, .03), NEGRO], [caja(.07, .03, .035, 0, .87, .03), BLANCO], [cil(.021, .026, .18, -.06, .84, -.17, 9), [.06, .16, .05, .1]], [cil(.011, .014, .07, -.06, .965, -.17, 8), [.06, .16, .05, .1]], [cil(.055, .045, .02, .16, .76, .14, 12), BLANCO])
  return juntar(l)
}
export function sombrilla(fino) { // 2,4 x 2,4 m, tela tensa entre cuatro varillas y faldón
  const L = 1.2, H = 2.32, P = 2.78, N = fino ? 8 : 3, pos = [], nor = [], cara = []; const alto = (x, z) => { const e = Math.max(Math.abs(x), Math.abs(z)) / L, d = Math.min(Math.abs(x), Math.abs(z)) / (Math.max(Math.abs(x), Math.abs(z)) || 1); return P - (P - H) * e - .07 * e * (1 - d * d) + .03 * Math.sin(Math.PI * e) }
  const tri = (a, b, c) => { const u = new Vector3().subVectors(b, a), v = new Vector3().subVectors(c, a), w = u.cross(v).normalize(); if (w.y < 0) { w.negate(); [b, c] = [c, b] } for (const q of [a, b, c]) { pos.push(q.x, q.y, q.z); nor.push(w.x, w.y, w.z) } for (const q of [a, c, b]) { pos.push(q.x, q.y - .006, q.z); nor.push(-w.x, -w.y, -w.z) } }
  const M = 2 * N, v = (i, j) => { const x = (i / M * 2 - 1) * L, z = (j / M * 2 - 1) * L; return new Vector3(x, alto(x, z), z) }
  for (let i = 0; i < M; i++) for (let j = 0; j < M; j++) { const a = v(i, j), b = v(i + 1, j), c = v(i + 1, j + 1), d = v(i, j + 1); if ((i < N) === (j < N)) { tri(a, b, c); tri(a, c, d) } else { tri(a, b, d); tri(b, c, d) } }
  const g = new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)).setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3)), l = [[g, TELA]]
  for (let k = 0; k < 4; k++) for (let i = 0; i < M; i++) { const t = (i + .5) / M * 2 - 1, y = (alto(t * L, L) + alto(t * L, L)) / 2; l.push([new BoxGeometry(2 * L / M + .004, .17, .008).translate(t * L, y - .085, L).rotateY(k * Math.PI / 2), TELA]) }
  l.push([cil(.024, .026, 2.72, 0, 1.38, 0, fino ? 12 : 6), ALU], [cil(.045, .03, .09, 0, 2.80, 0, 8), BLANCO], [caja(.52, .09, .52, 0, .045, 0), HORMIGON], [cil(.05, .06, .25, 0, .2, 0, 8), ALU])
  if (fino) for (let k = 0; k < 4; k++) { const s = k < 2 ? -1 : 1, q = k % 2 ? -1 : 1; l.push([tubo(.009, [[0, P - .03, 0], [s * L * .5, (P + H) / 2 - .01, q * L * .5], [s * L * .98, H - .02, q * L * .98]], 4, 4), MADERA], [tubo(.008, [[0, 2.22, 0], [s * L * .5, (P + H) / 2 - .02, q * L * .5]], 2, 4), ALU]) }
  return juntar(l)
}
export function pizarra(fino) {
  const l = []; for (const s of [-1, 1]) { l.push([caja(.62, 1.05, .03, 0, .55, s * .17, s * -.17), MADERA], [caja(.53, .90, .034, 0, .56, s * .172, s * -.17), PIZARRA]); if (fino) for (let i = 0; i < 7; i++) { const y = .88 - i * .1, w = i ? .2 + ((i * 7) % 5) * .045 : .34; l.push([caja(w, i ? .016 : .05, .037, i ? -.05 : 0, y, s * (.173 - (y - .56) * .172), s * -.17), TIZA]); if (i) l.push([caja(.055, .016, .037, .2, y, s * (.173 - (y - .56) * .172), s * -.17), TIZA]) } }
  return juntar(l)
}
