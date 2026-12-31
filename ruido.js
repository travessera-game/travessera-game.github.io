import { azar } from './trazado.js'
export const suave = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
// Ruido de 0 a 1, siempre igual para el mismo punto
export function ruido(x, y) {
  const i = Math.floor(x), j = Math.floor(y), u = suave(0, 1, x - i), v = suave(0, 1, y - j), h = (a, b) => azar(a * 1.31 + b * 57.7)
  return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v
}
export const fbm = (x, y) => ruido(x, y) * .5 + ruido(x * 2.1, y * 2.1) * .3 + ruido(x * 4.7, y * 4.7) * .2
