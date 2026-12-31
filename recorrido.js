// El recorrido que se va a correr, para dibujarlo en la portada: mismas cuentas que la carrera. Sin dibujo
import { centro, alturaVia, frenada, casilla, rioCerca, fijarTrazado, mapaActual, cadaCharco, empiezo } from './trazado.js'
const entre = (a, b, cada, desde) => Math.max(0, Math.floor((b - desde) / cada) - Math.ceil((a - desde) / cada) + 1)

// Campo: { linea: [[x, y]…], perfil: [altura…], frenazos, saltos, rios, charcos }
export function recorrido(mapa, semilla, metros, n = 160) {
  const antes = mapaActual(); fijarTrazado(mapa) // el menú tiene otro mapa rodando detrás: se deja como estaba
  try {
    const a = empiezo(mapa, semilla) + 62, b = a + metros, S = Array.from({ length: n }, (_, i) => a + metros * i / (n - 1)); let frenazos = 0
    for (let k = casilla(a) - 1; k <= casilla(b) + 1; k++) { const { s } = frenada(k); if (s > a && s < b) frenazos++ }
    return { linea: S.map(s => [s - a, centro(s)]), perfil: S.map(alturaVia), frenazos, saltos: mapa.salto ? entre(a, b, 520, 330) : 0, rios: mapa.rio ? entre(a, b, mapa.rio, 500) : 0, charcos: entre(a, b, cadaCharco(), 200) }
  } finally { fijarTrazado(antes) }
}
// Circuito cerrado: girado para que su lado largo quede tumbado
export function tumbado(p) {
  const n = p.length, mx = p.reduce((t, q) => t + q[0], 0) / n, my = p.reduce((t, q) => t + q[1], 0) / n; let xx = 0, yy = 0, xy = 0
  for (const [x, y] of p) { xx += (x - mx) ** 2; yy += (y - my) ** 2; xy += (x - mx) * (y - my) }
  const g = -Math.atan2(2 * xy, xx - yy) / 2, c = Math.cos(g), s = Math.sin(g); return p.map(([x, y]) => [(x - mx) * c - (y - my) * s, -(x - mx) * s - (y - my) * c])
}
