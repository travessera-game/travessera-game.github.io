// Dónde va cada cosa del escenario, sin dibujo: lo usan mundo.js para pintar y fisicas.js para chocar, así siempre coinciden.
import { casilla, centro, frenada, rumbo, azar } from './trazado.js'
import { ruido, suave } from './ruido.js'

// [radio a la altura del parachoques, alto] de cada variante. Lo imprime scripts/rocas.py al construirlas
export const ROCAS = {
  D_piedra: [[.36, .26], [.3, .27], [.4, .5], [.37, .35], [.32, .25]],
  D_roca: [[1.42, 1.9], [.87, 1.84], [1.28, 1.6], [1.37, 2.17], [1.09, 1.36], [1.26, 2.36]],
  D_butte: [[11.68, 30.96], [11.5, 21.92], [13.06, 25.17]], D_pared: [[25.05, 27.14], [23.76, 22.52], [25.54, 21.47]], D_arco: [[26.61, 20.58], [26.7, 22.61]],
  J_piedra: [[.34, .35], [.31, .25], [.3, .25], [.29, .44], [.21, .19]], J_roca: [[1.43, 1.48], [1.22, 1.39], [1.05, 1.66], [1.6, 1.5], [.99, 1.6], [1.12, 2.33]],
  J_penasco: [[6.24, 9.41], [6.3, 10.46], [5.7, 12.04]],
  N_roca: [[1.84, 2.6], [1, 1.85], [1.37, 2.48], [1.34, 2.56], [1.17, 1.87], [1.32, 2.18]], N_risco: [[6.11, 9.3], [5.89, 12.53], [6.24, 10.85], [6.14, 12.69]],
  // Plantas (scripts/plantas.py)
  V_pino: [[1.97,8.36], [2.09,8.23], [2.01,8.26], [2.02,8.53]],
  V_pinonieve: [[1.77,7.55], [2.05,8.5], [1.7,6.98]],
  V_gigante: [[7.87,30.9], [8.26,29.58], [7.78,31.35]],
  V_arbol: [[4.21,14.5], [3.73,11.87], [3.49,13.55], [3.64,13.55]],
  V_palmera: [[3.2,8.33], [3.01,8.76], [2.71,7.8]],
  V_helecho: [[1.2,1], [1.2,1], [1.1,1]],
  V_arbusto: [[1.73,1.64], [1.61,1.59], [1.42,1.4]],
  V_tropical: [[1.1,1], [1.26,1], [1.25,1]],
  V_hierba: [[0.39,0.36], [0.38,0.34], [0.41,0.37]],
  V_saguaro: [[0.94,5.22], [0.88,4.73], [0.4,4.72], [0.88,4.45], [0.84,3.77]],
  V_chumbera: [[0.38,1.17], [0.55,1.05], [0.53,1.21]],
  V_seco: [[1.03,0.83], [0.9,0.83], [0.91,0.78], [0.94,0.81]],
  N_hielo: [[1.12, 1.02], [1.23, 1.62], [.91, 1.89]], N_ventisquero: [[2.18, .69], [1.38, .93], [1.6, 1.33]],
}
export const porFila = e => e.fijas?.length ?? (e.cruza ? 1 : e.n * 2)

// Pieza q de la fila k, o null si ahí toca un claro
export function sitio(e, semilla, k, q, suelo) {
  const r = p => azar(k * 3.17 + q * 17.3 + semilla * 91.7 + p * 5.03), lado = q % 2 ? 1 : -1, f = e.fijas?.[q], clases = e.roca ? ROCAS[e.roca] : e.geos
  const exacta = e.fijo || e.cruza, s = (exacta ? k * e.paso + (e.offset ?? e.paso / 2) : (k + r(1)) * e.paso) + (f?.z ?? 0)
  const d = f ? f.x : e.cruza ? 0 : lado * (e.desde + (e.hasta - e.desde) * r(2) ** 1.7), x = centro(s) + d
  if (!exacta && ruido(x / 60 + semilla * 9, s / 60) <= e.claros) return null
  const v = f ? (f.v + Math.abs(k)) % clases.length : Math.floor(r(8) * clases.length), escala = f?.escala ?? (e.escala ? e.escala[0] + (e.escala[1] - e.escala[0]) * r(6) ** 1.5 : 1)
  const recta = e.alineado || (e.cruza && !f?.suelta), p = { x, s, d, v, escala, ex: 1, ey: 1, y: suelo.enMalla(d, s), claro: recta ? 1 : .75 + r(7) * .4, azar7: r(7) }
  if (recta) { p.rx = p.rz = 0; p.ry = -rumbo(s) + (lado < 0 && !e.cruza && !e.frente ? Math.PI : 0) }
  else { p.rx = (r(3) - .5) * .12; p.ry = r(4) * 6.3; p.rz = (r(5) - .5) * .12 }
  if (e.roca) {
    if (!recta) { p.ex = .82 + r(9) * .4; p.ey = .8 + r(10) * .4 } // la misma pieza nunca sale igual dos veces
    p.radio = clases[v][0] * escala * p.ex; p.alto = clases[v][1] * escala * p.ey
    // Se apoya en el punto más bajo que pisa, para que en una cuesta no quede un lado en el aire
    const g = e.roca[0] === 'V' ? .4 : Math.min(p.radio * .7, 12); for (const [a, b] of [[g, 0], [-g, 0], [0, g], [0, -g]]) p.y = Math.min(p.y, suelo.enMalla(d + a, s + b))
    // Círculos de choque: el arco tiene dos patas; el resto, uno
    p.solidos = e.patas ? e.patas.map(a => [x + a * Math.cos(p.ry), s + a * Math.sin(p.ry), 6]) : [[x, s, p.radio * .92]]
  }
  if (e.tronco) { p.radio = e.tronco * escala; p.alto = 9; p.solidos = [[x, s, p.radio]] }
  return p
}

// Dónde va cada cartel de una curva: { que, s, d, ang }
export function carteles(k, mapa) {
  const f = frenada(k), a = rumbo(f.s - 20), fuera = mapa.mediaPista + 2.4, r = []
  for (const m of [150, 100, 50]) for (const l of [-1, 1]) r.push({ que: String(m), s: f.s - m, d: l * fuera, ang: rumbo(f.s - m) })
  for (let i = 0; i < 6; i++) r.push({ que: f.lado > 0 ? 'der' : 'izq', s: f.s + f.l * (.08 + i * .1), d: -f.lado * fuera, ang: a + f.lado * .1 * i })
  for (let i = 0; i < 4; i++) r.push({ que: f.lado > 0 ? 'izq' : 'der', s: f.s + f.l * (.66 + i * .12), d: f.lado * fuera, ang: rumbo(f.s + f.l * .5) })
  return r
}

/* Rocas al alcance del coche. Las de menos de 45 cm se pisan y dan un bote; las demás son macizas. */
export function crearSolidos(mapa, suelo) {
  const especies = mapa.especies.map((e, i) => [e, i + 1]).filter(([e]) => (e.tronco || (e.roca && e.roca[0] !== 'V')) && (e.fijas || e.patas || e.desde < mapa.limite + 6)), filas = new Map()
  function fila(e, n, k) {
    const c = n * 1e7 + k
    if (!filas.has(c)) {
      if (filas.size > 600) filas.clear()
      filas.set(c, Array.from({ length: porFila(e) }, (_, q) => sitio(e, n, k, q, suelo)).map(p => p && Object.assign(p, { blando: e.blando })).filter(p => p && Math.min(...p.solidos.map(o => Math.abs(o[0] - centro(o[1])) - o[2])) < mapa.limite + 2))
    }
    return filas.get(c)
  }
  function* cerca(s, margen) {
    for (const [e, n] of especies) {
      const o = e.fijo || e.cruza ? e.offset ?? e.paso / 2 : 0
      for (let k = Math.floor((s - margen - o) / e.paso) - 1; k <= Math.floor((s + margen - o) / e.paso) + 1; k++) yield* fila(e, n, k)
    }
  }
  // Vallas de las curvas, carteles y torres: [x, s, radio]. torres = [s de la salida, s de la meta]
  const vallas = new Map(), torres = []
  const curva = k => { if (!vallas.has(k)) { if (vallas.size > 40) vallas.clear(); vallas.set(k, carteles(k, mapa).map(p => [centro(p.s) + p.d, p.s, +p.que ? .95 : 1.4])) } return vallas.get(k) }
  return {
    ponerTorres(...L) { torres.push(...L.flatMap(s => [-1, 1].map(l => [centro(s) + l * (mapa.mediaPista + 2.5), s, .35]))) },
    macizas: function* (s) {
      for (const p of cerca(s, 14)) if (p.alto >= .45 && !p.blando) yield* p.solidos
      for (const t of torres) if (Math.abs(t[1] - s) < 14) yield t
      if (mapa.quiebro) for (const k of new Set([casilla(s - 14), casilla(s + 14), casilla(s + 165)])) for (const t of curva(k)) if (Math.abs(t[1] - s) < 14) yield t
    },
    chocar(x, s, r) { // cuánto hay que mover un círculo para sacarlo de rocas y troncos
      let ex = 0, es = 0
      for (const p of cerca(s, 14)) if (p.alto >= .45 && !p.blando) for (const [ox, os, R] of p.solidos) { const a = x + ex - ox, b = s + es - os, d = Math.hypot(a, b) || 1e-6; if (d < R + r) { ex += a / d * (R + r - d); es += b / d * (R + r - d) } }
      return [ex, es]
    },
    // Lo que levanta una piedra pequeña o un ventisquero, con entrada suave
    bulto(x, s) { let h = 0; for (const p of cerca(s, 7)) if (p.alto < .45 || p.blando) h = Math.max(h, p.alto * (p.blando ? .7 : .45) * (1 - suave(p.radio * (p.blando ? .15 : .4), p.radio + (p.blando ? 2 : 1.1), Math.hypot(p.x - x, p.s - s)))); return h },
  }
}
