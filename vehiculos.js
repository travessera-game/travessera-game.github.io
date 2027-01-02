// Los coches modelados en Blender (scripts/coches.py). Cada uno son una malla de carrocería y accesorios y cuatro ruedas. El morro mira a -z.
import { mecer } from './dinamica.js'
import { BufferAttribute, BufferGeometry, CanvasTexture, CylinderGeometry, Group, Mesh, MeshBasicMaterial, PlaneGeometry, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { materiales as m, conCoches } from './materiales.js'
import { materialCoche, materialBandera } from './pintura.js'
import { crearFuego } from './fuego.js'
import { inicial, resolver, sanear } from './garaje.js'
import { piezasTodoterreno } from './todoterreno.js'

// Las mismas medidas que T en scripts/coches.py: radio y ancho de rueda, ejes (z), trocha y sitio del mástil [x, y, z]
const urbano = { radio: .32, ancho: .215, ejes: [-1.24, 1.22], trocha: .755, mastil: [.62, .85, 1.72] }
const MEDIDAS = { urbano, taxi: urbano, furgoneta: { radio: .34, ancho: .215, ejes: [-1.4, 1.36], trocha: .77, mastil: [.7, 1.75, 1.95] }, suv: { radio: .42, ancho: .285, ejes: [-1.35, 1.32], trocha: .83, mastil: [.7, 1.65, 1.95] },
  todoterreno: { radio: .44, ancho: .28, ejes: [-1.32, 1.24], trocha: .80, mastil: [.72, 2.0, 1.8] },
  jeep: { radio: .41, ancho: .27, ejes: [-1.24, 1.24], trocha: .76, mastil: [.6, .95, 1.6] }, buggy: { radio: .42, ancho: .31, ejes: [-1.3, 1.35], trocha: .84, mastil: [.4, .8, 1.7] } }
const BOCAS = { urbano: [[.5, .21, 2.02]], furgoneta: [[.5, .25, 2.27]], suv: [[.5, .47, 2.2]], todoterreno: [[.62, .42, 2.0]], jeep: [[.45, .5, 1.88]], buggy: [[-.3, .9, 2.3], [.3, .9, 2.3]] } // salida de cada escape
BOCAS.taxi = BOCAS.urbano
const RUEDAS = { Asfalto: 'calle', Tacos: 'tacos', 'Nieve con clavos': 'nieve' }, LLANTAS = { 'Cinco radios': 'radios', Multirradio: 'multi', Acero: 'acero' }
const CLASE = { CO_CHAPA: 1, CO_PINT1: 2, CO_PINT2: 3 }
const RIVALES = [['#e8b81c', '#20232a', 'Rayo'], ['#e9e7e0', '#b3262b', 'Franjas'], ['#5b3a9e', '#e9e7e0', 'Banda lateral'], ['#c8452b', '#f0ece0', 'Franjas'], ['#23467f', '#e8b81c', 'Cuadros']]

let carga
const partes = () => carga ??= new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(new URL('coches.glb', import.meta.url).href).then(({ scene }) => {
  const p = new Map(), v = new Vector3(); scene.updateMatrixWorld(true)
  for (const nodo of scene.children) {
    const pos = [], nor = [], col = [], mat = [], idx = [], rueda = /^(RUEDA|LLANTA)/.test(nodo.name)
    nodo.traverse(o => {
      if (!o.isMesh) return
      const { position: a, normal: n } = o.geometry.attributes, b = pos.length / 3, { color: c, roughness: r, metalness: t, emissive: e, name } = o.material
      for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i).applyMatrix4(o.matrixWorld); pos.push(v.x, v.y, v.z); v.fromBufferAttribute(n, i).normalize(); nor.push(v.x, v.y, v.z); col.push(c.r, c.g, c.b); mat.push(r, t, e.r + e.g + e.b > .01 ? 1 : 0, rueda ? 4 : CLASE[name] ?? 0) }
      for (const i of o.geometry.index.array) idx.push(i + b)
    })
    p.set(nodo.name, { pos, nor, col, mat, idx })
  }
  piezasTodoterreno(p, 'todoterreno'); return p
})
function fundir(lista) {
  const n = lista.reduce((s, q) => s + q.pos.length / 3, 0), g = new BufferGeometry(), A = { position: [3, 'pos'], normal: [3, 'nor'], color: [3, 'col'], aMat: [4, 'mat'] }, idx = []
  for (const [k, [t, c]] of Object.entries(A)) { const a = new Float32Array(n * t); let o = 0; for (const q of lista) { a.set(q[c], o); o += q[c].length } g.setAttribute(k, new BufferAttribute(a, t)) }
  let b = 0; for (const q of lista) { for (const i of q.idx) idx.push(i + b); b += q.pos.length / 3 }
  return g.setIndex(idx)
}
// Sombra de contacto: una mancha suave pegada al suelo, que se va al saltar
const SUELO = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2); let mancha
function sombraContacto() {
  if (!mancha) { const l = document.createElement('canvas'), c = l.getContext('2d'); l.width = l.height = 128; const d = c.createImageData(128, 128), s = v => { const t = Math.min(1, (1 - Math.abs(v / 63.5 - 1)) / .42); return t * t * (3 - 2 * t) }; for (let j = 0, k = 3; j < 128; j++) for (let i = 0; i < 128; i++, k += 4) d.data[k] = 255 * s(i) * s(j); c.putImageData(d, 0, 0)
    mancha = new MeshBasicMaterial({ color: 0, map: new CanvasTexture(l), transparent: true, opacity: .8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, fog: false }) }
  const o = new Mesh(SUELO, mancha); o.position.y = .025; return o
}
const compartidas = new Map() // ruedas iguales = una sola geometría
const PALO = new CylinderGeometry(.009, .014, 1.35, 8).translate(0, .67, 0), TELA = new PlaneGeometry(.78, .46, 22, 8).translate(.39, 0, 0)

export function crearCoche(tipoMapa, puesto, mapa, cfg) {
  const g = new Group(), cuerpo = new Group(), jugador = puesto === 0; g.rotation.order = 'YXZ'; g.add(cuerpo)
  const sombra = sombraContacto(); g.add(sombra)
  let disfraz = null // con amigos, el coche de cada uno
  const rival = RIVALES[puesto - 1], de = c => disfraz ? resolver(disfraz, tipoMapa, mapa) : resolver(jugador ? c : { ...inicial(), ...(tipoMapa === 'taxi' ? { c1: '#15161a', c2: '#f0b400' } : { c1: rival[0], c2: rival[1], vinilo: rival[2], c3: rival[1], pegatina: 'Número', numero: puesto * 11 }) }, tipoMapa, mapa)
  let c = de(cfg), t = MEDIDAS[c.tipo], turno = 0, vAntes = 0, tira = 0; const bote = { y: 0, v: 0, antes: 0 }
  const material = materialCoche(c); conCoches.add(material); let mallas = null, giros = [], bandera, fuego
  const aire = { x: 0, z: 1 }
  function montar() {
    const mio = ++turno
    partes().then(P => {
      if (mio !== turno) return
      const base = c.tipo === 'taxi' ? 'urbano' : c.tipo, accesorios = [...c.puestos, ...(c.tipo === 'taxi' ? ['letrero'] : [])]
      for (const o of [...cuerpo.children, ...giros.map(r => r.parent)]) { if (o.isMesh && !o.userData.fija) o.geometry.dispose(); o.removeFromParent() }
      const con = (geo, fija) => { const o = new Mesh(geo, material); o.castShadow = o.receiveShadow = true; o.userData.fija = fija; return o }
      const cajas = [0, 1].map(l => con(fundir([`${base}_BASE_L${l}`, ...accesorios.map(a => `${base}_ACC_${a}_L${l}`)].map(n => P.get(n)).filter(Boolean))))
      cuerpo.add(...cajas)
      const clave = l => `${RUEDAS[c.neumatico]}|${LLANTAS[c.llanta]}|${l}`, geoRueda = l => { if (!compartidas.has(clave(l))) compartidas.set(clave(l), fundir([P.get(`RUEDA_${RUEDAS[c.neumatico]}_L${l}`), P.get(`LLANTA_${LLANTAS[c.llanta]}_L${l}`)])); return compartidas.get(clave(l)) }
      const ruedas = []
      giros = t.ejes.flatMap((z, e) => [-1, 1].map(lado => {
        const eje = new Group(), r = new Group(); eje.position.set(lado * t.trocha, t.radio, z); r.scale.set(t.ancho, t.radio, t.radio); const giro = new Group(); if (lado < 0) giro.rotation.y = Math.PI // la cara buena, hacia fuera
        r.add(...[0, 1].map(l => con(geoRueda(l), true))); giro.add(r); eje.add(giro); g.add(eje); eje.userData = { delante: e === 0, sentido: lado, r }; ruedas.push(...r.children); return giro
      }))
      mallas = [cajas, ruedas]; sombra.scale.set(2 * t.trocha + .75, 1, t.ejes[1] - t.ejes[0] + 2.1)
      bandera = null; fuego = crearFuego(BOCAS[c.tipo]); cuerpo.add(fuego.grupo)
      if (c.bandera !== 'Sin bandera') {
        const palo = new Mesh(PALO, m.metal), tela = new Mesh(TELA, materialBandera()); palo.position.set(...t.mastil); tela.position.set(t.mastil[0], t.mastil[1] + 1.1, t.mastil[2]); palo.userData.fija = tela.userData.fija = true; palo.castShadow = tela.castShadow = true; tela.frustumCulled = false
        const u = tela.material.userData.u; u.uA.value.set(c.c4); u.uDibujo.value = { Lisa: 0, 'Dos colores': 1, 'A cuadros': 2 }[c.bandera]; cuerpo.add(palo, tela); bandera = u
      }
      nivel = -1
    }).catch(e => console.error('No se han podido cargar los coches', e))
  }
  let nivel = -1; montar()
  const coche = {
    grupo: g, get tune() { return c.tune }, get tipo() { return c.tipo }, get llama() { return fuego?.fuerza ?? 0 }, get trocha() { return t.trocha }, get eje() { return t.ejes[1] },
    disfrazar(cfg) { const x = cfg ? sanear(cfg) : null; if (JSON.stringify(x) === JSON.stringify(disfraz)) return; disfraz = x; this.vestir(cfg) },
    vestir(cfg) { c = de(cfg); t = MEDIDAS[c.tipo]; material.vestir(c); montar() },
    // cerca = metros al jugador; a lo lejos se usa el modelo sencillo
    colocar(s, base, dt, cerca = 0, detalle = 1, suelo) {
      const acel = dt ? (s.v - vAntes) / dt : 0; vAntes = s.v
      g.position.set(s.x, s.y + (s.alza || 0), base - s.s); g.rotation.set(s.cabeceo, -s.ang, s.balanceo)
      if (s.vuelco) { const { t, n, dura, lado } = s.vuelco, f = Math.min(1, t / dura), a = lado * 2 * Math.PI * n * (1 - (1 - f) ** 1.6), H = .95, x = H * Math.sin(a), y = H * (1 - Math.cos(a)) + .35 * Math.abs(Math.sin(a)); g.rotation.z += a; g.rotation.x += .35 * Math.sin(a * .5) * (1 - f); g.position.x += Math.cos(s.ang) * x; g.position.z += Math.sin(s.ang) * x; g.position.y += y } // gira sobre su centro, no sobre las ruedas
      // La carrocería se inclina sobre la suspensión: hunde el morro al frenar y se tumba en las curvas
      const { vuelco, alto } = c.tune, real = s.volante !== undefined, campo = (!real || s.campo) && suelo, b = mecer(s, real ? s.ax : acel * .4, real ? s.ay : s.giro * Math.min(1, Math.abs(s.v) / 30) * 7, dt, campo ? vuelco * 1.7 : vuelco); cuerpo.rotation.x = b.p; cuerpo.rotation.z = b.r
      // El coche sube y baja sobre los muelles cuando el suelo empuja: baches, dunas y caídas
      bote.v = (bote.v - (Math.max(-9, Math.min(9, s.vy ?? 0)) - bote.antes) * .42) * Math.exp(-7 * dt) - 95 * bote.y * dt; bote.antes = Math.max(-9, Math.min(9, s.vy ?? 0)); bote.y = Math.max(-.13, Math.min(.16, bote.y + bote.v * dt)); cuerpo.position.y = alto - Math.abs(b.p) * .3 + bote.y
      // Cada rueda por su cuenta: gira, la de dentro de la curva dobla más, y sube y baja con el bordillo o el bache que pisa. Con el freno de mano, las de atrás se clavan
      const d = real ? s.volante : s.giro * .45, L = t.ejes[1] - t.ejes[0], sen = Math.sin(s.ang), cos = Math.cos(s.ang), H = suelo && cerca < 60 && !s.aire ? giros.map(({ parent: { position: { x, z } } }) => suelo(s.x + cos * x - sen * z, s.s - sen * x - cos * z)) : null, media = H ? (H[0] + H[1] + H[2] + H[3]) / 4 : 0
      giros.forEach((giro, i) => {
        const eje = giro.parent, { delante, sentido, r } = eje.userData, { x, z } = eje.position; if (delante || !s.clavadas) r.rotation.x -= sentido * s.v / t.radio * dt
        if (delante) eje.rotation.y = Math.abs(d) < .01 ? -d : -Math.atan(L / (L / Math.tan(d) - x))
        const sube = H ? Math.max(-.09, Math.min(.11, H[i] - media + z * Math.sin(s.cabeceo) - x * Math.sin(s.balanceo)))  : s.aire ? -.1 : 0; eje.position.y += (t.radio + sube - eje.position.y) * Math.min(1, 22 * dt)
      })
      const u = material.userData.u; u.uFreno.value += ((acel < -6 ? 1 : 0) - u.uFreno.value) * Math.min(1, 12 * dt); u.uSucio.value = jugador ? s.sucio ?? 0 : .35 + puesto * .09
      if (cerca < 120) fuego?.mover(s.aire ? 0 : s.v, acel, performance.now() / 1000, dt, s.impulso > 0)
      const l = cerca > 45 * detalle ? 1 : 0; sombra.visible = !s.aire && !s.alza && cerca < 90
      if (mallas && l !== nivel) { nivel = l; mallas[0].forEach((o, i) => { o.visible = i === l }); mallas[1].forEach((o, i) => { o.visible = i % 2 === l }) }
      if (bandera) {
        // Viento del mundo más el que hace el propio coche, visto desde el coche
        const T = performance.now() / 1000, racha = 2.2 + 1.3 * Math.sin(T * .7) + .6 * Math.sin(T * 2.3), a = s.ang - .8, q = Math.min(1, 5 * dt); tira += (Math.max(-1, Math.min(1, -acel / 30)) - tira) * q
        aire.x += (Math.sin(a) * racha - s.giro * Math.abs(s.v) * .22 - aire.x) * q; aire.z += (Math.cos(a) * racha * .6 + s.v - aire.z) * q
        bandera.uT.value = T; bandera.uAire.value.set(aire.x, aire.z); bandera.uTira.value = -tira
      }
    },
  }
  return coche
}
