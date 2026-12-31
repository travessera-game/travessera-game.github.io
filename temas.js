// Ambientes del menú: tiempo (lluvia, tormenta, niebla) y fiestas (Festa Major, Navidad). Funcionan en los cuatro mapas.
import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, ConeGeometry, CylinderGeometry, DoubleSide, DynamicDrawUsage, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, OctahedronGeometry, Points, PointsMaterial, Quaternion, ShaderMaterial, Vector3 } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { MOJADO, NOCHE, RELOJ } from './hora.js'
import { centro, rumbo } from './trazado.js'

export const TEMAS = ['Normal', 'Lluvia', 'Tormenta', 'Niebla', 'Festa Major', 'Navidad']
const gris = (c, a, k) => new Color(c).lerp(new Color(a), k).getHex(), hondo = (c, k) => new Color(c).multiplyScalar(k).getHex()
// El mismo mapa con otro aire. n: 1 de noche, 0 de día
export function airear(m, tema, n = 0) {
  const { sol, bruma, colores, grado, terreno } = m, luz = 1 - .8 * n, tono = hondo(tema === 'Tormenta' ? 0x5c6773 : 0x98a3ad, luz)
  if (tema === 'Lluvia' || tema === 'Tormenta') {
    const f = tema === 'Tormenta' ? .6 : 1
    return { ...m, nubes: 1, terreno: { ...terreno, mojado: 1 }, bruma: { ...bruma, color: gris(bruma.color, tono, .85), densa: bruma.densa * 2 + .0012, alto: Math.max(bruma.alto, 12) }, colores: { ...colores, cielo: gris(colores.cielo, hondo(0x687684, luz * f), .88) }, grado: [grado[0] * .84, grado[1] * 1.03, grado[2] + .06, 0xd3dcec], sol: { ...sol, fuerza: sol.fuerza * .22 * f, color: gris(sol.color, 0xcfdcea, .8), cielo: gris(sol.cielo, 0xaebccc, .7), ambiente: sol.ambiente * (n ? 1 : 1.12 * f) } }
  }
  if (tema === 'Niebla') return { ...m, nubes: 1, bruma: { ...bruma, color: gris(bruma.color, hondo(0xc3c9cc, luz), .9), densa: .009, alto: 30, cerca: 6, lejos: 150 }, colores: { ...colores, cielo: gris(colores.cielo, hondo(0xb4bcc2, luz), .9) }, grado: [grado[0] * .8, grado[1] * .97, grado[2], grado[3]], sol: { ...sol, fuerza: sol.fuerza * .3, ambiente: sol.ambiente * 1.1 } }
  if (tema === 'Navidad') return { ...m, bruma: { ...bruma, color: gris(bruma.color, hondo(0xc8d6ea, luz), .4) }, grado: [grado[0], grado[1], grado[2], 0xd2def4], sol: { ...sol, fuerza: sol.fuerza * .8, color: gris(sol.color, 0xffe2c4, .5) } }
  return m
}

const FIESTA = [0xe5322d, 0xffc22e, 0x1f9e62, 0x2f7de0, 0xf26fa8, 0xf4f1e6, 0xff7a1f, 0x7a4fc4], GRANDES = /Verdi|Joan Blanques|Llibertat|Fraternitat|Perla|Progr|Provid|Puigmart|Ciudad Real|Jes|Camprodon|Rovira/ // calles que se engalanan
const pinta = (g, c) => { const k = new Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) k.toArray(a, i * 3); g.setAttribute('color', new BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g.index ? g.toNonIndexed() : g }
const malla = tri => { const p = [], c = [], k = new Color(); for (const [v, col] of tri) { k.set(col); for (const q of v) { p.push(...q); c.push(k.r, k.g, k.b) } } const g = new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(p), 3)).setAttribute('color', new BufferAttribute(new Float32Array(c), 3)); g.computeVertexNormals(); return g }
const cuadro = (a, b, c, d, col) => [[[a, b, c], col], [[a, c, d], col]]
const cuelga = x => -.55 * (1 - 4 * x * x) // la cuerda, de lado a lado: x de -.5 a .5
// Todo en una calle de 8 m de ancho; al colocarlo se estira hasta las fachadas
function banderines() { const t = []; for (let i = 0; i < 17; i++) { const x = (i + .5) / 17 - .5, l = .022, y = cuelga(x); t.push([[[x - l, y, 0], [x + l, y, 0], [x, y - .34, .02]], FIESTA[i % 8]]) } for (let i = 0; i < 24; i++) { const a = i / 24 - .5, b = (i + 1) / 24 - .5; t.push(...cuadro([a, cuelga(a) + .012, 0], [b, cuelga(b) + .012, 0], [b, cuelga(b) - .012, 0], [a, cuelga(a) - .012, 0], 0x30302e)) } return malla(t) }
function techo() { // tiras y flores de papel muy juntas, como en las calles engalanadas
  const t = []
  for (const [f, z] of [[0, -2.2], [1, -.8], [2, .6], [3, 2]]) for (let i = 0; i < 26; i++) {
    const x = (i + .5) / 26 - .5, y = cuelga(x) * .8, c = FIESTA[(i + f * 3) % 8], largo = .35 + .55 * Math.abs(Math.sin(i * 2.4 + f * 1.7)), w = .009
    t.push(...cuadro([x - w, y, z], [x + w, y, z], [x + w, y - largo, z + .05], [x - w, y - largo, z + .05], c))
    if ((i + f) % 3 === 0) for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3, b = a + .8, r = .2, yy = y - largo - .08; t.push([[[x, yy, z], [x + Math.cos(a) * r / 8, yy + Math.sin(a) * r, z + .04], [x + Math.cos(b) * r / 8, yy + Math.sin(b) * r, z + .04]], FIESTA[(i + f + 2) % 8]]) }
  }
  return malla(t)
}
const punto = (x, y, z, r, c) => pinta(new OctahedronGeometry(r * .62, 1).scale(.125, 1, 1).translate(x, y, z), c)
const bombillas = () => mergeGeometries(Array.from({ length: 13 }, (_, i) => { const x = (i + .5) / 13 - .5; return punto(x, cuelga(x) - .07, 0, .055, 0xffd58a) }))
function arcoLuz() { // Navidad: dos guirnaldas, estrella en el centro y copos a los lados
  const l = [], p = (x, y, r, c) => l.push(punto(x / 8, y, 0, r, c)), CAL = 0xffb84f, AZ = 0x3f8cff, RO = 0xff2f20
  for (let i = 0; i < 46; i++) { const x = i / 45 * 8 - 4; p(x, .55 * Math.cos(x * 2.36) * .5 - .1, .035, i % 9 === 4 ? RO : CAL); p(x, -.55 * Math.cos(x * 2.36) * .5 - .1, .03, AZ) }
  for (let k = 0; k < 10; k++) for (let j = 0; j < 6; j++) { const a = k * Math.PI / 5 + Math.PI / 2, b = a + Math.PI / 5, ra = k % 2 ? .42 : 1.05, rb = k % 2 ? 1.05 : .42, u = j / 6; p((Math.cos(a) * ra * (1 - u) + Math.cos(b) * rb * u), -.75 + Math.sin(a) * ra * (1 - u) + Math.sin(b) * rb * u, .045, CAL) }
  for (const c of [-2.6, 2.6]) for (let k = 0; k < 6; k++) for (let j = 1; j < 6; j++) { const a = k * Math.PI / 3 + Math.PI / 6, r = j * .13; p(c + Math.cos(a) * r, -.55 + Math.sin(a) * r, .035, AZ); if (j === 4) for (const s of [-.5, .5]) p(c + Math.cos(a + s) * r, -.55 + Math.sin(a + s) * r, .03, AZ) }
  return mergeGeometries(l)
}
const postes = () => mergeGeometries([-.5, .5].map(x => pinta(new CylinderGeometry(.09, .11, 6.2, 10).scale(.125, 1, 1).translate(x, -3.1, 0), 0x6d4a2c)))
const paraguas = () => { const t = [], N = 8, R = .56; for (let i = 0; i < N; i++) { const a = i / N * 6.2832, b = (i + 1) / N * 6.2832, P = (q, r, y) => [Math.cos(q) * r, y, Math.sin(q) * r]; t.push([[P(0, 0, .26), P(b, R * .55, .2), P(a, R * .55, .2)], 0xffffff], ...cuadro(P(a, R * .55, .2), P(b, R * .55, .2), P(b, R, .02), P(a, R, .02), 0xffffff)) } const g = malla(t); return mergeGeometries([g, pinta(new CylinderGeometry(.009, .009, .98, 6).translate(0, -.22, 0), 0x1a1a1a)].map(q => { q.computeVertexNormals(); return q })) }

export function crearTemas(escena, luces) {
  const g = new Group(), MAX = 240, m = new Matrix4(), q = new Quaternion(), v = new Vector3(), e = new Vector3(), Y = new Vector3(0, 1, 0), tinte = new Color(); g.visible = false; escena.add(g)
  let tema = 'Normal', hechos = new Map(), ultimo = null, plano = null, carrera = null, sitios = [], ultX = 1e9, ultS = 0, rayo = 5, fogonazo = 0, eco = -1, cohete = 2, faltan = 0
  // Con viento: lo que cuelga se mece
  const conViento = mat => { mat.onBeforeCompile = s => { s.uniforms.uT = RELOJ; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat fz = instanceMatrix[3].x * .7 + instanceMatrix[3].z; transformed.z += -min(0., position.y) * .28 * sin(uT * 1.7 + fz + position.x * 5.);') }; return mat }
  const papel = conViento(new MeshStandardMaterial({ vertexColors: true, side: DoubleSide, roughness: .9 })), luz = conViento(new MeshBasicMaterial({ vertexColors: true }))
  const tanda = (geo, mat, n = MAX) => { const i = new InstancedMesh(geo, mat, n); i.instanceMatrix.setUsage(DynamicDrawUsage); i.frustumCulled = false; i.count = 0; g.add(i); return i }
  let piezas = null // se crean la primera vez que hay fiesta
  const montar = () => piezas ??= { banderin: tanda(banderines(), papel), techo: tanda(techo(), papel), bombilla: tanda(bombillas(), luz), arco: tanda(arcoLuz(), luz), poste: tanda(postes(), new MeshStandardMaterial({ vertexColors: true, roughness: .9 }), 40) }
  // Lluvia: una caja de gotas que acompaña a la cámara
  const N = 6500, CAJA = [34, 20, 34], pos = new Float32Array(N * 12), lado = new Float32Array(N * 8), idx = []
  for (let i = 0; i < N; i++) { const b = CAJA.map(l => Math.random() * l); for (let k = 0; k < 4; k++) { pos.set(b, i * 12 + k * 3); lado.set([k % 2 ? 1 : -1, k > 1 ? 1 : 0], i * 8 + k * 2) } idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2) }
  const uL = { uT: RELOJ, uOjo: { value: new Vector3() }, uColor: { value: new Color() }, uCaja: { value: new Vector3(...CAJA) }, uAire: { value: new Vector3(1.6, -11, .8) } }
  const gotas = new Mesh(new BufferGeometry().setIndex(idx).setAttribute('position', new BufferAttribute(pos, 3)).setAttribute('lado', new BufferAttribute(lado, 2)), new ShaderMaterial({ uniforms: uL, transparent: true, depthWrite: false, side: DoubleSide,
    vertexShader: /* glsl */`uniform float uT; uniform vec3 uOjo, uCaja, uAire; attribute vec2 lado; varying float vA; varying vec2 vL;
      void main() { vec3 p = mod(position + uAire * uT - uOjo, uCaja) - uCaja * .5; float d = length(p); vec3 r = normalize(uAire), w = normalize(cross(r, p)); p += r * (lado.y - .5) * .62 + w * lado.x * (.0035 + d * .0007); vA = smoothstep(.8, 2.5, d) * (1. - smoothstep(10., 17., d)); vL = lado; gl_Position = projectionMatrix * viewMatrix * vec4(uOjo + p, 1.); }`,
    fragmentShader: 'uniform vec3 uColor; varying float vA; varying vec2 vL; void main() { gl_FragColor = vec4(uColor, vA * .25 * (1. - vL.x * vL.x) * smoothstep(0., .5, vL.y)); }' })); gotas.frustumCulled = false; gotas.visible = false; escena.add(gotas)
  const para = new InstancedMesh(paraguas(), new MeshStandardMaterial({ vertexColors: true, side: DoubleSide, roughness: .55 }), 60); para.frustumCulled = false; para.castShadow = true; para.count = 0; escena.add(para)
  // Fuegos artificiales de la Festa Major, de noche
  const FU = 5, CH = 110, fuegos = Array.from({ length: FU }, () => { const o = new Points(new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(CH * 3), 3)), new PointsMaterial({ size: .9, transparent: true, blending: AdditiveBlending, depthWrite: false, fog: false })); o.frustumCulled = o.visible = false; o.dir = Array.from({ length: CH }, () => new Vector3().randomDirection().multiplyScalar(17 + Math.random() * 6)); o.t = 9; escena.add(o); return o })
  const agua = () => tema === 'Lluvia' || tema === 'Tormenta', fiesta = () => tema === 'Festa Major' || tema === 'Navidad'

  function preparar() { // dónde va cada adorno; el ancho se mide después, cuando la calle ya está cargada
    sitios = []; ultX = 1e9; if (!fiesta()) return; montar(); for (const k in piezas) piezas[k].count = 0
    if (!plano) return
    for (const via of plano.red) {
      const gala = tema === 'Festa Major' && GRANDES.test(via.n ?? ''), paso = gala ? 6.5 : tema === 'Navidad' ? 24 : 26; if (via.ancho[0] + via.ancho[1] > (tema === 'Navidad' ? 18 : 11)) continue
      let resto = paso / 2; for (let i = 1; i < via.p.length; i++) { const [ax, ay] = via.p[i - 1], [bx, by] = via.p[i], l = Math.hypot(bx - ax, by - ay), a = Math.atan2(bx - ax, by - ay); for (; resto < l; resto += paso) sitios.push({ x: ax + (bx - ax) * resto / l, y: ay + (by - ay) * resto / l, a, gala, n: sitios.length }); resto -= l }
    }
  }
  const pon = (i, w) => { i.setMatrixAt(i.count++, w); i.instanceMatrix.needsUpdate = true }
  function colgar(x, s) {
    faltan = 0
    for (const k in piezas) piezas[k].count = 0
    const P = piezas, une = (a, alto, X, Y_, Z, ancho) => { q.setFromAxisAngle(Y, -a); m.compose(v.set(X, Y_ + alto, Z), q, e.set(ancho, tema === 'Navidad' ? Math.min(1.5, ancho / 8) : 1, 1)) }
    if (plano) {
      const cerca = sitios.filter(p => !(p.veces > 11) && Math.abs(p.x - x) < 170 && Math.abs(p.y - s) < 170).sort((a, b) => Math.hypot(a.x - x, a.y - s) - Math.hypot(b.x - x, b.y - s)).slice(0, MAX)
      for (const p of cerca) {
        if (!p.w) { const dx = Math.cos(p.a), dy = -Math.sin(p.a), d = plano.rayo(p.x, p.y, dx, dy, 13), i = plano.rayo(p.x, p.y, -dx, -dy, 13); if (d > 12.9 || i > 12.9 || d + i < 3.5) { if ((p.veces = (p.veces ?? 0) + 1) < 12) faltan = 1.2; continue } p.w = d + i; p.x += dx * (d - i) / 2; p.y += dy * (d - i) / 2 }
        une(p.a, (p.gala ? 5.1 : tema === 'Navidad' ? 6.6 : 5.9) + (p.n % 3) * .3, p.x, plano.enMalla(p.x, p.y), -p.y, p.w)
        if (tema === 'Navidad') pon(P.arco, m); else { pon(p.gala ? P.techo : P.banderin, m); pon(P.bombilla, m) }
      }
    } else for (let k = Math.floor(s / 60) - 1; k < Math.floor(s / 60) + 7; k++) { const S = k * 60, X = centro(S); une(rumbo(S), 5.9, X, carrera.suelo.enMalla(0, S), -S, 15); pon(tema === 'Navidad' ? P.arco : P.banderin, m); if (tema !== 'Navidad') pon(P.bombilla, m); pon(P.poste, m) }
  }

  return {
    elegir(v) { tema = v; MOJADO.value = agua() ? 1 : 0; preparar() }, get llueve() { return agua() },
    aire(mapa) { const n = NOCHE.value > .9 ? 1 : 0; if (tema === 'Normal' || tema === 'Festa Major') return ultimo = mapa; const k = mapa.titulo + tema + n + NOCHE.value; if (!hechos.has(k)) hechos.set(k, airear(mapa, tema, n)); return ultimo = hechos.get(k) },
    cambiar(p, c) { plano = p; carrera = c; preparar() },
    // d: { base, gente, sitioDe, toca, noche }
    mover(camara, foco, dt, t, d) {
      RELOJ.value = t % 900; const nieva = carrera?.mapa.nieva
      gotas.visible = agua() && !foco.tunel && !nieva; uL.uOjo.value.copy(camara.position); uL.uAire.value.y = tema === 'Tormenta' ? -14 : -11; uL.uAire.value.x = tema === 'Tormenta' ? 5 : 1.6; uL.uColor.value.setScalar(d.noche ? .34 : .82)
      para.count = 0; if (gotas.visible) for (const p of d.gente) { if (para.count > 59 || p.ko || p.poli || Math.floor((p.escala ?? 1) * 9973) % 10 > 6 || Math.hypot(p.x - foco.x, p.y - foco.s) > 70 || (p.huye ?? 0) > 0) continue; const s = d.sitioDe(p), k = p.escala ?? 1; m.makeTranslation(s.x + Math.cos(s.ang) * .17, s.y + 1.86 * k, s.z - Math.sin(s.ang) * .17); para.setMatrixAt(para.count, m); para.setColorAt(para.count++, tinte.set([0x15171a, 0x23344f, 0x7a1f24, 0x2e5a45, 0x3a3a3e, 0xc79a2e][Math.floor((p.escala ?? 1) * 7919) % 6])) }
      if (para.count) { para.instanceMatrix.needsUpdate = true; if (para.instanceColor) para.instanceColor.needsUpdate = true }
      if (tema === 'Niebla') { escena.fog.near = 5; escena.fog.far = Math.min(escena.fog.far, 150) }
      if (tema === 'Tormenta') { // el trueno llega después del relámpago
        rayo -= dt; eco -= dt; if (rayo < 0) { rayo = 5 + Math.random() * 11; fogonazo = 1; eco = .5 + Math.random() * 2 } if (eco < 0 && eco > -1) { eco = -9; d.toca('trueno') }
        fogonazo = Math.max(0, fogonazo - dt * 2.6); if (ultimo) luces.ambiente.intensity = ultimo.sol.ambiente + (fogonazo > .55 || fogonazo > .2 && fogonazo < .38 ? 5.5 * fogonazo : 0)
      }
      g.visible = fiesta() && !foco.tunel; if (!g.visible) { for (const f of fuegos) f.visible = false; return }
      g.position.z = plano ? 0 : d.base; luz.color.setScalar(d.noche ? 1.9 : 1.15)
      if (Math.hypot(foco.x - ultX, foco.s - ultS) > 22 || faltan > 0 && (faltan -= dt) <= 0) /* la calle aún se está cargando: se vuelve a probar */ { ultX = foco.x; ultS = foco.s; colgar(foco.x, foco.s) }
      if (tema !== 'Festa Major' || !d.noche) return
      cohete -= dt; if (cohete < 0) { cohete = .8 + Math.random() * 2.4; const f = fuegos.find(f => f.t > 2.4); if (f) { const a = Math.atan2(foco.x - camara.position.x, camara.position.z - (d.base - foco.s)) + (Math.random() - .5) * 1.6, r = 90 + Math.random() * 60; f.t = 0; f.position.set(foco.x + Math.sin(a) * r, foco.y + 62 + Math.random() * 25, d.base - foco.s - Math.cos(a) * r); f.material.color.set(FIESTA[Math.floor(Math.random() * 8)]).multiplyScalar(3); d.toca('cohete') } }
      for (const f of fuegos) { f.t += dt; f.visible = f.t < 2.4; if (!f.visible) continue; const k = 1 - Math.exp(-f.t * 2.2), p = f.geometry.attributes.position; f.dir.forEach((w, i) => p.setXYZ(i, w.x * k, w.y * k - 2.6 * f.t * f.t, w.z * k)); p.needsUpdate = true; f.material.opacity = Math.max(0, 1 - f.t / 2.4) ** 1.4 }
    },
  }
}
