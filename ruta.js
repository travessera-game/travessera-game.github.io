// Camino más corto por las calles reales. En coche respeta el sentido y evita las peatonales; a pie va por cualquiera.
export function crearRutas(red) {
  const nodos = new Map(), P = [], sale = [[], [], []], nodo = p => { const k = Math.round(p[0] * 5) + '_' + Math.round(p[1] * 5); let i = nodos.get(k); if (i === undefined) { i = P.length; nodos.set(k, i); P.push(p); sale.forEach(l => l.push([])) } return i }
  for (const v of red) for (let i = 1; i < v.p.length; i++) {
    const a = nodo(v.p[i - 1]), b = nodo(v.p[i]); if (a === b) continue
    const d = Math.hypot(P[a][0] - P[b][0], P[a][1] - P[b][1]); sale[1][a].push([b, d]); sale[1][b].push([a, d])
    if (v.c === 'pedestrian') continue
    const w = d * (v.unica ? 1.6 : 1); sale[2][a].push([b, w]); sale[2][b].push([a, w]); if (v.sentido !== '-1') sale[0][a].push([b, w]); if (v.sentido === 'no' || v.sentido === '-1') sale[0][b].push([a, w])
  }
  const cerca = (x, y, modo) => { let m = 1e9, r = 0; P.forEach((p, i) => { if (!sale[modo][i].length) return; const d = (p[0] - x) ** 2 + (p[1] - y) ** 2; if (d < m) { m = d; r = i } }); return r }
  function buscar(a, b, modo) {
    const D = new Float64Array(P.length).fill(Infinity), de = new Int32Array(P.length).fill(-1), h = [[0, a]]; D[a] = 0
    while (h.length) {
      const [d, i] = h[0], u = h.pop(); if (h.length) { let k = 0; for (;;) { let j = 2 * k + 1; if (j >= h.length) break; if (j + 1 < h.length && h[j + 1][0] < h[j][0]) j++; if (h[j][0] >= u[0]) break; h[k] = h[j]; k = j } h[k] = u }
      if (i === b) break; if (d > D[i]) continue
      for (const [j, w] of sale[modo][i]) if (d + w < D[j]) { D[j] = d + w; de[j] = i; let k = h.length; const q = [d + w, j]; while (k && h[(k - 1) >> 1][0] > q[0]) { h[k] = h[(k - 1) >> 1]; k = (k - 1) >> 1 } h[k] = q }
    }
    if (D[b] === Infinity) return null
    const r = []; for (let i = b; i !== -1; i = de[i]) r.push([P[i][0], P[i][1]]); return r.reverse()
  }
  // pie: true = andando; 2 = en coche pero sin mirar el sentido, para trazar circuitos
  return (x, y, X, Y, pie) => { if (pie === 2) return buscar(cerca(x, y, 2), cerca(X, Y, 2), 2); const modo = pie ? 1 : 0; return buscar(cerca(x, y, modo), cerca(X, Y, modo), modo) ?? buscar(cerca(x, y, 1), cerca(X, Y, 1), 1) }
}
// Lo que falta por recorrer desde el punto más cercano de la ruta: { falta, lejos, i }
export function avance(ruta, x, y) {
  let m = 1e9, i = 0; ruta.forEach((p, k) => { const d = Math.hypot(p[0] - x, p[1] - y); if (d < m) { m = d; i = k } })
  let falta = m; for (let k = i + 1; k < ruta.length; k++) falta += Math.hypot(ruta[k][0] - ruta[k - 1][0], ruta[k][1] - ruta[k - 1][1]); return { falta, lejos: m, i }
}
