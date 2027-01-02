// Dibuja a los peatones de peatones.glb (esqueleto y movimientos de scripts/personajes.py; cuerpos y ropa de scripts/personas_mh.py). Todos los de un mismo modelo van en una sola
// llamada de dibujo: las posturas de cada clip se guardan en una textura y la gráfica mueve los huesos de cada persona.
import { AnimationMixer, BufferAttribute, BufferGeometry, Color, DataTexture, DynamicDrawUsage, FloatType, InstancedBufferAttribute, InstancedMesh, Matrix4, NearestFilter, Object3D, RGBAFormat } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { materialPersona } from './ropa.js'
import { crearPeatones, esUnaVez, CERCA } from './peatones_sim.js'

export const DENSIDADES = { Nadie: 0, Pocos: 40, Normal: 125, Muchos: 180 }
const FPS = 30, MAX = 260, VARIABLES = 4
const PALETAS = [
  [0xeab899, 0xd9a27e, 0xc48a63, 0x9a6240, 0x6b4028, 0xf0c8ae],
  [0x1c130d, 0x2d1c10, 0x4a2e18, 0x7a5226, 0xb98b45, 0x120e0c],
  [0xb23a32, 0xe6e1d4, 0x2f5d4a, 0xd9a532, 0x35507f, 0x7d5a78, 0x2a2b2e, 0x8fa9bd, 0xc96f3f, 0x5f6b3c],
  [0x2b3a55, 0x23242a, 0x9a8258, 0x5a5d62, 0x3f4f3a, 0x46618a],
  [0x8c2f39, 0x2e4d5e, 0x6b4a2f, 0xc9a13b, 0x3d3a45, 0x4f6f52],
].map(p => p.map(c => new Color(c)))
const CANAS = [new Color(0xb9b6b0), new Color(0xdad7d1)]

function preparar(gltf) {
  const raiz = gltf.scene, tipos = new Map()
  let esqueleto
  raiz.updateMatrixWorld(true)
  raiz.traverse(o => {
    if (!o.isSkinnedMesh) return
    esqueleto ??= o.skeleton
    let g = o; while (!/^PER_.+_LOD\d$/.test(g.name)) g = g.parent
    if (!tipos.has(g.name)) tipos.set(g.name, [])
    tipos.get(g.name).push(o)
  })
  const huesos = esqueleto.bones, H = huesos.length, indice = new Map(huesos.map((h, i) => [h.name, i]))

  // Una fila por fotograma, tres texeles por hueso
  const clips = {}, filas = gltf.animations.map(a => Math.max(2, Math.round(a.duration * FPS) + (esUnaVez(a.name) ? 1 : 0)))
  const alto = filas.reduce((a, b) => a + b, 0), datos = new Float32Array(alto * H * 12), mixer = new AnimationMixer(raiz), m = new Matrix4()
  let fila = 0
  gltf.animations.forEach((a, k) => {
    clips[a.name] = { fila, n: filas[k], dura: a.duration }
    mixer.stopAllAction(); mixer.clipAction(a).reset().play()
    for (let f = 0; f < filas[k]; f++, fila++) {
      mixer.setTime(Math.min(a.duration - 1e-4, f / FPS)); raiz.updateMatrixWorld(true)
      huesos.forEach((h, i) => { const e = m.multiplyMatrices(h.matrixWorld, esqueleto.boneInverses[i]).elements; for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) datos[(fila * H + i) * 12 + r * 4 + c] = e[c * 4 + r] })
    }
  })
  const posturas = new DataTexture(datos, H * 3, alto, RGBAFormat, FloatType)
  posturas.minFilter = posturas.magFilter = NearestFilter; posturas.needsUpdate = true

  const juntar = partes => {
    const pos = [], nor = [], hue = [], pes = [], hoja = [], idx = []
    for (const o of partes) {
      const a = o.geometry.attributes, b = pos.length / 3, suyo = o.skeleton.bones.map(h => indice.get(h.name))
      for (let i = 0; i < a.position.count; i++) {
        pos.push(a.position.getX(i), a.position.getY(i), a.position.getZ(i)); nor.push(a.normal.getX(i), a.normal.getY(i), a.normal.getZ(i)); hoja.push(a.uv.getX(i), a.uv.getY(i))
        for (const c of ['getX', 'getY', 'getZ', 'getW']) { hue.push(suyo[a.skinIndex[c](i)]); pes.push(c === 'getW' ? a._zona.getX(i) : a.skinWeight[c](i)) } // el cuarto peso es lo que falta hasta 1; su hueco lleva la zona
      }
      for (const i of o.geometry.index.array) idx.push(i + b)
    }
    return new BufferGeometry().setIndex(idx).setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)).setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3))
      .setAttribute('aHoja', new BufferAttribute(new Float32Array(hoja), 2)).setAttribute('aHueso', new BufferAttribute(new Float32Array(hue), 4)).setAttribute('aPeso', new BufferAttribute(new Float32Array(pes), 4))
  }
  const nombres = [...new Set([...tipos.keys()].map(n => n.split('_')[1]))]
  return { posturas, datos, H, indice, clips, modelos: ORDEN.filter(n => nombres.includes(n)).map(n => [0, 1].map(l => juntar(tipos.get(`PER_${n}_LOD${l}`)))) }
}
const ORDEN = ['Marc', 'Jordi', 'Pau', 'Biel', 'Laia', 'Marta', 'Nuria', 'Carla', 'Josep', 'Merce', 'Pol', 'Ona', 'Agent', 'Agenta'] // el orden decide quién es mayor o niño en peatones_sim.js

const rasgo = p => [p.tipo > 11 ? 5 : 0, 0, p.colores[0] * 53 % 1, 1] // 5: policía

export function crearVistaPeatones(escena) {
  let mallas, clips, poses, cerca = CERCA, sim, cuantos = DENSIDADES.Normal, cargando, habia
  const aux = new Object3D(), sitio = { x: 0, y: 0, z: 0, ang: 0 }
  function cargar() {
    cargando ??= new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('peatones.glb').then(gltf => {
      const p = preparar(gltf), mat = materialPersona(p.posturas)
      clips = p.clips; poses = p
      mallas = p.modelos.map(lods => lods.map(g => {
        const geo = g, i = new InstancedMesh(geo, mat, MAX)
        for (const [n, t] of [['iFilas', 3], ['iRasgo', 4], ...Array.from({ length: VARIABLES }, (_, k) => ['iColor' + k, 3])]) geo.setAttribute(n, new InstancedBufferAttribute(new Float32Array(MAX * t), t).setUsage(DynamicDrawUsage))
        i.customDepthMaterial = mat.sombra; i.frustumCulled = false; i.castShadow = i.receiveShadow = true; i.count = 0; escena.add(i)
        return i
      }))
    }).catch(e => console.error('No se han podido cargar los peatones', e)) // el juego sigue sin ellos
  }
  const fila = (clip, fase) => { const c = clips[clip], t = esUnaVez(clip) ? Math.min(fase, c.dura - .001) : ((fase % c.dura) + c.dura) % c.dura; return c.fila + Math.min(c.n - 1, Math.floor(t * FPS)) }
  const color = (p, k) => { const l = k === 1 && (p.tipo === 8 || p.tipo === 9) ? CANAS : PALETAS[k]; return l[Math.floor(p.colores[k] * l.length)] }

  return {
    gente: () => sim?.gente ?? [],
    sim: () => sim,
    calidad(c) { cerca = CERCA * Math.min(1, c.rocas) },
    // Matriz de una mano (o de cualquier hueso) en el mundo, para lo que lleva en ella
    hueso(p, sitio, nombre, sale) {
      if (!poses) return null
      const f = fila(p.clip, p.fase), o = (f * poses.H + poses.indice.get(nombre)) * 12, d = poses.datos; sale.set(d[o], d[o + 1], d[o + 2], d[o + 3], d[o + 4], d[o + 5], d[o + 6], d[o + 7], d[o + 8], d[o + 9], d[o + 10], d[o + 11], 0, 0, 0, 1)
      aux.position.set(sitio.x, sitio.y, sitio.z); aux.rotation.set(0, sitio.ang, 0); aux.scale.setScalar(p.escala); aux.updateMatrix(); return sale.premultiply(aux.matrix)
    },
    densidad(nombre) { cuantos = DENSIDADES[nombre] ?? DENSIDADES.Normal; sim?.densidad(cuantos) },
    cambiar(red) {
      sim = red ? crearPeatones(red, cuantos) : null
      mallas?.flat().forEach(m => { m.count = 0 })
      if (sim) cargar()
    },
    // colocar(p, sitio) pasa de coordenadas de la red a las del dibujo
    mover(foco, coches, dt, colocar, jugador) { // jugador: una persona más, ya colocada
      if (jugador) cargar()
      if (!mallas || !sim && !jugador && !habia) return
      habia = jugador; sim?.avanzar(foco, coches, dt, jugador)
      const cuenta = mallas.map(() => [0, 0])
      for (const p of [...sim?.gente ?? [], ...jugador ? [jugador] : []]) {
        const lod = Math.hypot(p.x - foco.x, p.y - foco.y) < cerca || p === jugador ? 0 : 1, malla = mallas[p.tipo][lod], i = cuenta[p.tipo][lod]++, a = malla.geometry.attributes
        if (i >= MAX) continue
        if (p === jugador) Object.assign(sitio, p.colocado); else colocar(p, sitio)
        aux.position.set(sitio.x, sitio.y, sitio.z); aux.rotation.set(Math.min(.09, (p.v ?? 0) * .022), sitio.ang, -(p.giroV ?? 0) * Math.min(1, p.v ?? 0) * .035, 'YXZ'); aux.scale.setScalar(p.escala); aux.updateMatrix(); malla.setMatrixAt(i, aux.matrix)
        a.iFilas.setXYZ(i, fila(p.clip, p.fase), fila(p.antes, p.faseAntes), p.mezcla)
        const r = p.rasgo ??= rasgo(p); a.iRasgo.setXYZW(i, r[0], r[1], r[2], r[3])
        for (let k = 0; k < VARIABLES; k++) { const c = color(p, k); a['iColor' + k].setXYZ(i, c.r, c.g, c.b) }
      }
      mallas.forEach((ls, t) => ls.forEach((m, l) => {
        m.count = Math.min(MAX, cuenta[t][l]); m.instanceMatrix.needsUpdate = true
        for (const n in m.geometry.attributes) if (n[0] === 'i') m.geometry.attributes[n].needsUpdate = true
      }))
    },
  }
}
