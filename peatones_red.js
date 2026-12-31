// Por dónde caminan los peatones. Una red ofrece: pos(n), vecinos(n), tipo(a, b), sembrar(foco, azar, inicio) y fijos(foco).
// Coordenadas en metros: x = lateral, y = a lo largo. tipo: 0 acera, 1 paso de peatones, 2 calle peatonal
import { azar as hash } from './trazado.js'

export const ACERA = 0, PASO_CEBRA = 1, PEATONAL = 2

// Calle infinita del juego: un nodo por acera cada 10 m y un paso de cebra cada 120 m
export function redCalle({ acera, terrazas, sillas }) {
  const id = (k, l) => k * 2 + (l > 0 ? 1 : 0), fila = n => Math.floor(n / 2), lado = n => (n & 1 ? 1 : -1)
  const corro = (cx, cy, n, clave) => Array.from({ length: n }, (_, i) => {
    const a = i * 2 * Math.PI / n + hash(cy) * 6
    return { clave: clave + i, x: cx + Math.sin(a) * .55, y: cy + Math.cos(a) * .55, ang: a + Math.PI, clip: i ? 'Escuchar' : 'Hablar' }
  })
  return {
    holgura: .55, infinita: true,
    pos: n => ({ x: lado(n) * acera, y: fila(n) * 10 - 3 }),
    vecinos: n => { const k = fila(n), l = lado(n), v = [id(k - 1, l), id(k + 1, l)]; if (k % 12 === 0) v.push(id(k, -l)); return v },
    tipo: (a, b) => (lado(a) === lado(b) ? ACERA : PASO_CEBRA),
    sembrar(foco, azar, inicio) {
      const y = inicio ? foco.y - 30 + azar() * 260 : foco.y + 180 + azar() * 60
      return id(Math.round(y / 10), azar() < .5 ? -1 : 1)
    },
    fijos(foco) {
      const r = [], entre = (cada, f) => { for (let k = Math.ceil((foco.y - 40) / cada); k * cada < foco.y + 220; k++) for (const l of [-1, 1]) f(k, l) }
      // Corrillos de 2 a 4 personas
      entre(40, (k, l) => { if (hash(k * 3 + l) < .6) r.push(...corro(l * 9.9, k * 40 + 30, 2 + Math.floor(hash(k * 5 + l) * 3), `g${k},${l},`)) })
      // Gente que espera junto al semáforo
      entre(120, (k, l) => { if (hash(k * 7 + l) < .7) r.push({ clave: `e${k},${l}`, x: l * 8.7, y: k * 120 - 5, ang: l * -1.57, clip: hash(k * 11 + l) < .5 ? 'Esperar' : 'Movil' }) })
      // Clientes sentados en las sillas de las terrazas
      entre(terrazas.paso, (k, l) => {
        if (terrazas.hueco(k)) return
        sillas.forEach((s, i) => { if (hash(k * 13 + l * 3 + i * 1.7) < .55) r.push({ clave: `t${k},${l},${i}`, x: l * terrazas.desde, y: k * terrazas.paso + terrazas.offset + s.y + s.mira * .36, ang: s.mira > 0 ? 0 : Math.PI, clip: 'Sentado', silla: true }) })
      })
      return r
    },
  }
}

// Red real de datos/red_peatonal.json: { nodos: [[x, y, z]], aristas: [[a, b, tipo]] }
export function redReal({ nodos, aristas }, conPeatonales = true, mesas = []) {
  if (!conPeatonales) aristas = aristas.filter(a => a[2] !== PEATONAL)
  const v = nodos.map(() => []), tipos = new Map(), celdas = new Map(), C = 60, clave = (x, y) => Math.floor(x / C) + ',' + Math.floor(y / C)
  for (const [a, b, t] of aristas) { v[a].push(b); v[b].push(a); tipos.set(Math.min(a, b) * 1e5 + Math.max(a, b), t) }
  nodos.forEach(([x, y], i) => { const k = clave(x, y); if (!celdas.has(k)) celdas.set(k, []); celdas.get(k).push(i) })
  return {
    holgura: .4,
    pos: n => ({ x: nodos[n][0], y: nodos[n][1] }), vecinos: n => v[n], tipo: (a, b) => tipos.get(Math.min(a, b) * 1e5 + Math.max(a, b)),
    // Clientes en las terrazas con licencia: mesas = [x, y, giro] en centésimas; en cada mesa se sientan juntos, no una persona suelta por silla
    fijos(foco) {
      const r = []
      for (let i = 0; i < mesas.length && r.length < 200; i += 3) {
        const x = mesas[i] / 100, y = mesas[i + 1] / 100, g = mesas[i + 2] / 100; if (Math.abs(x - foco.x) > 75 || Math.abs(y - foco.y) > 75 || hash(i * 1.3) < .22) continue
        const n = 1 + Math.floor(.4 + hash(i * 2.1) * 3.4)
        for (let k = 0; k < Math.min(4, n); k++) { const a = g + [0, 2, 1, 3][k] * Math.PI / 2, ux = -Math.sin(a), uy = Math.cos(a); r.push({ clave: 'm' + i + ',' + k, x: x - ux * .28, y: y - uy * .28, ang: Math.atan2(ux, uy), clip: 'Sentado', silla: true }) }
      }
      return r
    },
    // Tramo de acera más cercano: para quien vuelve a su camino desde cualquier sitio
    cerca(x, y) { let m = 1e9, r = null; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const n of celdas.get(clave(x + i * C, y + j * C)) ?? []) { const d = Math.hypot(nodos[n][0] - x, nodos[n][1] - y); if (d < m && v[n].length) { m = d; r = n } } return r === null ? null : [r, v[r].find(k => tipos.get(Math.min(r, k) * 1e5 + Math.max(r, k)) !== PASO_CEBRA) ?? v[r][0]] },
    sembrar(foco, azar, inicio) {
      for (let i = 0; i < 12; i++) {
        const a = azar() * 6.283, r = inicio ? 15 + azar() * 185 : 140 + azar() * 60, c = celdas.get(clave(foco.x + Math.sin(a) * r, foco.y + Math.cos(a) * r))
        const n = c?.[Math.floor(azar() * c.length)]
        if (n !== undefined && v[n].length) return n
      }
      return null
    },
  }
}
