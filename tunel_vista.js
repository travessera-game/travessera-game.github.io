// Dibujo del túnel: calzada, muros, techo, luces y pretiles. El hueco de las rampas en el suelo del barrio lo abre FOSO en los materiales de calle.
import { BufferAttribute, BufferGeometry, Color, DoubleSide, Group, Mesh, MeshStandardMaterial, Vector3 } from 'three'
import { RELIEVES } from './rocas_material.js'
import { calles } from './ciudad_calles.js'
export function dibujarTunel({ hw, tubos }) {
  const grupo = new Group(), mats = {
    muro: new MeshStandardMaterial({ color: 0x9a968e, roughness: .9, side: DoubleSide }), techo: new MeshStandardMaterial({ color: 0x4c4a47, roughness: .95, side: DoubleSide }), panel: new MeshStandardMaterial({ color: 0xc9c7bf, roughness: .45, side: DoubleSide }),
    luz: new MeshStandardMaterial({ color: 0xffffff, emissive: new Color(1, .86, .62), emissiveIntensity: 3.2, side: DoubleSide }), sena: new MeshStandardMaterial({ color: 0xe8a11c, roughness: .6, side: DoubleSide }),
  }
  for (const m of [mats.muro, mats.techo]) m.onBeforeCompile = s => { // hormigón con juntas, chorretones y hollín
    s.uniforms.uRel = { value: RELIEVES.fractura }
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aSitio; varying vec2 vSitioT;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSitioT = aSitio;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vSitioT; uniform sampler2D uRel;').replace('#include <color_fragment>', `#include <color_fragment>
      float r1 = texture2D(uRel, vSitioT * vec2(.21, .33)).b, r2 = texture2D(uRel, vec2(vSitioT.x * .9, vSitioT.y * .07)).b, ju = min(abs(fract(vSitioT.x / 3.) - .5) * 3., abs(fract(vSitioT.y / 1.5) - .5) * 1.5), wj = fwidth(vSitioT.x);
      diffuseColor.rgb *= (.66 + .5 * r1) * (1. - .35 * smoothstep(.55, .75, r2)); diffuseColor.rgb *= 1. - .4 * (1. - smoothstep(.012, .02 + wj, ju)) * (1. - smoothstep(.1, .5, wj));`)
  }
  const G = {}, quad = (m, P, u) => { const g = G[m] ??= { pos: [], sit: [], idx: [] }, b = g.pos.length / 3; P.forEach((q, i) => { g.pos.push(q[0], q[2], -q[1]); g.sit.push(...(u?.[i] ?? [0, 0])) }); g.idx.push(b, b + 1, b + 2, b, b + 2, b + 3) }
  for (const p of tubos) {
    const n = p.map((_, i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l] })
    const P = (i, s, h) => [p[i][0] + n[i][0] * s, p[i][1] + n[i][1] * s, h]
    for (let i = 0; i < p.length - 1; i++) {
      const [, , f0, t0, c0, k0] = p[i], [, , f1, t1, c1, k1] = p[i + 1], u = i * 3, tapa = k0 && k1, h0 = c0 - f0, h1 = c1 - f1
      quad('suelo', [P(i, -hw, f0 + .07), P(i, hw, f0 + .07), P(i + 1, hw, f1 + .07), P(i + 1, -hw, f1 + .07)])
      for (const s of [-1, 1]) for (const [a, b, m] of [[-hw, -hw + .14, 'raya'], [-.07, .07, 'raya']]) { if (b === .07 && (i % 3 || s > 0)) continue; const x = s > 0 ? [-b - .3, -a - .3] : [a + .3, b + .3], q = b === .07 ? [a, b] : x; quad(m, [P(i, q[0], f0 + .085), P(i, q[1], f0 + .085), P(i + 1, q[1], f1 + .085), P(i + 1, q[0], f1 + .085)]) }
      if (tapa) {
        for (const s of [-1, 1]) {
          quad('panel', [P(i, s * hw, f0), P(i + 1, s * hw, f1), P(i + 1, s * hw, f1 + 2.6), P(i, s * hw, f0 + 2.6)]); quad('muro', [P(i, s * hw, f0 + 2.6), P(i + 1, s * hw, f1 + 2.6), P(i + 1, s * hw, t1), P(i, s * hw, t0)], [[u, 0], [u + 3, 0], [u + 3, t1 - f1 - 2.6], [u, t0 - f0 - 2.6]])
          quad('sena', [P(i, s * (hw - .02), f0 + 2.55), P(i + 1, s * (hw - .02), f1 + 2.55), P(i + 1, s * (hw - .02), f1 + 2.7), P(i, s * (hw - .02), f0 + 2.7)])
          quad('luz', [P(i, s * 2.1 - .16, t0 - .1), P(i, s * 2.1 + .16, t0 - .1), P(i + 1, s * 2.1 + .16, t1 - .1), P(i + 1, s * 2.1 - .16, t1 - .1)].map((q, k) => i % 2 ? q : q))
        }
        quad('techo', [P(i, -hw, t0), P(i, hw, t0), P(i + 1, hw, t1), P(i + 1, -hw, t1)], [[u, 0], [u, 2 * hw], [u + 3, 2 * hw], [u + 3, 0]])
      } else if (h0 > .12 || h1 > .12) for (const s of [-1, 1]) { // muro de la rampa y pretil
        const e = h => h > .35 ? .95 : 0, a = c0 + e(h0), b = c1 + e(h1), g = s * (hw + .3)
        quad('muro', [P(i, s * hw, f0 - .2), P(i + 1, s * hw, f1 - .2), P(i + 1, s * hw, b), P(i, s * hw, a)], [[u, f0], [u + 3, f1], [u + 3, b], [u, a]])
        quad('muro', [P(i, g, c0 - .4), P(i + 1, g, c1 - .4), P(i + 1, g, b), P(i, g, a)], [[u, c0], [u + 3, c1], [u + 3, b], [u, a]]); quad('muro', [P(i, s * hw, a), P(i + 1, s * hw, b), P(i + 1, g, b), P(i, g, a)], [[u, 0], [u + 3, 0], [u + 3, .3], [u, .3]])
      }
      if (k0 !== k1) { const j = k0 ? i : i + 1, q = p[j]; quad('muro', [P(j, -hw - .3, q[3]), P(j, hw + .3, q[3]), P(j, hw + .3, q[4] + .95), P(j, -hw - .3, q[4] + .95)], [[0, 0], [2 * hw, 0], [2 * hw, 2], [0, 2]]); quad('sena', [P(j, -hw, q[3] + .02), P(j, hw, q[3] + .02), P(j, hw, q[3] + .3), P(j, -hw, q[3] + .3)].map(v => [v[0] + (k0 ? 1 : -1) * n[j][1] * -.03, v[1] + (k0 ? 1 : -1) * n[j][0] * .03, v[2]])) }
    }
  }
  for (const [k, { pos, sit, idx }] of Object.entries(G)) {
    const g = new BufferGeometry().setIndex(idx).setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)).setAttribute('aSitio', new BufferAttribute(new Float32Array(sit), 2)); g.computeVertexNormals()
    const o = new Mesh(g, k === 'suelo' ? calles.tunel : k === 'raya' ? calles.rayaTunel : mats[k]); o.receiveShadow = true; o.castShadow = k === 'techo' || k === 'muro'; grupo.add(o)
  }
  return grupo
}
// Tramos de rampa abiertos, para no dibujar calle encima: [ax, ay, bx, by] por tramo largo
export function fosos({ tubos }) {
  const S = []
  for (const p of tubos) { const ab = p.map((q, i) => !q[5] && q[4] - q[2] > .1 ? i : -1).filter(i => i >= 0); let ini = null
    for (let k = 0; k < ab.length; k++) { ini ??= ab[k]; const corta = ab[k + 1] !== ab[k] + 1, lejos = ab[k] - ini >= 5; if (corta || lejos) { const j = corta ? Math.min(p.length - 1, ab[k] + (p[ab[k] + 1]?.[5] ? 1 : 0)) : ab[k], i = p[ini - 1]?.[5] ? ini - 1 : ini; if (j > i) S.push([p[i][0], p[i][1], p[j][0], p[j][1]]); ini = corta ? null : ab[k] } } }
  return S
}
