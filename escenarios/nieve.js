import { baliza } from './piezas.js'
import { fbm, ruido } from '../ruido.js'


export default {
  titulo: 'Nieve',
  agarre: 3, agarreCharco: .6, frenoCharco: 0, blando: .55, salirse: .95, mediaPista: 10, limite: 22,
  curvas: 1.1, quiebro: 30, lateral: 10, subvira: .25, nivel: 1.02, frena: 17, desnivel: 7, salto: 1.8, charco: [6, 16], cada: 170, // aquí el charco es una placa de hielo
  vehiculos: ['suv', 'suv', 'jeep', 'suv', 'suv', 'jeep'], oxido: .3, nieva: true,
  baches: 1.5, capa: [.26, .62], // metros de nieve en el camino y fuera
  relieve: (x, s) => fbm(x / 170, s / 170) * 48 - 12 + ruido(x / 32, s / 32) * 3.5,
  foto: 'frio', nubes: 0.5, grado: [1.04, 1.12, .22, 0xc8d8f2], // grado: saturación, contraste, viñeta y tono de las sombras
  terreno: { manto: [0, 0, .55, 1.4], dunas: 1.5, grano: .12, hierbaCentral: 0, piedra: [0x4d5b6c, 0x8291a2], roca: [.84, .72], grietas: 0, mojado: 0, hielo: 1, hondo: 0xc4d7ee, sombra: 0xadc4e2 }, huella: 0x86a3c2,
  suciedad: { color: 0xe4eef7, cantidad: 1 }, arriba: { color: 0xf0f6fb, cantidad: 1 },
  bruma: { color: 0xd3e4f2, cerca: 80, lejos: 780, densa: .0022, alto: 8 }, sol: { alto: 23, giro: -65, color: 0xffe6cc, fuerza: 3.5, cielo: 0xb9d2f4, suelo: 0xdfe9f5, ambiente: .95 }, agua: { hondo: 0x2a6f8e, luz: 0xd9f6ff, turbia: .15, hielo: 1 }, sierra: { tipo: 'pico', alto: 560, colores: [0x33425a, 0x86adec] },
  colores: { cielo: 0x6fa9da, suelo: [0x9dbbdb, 0xc9dbee, 0xe8eff7], pista: [0x9db7d1, 0xb9cde1, 0xd2dfec], charco: 0x7cc4e6, polvo: 0xffffff },
  vegetal: { corteza: [0x2d2520, 0x6b5a4c], tinte: 0xd8e6e2, posa: 0xf2f7fd, cuanto: [0, 1, 0, .8] },
  especies: [
    { roca: 'V_pinonieve', tronco: .3, paso: 16, n: 4, desde: 22, hasta: 200, alcance: 600, escala: [.8, 1.7], claros: .35 },
    { roca: 'V_pino', tronco: .34, paso: 11, n: 6, desde: 26, hasta: 330, alcance: 790, escala: [.9, 2.4], claros: .4 },
    { roca: 'N_hielo', paso: 40, n: 1, desde: 20, hasta: 120, alcance: 420, escala: [.6, 1.9], claros: .35 },
    { roca: 'N_roca', paso: 24, n: 2, desde: 16, hasta: 160, alcance: 500, escala: [.6, 2.2], claros: .25 },
    { roca: 'N_risco', paso: 120, n: 1, desde: 55, hasta: 230, alcance: 790, escala: [.7, 1.7], claros: .2 },
    { roca: 'N_ventisquero', blando: true, paso: 13, n: 2, desde: 13, hasta: 60, alcance: 400, escala: [.5, 1.5], claros: .3 },
    { geos: [baliza], tronco: .16, paso: 26, n: 1, desde: 11.2, hasta: 11.2, alcance: 420, escala: [1, 1], fijo: true },
  ],
}
