// Dibuja las rocas y plantas modeladas en Blender: tres niveles de detalle por pieza, instanciadas y con fundido entre niveles.
import { InstancedMesh, InstancedBufferAttribute, BufferAttribute, BufferGeometry, Color, Object3D, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { materiales, sombraHojas } from './materiales.js'
import { ROCAS, porFila, sitio } from './reparto.js'

// Metros a los que cambia de nivel cada familia (en calidad Alta)
const CAMBIOS = { piedra: [22, 60], roca: [50, 150], hielo: [45, 130], ventisquero: [45, 130], penasco: [110, 300], risco: [120, 330], butte: [260, 560], pared: [230, 480], arco: [260, 560],
  pino: [55, 170], pinonieve: [55, 170], gigante: [70, 190], arbol: [45, 130], palmera: [50, 150], helecho: [22, 60], arbusto: [28, 75], tropical: [22, 60], hierba: [14, 34], saguaro: [45, 140], chumbera: [25, 80], seco: [22, 60] }
const cargas = {}
export const cargar = archivo => cargas[archivo] ??= new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(new URL(archivo, import.meta.url).href).then(({ scene }) => {
  const geos = {}; scene.updateMatrixWorld(true)
  scene.traverse(o => {
    const n = /^([DJNV]_[a-z]+)(\d)_L(\d)$/.exec(o.name)
    if (!n || !o.isMesh) return
    // Vienen comprimidas en enteros: se pasan a metros
    const { position: p, normal: q, color, uv } = o.geometry.attributes, pos = new Float32Array(p.count * 3), nor = new Float32Array(p.count * 3), v = new Vector3()
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).toArray(pos, i * 3); v.fromBufferAttribute(q, i).normalize().toArray(nor, i * 3) }
    const g = new BufferGeometry().setIndex(o.geometry.index).setAttribute('position', new BufferAttribute(pos, 3)).setAttribute('normal', new BufferAttribute(nor, 3)).setAttribute(uv ? 'aVeg' : 'aRoca', color)
    if (uv) g.setAttribute('uv', uv)
    ;((geos[n[1]] ??= [])[n[2]] ??= [])[n[3]] = g
  })
  return geos
})

const aux = new Object3D(), BLANCO = new Color(1, 1, 1), MARGEN = 16 // la cámara va 8 m detrás y las filas se revisan cada 6 m
export function crearRocas(e, semilla, suelo, grupo, atras, cerca) {
  const detras = atras ? e.alcance : 60, filas = Math.ceil((e.alcance + detras) / e.paso) + 1, tope = filas * porFila(e), familia = e.roca.slice(2), planta = e.roca[0] === 'V', material = materiales[planta ? 'vegetal' : 'roca' + (familia === 'hielo' ? 'H' : e.roca[0])]
  const vivas = new Map(), niveles = [] // niveles[variante][lod]
  let ancla = null, factor = 1, parte = 1, listo = false, ultimaBase = null
  const tramos = [0, 1, 2].map(() => new InstancedBufferAttribute(new Float32Array(2), 2, false, 1e6))
  function medir() { const [a, b] = CAMBIOS[familia].map(d => Math.min(d * factor, e.alcance * .8)); [[0, a], [a, b], [b, e.alcance]].forEach((t, i) => { tramos[i].array.set(t); tramos[i].needsUpdate = true }) }
  medir()
  cargar(planta ? 'plantas.glb' : 'rocas.glb').then(geos => {
    ROCAS[e.roca].forEach((_, v) => { niveles[v] = geos[e.roca][v].map((g, l) => {
      const propia = new BufferGeometry().setIndex(g.index); for (const k in g.attributes) propia.setAttribute(k, g.attributes[k]); propia.setAttribute('aTramo', tramos[l])
      const i = new InstancedMesh(propia, material, tope); i.setColorAt(0, BLANCO); i.frustumCulled = false; i.receiveShadow = true; i.castShadow = l < 2 && !e.hierba; if (planta) i.customDepthMaterial = sombraHojas; i.count = 0; grupo.add(i); return i
    }) })
    listo = true; if (ultimaBase !== null) colocar(ultimaBase)
  }).catch(err => console.error('No se han podido cargar las rocas', err))
  function colocar(base) {
    ultimaBase = base
    if (ancla === null || base - ancla > 20000) { ancla = base; vivas.clear() }
    const k0 = Math.floor((base - detras) / e.paso), k1 = k0 + filas - 1
    for (const k of vivas.keys()) if (k < k0 || k > k1) vivas.delete(k)
    for (let k = k0; k <= k1; k++) if (!vivas.has(k)) vivas.set(k, Array.from({ length: porFila(e) }, (_, q) => {
      const p = sitio(e, semilla, k, q, suelo); if (!p) return null
      aux.position.set(p.x, p.y, ancla - p.s); aux.rotation.set(p.rx, p.ry, p.rz); aux.scale.set(p.escala * p.ex, p.escala * p.ey, p.escala); aux.updateMatrix()
      return { ...p, m: aux.matrix.toArray() }
    }).filter(Boolean))
    if (!listo) return
    for (const n of niveles) for (const i of n) { i.count = 0; i.position.z = base - ancla }
    for (const fila of vivas.values()) for (const p of fila) {
      if (parte < 1 && planta && (e.hierba || Math.abs(p.d) > cerca) && p.azar7 * 57.3 % 1 > parte) continue // nunca se quita un árbol contra el que se puede chocar
      const lejos = Math.hypot(p.s - base, p.d)
      for (let l = 0; l < 3; l++) {
        const [a, b] = tramos[l].array
        if (lejos < a * .86 - MARGEN || lejos > b + MARGEN) continue
        const i = niveles[p.v][l], n = i.count++
        i.instanceMatrix.array.set(p.m, n * 16); i.instanceColor.array.fill(p.claro, n * 3, n * 3 + 3)
      }
    }
    for (const n of niveles) for (const i of n) { i.visible = i.count > 0; i.instanceMatrix.needsUpdate = i.instanceColor.needsUpdate = true }
  }
  return { colocar, reiniciar() { ancla = null }, plantas(f) { parte = f; if (ultimaBase !== null) colocar(ultimaBase) }, detalle(f) { factor = f; medir(); if (ultimaBase !== null) colocar(ultimaBase) } }
}
