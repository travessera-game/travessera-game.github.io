// Todoterreno cuadrado hecho aquí mismo, sin modelo descargado. Devuelve las mismas piezas que trae coches.glb: { pos, nor, col, mat, idx } en metros, morro a -z.
// clase de cada pieza (la lee pintura.js): 0 su propio color, 2 color principal, 3 secundario, 5 luna
import { BoxGeometry, CatmullRomCurve3, CylinderGeometry, ExtrudeGeometry, LatheGeometry, Shape, TubeGeometry, Vector2, Vector3 } from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
const M = { // color, rugosidad, metal, luz, clase
  c1: [[.8, .8, .8], .55, 0, 0, 2], c2: [[.8, .8, .8], .55, 0, 0, 3], luna: [[.02, .02, .02], .04, 0, 0, 5], negro: [[.006, .006, .007], .95, 0], plastico: [[.022, .022, .024], .72, 0], acero: [[.42, .43, .45], .32, 1], oscuro: [[.05, .052, .056], .42, .6], cromo: [[.9, .91, .92], .15, 1],
  goma: [[.018, .018, .019], .9, 0], faro: [[.95, .95, .9], .08, 0, 1], piloto: [[.45, .008, .01], .15, 0, 1], ambar: [[.8, .25, .01], .2, 0], blanco: [[.75, .75, .72], .5, 0], lona: [[.115, .10, .062], .92, 0], caja: [[.07, .075, .08], .6, 0], aluminio: [[.55, .56, .57], .38, .9], rojo: [[.42, .02, .015], .5, 0],
}
export function piezasTodoterreno(P, tipo) {
  const taller = () => {
    const r = { pos: [], nor: [], col: [], mat: [], idx: [] }
    const mete = (g, m) => { const { position: p, normal: n } = g.attributes, b = r.pos.length / 3, [c, rug, met, luz = 0, clase = 0] = M[m]; for (let i = 0; i < p.count; i++) { r.pos.push(p.getX(i), p.getY(i), p.getZ(i)); r.nor.push(n.getX(i), n.getY(i), n.getZ(i)); r.col.push(...c); r.mat.push(rug, met, luz, clase) } for (let i = 0; i < (g.index?.count ?? p.count); i++) r.idx.push(b + (g.index ? g.index.getX(i) : i)) }
    const caja = (m, w, h, d, x, y, z, canto = 0, gira) => { const g = canto ? new RoundedBoxGeometry(w, h, d, 2, Math.min(canto, w / 2.01, h / 2.01, d / 2.01)) : new BoxGeometry(w, h, d); if (gira) g.rotateX(gira); mete(g.translate(x, y, z), m) }
    const cil = (m, r0, r1, h, x, y, z, eje = 'y', n = 20) => { const g = new CylinderGeometry(r0, r1, h, n); if (eje === 'z') g.rotateX(Math.PI / 2); if (eje === 'x') g.rotateZ(Math.PI / 2); mete(g.translate(x, y, z), m) }
    const tubo = (m, radio, pts, n = 10) => mete(new TubeGeometry(new CatmullRomCurve3(pts.map(p => new Vector3(...p)), false, 'catmullrom', .12), pts.length * 5, radio, n), m)
    const perfil = (m, forma, x0, ancho, canto = .025, curva = 10) => mete(new ExtrudeGeometry(forma, { depth: ancho - canto * 2, bevelEnabled: canto > 0, bevelSize: canto, bevelThickness: canto, bevelSegments: 2, curveSegments: curva }).rotateY(-Math.PI / 2).translate(x0 + ancho - canto, 0, 0), m) // la forma va en (z, y)
    return { r, mete, caja, cil, tubo, perfil, par: f => { f(-1); f(1) } }
  }
  const EJES = [-1.32, 1.24], R = .56
  const base = fino => {
    const t = taller(), { caja, cil, perfil, par, tubo } = t, s = new Shape()
    s.moveTo(-2.02, .70); s.lineTo(-2.02, 1.13); s.quadraticCurveTo(-2.01, 1.17, -1.96, 1.175); s.lineTo(-.72, 1.225); s.lineTo(1.90, 1.225); s.lineTo(1.90, .66); paso2(EJES[1]); s.lineTo(EJES[0] + R * .913, .60); paso2(EJES[0]); s.lineTo(-2.02, .70)
    function paso2(z) { s.lineTo(z + R * .913, .667); s.absarc(z, .44, R, .42, Math.PI - .42, false) }
    perfil('c1', s, -.87, 1.74, .022, fino ? 14 : 6)
    // Cabina: parabrisas algo tumbado, lo demás a plomo
    const c = new Shape(); c.moveTo(-.74, 1.2); c.lineTo(-.50, 1.93); c.lineTo(1.84, 1.93); c.lineTo(1.885, 1.2); c.lineTo(-.74, 1.2); perfil('c1', c, -.825, 1.65, .03)
    caja('c2', 1.68, .085, 2.42, 0, 1.965, .67, .04); caja('c1', 1.30, .07, 1.16, 0, 1.215, -1.36, .03, -.04) // techo y capó
    caja('plastico', 1.5, .30, 3.5, 0, .58, .0); caja('negro', 1.52, .5, .9, 0, .72, EJES[0]); caja('negro', 1.52, .5, .9, 0, .72, EJES[1]) // bajos y pasos de rueda
    // Lunas con su goma negra
    const luna = (w, h, d, x, y, z, gira) => { const plano = w < .05; caja('negro', plano ? .014 : w + .07, h + .07, plano ? d + .07 : .014, x, y, z, 0, gira); const f = Math.sign(plano ? x : z) * .009; caja('luna', plano ? .014 : w, h, plano ? d : .014, x + (plano ? f : 0), y, z + (plano ? 0 : f), 0, gira) }
    { const a = .318; caja('negro', 1.48, .60, .016, 0, 1.585, -.648, 0, a); caja('luna', 1.40, .53, .016, 0, 1.587, -.657, 0, a) }
    par(l => { luna(.01, .46, .66, l * .832, 1.60, .0); luna(.01, .46, .70, l * .832, 1.60, .79); luna(.01, .46, .44, l * .832, 1.60, 1.49) })
    luna(1.22, .46, .01, 0, 1.60, 1.895)
    // Aletines, estribos y taloneras
    for (const z of EJES) par(l => { const f = new Shape(); f.absarc(z, .44, R + .055, .36, Math.PI - .36, false); f.absarc(z, .44, R - .035, Math.PI - .40, .40, true); perfil('plastico', f, l > 0 ? .855 : -.945, .09, .012, fino ? 16 : 7) })
    par(l => { caja('plastico', .05, .11, 1.36, l * .875, .665, -.04, .02) })
    // Parrilla, faros, intermitentes y paragolpes
    caja('plastico', 1.62, .36, .05, 0, .97, -2.035, .02); caja('negro', .92, .25, .02, 0, .975, -2.063)
    if (fino) for (let i = 0; i < 6; i++) caja('oscuro', .90, .016, .022, 0, .872 + i * .041, -2.07)
    par(l => { cil('plastico', .135, .135, .06, l * .63, .98, -2.055, 'z', 28); cil('cromo', .122, .122, .066, l * .63, .98, -2.058, 'z', 28); cil('faro', .108, .108, .07, l * .63, .98, -2.061, 'z', 28); cil('ambar', .034, .034, .05, l * .80, 1.08, -2.05, 'z', 14); caja('ambar', .02, .05, .09, l * .885, 1.04, -1.78, .008) })
    caja('oscuro', 1.80, .17, .17, 0, .69, -2.13, .035); par(l => caja('plastico', .16, .16, .30, l * .84, .69, -2.02, .03)); caja('blanco', .52, .11, .012, 0, .69, -2.222)
    caja('oscuro', 1.74, .15, .14, 0, .66, 1.985, .03); caja('blanco', .52, .11, .012, -.50, .80, 1.925); caja('plastico', .56, .15, .01, -.50, .80, 1.918)
    // Pilotos, puerta de atrás y tiradores
    par(l => { caja('plastico', .15, .30, .03, l * .765, 1.02, 1.918, .012); caja('piloto', .115, .15, .03, l * .765, 1.075, 1.932, .01); caja('ambar', .115, .05, .03, l * .765, .965, 1.932, .01); caja('blanco', .115, .035, .028, l * .765, .913, 1.930, .008) })
    if (!fino) return t.r
    par(l => {
      for (const [z, y, h] of [[-.55, 1.02, .68], [.40, 1.10, .62], [1.20, 1.18, .60]]) caja('negro', .006, h, .011, l * .8705, y - .05, z); caja('negro', .006, .009, 1.76, l * .8705, .735, .33)
      for (const z of [.27, 1.07]) { caja('plastico', .03, .035, .15, l * .882, 1.13, z, .012) } for (const z of [-.52, .43]) for (const y of [.86, 1.12]) caja('plastico', .022, .045, .07, l * .878, y, z, .008)
      caja('c1', .02, .03, 2.9, l * .872, 1.205, .45, .008) // nervio de la cintura
      caja('plastico', .20, .17, .07, l * .985, 1.34, -.60, .03); caja('cromo', .17, .135, .006, l * .985, 1.34, -.563); tubo('plastico', .014, [[l * .83, 1.28, -.58], [l * .93, 1.31, -.60]])
      caja('negro', .34, .25, .012, l * .76, .36, 1.68) // faldillas
      tubo('negro', .007, [[l * .12 - .35, 1.285, -.752], [l * .12 - .02, 1.44, -.708]], 5) // limpias
      cil('plastico', .018, .022, .03, l * .48, 1.262, -1.84, 'y', 10)
    })
    caja('negro', .64, .012, .05, 0, 1.262, -.90); for (let i = 0; i < 9; i++) caja('negro', .05, .008, .12, -.32 + i * .08, 1.258, -1.02) // rejilla bajo el parabrisas
    caja('negro', .010, .62, .006, .66, 1.0, 1.926); caja('negro', .010, .62, .006, -.68, 1.0, 1.926); caja('plastico', .12, .035, .03, .58, 1.10, 1.935, .01)
    tubo('negro', .005, [[.78, 1.22, -.85], [.79, 1.75, -.83], [.80, 2.25, -.78]], 5) // antena
    par(l => { caja('rojo', .035, .06, .10, l * .55, .665, -2.25, .012); tubo('oscuro', .03, [[l * .55, .44, -1.6], [l * .55, .42, 1.6]], 6) }); cil('oscuro', .05, .05, 1.5, 0, .44, EJES[0], 'x', 12); cil('oscuro', .05, .05, 1.5, 0, .44, EJES[1], 'x', 12); cil('oscuro', .13, .13, .2, .12, .44, EJES[1], 'x', 14)
    return t.r
  }
  const acc = {
    trasera: fino => { // rueda de repuesto en la puerta
      const t = taller(), { cil, caja } = t, x = .1, y = 1.13, z = 2.10, g = new LatheGeometry([[.235, -.11], [.33, -.125], [.385, -.115], [.405, -.075], [.405, .075], [.385, .115], [.33, .125], [.235, .11]].map(p => new Vector2(...p)), fino ? 40 : 18)
      t.mete(g.rotateX(Math.PI / 2).translate(x, y, z), 'goma'); if (fino) for (let i = 0; i < 30; i++) for (const k of [-1, 1]) { const a = (i + (k > 0 ? .5 : 0)) / 30 * 2 * Math.PI, b = new BoxGeometry(.058, .03, .095).translate(0, .41, k * .062).rotateZ(a).translate(x, y, z); t.mete(b, 'goma') }
      cil('oscuro', .24, .24, .17, x, y, z, 'z', 30); cil('acero', .215, .235, .03, x, y, z + .085, 'z', 30); cil('negro', .15, .15, .012, x, y, z + .103, 'z', 24); cil('acero', .075, .09, .05, x, y, z + .115, 'z', 16)
      for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; cil(i % 2 ? 'negro' : 'cromo', i % 2 ? .026 : .013, i % 2 ? .026 : .013, .02, x + Math.cos(a) * .185 * (i % 2 ? 1 : .62), y + Math.sin(a) * .185 * (i % 2 ? 1 : .62), z + .104, 'z', 10) }
      caja('plastico', .3, .3, .14, x, y, 1.98, .03); return t.r
    },
    carga: fino => { // baca con cajas, bidones y lona
      const t = taller(), { caja, tubo, cil, par } = t, y = 2.11
      par(l => { tubo('oscuro', .018, [[l * .78, y, -.42], [l * .78, y, 1.76]], 8); tubo('oscuro', .016, [[l * .78, y + .13, -.42], [l * .78, y + .13, 1.76]], 8); for (const z of [-.42, .3, 1.02, 1.76]) { caja('oscuro', .03, .19, .03, l * .78, y + .03, z) } })
      for (let i = 0; i < (fino ? 9 : 4); i++) caja('oscuro', 1.56, .018, .05, 0, y - .01, -.36 + i * (fino ? .262 : .69)); for (const z of [-.42, 1.76]) tubo('oscuro', .016, [[-.78, y + .13, z], [.78, y + .13, z]], 8)
      caja('caja', .74, .30, .52, -.30, y + .16, 1.34, .035); caja('aluminio', .62, .26, .80, .38, y + .14, .88, .02); cil('lona', .12, .12, 1.3, 0, y + .13, .12, 'x', 16)
      if (fino) { caja('caja', .78, .03, .56, -.30, y + .315, 1.34, .012); for (const x of [-.52, -.08]) caja('acero', .05, .08, .012, x, y + .24, 1.606); for (const z of [.56, 1.2]) caja('negro', .64, .264, .035, .38, y + .141, z); for (const x of [-.42, .42]) cil('negro', .124, .124, .035, x, y + .13, .12, 'x', 16)
        for (const x of [-.56, -.36]) { caja('rojo', .17, .34, .30, x, y + .17, .66, .035); cil('plastico', .03, .03, .05, x, y + .355, .58) } }
      return t.r
    },
    faros: fino => { const t = taller(); t.caja('plastico', 1.2, .03, .04, 0, 2.06, -.50); for (let i = 0; i < 4; i++) { const x = -.45 + i * .30; t.cil('plastico', .098, .075, .09, x, 2.15, -.49, 'z', fino ? 24 : 12); t.cil('cromo', .088, .088, .092, x, 2.15, -.494, 'z', fino ? 24 : 12); t.cil('faro', .078, .078, .096, x, 2.15, -.497, 'z', fino ? 24 : 12) } return t.r },
    defensa: fino => { const t = taller(), n = fino ? 10 : 6; t.tubo('oscuro', .032, [[-.52, .72, -2.2], [-.50, 1.12, -2.21], [-.42, 1.2, -2.2], [.42, 1.2, -2.2], [.50, 1.12, -2.21], [.52, .72, -2.2]], n); t.tubo('oscuro', .024, [[-.5, .95, -2.21], [.5, .95, -2.21]], n); t.cil('acero', .055, .055, .34, 0, .80, -2.14, 'x', 14); t.caja('oscuro', .46, .15, .14, 0, .80, -2.12, .02); return t.r },
    barras: fino => { const t = taller(), n = fino ? 10 : 6; t.par(l => { t.tubo('oscuro', .034, [[l * .90, .56, -.66], [l * .99, .50, -.58], [l * .99, .50, .50], [l * .90, .56, .58]], n) }); for (const x of [-.74, -.50]) t.tubo('oscuro', .015, [[x, 1.3, 1.95], [x, 1.9, 1.96], [x, 2.09, 1.85]], n); for (const y of [1.4, 1.6, 1.8]) t.tubo('oscuro', .013, [[-.74, y, 1.955], [-.50, y, 1.955]], n); return t.r },
    escape: fino => { const t = taller(), n = fino ? 12 : 6; t.tubo('plastico', .042, [[.89, 1.12, -1.02], [.90, 1.25, -.80], [.875, 1.55, -.66], [.865, 1.98, -.54], [.865, 2.10, -.54]], n); t.caja('plastico', .11, .15, .14, .865, 2.14, -.56, .03); return t.r },
  }
  for (const l of [0, 1]) { P.set(`${tipo}_BASE_L${l}`, base(!l)); for (const a in acc) P.set(`${tipo}_ACC_${a}_L${l}`, acc[a](!l)) }
}
