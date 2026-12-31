import { CatmullRomCurve3, CylinderGeometry, TubeGeometry, Vector3 } from 'three'
import { leno } from './piezas.js'
import { fbm, ruido } from '../ruido.js'

const liana = (x, z, y, largo) => new CylinderGeometry(.04, .06, largo, 5, 4).translate(x, y - largo / 2, z)
// Raíz que serpentea a ras de suelo: gorda y nudosa en el arranque, fina en la punta
function raiz(i) {
  const L = 2.6 + i * .5, eje = new CatmullRomCurve3(Array.from({ length: 7 }, (_, k) => new Vector3(k / 6 * L, .16 - .05 * k + Math.sin(k * 1.9 + i) * .11, Math.sin(k * 1.3 + i * 2) * .3))), g = new TubeGeometry(eje, 22, .17, 9), { position: p, uv } = g.attributes, c = new Vector3()
  for (let v = 0; v < p.count; v++) { const t = uv.getX(v), a = uv.getY(v) * 6.2832; eje.getPointAt(t, c); const k = (1 - .82 * t) * (1 + .16 * Math.sin(a * 3 + t * 7 + i) + .13 * Math.sin(t * 31 + i * 2)); p.setXYZ(v, c.x + (p.getX(v) - c.x) * k, c.y + (p.getY(v) - c.y) * k, c.z + (p.getZ(v) - c.z) * k); uv.setXY(v, uv.getY(v) * .28, t * .16) }
  g.computeVertexNormals(); return g.rotateY(i * 1.35 + .3)
}
const raices = leno([0, 1, 2, 3, 4].map(raiz))
// Tronco caído que cruza por encima de la pista, con lianas colgando
const tronco = leno([
  new CylinderGeometry(1.1, 1.5, 44, 18, 30).rotateZ(Math.PI / 2 + .07).translate(0, 10, 0),
  ...[-13, -10.5, -8, -4.5, 5, 8.5, 11, 14].map((x, i) => liana(x, i % 2 * .8 - .4, 10 - x * .07, 3 + (i * 7) % 4)),
  ...[-9, -2, 6].map((x, i) => new CylinderGeometry(.08, .3, 3.2, 8, 3).rotateX(i - 1).translate(x, 11.6 - x * .07, (1 - i) * -1.2)),
])

export default {
  titulo: 'Jungla',
  agarre: 5.6, agarreCharco: 2, frenoCharco: 1.1, blando: .45, salirse: 1.3, nivel: 1.06, mediaPista: 7.5, limite: 11.5,
  curvas: 1, quiebro: 36, lateral: 13, subvira: .2, frena: 23, desnivel: 3.2, salto: 1.5, charco: [3.4, 6], cada: 260, rio: 900, barro: .17, // barro: cuánto se hunde junto al agua
  vehiculos: ['jeep', 'suv', 'jeep', 'jeep', 'suv', 'jeep'], oxido: .4,
  baches: .8, capa: [.04, .07, .5], flota: .72, pisa: .6, tapa: 14, hielo: false,
  relieve: (x, s) => fbm(x / 120, s / 120) * 40 - 11 + ruido(x / 20, s / 20) * 2,
  foto: 'cumulos', nubes: 0.62, grado: [1.02, 1.08, .32, 0xd2e4dc], // grado: saturación, contraste, viñeta y tono de las sombras
  terreno: { manto: [1, .8, 0, 0], dunas: .6, grano: .5, hierbaCentral: 1, piedra: [0x3b3f35, 0x74796a], roca: [.8, .68], grietas: .45, mojado: 1, hielo: 0, hondo: 0x7a6048, sombra: 0x4c4038, moja: .16, rodadas: .3 }, huella: 0x3d2614,
  suciedad: { color: 0x4a3420, cantidad: 1 }, arriba: { color: 0x47502f, cantidad: .45 },
  bruma: { color: 0xc4e2d2, cerca: 35, lejos: 520, densa: .0042, alto: 6 }, sol: { alto: 43, giro: -40, color: 0xfff0c8, fuerza: 3.7, cielo: 0xcfe8d2, suelo: 0x6f7a45, ambiente: 1.35 }, agua: { hondo: 0x33240f, luz: 0x6b5836, turbia: .9, refleja: .1 }, sierra: { tipo: 'cerro', alto: 330, colores: [0x24452e, 0x5a7a4c] },
  colores: { cielo: 0x86cbd6, suelo: [0x2e3a20, 0x465232, 0x666f42], pista: [0x6b4526, 0x94683f, 0xb58a5c], charco: 0x5a4526, polvo: 0x9a764c },
  vegetal: { corteza: [0x2e241a, 0x6d5a42], tinte: 0xffffff, posa: 0x4a3018, cuanto: [1, 0, .5, 1] },
  especies: [
    { roca: 'V_gigante', tronco: 1.5, paso: 19, n: 2, desde: 17, hasta: 130, alcance: 520, escala: [.8, 1.35], claros: .12 },
    { roca: 'V_arbol', tronco: .55, paso: 9, n: 6, desde: 15.5, hasta: 170, alcance: 500, escala: [.8, 1.7], claros: 0 },
    { roca: 'V_palmera', tronco: .3, paso: 13, n: 3, desde: 14, hasta: 90, alcance: 420, escala: [.7, 1.4], claros: .15 },
    { roca: 'V_helecho', hierba: true, paso: 4, n: 4, desde: 11, hasta: 42, alcance: 170, escala: [.7, 1.7], claros: .15 },
    { roca: 'V_arbusto', hierba: true, paso: 8, n: 3, desde: 13, hasta: 60, alcance: 220, escala: [.7, 1.7], claros: .15 },
    { roca: 'V_tropical', hierba: true, paso: 6, n: 3, desde: 11, hasta: 40, alcance: 160, escala: [.7, 1.6], claros: .3 },
    { roca: 'V_hierba', hierba: true, paso: 2, n: 5, desde: 8.2, hasta: 26, alcance: 75, escala: [.8, 1.7], claros: .05 },
    { geos: [raices], material: 'vegetal', paso: 11, n: 2, desde: 8.6, hasta: 17, alcance: 170, escala: [.6, 1.3], claros: .2 },
    { roca: 'J_piedra', paso: 5, n: 2, desde: 8.4, hasta: 20, alcance: 150, escala: [.6, 1.6], claros: .2 },
    { roca: 'J_roca', paso: 17, n: 2, desde: 13.6, hasta: 70, alcance: 320, escala: [.6, 1.9], claros: .2 },
    { roca: 'J_penasco', paso: 85, n: 1, desde: 28, hasta: 110, alcance: 480, escala: [.7, 1.5], claros: .1 },
    { geos: [tronco], material: 'vegetal', paso: 620, offset: 250, cruza: true, alcance: 520 },
    // Peñascos que sujetan el tronco y piedras a los lados del río
    { roca: 'J_penasco', paso: 620, offset: 250, cruza: true, alcance: 480, fijas: [{ v: 0, x: -21, z: 0, escala: .75, suelta: true }, { v: 1, x: 21, z: 0, escala: .75, suelta: true }] },
    { roca: 'J_roca', paso: 900, offset: 500, cruza: true, alcance: 480, fijas: [[-12, 9, 1.1], [13, -10, .9], [-11.5, -12, .8], [11.8, 12, .7]].map(([x, z, escala], v) => ({ v, x, z, escala, suelta: true })) },
  ],
}
