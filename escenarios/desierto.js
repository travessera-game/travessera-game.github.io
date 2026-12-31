import { ruido } from '../ruido.js'
import { baliza } from './piezas.js'

export default {
  titulo: 'Desierto',
  // Conducción. agarre bajo = derrapa; blando = cuánto frena salirse; limite = hasta dónde deja alejarse del centro
  agarre: 7, agarreCharco: 3, frenoCharco: .9, blando: .3, salirse: 1.3, mediaPista: 11, limite: 42, suelta: .4, // suelta: cuánto derrapa y se clava en la arena
  curvas: 1, quiebro: 42, lateral: 13, subvira: .2, nivel: 1.03, frena: 24, desnivel: 5, salto: 2.4, dunas: 3.9, charco: [4.5, 9],
  vehiculos: ['buggy', 'jeep', 'buggy', 'buggy', 'jeep', 'buggy'], oxido: .5,
  // Relieve a los lados, en metros: dunas grandes con cresta y ondas medianas
  baches: 1.2, arranca: 48, capa: [.055, .15, .45], flota: .5, pisa: .8, tapa: .5, hielo: false, // capa: arena suelta en el camino, fuera y cuánto varía
  relieve(x, s) {
    // Dos familias de dunas con la cresta afilada: las grandes del fondo y otras más bajas pegadas al camino, por las que se puede subir
    const cresta = 1 - Math.abs(2 * ruido(x / 85 + ruido(x / 200, s / 200) * 2, s / 150) - 1), menor = 1 - Math.abs(2 * ruido(x / 34 + ruido(x / 70, s / 60) * 1.4 + 40, s / 52) - 1)
    return cresta ** 1.6 * 30 + menor ** 1.4 * 8.5 - 4.5
  },
  // Aspecto. suelo y pista llevan 3 tonos: [hondo, medio, claro]
  foto: 'raso', nubes: 0.32, grado: [1.08, 1.04, .28, 0xe9d2d6], // grado: saturación, contraste, viñeta y tono de las sombras
  terreno: { manto: [0, .75, 1, 1], dunas: 1, grano: .3, hierbaCentral: 0, piedra: [0x8a4220, 0xc97a44], roca: [.84, .74], grietas: .8, mojado: 0, hielo: 0, hondo: 0xd9b48c, sombra: 0xa07a62, viento: 1, rodadas: .5 }, huella: 0xa8531f,
  suciedad: { color: 0xd49a5e, cantidad: .6 }, arriba: { color: 0xdca469, cantidad: .4 },
  bruma: { color: 0xf3d9b4, cerca: 120, lejos: 860, densa: .0016, alto: 9 }, sol: { alto: 28, giro: -60, color: 0xffd7a0, fuerza: 4.2, cielo: 0xcdd9f2, suelo: 0xd9a066, ambiente: 1.35 }, agua: { hondo: 0x5a3f22, luz: 0xffdf9e, turbia: .8, refleja: .16 }, sierra: { tipo: 'mesa', alto: 230, colores: [0xb0522a, 0xd98147] },
  colores: { cielo: 0x3fa9e6, suelo: [0xc9682a, 0xe8913f, 0xf6bd74], pista: [0x74401f, 0x98582c, 0xb87741], charco: 0x8a6d4a, polvo: 0xf7bd7c },
  vegetal: { corteza: [0x4a3826, 0x8a7350], tinte: 0xf0dfae, posa: 0xe0a262, cuanto: [0, 0, 1, .7] },
  // Lo que se reparte por el escenario: ver mundo.js
  especies: [
    { geos: [baliza], tronco: .16, paso: 26, n: 1, desde: 12.2, hasta: 12.2, alcance: 420, escala: [1, 1], fijo: true },
    { roca: 'V_saguaro', tronco: .42, paso: 24, n: 3, desde: 30, hasta: 260, alcance: 860, escala: [.75, 1.5], claros: .4 },
    { roca: 'V_chumbera', tronco: .4, paso: 34, n: 2, desde: 18, hasta: 120, alcance: 320, escala: [.8, 1.5], claros: .4 },
    { roca: 'V_hierba', hierba: true, paso: 5, n: 4, desde: 12.5, hasta: 60, alcance: 130, escala: [.7, 1.5], claros: .5 },
    { roca: 'V_seco', hierba: true, paso: 6, n: 3, desde: 13, hasta: 90, alcance: 260, escala: [.7, 1.6], claros: .4 },
    { roca: 'D_piedra', paso: 4, n: 3, desde: 12, hasta: 50, alcance: 170, escala: [.6, 1.8], claros: .3 },
    { roca: 'D_roca', paso: 22, n: 3, desde: 17, hasta: 240, alcance: 700, escala: [.6, 2.8], claros: .35 },
    { roca: 'D_butte', paso: 190, n: 1, desde: 170, hasta: 480, alcance: 880, escala: [.8, 1.9], claros: .1 },
    { roca: 'D_pared', paso: 150, n: 1, desde: 75, hasta: 210, alcance: 880, escala: [.8, 1.5], claros: .3, alineado: true },
    { roca: 'D_arco', patas: [-22, 22], paso: 1100, offset: 700, cruza: true, alcance: 880 },
  ],
}
