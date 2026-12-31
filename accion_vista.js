// Dibuja la acción: armas en la mano, fogonazos, chispas, luces de policía, señales de misión, cajas, bidones y botín. Las cuentas están en accion.js y misiones.js.
import { AdditiveBlending, BoxGeometry, BufferAttribute, CanvasTexture, Color, ConeGeometry, CylinderGeometry, DoubleSide, DynamicDrawUsage, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, OctahedronGeometry, PointLight, Quaternion, TorusGeometry, Vector3 } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
const pinta = (g, c) => { const k = new Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) k.toArray(a, i * 3); g.setAttribute('color', new BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g.index ? g.toNonIndexed() : g }
const caja = (w, h, d, x, y, z, c) => pinta(new BoxGeometry(w, h, d).translate(x, y, z), c), tubo = (r0, r1, l, x, y, z, c) => pinta(new CylinderGeometry(r0, r1, l, 14).rotateX(Math.PI / 2).translate(x, y, z), c)
// Las armas apuntan a -z y se agarran por el origen
const ARMAS = {
  bate: () => mergeGeometries([tubo(.016, .016, .22, 0, 0, .02, 0x20232a), tubo(.034, .017, .5, 0, 0, -.33, 0xb98a55), tubo(.034, .034, .1, 0, 0, -.62, 0xb98a55), tubo(.024, .024, .02, 0, 0, .135, 0x20232a)]),
  pistola: () => mergeGeometries([caja(.026, .032, .18, 0, .052, -.075, 0x1c1e21), caja(.022, .02, .16, 0, .03, -.07, 0x2b2e33), caja(.024, .1, .042, 0, -.01, -.002, 0x17181a), caja(.006, .008, .012, 0, .073, -.158, 0x888888), caja(.008, .03, .034, 0, .008, -.045, 0x1c1e21)]),
  escopeta: () => mergeGeometries([tubo(.013, .013, .62, 0, .06, -.42, 0x202226), tubo(.013, .013, .54, 0, .033, -.38, 0x202226), caja(.034, .06, .2, 0, .045, -.02, 0x2a2d31), caja(.04, .04, .17, 0, .032, -.33, 0x6a4526), caja(.034, .07, .26, 0, .012, .2, 0x6a4526), caja(.026, .08, .04, 0, -.02, .06, 0x6a4526)]),
}
const LLEVA = { Disparar: 1, Apuntar: 1, ApuntarAndar: 1 }
export function crearVistaAccion(escena) {
  const g = new Group(), mate = new MeshStandardMaterial({ vertexColors: true, roughness: .42, metalness: .35 }), m = new Matrix4(), m2 = new Matrix4(), v = new Vector3(), q = new Quaternion(), e1 = new Vector3(1, 1, 1); escena.add(g)
  const tandas = {}, inst = (n, geo, mat, max) => { const i = new InstancedMesh(geo, mat, max); i.instanceMatrix.setUsage(DynamicDrawUsage); i.frustumCulled = false; i.castShadow = mat !== brillo && !mat.transparent; i.count = 0; g.add(i); return tandas[n] = i }
  const brillo = new MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: AdditiveBlending, depthWrite: false })
  for (const n in ARMAS) inst(n, ARMAS[n](), mate, 24)
  const barra = inst('barra', mergeGeometries([caja(.95, .07, .2, 0, 1.44, .15, 0x15181c)]), mate, 8), azul = inst('azul', new BoxGeometry(.4, .09, .19), new MeshBasicMaterial({ color: 0x2a66ff }), 16)
  const bidon = inst('bidon', mergeGeometries([pinta(new CylinderGeometry(.3, .3, .88, 20).translate(0, .44, 0), 0xb4552d), pinta(new TorusGeometry(.302, .014, 6, 22).rotateX(Math.PI / 2).translate(0, .3, 0), 0x7d3518), pinta(new TorusGeometry(.302, .014, 6, 22).rotateX(Math.PI / 2).translate(0, .6, 0), 0x7d3518)]), mate, 8)
  const caj = inst('caja', mergeGeometries([caja(.7, .5, .7, 0, .25, 0, 0xa8773f), caja(.72, .06, .72, 0, .06, 0, 0x7a5328), caja(.72, .06, .72, 0, .44, 0, 0x7a5328), caja(.08, .5, .72, .2, .25, 0, 0x8a6132), caja(.08, .5, .72, -.2, .25, 0, 0x8a6132)]), mate, 4), billete = inst('billete', caja(.16, .05, .09, 0, 0, 0, 0x5f9a5a), mate, 24)
  // Columna de luz de las señales: se apaga hacia arriba
  const lienzo = document.createElement('canvas'); lienzo.width = 4; lienzo.height = 64; { const c = lienzo.getContext('2d'), d = c.createLinearGradient(0, 0, 0, 64); d.addColorStop(0, '#000'); d.addColorStop(1, '#fff'); c.fillStyle = d; c.fillRect(0, 0, 4, 64) }
  const luz = c => { const o = new InstancedMesh(new CylinderGeometry(1, 1, 1, 28, 1, true).translate(0, .5, 0), new MeshBasicMaterial({ map: new CanvasTexture(lienzo), color: c, transparent: true, opacity: .26, blending: AdditiveBlending, depthWrite: false, side: DoubleSide }), 20); o.frustumCulled = false; o.count = 0; g.add(o); return o }, amarilla = luz(0xffb52e), celeste = luz(0x39b6ff)
  const gema = inst('gema', new OctahedronGeometry(.34).scale(.8, 1.3, .8), new MeshStandardMaterial({ color: 0xffb52e, emissive: 0xff8a00, emissiveIntensity: .55, roughness: .25 }), 20)
  const rayos = Array.from({ length: 10 }, () => { const o = new Mesh(new CylinderGeometry(.012, .012, 1, 5).rotateX(Math.PI / 2).translate(0, 0, -.5), brillo.clone()); o.visible = false; g.add(o); return { o, t: 0 } }), chispas = Array.from({ length: 40 }, () => { const o = new Mesh(new ConeGeometry(.02, .1, 4), new MeshBasicMaterial({ color: 0xffd9a0 })); o.visible = false; g.add(o); return { o, t: 0, v: new Vector3() } })
  const fogonazo = new PointLight(0xffc37a, 0, 9, 2); g.add(fogonazo); let sig = 0, chi = 0
  const pon = (i, k, x, y, z, a = 0, s = 1, sy = s) => { q.setFromAxisAngle(v.set(0, 1, 0), a); m.compose(v.set(x, y, z), q, e1.set(s, sy, s)); i.setMatrixAt(k, m); e1.set(1, 1, 1) }
  return {
    // Trazo de bala y chispas. h = altura de la calle en ese punto
    efecto(e, h, base) {
      if (e.tipo === 'tiro') { const r = rayos[sig++ % rayos.length]; r.t = .07; r.o.visible = true; r.o.position.set(e.x + Math.sin(e.ang) * .75, h + 1.38, base - e.y - Math.cos(e.ang) * .75); r.o.rotation.y = -e.ang; r.o.scale.set(1, 1, Math.max(.5, e.largo - .7)); fogonazo.position.copy(r.o.position); fogonazo.intensity = 60 }
      if (e.tipo !== 'sonido') { const n = e.tipo === 'chispa' ? 10 : 6, x = e.tipo === 'tiro' ? e.x + Math.sin(e.ang) * e.largo : e.x, y = e.tipo === 'tiro' ? e.y + Math.cos(e.ang) * e.largo : e.y; for (let k = 0; k < n; k++) { const c = chispas[chi++ % chispas.length]; c.t = .25 + Math.random() * .25; c.o.visible = true; c.o.material.color.setHex(e.tipo === 'golpe' ? 0xfff3d8 : 0xffc070); c.o.position.set(x, h + (e.z ?? 1.2), base - y); c.v.set((Math.random() - .5) * 5, Math.random() * 3.4, (Math.random() - .5) * 5) } }
    },
    // d: { armados: [{ p, arma, sitio }], hueso(p, sitio, nombre, matriz), patrullas, alto(x, y), base, marcas, punto, puntos, dianas, coger, botin, t }
    mover(d, dt) {
      const n = {}, sube = k => { const i = n[k] ?? 0; n[k] = i + 1; return i }, B = d.base
      for (const { p, arma, sitio } of d.armados) { const i = tandas[arma]; if (!i || (n[arma] ?? 0) >= 24 || !d.hueso(p, sitio, 'manoD', m)) continue; // la mano en reposo cuelga: el arma sale del puño hacia delante
        m2.makeRotationX(LLEVA[p.clip] ? -Math.PI / 2 : arma === 'bate' ? -.35 : -Math.PI / 2 + .5); m2.setPosition(.264, .765, .0); i.setMatrixAt(sube(arma), m.multiply(m2)) }
      for (const c of d.patrullas) { if (n.barra >= 8) break; const h = d.alto(c.x, c.y); pon(barra, sube('barra'), c.x, h, B - c.y, -c.ang); const on = !c.vacio || Math.sin(d.t * 6) > -.6; for (const l of [-1, 1]) if (on && Math.sin(d.t * 17 + (l > 0 ? 3.14 : 0)) > 0) { const s = Math.sin(c.ang), k = Math.cos(c.ang); pon(azul, sube('azul'), c.x + k * l * .25 - s * .15, h + 1.5, B - (c.y - s * l * .25 - k * .15), -c.ang) } }
      let a = 0, b = 0; const señal = (o, k, x, y, r, alto) => pon(o, k, x, d.alto(x, y) + .05, B - y, d.t, r, alto)
      const pisa = (x, y) => Math.hypot(x - d.foco.x, y - d.foco.s) < 4.5 // dentro de la señal no se pinta: taparía la vista
      for (const s of d.marcas) if (a < 20) { if (!pisa(s.x, s.y)) señal(amarilla, a++, s.x, s.y, 1.5, 3.4); if (!s.hecha) pon(gema, sube('gema'), s.x, d.alto(s.x, s.y) + 2.5 + Math.sin(d.t * 2 + s.x) * .12, B - s.y, d.t * 1.4) }
      if (d.punto && !d.dianas && !pisa(...d.punto)) señal(celeste, b++, d.punto[0], d.punto[1], d.pie ? 1.6 : 4.2, d.pie ? 5 : 9); for (const p of d.puntos ?? []) if (p) señal(celeste, b++, p[0], p[1], 2, 4)
      if (d.coger && d.punto) pon(caj, sube('caja'), d.punto[0], d.alto(...d.punto) + .1, B - d.punto[1], d.t)
      for (const t of d.dianas ?? []) { if (!t.viva) { t.cae = Math.min(1.5, t.cae + dt * 5); if (t.cae >= 1.5 && (t.ido = (t.ido ?? 0) + dt) > 4) continue } q.setFromAxisAngle(v.set(1, 0, 0), t.viva ? 0 : t.cae); m.compose(v.set(t.p[0], d.alto(...t.p) + (t.viva ? 0 : .22), B - t.p[1]), q, e1.set(1, 1, 1)); bidon.setMatrixAt(sube('bidon'), m) }
      for (const o of d.botin) if ((n.billete ?? 0) < 24) pon(billete, sube('billete'), o.x, d.alto(o.x, o.y) + .35 + Math.sin(d.t * 3 + o.x) * .06, B - o.y, d.t * 2, 1.6)
      for (const k in tandas) { tandas[k].count = n[k] ?? 0; if (n[k]) tandas[k].instanceMatrix.needsUpdate = true } amarilla.count = a; celeste.count = b; amarilla.instanceMatrix.needsUpdate = celeste.instanceMatrix.needsUpdate = true
      fogonazo.intensity = Math.max(0, fogonazo.intensity - dt * 700)
      for (const r of rayos) if (r.o.visible && (r.t -= dt) < 0) r.o.visible = false
      for (const c of chispas) if (c.o.visible) { if ((c.t -= dt) < 0) { c.o.visible = false; continue } c.v.y -= 9 * dt; c.o.position.addScaledVector(c.v, dt); c.o.rotation.x += dt * 9 }
    },
  }
}
