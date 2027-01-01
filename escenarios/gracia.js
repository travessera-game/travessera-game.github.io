// Inspirado en Gran de Gràcia: fachadas estucadas entre medianeras, balcones de forja, persianas y comercios.
// Los edificios y los comercios son inventados; no reproduce fincas concretas.
import { CylinderGeometry, PlaneGeometry, ConeGeometry, TorusGeometry, BoxGeometry } from 'three'
import { juntar, bola, tubo, caja } from './piezas.js'

const FORJA = 0x24272b, CRISTAL = 0x2f3d47, MADERA = 0x6a4a30, PIEDRA = 0xb9ae9c, CLARO = 0xf3ead9
const PLANTA = 3.3, BAJOS = 4.3, ANCHO = 10.3 // metros

const barandilla = (z, y, ancho, fondo) => [
  [caja(fondo, .14, ancho, -fondo / 2, y, z), PIEDRA],
  [caja(.06, .06, ancho, -fondo + .04, y + 1.02, z), FORJA], [caja(.04, .04, ancho, -fondo + .04, y + .2, z), FORJA],
  ...[-1, 1].map(l => [caja(fondo, .05, .05, -fondo / 2, y + 1.02, z + l * (ancho / 2 - .03)), FORJA]),
  ...Array.from({ length: Math.round(ancho / .3) + 1 }, (_, i, a) => [caja(.03, 1, .035, -fondo + .04, y + .55, z - ancho / 2 + .03 + i * (ancho - .06) / Math.round(ancho / .3)), FORJA]),
]

// La fachada mira a -x (hacia la calle) y la finca ocupa el eje z
function finca({ pisos, corrido = [], tribuna = false, corona = 'cornisa', persiana, toldo, arcos = false }) {
  const alto = BAJOS + pisos * PLANTA, p = [
    [caja(15, alto + 4, ANCHO, 7.5, alto / 2 - 2, 0), 0xffffff],
    [caja(.12, BAJOS + 2, ANCHO, -.06, BAJOS / 2 - 1, 0), PIEDRA],
    [caja(.25, .22, ANCHO, -.12, BAJOS, 0), CLARO],
    // Comercio: dos escaparates, puerta y toldo. Portal de vecinos a un lado
    [caja(.06, 2.7, 3.3, -.13, 1.55, 2.9), CRISTAL], [caja(.06, 2.7, 2.6, -.13, 1.55, -.5), CRISTAL], [caja(.1, .4, 6.3, -.15, .2, 1.25), 0x3c342d],
    [caja(.08, 2.75, .12, -.17, 1.55, 1.05), FORJA], [caja(.08, 2.6, .08, -.17, 1.5, 2.9), FORJA],
    [caja(.08, 3, 1.5, -.13, 1.5, -3.6), MADERA], [caja(.1, 3.2, .16, -.14, 1.6, -4.45), CLARO], [caja(.1, 3.2, .16, -.14, 1.6, -2.75), CLARO],
    [new BoxGeometry(1.5, .07, 6.4).rotateZ(.42).translate(-.8, 2.95, 1.25), toldo], [caja(.05, .3, 6.4, -1.47, 2.5, 1.25), toldo],
  ]
  for (let i = 0; i < pisos; i++) {
    const y = BAJOS + i * PLANTA + .1
    if (i) p.push([caja(.1, .1, ANCHO, -.05, y - .05, 0), CLARO])
    for (const z of [-3.2, 0, 3.2]) {
      if (tribuna && z === 0 && i < pisos - 1) { // galería acristalada
        p.push([caja(1.1, PLANTA - .5, 2.5, -.55, y + 1.5, 0), CRISTAL], [caja(1.2, .4, 2.6, -.6, y + .2, 0), CLARO], [caja(1.2, .25, 2.6, -.6, y + PLANTA - .25, 0), CLARO])
        for (const l of [-1.25, -.42, .42, 1.25]) p.push([caja(.08, PLANTA - .5, .1, -1.12, y + 1.5, l), MADERA])
        continue
      }
      p.push([caja(.08, 2.55, 1.35, -.02, y + 1.3, z), CLARO], [caja(.06, 2.4, 1.05, -.06, y + 1.25, z), CRISTAL], [caja(.05, .5 + (i * 7 + z * 5 + 20) % 3 * .5, 1.05, -.1, y + 2.2, z), persiana])
      for (const l of [-1, 1]) p.push([caja(.07, 2.4, .5, -.07, y + 1.25, z + l * .82), persiana])
      if (arcos) p.push([new CylinderGeometry(.68, .68, .1, 10, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(Math.PI).translate(-.03, y + 2.55, z), CLARO])
      if (!corrido.includes(i)) p.push(...barandilla(z, y, 1.9, i === 0 ? .85 : .6))
    }
    if (corrido.includes(i)) p.push(...barandilla(0, y, ANCHO - .7, .9))
  }
  if (corona === 'curva') p.push([new CylinderGeometry(3.4, 3.4, .5, 14, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateY(Math.PI / 2).translate(.25, alto - .1, 0), 0xffffff], [bola(.45, .2, alto + 1.7, 0, 1), CLARO])
  if (corona === 'balaustre') p.push([caja(.25, .14, ANCHO, .1, alto + 1, 0), CLARO], ...Array.from({ length: 17 }, (_, i) => [caja(.14, .9, .2, .1, alto + .5, -4.8 + i * .6), CLARO]))
  p.push([caja(.7, .3, ANCHO, -.2, alto, 0), CLARO], [caja(3, 2.4, 3, 6, alto + 1.2, 2), PIEDRA])
  return juntar(p)
}
const VERDE = 0x3f5f4a, MARRON = 0x7a5236, GRIS = 0x8c9292
const fincas = [
  finca({ pisos: 5, corrido: [0], persiana: VERDE, toldo: 0x9c2f2a }),
  finca({ pisos: 4, corrido: [0, 3], corona: 'balaustre', persiana: MARRON, toldo: 0x2f5a45, arcos: true }),
  finca({ pisos: 5, tribuna: true, corona: 'curva', persiana: VERDE, toldo: 0xd8b04a }),
  finca({ pisos: 3, persiana: MARRON, toldo: 0x3a5f8a }),
  finca({ pisos: 6, corrido: [0, 5], persiana: GRIS, toldo: 0xb5562f, corona: 'balaustre' }),
]
// Manzana de detrás: volumen simple con ventanas
const bloque = juntar([[caja(24, 34, 22, 12, 7, 0), 0xffffff], ...[0, 1, 2, 3, 4, 5].flatMap(i => [-8, -4, 0, 4, 8].map(z => [caja(.1, 1.7, 1.3, -.05, 6 + i * 3, z), CRISTAL]))])

const platano = juntar([
  [tubo(.17, .26, 5, 2), 0xa89b7c], [bola(.3, .1, 3, .1, .8, 0), 0x8c8066], [caja(1.1, .05, 1.1, 0, .02, 0), 0x5a4633],
  [bola(1.9, 0, 6.2, 0, .95), 0x6f9a3c], [bola(1.4, -.7, 5.4, 1, .85), 0x5d8733], [bola(1.35, .2, 5.6, -1.1, .85), 0x80a848],
])
const farola = juntar([[tubo(.07, .13, 6.4, 3.2), 0x2b3b35], [tubo(.2, .24, .7, .35), 0x2b3b35], [caja(1.7, .07, .07, -.8, 6.3, 0), 0x2b3b35], [tubo(.12, .28, .4, 6.05).translate(-1.55, 0, 0), 0x2b3b35], [bola(.2, -1.55, 5.8, 0, .8, 1), 0xfff3cf]])
const poste = tubo(.04, .04, 3, 1.5), disco = (r, x, color) => [new CylinderGeometry(r, r, .03, 18).rotateX(Math.PI / 2).translate(0, 2.8, x), color]
const senales = [
  juntar([[poste, GRIS], disco(.36, .05, 0xc8202a), disco(.27, .07, 0xffffff)]),
  juntar([[poste, GRIS], disco(.36, .05, 0xc8202a), [caja(.5, .12, .03, 0, 2.8, .08), 0xffffff]]),
  juntar([[poste, GRIS], [caja(.66, .66, .04, 0, 2.8, .05), 0x1f5fae], [new ConeGeometry(.24, .42, 3).scale(1, 1, .1).translate(0, 2.8, .08), 0xffffff]]),
  juntar([[poste, GRIS], [new ConeGeometry(.45, .75, 3).scale(1, 1, .06).translate(0, 2.8, .05), 0xc8202a], [new ConeGeometry(.28, .47, 3).scale(1, 1, .08).translate(0, 2.76, .07), 0xffffff]]),
]
const semaforo = juntar([[tubo(.07, .09, 3.6, 1.8), 0x2a2d30], [caja(.34, 1, .3, 0, 3.4, .12), 0x17191b], ...[[3.72, 0xd22a2a], [3.4, 0x5b4a1a], [3.08, 0x1c4a2c]].map(([y, c]) => [new CylinderGeometry(.11, .11, .05, 12).rotateX(Math.PI / 2).translate(0, y, .29), c])])
const silla = (x, z) => [[caja(.42, .05, .42, x, .48, z), 0xb98a52], [caja(.42, .45, .05, x, .75, z + (z > 0 ? .2 : -.2)), 0xb98a52], [caja(.34, .46, .34, x, .24, z), 0x6d6f72]]
const terraza = juntar([-1.3, 1.3].flatMap(c => [
  [tubo(.4, .4, .04, .76, 12).translate(0, 0, c), 0xe8e4da], [tubo(.04, .2, .75, .38).translate(0, 0, c), 0x55585c],
  ...silla(0, .7).concat(silla(0, -.7)).map(([g, col]) => [g.translate(0, 0, c), col]),
]).concat([[tubo(.035, .035, 2.6, 1.3), 0x55585c], [new ConeGeometry(1.9, .6, 8).translate(0, 2.7, 0), 0xf1e6cc]]))
const moto = juntar([
  ...[-.6, .6].map(z => [new CylinderGeometry(.24, .24, .14, 12).rotateZ(Math.PI / 2).translate(0, .24, z), 0x1b1b1d]),
  [caja(.34, .42, .75, 0, .6, .4), 0xffffff], [caja(.32, .1, .7, 0, .86, .35), 0x26282b], [caja(.34, .1, .5, 0, .3, -.1), 0x44474a], [caja(.38, .65, .12, 0, .65, -.48), 0xffffff], [caja(.62, .05, .05, 0, 1.05, -.5), 0x26282b], [caja(.36, .3, .34, 0, 1.05, .78), 0x26282b],
])
const pilona = juntar([[tubo(.09, .1, .9, .45, 8), 0x3a3f43], [tubo(.095, .095, .08, .75, 8), 0xe8e4da]])
// Guirnalda de fiesta de lado a lado de la calle
const guirnalda = juntar(Array.from({ length: 21 }, (_, i) => {
  const x = -12.2 + i * 1.22, y = 9.6 - 1.7 * (1 - (x / 12.2) ** 2), c = [0xd8322f, 0xf2c230, 0x2f8f5b, 0x2e6fb7, 0xf0f0ea][i % 5]
  return [[caja(1.28, .03, .03, x + .6, y - .05, 0), 0x3a3f43], [new ConeGeometry(.42, .75, 3).scale(1, 1, .08).rotateX(Math.PI).translate(x, y - .42, 0), c]]
}).flat().slice(0, -2))

// Rótulos inventados; el dibujo de las letras está en materiales.js
export const ROTULOS = ['Forn de pa', 'Farmàcia', 'Fruiteria', 'Llibreria', 'Bar Vermut', 'Ferreteria', 'Perruqueria', 'Floristeria', 'GRAN DE GRÀCIA']
const rotulo = (i, w, h, y, z) => {
  const g = new PlaneGeometry(w, h).rotateY(-Math.PI / 2).translate(-.2, y, z), uv = g.attributes.uv
  for (let k = 0; k < uv.count; k++) uv.setY(k, 1 - (i + 1 - uv.getY(k)) / ROTULOS.length)
  return g
}
const cruce = k => k % 12 === 0 // cada 120 m hay una bocacalle
const comun = { fijo: true, alineado: true, escala: [1, 1], n: 1 }

// Vida en la calle: aceras por donde se camina, terrazas y sillas (ver peatones_red.js)
const TERRAZAS = { paso: 20, offset: 6, desde: 10.4, hueco: k => k % 6 === 0 || azarEntero(k) > 1 }
const SILLAS = [-1.3, 1.3].flatMap(c => [{ y: c + .7, mira: -1 }, { y: c - .7, mira: 1 }])

export default {
  peatones: { acera: 11.8, terrazas: TERRAZAS, sillas: SILLAS },
  titulo: 'Gràcia', ciudad: true, // el barrio real: ver ciudad.js y fisicas_ciudad.js
  agarre: 8, agarreCharco: 3.5, frenoCharco: .4, blando: 0, mediaPista: 7.5, limite: 6.4,
  curvas: .3, desnivel: 1.6, salto: 0, charco: [1.8, 3.5],
  vehiculos: ['urbano', 'taxi', 'furgoneta', 'urbano', 'taxi', 'urbano'], oxido: .12,
  foto: 'nubes', nubes: 0.38, grado: [1.02, 1.02, .24, 0xdfe2ee], // grado: saturación, contraste, viñeta y tono de las sombras
  terreno: { manto: [0, 0, 0, 0], dunas: 0, grano: .12, hierbaCentral: 0, urbano: true }, huella: 0x26272a,
  suciedad: { color: 0x7d776c, cantidad: .3 }, arriba: { color: 0x9a9488, cantidad: .12 },
  bruma: { color: 0xe6dfd0, cerca: 90, lejos: 460, densa: .0007, alto: 14 }, sol: { alto: 47, giro: -22, color: 0xffecd0, fuerza: 4.7, cielo: 0xdfe8f6, suelo: 0xc2ad90, ambiente: 1.3 }, agua: { hondo: 0x3a4147, luz: 0xffffff, turbia: .3 }, sierra: { tipo: 'cerro', alto: 210, colores: [0x5c7a56, 0x7d9670] },
  colores: { cielo: 0x5fb0e8, suelo: [0xa19c93, 0xb1aca2, 0xbfbab0], pista: [0x4c4d50, 0x565759, 0x616264], charco: 0x7f9bb0, polvo: 0xb7b2a8 },
  vegetal: { corteza: [0x5a5145, 0xa39a86], tinte: 0xd2dcb4, posa: 0x8a8374, cuanto: [.15, 0, 0, .6] },
  especies: [
    { ...comun, geos: fincas, paso: 10, desde: 12.8, hasta: 12.8, alcance: 460, hueco: cruce, tintes: [0xe6c088, 0xe0a98e, 0xf0e4c6, 0xe5bfae, 0xc9d0b0, 0xd8cdba, 0xcf9468, 0xdcb56a] },
    { ...comun, geos: ROTULOS.slice(0, 8).map((_, i) => rotulo(i, 5.2, .65, 3.75, 1.25)), material: 'rotulos', paso: 10, desde: 12.8, hasta: 12.8, alcance: 260, hueco: cruce },
    { ...comun, geos: [rotulo(8, 1.7, .34, 3.1, -4)], material: 'rotulos', paso: 120, offset: 10, desde: 12.75, hasta: 12.75, alcance: 260 },
    { ...comun, geos: [bloque], paso: 24, desde: 42, hasta: 42, alcance: 460, tintes: [0xdccbb0, 0xd9b79c, 0xcfc8bb] },
    { ...comun, geos: [platano], paso: 10, desde: 9, hasta: 9, alcance: 380, escala: [.85, 1.15], hueco: cruce },
    { ...comun, geos: [farola], paso: 30, offset: 25, desde: 8.2, hasta: 8.2, alcance: 380 },
    { ...comun, geos: senales, frente: true, paso: 40, offset: 31, desde: 8.1, hasta: 8.1, alcance: 220 },
    { ...comun, geos: [semaforo], frente: true, paso: 120, offset: -1.5, desde: 7.95, hasta: 7.95, alcance: 260 },
    { ...comun, geos: [terraza], ...TERRAZAS, hasta: TERRAZAS.desde, alcance: 220 },
    { ...comun, geos: [moto], paso: 5, offset: 2, desde: 8.3, hasta: 8.3, alcance: 170, hueco: k => k % 24 < 3 || azarEntero(k) !== 1, tintes: [0xffffff, 0xc8322c, 0x3a5f8a, 0x4a4d50, 0xd8c04a] },
    { ...comun, geos: [pilona], paso: 3, desde: 7.75, hasta: 7.75, alcance: 90, hueco: k => k % 40 > 6 },
    { geos: [guirnalda], paso: 40, offset: 45, cruza: true, alcance: 400 },
  ],
}
function azarEntero(k) { return (k * 7919 >>> 3) % 4 }
