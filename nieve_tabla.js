// Alturas del suelo y grosor de la nieve alrededor del jugador. Solo cuentas: el dibujo va en manto.js
import { centro } from './trazado.js'
export const LADO = 64, CELDA = .5, N = LADO / CELDA // metros que cubre el lienzo; celdas de la tabla de alturas
export const mod = (a, n) => ((a % n) + n) % n

/* Alturas del suelo y grosor de la nieve alrededor, en una tabla que da la vuelta: al avanzar solo se calculan las filas nuevas */
export function crearTabla(datos = new Float32Array(N * N * 4)) {
  let ix = null, is = null
  return { datos, vaciar() { ix = null }, poner(suelo, x, s) {
    const nx = Math.floor(x / CELDA) - N / 2, ns = Math.floor(s / CELDA) - N / 2; let n = 0
    if (nx === ix && ns === is) return 0
    for (let j = ns; j < ns + N; j++) {
      const S = j * CELDA, c = centro(S), vieja = ix !== null && j >= is && j < is + N
      for (let i = nx; i < nx + N; i++) {
        if (vieja && i >= ix && i < ix + N) { i = ix + N - 1; continue }
        const d = i * CELDA - c, k = (mod(j, N) * N + mod(i, N)) * 4; datos[k] = suelo.enMalla(d, S); datos[k + 1] = suelo.capa(d, S); datos[k + 2] = suelo.enNieve(d, S) - datos[k]; n++ // la tercera es la nieve tal como la dibuja la malla del monte, para empalmar en el borde
      }
    }
    ix = nx; is = ns; return n
  }, get origen() { return [ix, is] } }
}
