// Altura del suelo en cualquier punto. La usan el dibujo del terreno y las físicas, así que siempre coinciden.
import { centro, alturaVia, rioCerca, charco, cadaCharco, humedad } from './trazado.js'
import { suave, ruido } from './ruido.js'

export const PASO = 6 // metros entre filas de la malla
const LEJOS = [3, 7, 12, 18, 25, 34, 45, 60, 78, 100, 128, 165, 215, 280, 370, 500, 720, 1150]

export function crearSuelo(mapa) {
  const m = mapa.mediaPista
  // Columnas de la malla: juntas cerca del camino, separadas a lo lejos
  const lado = mapa.relieve ? [m, ...mapa.cuneta ? [m + 1.2] : [], ...LEJOS.map(d => m + d)] : [m, m + .12, m + 5.3, 40, 100, 300, 1150]
  const cols = [...lado.map(d => -d).reverse(), 0, ...lado]

  function altura(d, s) {
    const a = Math.abs(d), via = alturaVia(s)
    if (!mapa.relieve) return via + (a > m + .1 ? .16 : 0) // acera
    if (a <= m) return via
    const valle = suave(12, 60, Math.abs(s - rioCerca(s))), x = centro(s) + d
    return via + suave(m, m + 6, a) * ruido(x / 9, s / 13) * mapa.baches + suave(m + 2, m + (mapa.arranca ?? 75), a) * valle * mapa.relieve(x, s)
  }
  // Altura sobre los triángulos dibujados, para que nada flote ni se hunda entre dos vértices
  const sobreMalla = altura => (d, s) => {
    let j = cols.findIndex(c => c > d); j = j < 1 ? cols.length - 1 : j
    const u = (d - cols[j - 1]) / (cols[j] - cols[j - 1]), s0 = Math.floor(s / PASO) * PASO, v = (s - s0) / PASO
    // Cada cuadro son dos triángulos con la diagonal de (derecha, cerca) a (izquierda, lejos), como en mundo.js
    const dc = altura(cols[j], s0), il = altura(cols[j - 1], s0 + PASO)
    if (u + v < 1) { const o = altura(cols[j - 1], s0); return o + u * (dc - o) + v * (il - o) }
    const o = altura(cols[j], s0 + PASO); return o + (1 - u) * (il - o) + (1 - v) * (dc - o)
  }
  // Nieve, arena suelta o barro encima del suelo firme (metros). En el camino hay menos, a los lados llega a la rodilla y en las placas de hielo no hay
  const [enCamino, fuera, onda = .2] = mapa.capa ?? [0, 0]
  function capa(d, s) {
    if (!fuera) return 0
    const x = centro(s) + d, p = charco(Math.round((s - 200) / cadaCharco())), hielo = suave(1, 1.7, Math.hypot((s - p.s) / p.rs, (x - p.x) / p.rx))
    return (enCamino * (1 - onda + 2 * onda * ruido(x / 3.1, s / 5.3)) + suave(m - 3, m + 3, Math.abs(d)) * (fuera - enCamino) * (.75 + .5 * ruido(x / 7, s / 9))) * hielo + (mapa.cuneta ? mapa.cuneta * (.45 + ruido(x / 2.7, s / 4.1)) * Math.exp(-(((Math.abs(d) - m - 1) / 1.1) ** 2)) * Math.max(.2, hielo) : 0) /* caballón que deja la quitanieves */ + (mapa.barro ? mapa.barro * humedad(x, s) * (.7 + .6 * ruido(x / 2.3, s / 3.7)) * hielo : 0)
  }
  // Parte de la capa que aguanta el peso: la tierra seca casi toda, el barro poca
  const flota = (d, s) => (mapa.flota ?? 0) * (1 - .75 * humedad(centro(s) + d, s))
  const enMalla = sobreMalla(altura), enNieve = mapa.capa ? sobreMalla((d, s) => altura(d, s) + capa(d, s)) : enMalla
  return { cols, altura, enMalla, enNieve, capa, flota }
}
