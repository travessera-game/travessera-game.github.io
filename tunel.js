// El túnel de la Ronda por debajo de Lesseps. Es un segundo nivel: quien baja por una rampa (c.tunel) usa el suelo y las paredes de aquí
// en vez de los del barrio. Datos de scripts/lesseps.py: tubos de [x, y, suelo, techo, calle, tapado] cada 3 m.
const HONDO = .35 // a partir de esta profundidad la rampa ya es foso, con muros
export function crearNiveles(plano, { hw, tubos }) {
  const niveles = tubos.map((p, id) => {
    let i0 = 0
    // Sitio dentro del tubo: k = tramo + fracción, lat = metros a la derecha del eje
    function sitio(x, y) {
      let m = 1e9, r = null
      for (let i = 0; i < p.length - 1; i++) {
        const [ax, ay] = p[i], [bx, by] = p[i + 1], dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy, t0 = ((x - ax) * dx + (y - ay) * dy) / L2, t = Math.min(1, Math.max(0, t0)), ex = x - ax - dx * t, ey = y - ay - dy * t, d = ex * ex + ey * ey
        if (d < m) { m = d; const l = Math.sqrt(L2); r = { i, t, lat: (ex * dy - ey * dx) / l, d: Math.sqrt(d), dx: dx / l, dy: dy / l, fuera: i === 0 && t0 < 0 || i === p.length - 2 && t0 > 1 } }
      }
      return r
    }
    const en = (x, y, c) => { const q = sitio(x, y), a = p[q.i], b = p[q.i + 1]; return a[c] + (b[c] - a[c]) * q.t }
    const nivel = {
      id, p, sitio, suelo: (x, y) => en(x, y, 2), tapado: (x, y) => { const q = sitio(x, y); return p[q.i][5] === 1 },
      altura: (x, y) => en(x, y, 2), enMalla: (x, y) => en(x, y, 2) + .07, superficie: () => 'asfalto', hay: () => true, circuito: plano.circuito,
      calle(x, y) { const q = sitio(x, y), a = p[q.i], b = p[q.i + 1]; return { via: { n: 'Túnel de la plaça de Lesseps', unica: false, ancho: [hw, hw] }, tramo: { ax: a[0], ay: a[1], bx: b[0], by: b[1] }, borde: -2, dist: q.d } },
      chocar(x, y, r) { const q = sitio(x, y), m = Math.abs(q.lat) - (hw - r); return m > 0 && !q.fuera ? [-q.dy * Math.sign(q.lat) * m, q.dx * Math.sign(q.lat) * m] : [0, 0] },
      rayo(x, y, dx, dy, max) { const q = sitio(x, y), v = dx * q.dy - dy * q.dx; return Math.abs(v) < 1e-3 ? max : Math.min(max, Math.max(.1, ((v > 0 ? hw : -hw) - q.lat) / v)) },
    }
    return nivel
  })
  // Muros de los fosos: quien va por la calle no se cae dentro
  const bloques = []
  for (const p of tubos) {
    const lado = (i, s) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [p[i][0] + (b[1] - a[1]) / l * s * (hw + .25), p[i][1] - (b[0] - a[0]) / l * s * (hw + .25)] }
    let foso = []
    const cerrar = () => { if (foso.length > 1) bloques.push(foso); foso = [] }
    p.forEach((q, i) => { if (!q[5] && q[4] - q[2] > HONDO) foso.push(i); else { if (q[5] && foso.length) foso.push(i); cerrar() } }); cerrar()
    for (let k = 0; k < bloques.length; k++) if (typeof bloques[k][0] === 'number') {
      const f = bloques[k], abre = p[f[0]][4] - p[f[0]][2] < 1.5 // por dónde se entra: ese lado queda libre
      bloques[k] = { lados: [1, -1].map(s => f.map(i => lado(i, s))), fondo: abre ? f.at(-1) : f[0], p }
      bloques[k].boca = [lado(bloques[k].fondo, 1), lado(bloques[k].fondo, -1)]
    }
  }
  return {
    niveles, hw, muros: bloques.flatMap(b => [...b.lados, b.boca]),
    // Nivel en el que está algo a esa altura; actual = en el que estaba
    de(x, y, h, actual) {
      if (actual) { const q = actual.sitio(x, y); return q.fuera || q.d > hw + 1 || (!actual.tapado(x, y) && actual.p[q.i][4] - actual.p[q.i][2] < .12) ? null : actual }
      for (const n of niveles) { const q = n.sitio(x, y); if (q.d < hw - .1 && !q.fuera) { const a = n.p[q.i]; if (a[4] - a[2] > .15 && Math.abs(n.suelo(x, y) + .07 - h) < .8) return n } }
      return null
    },
  }
}
