// Dibuja el barrio real: carga los trozos de ciudad/ que quedan cerca y reparte ventanas, balcones, árboles y mobiliario
// según la distancia (tres niveles de detalle). Todo sale de Blender con scripts/exportar.py.
import { BufferAttribute, BufferGeometry, DoubleSide, DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedMesh, Mesh, MeshStandardMaterial, RepeatWrapping, ShaderMaterial, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { materiales, sombraHojas } from './materiales.js'
import { cargar } from './rocas.js'
import { MODELOS, MOTOS } from './trafico.js'
import { cargarAparcados, posar, repartirAparcados } from './aparcados.js'
import { INTERIOR } from './interiores.js'
import { rotulos } from './rotulos.js'
import { RELIEVES } from './rocas_material.js'
import { crearFaroles } from './faroles.js'
import { NOCHE } from './hora.js'
import { crearNiveles } from './tunel.js'
import { dibujarTunel, fosos } from './tunel_vista.js'
import { crearPlano, LADO } from './plano.js'
import { calles, FOSO, HUECO, PISOS, texturasPiso } from './ciudad_calles.js'
import { enCircuito } from './fisicas_ciudad.js'

const GRUPO = LADO * 2, dir = f => new URL('ciudad/' + f, import.meta.url).href
const json = f => fetch(dir(f)).then(r => { if (!r.ok) throw new Error(f + ': ' + r.status); return r.json() })
const descomprimir = async b64 => JSON.parse(await new Response(new Blob([Uint8Array.from(atob(b64), c => c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text())

// Piedra labrada en marcos y cornisas, y ladrillo en los edificios de obra vista que son una sola pieza
const VETA = /* glsl */`
  { vec3 aC = abs(vCara); vec2 pV = aC.y > .6 ? vSitio.xz : aC.x > aC.z ? vSitio.zy : vSitio.xy; float v1 = texture2D(uRel, pV * .9).b, v2 = texture2D(uRel, pV * vec2(.21, .13) + .4).b;
    if (vCristal > 3.5) { vec2 q = pV / vec2(.26, .068); q.x += .5 * mod(floor(q.y), 2.); vec2 b = abs(fract(q) - .5), w = fwidth(q); float junta = max(smoothstep(.46 - w.x, .49, b.x), smoothstep(.40 - w.y, .47, b.y)) * (1. - smoothstep(.35, .9, w.y)), t = fract(sin(dot(floor(q), vec2(127.1, 311.7))) * 43758.5); diffuseColor.rgb *= mix(.95, .68 + .62 * t, 1. - smoothstep(.35, .9, w.y)) * (.82 + .36 * v1); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.42, .38, .32) * (.7 + .4 * v2), junta); }
    else if (vCristal == 1.) diffuseColor.rgb *= (.74 + .34 * v1 + .22 * v2) * (1. - .22 * smoothstep(.55, .75, v2) * (1. - aC.y)); }`
// Pared: la textura de Blender más lo que solo se ve a escala de edificio: manchas grandes, chorretones y grano fino de cerca
function pared(s) {
  s.uniforms.uRel = { value: RELIEVES.fractura }
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uRel;').replace('#include <map_fragment>', /* glsl */`
    vec2 uvW = vMapUv; float n1 = texture2D(uRel, uvW * vec2(.23, .19)).b, n2 = texture2D(uRel, uvW * vec2(.061, .047) + .37).b, cho = texture2D(uRel, vec2(uvW.x * 1.7, uvW.y * .045)).b, lejos = length(vViewPosition);
    // Dos lecturas de la misma textura desplazada 2 m: las juntas casan y el dibujo no se repite
    vec4 t1 = texture2D(map, uvW), t2 = texture2D(map, uvW + .5); diffuseColor *= mix(t1, t2, smoothstep(.47, .53, n1));
    diffuseColor.rgb *= (.94 + .24 * n1 + .20 * n2) * (1. - .22 * smoothstep(.56, .74, cho) * smoothstep(.35, .6, n2)); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.96, .94, .90), smoothstep(.5, .7, n2));
    diffuseColor.rgb *= 1. + (texture2D(uRel, uvW * 7.3).b - .5) * .38 * (1. - smoothstep(6., 24., lejos));`)
}
// Sombra de contacto y churretes: un velo oscuro pegado a la pared alrededor y debajo de cada ventana, balcón y tienda
const matVelo = new ShaderMaterial({
  transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, uniforms: { uRel: { value: null } },
  vertexShader: `attribute vec4 aCaja; attribute float aFondo; varying vec2 vP, vM; flat varying vec4 vCaja; flat varying float vFondo;
    void main() { vP = position.xy; vCaja = aCaja; vFondo = aFondo; vec4 m = modelMatrix * instanceMatrix * vec4(position, 1.); vM = vec2(m.x + m.z, m.y); gl_Position = projectionMatrix * viewMatrix * m; }`,
  fragmentShader: `uniform sampler2D uRel; varying vec2 vP, vM; flat varying vec4 vCaja; flat varying float vFondo;
    void main() {
      vec2 f = max(vCaja.xy - vP, vP - vCaja.zw); if (max(f.x, f.y) < -.03) discard;
      float d = length(max(f, 0.)), abajo = max(0., vCaja.y - vP.y), dentro = 1. - smoothstep(-.05, .12, f.x), largo = .22 + vFondo * .95;
      float a = .55 * exp(-d / .085) + .50 * dentro * pow(max(0., 1. - abajo / largo), 1.6) * step(1e-4, abajo);
      float ch = texture2D(uRel, vec2(vM.x * .83, vM.y * .03)).b; a += .24 * smoothstep(.5, .72, ch) * dentro * step(1e-4, abajo) * exp(-abajo / .75);
      gl_FragColor = vec4(.012, .010, .008, min(a, .72));
    }`,
})
function velo(g) {
  g.computeBoundingBox(); const { min: a, max: b } = g.boundingBox, m = .35, P = [[a.x - m, a.y - 2], [a.x - m, b.y + m], [b.x + m, b.y + m], [b.x + m, a.y - 2]] // el frente de la pieza es -z
  return new BufferGeometry().setIndex([0, 1, 2, 0, 2, 3]).setAttribute('position', new BufferAttribute(new Float32Array(P.flatMap(p => [...p, -.012])), 3)).setAttribute('aCaja', new BufferAttribute(new Float32Array(P.flatMap(() => [a.x, a.y, b.x, b.y])), 4)).setAttribute('aFondo', new BufferAttribute(new Float32Array(4).fill(Math.min(1.1, -a.z)), 1))
}
// De cerca la foto aérea se ve borrosa: se queda su tono y el dibujo pasa a ser losa. El verde de la foto son copas de árboles sobre el pavimento, así que se vuelve gris
function piso(s) {
  s.uniforms.uRel = { value: RELIEVES.fractura }; s.uniforms.uLosC = PISOS.uLosC; Object.assign(s.uniforms, HUECO)
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPiso;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPiso = (modelMatrix * vec4(position, 1.)).xyz;')
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vPiso; uniform sampler2D uRel, uLosC;' + FOSO).replace('#include <map_fragment>', `if (enFoso(vec2(vPiso.x, -vPiso.z))) discard;
#include <map_fragment>
    float plazaP = (1. - smoothstep(118., 130., length(vec2(vPiso.x + 70., vPiso.z + 60.)))) * step(vPiso.y, 11.5), cercaP = max(plazaP, 1. - smoothstep(50., 150., length(vViewPosition)));
    if (cercaP > 0.) {
      vec3 baja = texture2D(map, vMapUv, 4.).rgb; float verde = smoothstep(-.01, .015, baja.g - max(baja.r, baja.b)), luzP = mix(clamp(dot(baja, vec3(.3, .5, .2)), .2, .36), .27, verde);
      luzP = mix(luzP, .40, plazaP); verde = max(verde, plazaP); // Lesseps es granito claro
      vec2 q = mat2(.86, .51, -.51, .86) * vPiso.xz; float n1 = texture2D(uRel, vPiso.xz * .31).b, n2 = texture2D(uRel, vPiso.xz * .047 + .3).b;
      vec3 losa = mix(vec3(luzP) * vec3(1.03, 1., .95), baja, .3 * (1. - verde)) * texture2D(uLosC, q / 2.).rgb * 3. * (.72 + .3 * n1 + .26 * n2);
      losa = mix(losa, dot(losa, vec3(.34)) * vec3(1.62, 1.58, 1.50), plazaP);
      diffuseColor.rgb = mix(diffuseColor.rgb, losa, cercaP);
    }`)
}
const encoger = (img, lado) => { if (img.width <= lado) return img; const c = document.createElement('canvas'); c.width = c.height = lado; c.getContext('2d').drawImage(img, 0, 0, lado, lado); img.close?.(); return c }
export function crearCiudad(escena, renderer, fallo) {
  const cargador = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), grupo = new Group(), trozos = new Map(), piezas = new Map()
  let carrera = false, calidad, plano, muros, disponibles, base, cargando = 0, ultimo = null, aparcados, sucio = false, guia
  const faroles = crearFaroles(escena)
  grupo.visible = false; escena.add(grupo)
  const matPiezas = new MeshStandardMaterial({ vertexColors: true }), matMoldura = new MeshStandardMaterial({ vertexColors: true, roughness: .85 })
  // Los marcos y molduras de piedra (aTinte) toman el tono de su finca, que viene por instancia
  // La rugosidad de cada pieza (cristal, forja, piedra...) viaja en sus vértices
  matPiezas.onBeforeCompile = s => {
    s.uniforms.uRel = { value: RELIEVES.fractura }; s.uniforms.uNoche = NOCHE
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aRug, aTinte; varying float vRug; flat varying float vCristal, vAzar, vOficio; varying vec3 vSitio, vMira, vCara;')
      .replace('#include <color_vertex>', 'vColor = color; vOficio = floor(instanceColor.r); if (aTinte == 1.) vColor = vec3(fract(instanceColor.r), instanceColor.gb);')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vRug = aRug; vCristal = aTinte; vSitio = position; vCara = normal; vAzar = fract(sin(dot(floor(instanceMatrix[3].xyz * 5.), vec3(12.9898, 78.233, 37.719))) * 43758.5453);
        vec3 rayo = (modelMatrix * instanceMatrix * vec4(position, 1.)).xyz - cameraPosition; vMira = vec3(dot(rayo, normalize(instanceMatrix[0].xyz)), rayo.y, dot(rayo, normalize(instanceMatrix[2].xyz)));`)
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vRug; flat varying float vCristal, vAzar, vOficio; varying vec3 vSitio, vMira, vCara; uniform sampler2D uRel;' + INTERIOR)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vRug;')
      .replace('#include <color_fragment>', '#include <color_fragment>' + VETA)
      .replace('#include <emissivemap_fragment>', 'if (vCristal > 1.5 && vCristal < 3.5) { vec4 dentro = interior(vCristal > 2.5, vOficio, vAzar, vSitio, normalize(vMira)); diffuseColor.rgb = mix(diffuseColor.rgb, dentro.rgb, dentro.a); totalEmissiveRadiance += dentro.rgb * (1. - dentro.a); }')
  }
  // Cornisas y pretiles: la misma piedra gastada
  matMoldura.onBeforeCompile = s => {
    s.uniforms.uRel = { value: RELIEVES.fractura }
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSitio, vCara;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSitio = (modelMatrix * vec4(position, 1.)).xyz; vCara = normal;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vSitio, vCara; uniform sampler2D uRel;').replace('#include <color_fragment>', '#include <color_fragment>\n#define vCristal 1.' + VETA)
  }
  const conReflejo = [matPiezas]

  // Funde los materiales planos de una pieza en una sola geometría
  function fundir(nodo) {
    const pos = [], nor = [], col = [], rug = [], tin = [], idx = [], v = new Vector3(); nodo.updateWorldMatrix(true, true)
    nodo.traverse(o => {
      if (!o.isMesh) return
      const { position: p, normal: n } = o.geometry.attributes, b = pos.length / 3, c = o.material.color, r = o.material.roughness
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); pos.push(v.x, v.y, v.z); v.fromBufferAttribute(n, i).normalize(); nor.push(v.x, v.y, v.z); col.push(c.r, c.g, c.b); rug.push(r); tin.push({ 'Kit claro': 1, 'Kit piedra': 1, 'Kit ladrillo visto': 4, 'Kit obra': 4, 'Kit vidrio': nodo.name.startsWith('ARQ_Tienda') ? 3 : nodo.name.startsWith('ARQ') ? 2 : 0 }[o.material.name] ?? 0) }
      for (const i of o.geometry.index.array) idx.push(i + b)
    })
    return new BufferGeometry().setIndex(idx).setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)).setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3)).setAttribute('color', new BufferAttribute(new Float32Array(col), 3)).setAttribute('aRug', new BufferAttribute(new Float32Array(rug), 1)).setAttribute('aTinte', new BufferAttribute(new Float32Array(tin), 1))
  }
  function cargarBase() {
    return base ??= Promise.all([json('red.json'), json('alturas.json'), fetch(dir('alturas.bin')).then(r => r.arrayBuffer()), json('circuito.json'), json('grupos.json'), json('red_peatonal.json'), json('tunel.json'), json('mesas.json'), json('farolas.json'), json('plazas.json'), json('bocas.json'), cargador.loadAsync(dir('biblioteca.glb')), cargar('plantas.glb'), cargarAparcados()]).then(([red, alturas, cotas, circuito, grupos, peatonal, tunel, mesas, farolas, plazas, bocas, glb, plantas, coches]) => {
      plano = crearPlano({ red, alturas, cotas: new Int16Array(cotas), circuito }); disponibles = new Set(grupos); plano.peatonal = peatonal; plano.mesas = mesas; plano.plazas = plazas; bocas.forEach((v, i) => HUECO.uBoca.value[i].set(...v))
      plano.tunel = crearNiveles(plano, tunel); plano.ponerSector('tunel', [0, 0], plano.tunel.muros.map(p => ({ p, abierto: true }))); grupo.add(dibujarTunel(tunel))
      const F = fosos(tunel); F.forEach((v, i) => HUECO.uFoso.value[i].set(...v)); HUECO.uFosoN.value = F.length; HUECO.uFosoCaja.value.set(Math.min(...F.flatMap(v => [v[0], v[2]])) - 5, Math.min(...F.flatMap(v => [v[1], v[3]])) - 5, Math.max(...F.flatMap(v => [v[0], v[2]])) + 5, Math.max(...F.flatMap(v => [v[1], v[3]])) + 5)
      guia = trazar(circuito); grupo.add(guia)
      for (const o of [...glb.scene.children]) {
        const m = /^((?:ARQ|PROP|VEG)_.+)_LOD(\d)/.exec(o.name)
        if (m) { if (!piezas.has(m[1])) piezas.set(m[1], { geo: [], malla: [] }); piezas.get(m[1]).geo[m[2]] = fundir(o) }
        else if (o.name.startsWith('MUESTRA')) { muros = {}; o.traverse(q => { if (q.isMesh) { const t = q.material; t.vertexColors = true; for (const k of ['map', 'normalMap', 'roughnessMap']) if (t[k]) { if (!calidad.efectos) t[k].image = encoger(t[k].image, 1024); t[k].wrapS = t[k].wrapT = RepeatWrapping; t[k].anisotropy = 8 } muros[t.name.slice(4)] = t; t.onBeforeCompile = pared; t.customProgramCacheKey = () => 'pared' } }) }
      }
      for (const f of ['V_magnolia', 'V_platano']) plantas[f].forEach((niveles, v) => piezas.set(f + v, { malla: [], arbol: true, geo: niveles.map(g => { const q = g.clone(); q.setAttribute('aTramo', new BufferAttribute(new Float32Array(g.attributes.position.count * 2).map((_, i) => i & 1 ? 1e6 : 0), 2)); return q }) }))
      for (const n in coches) piezas.set(n, { malla: [], geo: coches[n] })
      aparcados = repartirAparcados(plano)
      // La bombilla de cada farola es lo más alto de su pieza
      const bombilla = n => { const q = piezas.get(n).geo[0].attributes.position; let alto = 0; for (let i = 0; i < q.count; i++) alto = Math.max(alto, q.getY(i)); let x = 0, z = 0, k = 0; for (let i = 0; i < q.count; i++) if (q.getY(i) > alto - .45) { x += q.getX(i); z += q.getZ(i); k++ } return [x / k, -z / k, alto - .25] }, B = ['PROP_Farola', 'PROP_Torre_llum'].map(bombilla)
      faroles.poner(farolas.filter(([x, y]) => plano.calle(x, y).borde > -.8).map(([x, y, g, t]) => { const [a, b, h] = B[t], s = plano.altura(x, y); return [x + a * Math.cos(g) - b * Math.sin(g), y + a * Math.sin(g) + b * Math.cos(g), s + h, s] }))
      return plano
    })
  }

  // Línea del circuito y meta a cuadros
  function trazar(circ) {
    const pos = [], col = [], idx = [], n = circ.p.length, quad = (P, c) => { const b = pos.length / 3; for (const [x, y] of P) { pos.push(x, plano.altura(x, y) + .1, -y); col.push(...c) } idx.push(b, b + 1, b + 2, b, b + 2, b + 3) }
    for (let i = 0; i < n; i += 3) { const a = enCircuito(circ, i * circ.paso), b = enCircuito(circ, (i + 1.6) * circ.paso), l = (q, d) => [q.x + Math.cos(q.ang) * d, q.y - Math.sin(q.ang) * d]; quad([l(a, -.11), l(a, .11), l(b, .11), l(b, -.11)], [.02, .3, .75]) }
    for (let f = 0; f < 3; f++) for (let k = -5; k < 5; k++) { const q = (u, d) => { const e = enCircuito(circ, u, d); return [e.x, e.y] }; quad([q(f * .6, k * .5), q(f * .6, k * .5 + .5), q(f * .6 + .6, k * .5 + .5), q(f * .6 + .6, k * .5)], (f + k) & 1 ? [.8, .8, .8] : [.01, .01, .01]) }
    const g = new BufferGeometry().setIndex(idx).setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)).setAttribute('color', new BufferAttribute(new Float32Array(col), 3)); g.computeVertexNormals()
    const o = new Mesh(g, new MeshStandardMaterial({ vertexColors: true, roughness: .8, side: DoubleSide, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 })); o.receiveShadow = true; return o
  }

  async function traer(k) {
    trozos.set(k, null); cargando++
    try {
      const { scene } = await cargador.loadAsync(dir(`g_${k}.glb`)), t = { grupo: scene, sectores: [], molduras: [] }
      for (const nodo of scene.children) {
        await new Promise(r => setTimeout(r, 0)) // un sector por turno: todos de golpe daban un tirón
        const datos = await descomprimir(nodo.userData.datos), [cx, cy] = datos.centro, id = nodo.name.slice(4)
        nodo.position.set(cx, 0, -cy); delete nodo.userData.datos
        const quitar = []
        nodo.traverse(o => {
          if (!o.isMesh) return
          const n = o.material.name
          if (n.startsWith('REF_MUR_')) o.material = muros[n.slice(8)]
          else if (n.startsWith('REF_MOL')) { o.material = matMoldura; t.molduras.push({ o, x: cx, y: cy }) }
          else if (n === 'Calzada' || n === 'Acera') o.material = calles[n]
          else if (n === 'Plataforma unica') o.material = calles.Plataforma
          else { o.material.onBeforeCompile = piso; o.material.customProgramCacheKey = () => 'piso'; o.material.roughness = .95; o.material.metalness = 0; o.material.map.anisotropy = 4; renderer.initTexture(o.material.map) }
          o.receiveShadow = true; o.castShadow = /^(EDI|MOL|AZO)/.test(o.parent.name + o.name) || o.material === matMoldura || Object.values(muros).includes(o.material)
        })
        if (datos.marcas.length) nodo.add(...pintura(datos.marcas, cx, cy))
        if (datos.rotulos?.length) { const o = rotulos(datos.rotulos, calidad.efectos ? 1 : .7); nodo.add(o); t.molduras.push({ o, x: cx, y: cy }) }
        const suyos = Object.entries((aparcados[id]?.coches ?? []).filter(q => !carrera || !q.pista).reduce((r, q) => { (r[q.n] ??= []).push(q); return r }, {}))
        const puestas = plantar(datos.piezas, cx, cy)
        plano.ponerSector(id, datos.centro, [...datos.muros, ...mobiliario(puestas), ...(aparcados[id]?.muros ?? []).filter(q => !carrera || !q.pista)])
        t.sectores.push({ id, x: cx, y: cy, tipos: Object.entries(puestas).filter(([n]) => piezas.has(n)).map(([n, l]) => ({ n, ...matrices(l, cx, cy, n.startsWith('V_')) })).concat(suyos.map(([n, l]) => ({ n, ...posar(plano, l) }))) })
      }
      scene.updateMatrixWorld(true); scene.traverse(o => { o.matrixAutoUpdate = false })
      if (!trozos.has(k)) return soltar(k, t)
      trozos.set(k, t); grupo.add(scene); sucio = true
    } catch (e) { console.error('No se ha podido cargar', k, e); fallo?.(e); trozos.delete(k); disponibles.delete(k) } finally { cargando-- }
  }
  function soltar(k, t) {
    t.sectores.forEach(s => plano.quitarSector(s.id)); grupo.remove(t.grupo)
    t.grupo.traverse(o => { if (!o.isMesh) return; o.geometry.dispose(); if (/^MAT_Aerea|^Rotulos/.test(o.material.name)) { o.material.map?.dispose(); o.material.dispose() } })
    sucio = true
  }
  // Farolas, bancos, contenedores, pilonas y troncos también paran el coche: una pared corta en cruz del tamaño de cada uno
  function mobiliario(piezas) {
    const L = []; for (const n in piezas) {
      const h = /Contenedor/.test(n) ? .6 : /Banco/.test(n) ? .5 : /Farola|Torre_llum|Semaforo|Pilona|Papelera|Esfera|^V_/.test(n) ? .12 : 0; if (!h) continue
      for (let i = 0; i < piezas[n].length; i += 7) { const x = piezas[n][i] / 100, y = piezas[n][i + 1] / 100; L.push({ abierto: true, p: [[x - h, y], [x + h, y]] }, { abierto: true, p: [[x, y - h], [x, y + h]] }) }
    } return L
  }
  // Cada árbol del mapa pasa a ser un magnolio (Gran de Gràcia y calles estrechas) o un plátano (calles anchas)
  function plantar({ VEG_Magnolia: l = [], ...piezas }, cx, cy) {
    // El mapa abierto deja algún mueble en medio de la calzada: esos no se ponen
    for (const n in piezas) if (/Esfera|Farola|Semaforo|Contenedor|Papelera|Pilona|Banco|Marquesina/.test(n)) { const q = []; for (let i = 0; i < piezas[n].length; i += 7) if (plano.calle(piezas[n][i] / 100 + cx, piezas[n][i + 1] / 100 + cy).borde > -.8) q.push(...piezas[n].slice(i, i + 7)); piezas[n] = q }
    for (let i = 0; i < l.length; i += 7) {
      const x = l[i] / 100 + cx, y = l[i + 1] / 100 + cy, az = k => { const s = Math.sin(x * 12.9898 + y * 78.233 + k) * 43758.5453; return s - Math.floor(s) }, { via } = plano.calle(x, y), ancho = via ? via.ancho[0] + via.ancho[1] : 0
      const gran = via?.n === 'Carrer Gran de Gràcia', n = gran || ancho < 8 ? 'V_magnolia' + Math.floor(az(1) * 4) : 'V_platano' + Math.floor(az(1) * 3), e = (gran ? 122 : ancho < 8 ? 62 : 70) * (.88 + .3 * az(2))
      ;(piezas[n] ??= []).push(l[i], l[i + 1], l[i + 2], az(3) * 628, e, e, 0)
    }
    return piezas
  }
  // Centésimas [x, y, z, giro, ancho, alto, tono rgb565] → matrices y colores listos para copiar
  function matrices(l, cx, cy, entero) {
    const n = l.length / 7, m = new Float32Array(n * 16), xy = new Float32Array(n * 2), c3 = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) {
      const [x, y, z, r, w, h, t] = l.slice(i * 7, i * 7 + 7).map((v, k) => k < 6 ? v / 100 : Math.round(v / 100)), c = Math.cos(r), s = Math.sin(r), d = entero ? w : 1
      m.set([c * w, 0, -s * w, 0, 0, h, 0, 0, s * d, 0, c * d, 0, x + cx, z, -y - cy, 1], i * 16); xy.set([x + cx, y + cy], i * 2)
      const u = t & 65535, k = u ? [(u >> 11) / 31, (u >> 5 & 63) / 63, (u & 31) / 31].map(v => v ** 2.2) : [.46, .40, .31]
      c3.set([(t >> 16) + Math.min(.99, k[0]), k[1], k[2]], i * 3) // la parte entera del rojo es el oficio de la tienda
    }
    return { m, xy, c3 }
  }
  // El color va en las decenas del ancho: 0 blanco, 1 azul, 2 verde, 3 amarillo
  function pintura(l, cx, cy) { return [0, 1, 2, 3].map(z => rayas(l, cx, cy, z)).filter(Boolean) }
  function rayas(l, cx, cy, zona) {
    const pos = [], idx = []
    for (let i = 0; i < l.length; i += 6) {
      if (Math.floor(l[i + 5] / 1000) !== zona) continue
      const [x, y, ux, uy, L, a] = l.slice(i, i + 6).map(v => v / 100), A = a % 10, b = pos.length / 3
      for (const [p, q] of [[-L / 2, -A / 2], [L / 2, -A / 2], [L / 2, A / 2], [-L / 2, A / 2]]) { const X = x + ux * p - uy * q, Y = y + uy * p + ux * q; pos.push(X, plano.altura(X + cx, Y + cy) + .085, -Y) }
      idx.push(b, b + 1, b + 2, b, b + 2, b + 3)
    }
    if (!idx.length) return null
    const g = new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)).setIndex(idx); g.setAttribute('normal', new BufferAttribute(new Float32Array(pos.length).map((_, i) => i % 3 === 1 ? 1 : 0), 3))
    const o = new Mesh(g, [calles.marcas, calles.azules, calles.verdes, calles.amarillas][zona]); o.receiveShadow = true; return o
  }

  // Elige el nivel de detalle de cada pieza y rellena las instancias. Va a trozos, unos milisegundos por imagen: de golpe daba tirones
  let reparto = null, clasico = null
  // Hasta dónde se ve y con cuánto detalle cada cosa: lo de los patios y lo menudo se deja antes; los vehículos, que son pesados, cambian antes al modelo medio
  const ALCANCE = new Map(), alcance = n => ALCANCE.get(n) ?? ALCANCE.set(n, /patio|Galeria|Aire|Bajante|Tendedero|Arquet/i.test(n) ? [.45, .42] : /^COCHE_(bici|anclaje|totem|scooter|maxi|moto)|sol$|Taula|Papelera/.test(n) ? [.42, .45] : n.startsWith('COCHE_') ? [.5, 1] : [1, 1]).get(n)
  function repartir(x, y, entero, mira) { ultimo = { x, y, mira }; sucio = false; reparto = trocear(x, y, mira); if (entero) { for (const _ of reparto); reparto = null } }
  function seguirReparto() { const t = performance.now(); while (reparto && performance.now() - t < 2.5) if (reparto.next().done) reparto = null }
  function* trocear(x, y, mira) {
    const [d0, d1] = calidad.lod, max = calidad.radio + 60, cuenta = new Map()
    const vivos = [...trozos.values()].filter(Boolean).flatMap(t => t.sectores).filter(s => Math.hypot(s.x - x, s.y - y) < max + 85)
    const sen = Math.sin(mira ?? 0), cos = Math.cos(mira ?? 0)
    for (const s of vivos) for (const t of s.tipos) {
      const [cerquita, tope] = alcance(t.n), a0 = d0 * cerquita, a1 = d1 * cerquita, fin = max * tope
      const c = cuenta.get(t.n) ?? cuenta.set(t.n, [[], [], []]).get(t.n)
      const cerca = Math.hypot(s.x - x, s.y - y); if (cerca - 85 > fin) continue
      if (cerca - 85 > a1 && tope === 1) { if (mira !== undefined && cerca > 170 && (s.x - x) * Math.sin(mira) + (s.y - y) * Math.cos(mira) < -.26 * cerca) continue; c[2].push([t.m, t.c3]); continue }
      yield
      const por = [[], [], []]
      for (let i = 0; i < t.xy.length / 2; i++) {
        const dx = t.xy[i * 2] - x, dy = t.xy[i * 2 + 1] - y, d = Math.hypot(dx, dy); if (d > fin) continue
        // A la espalda de la cámara: a más de 25 m basta el modelo sencillo y a más de 90 no hace falta nada
        const espalda = mira !== undefined && d > 25 && dx * sen + dy * cos < -.34 * d; if (espalda && d > 90) continue
        por[espalda ? 2 : d < a0 ? 0 : d < a1 ? 1 : 2].push(i)
      }
      por.forEach((l, k) => { if (!l.length) return; const a = new Float32Array(l.length * 16), b = new Float32Array(l.length * 3); l.forEach((i, j) => { a.set(t.m.subarray(i * 16, i * 16 + 16), j * 16); b.set(t.c3.subarray(i * 3, i * 3 + 3), j * 3) }); c[k].push([a, b]) })
    }
    for (const [n, p] of piezas) for (let k = 0; k < 3; k++) {
      const l = cuenta.get(n)?.[k] ?? [], total = l.reduce((s, [a]) => s + a.length / 16, 0); let i = p.malla[k]
      if (!p.geo[k]) continue
      yield
      if (total > (i?.instanceMatrix.count ?? 0)) {
        if (i) { grupo.remove(i); i.dispose(); if (i.velo) { grupo.remove(i.velo); i.velo.dispose() } }
        i = p.malla[k] = new InstancedMesh(p.geo[k], p.arbol ? materiales.vegetal : matPiezas, Math.ceil(total * 1.3) + 16); i.instanceMatrix.setUsage(DynamicDrawUsage); i.frustumCulled = false; i.receiveShadow = true; i.castShadow = k === 0 || (k === 1 && (!!p.arbol || n.startsWith('COCHE_'))); if (p.arbol) i.customDepthMaterial = sombraHojas; else i.instanceColor = new InstancedBufferAttribute(new Float32Array(i.instanceMatrix.count * 3), 3).setUsage(DynamicDrawUsage); grupo.add(i)
        if (n.startsWith('ARQ_') && k < 2) { matVelo.uniforms.uRel.value ??= RELIEVES.fractura; i.velo = new InstancedMesh(p.velo ??= velo(p.geo[0]), matVelo, 1); i.velo.instanceMatrix = i.instanceMatrix; i.velo.frustumCulled = false; grupo.add(i.velo) }
      }
      if (!i) continue
      let o = 0; for (const [a, b] of l) { i.instanceMatrix.array.set(a, o); i.instanceColor?.array.set(b, o / 16 * 3); o += a.length }
      if (i.instanceColor) { i.instanceColor.clearUpdateRanges(); i.instanceColor.addUpdateRange(0, total * 3); i.instanceColor.needsUpdate = true } i.instanceMatrix.clearUpdateRanges(); i.instanceMatrix.addUpdateRange(0, total * 16)
      i.count = total; i.visible = total > 0; if (i.velo) { i.velo.count = total; i.velo.visible = total > 0 && (k === 0 || calidad.sombra > 0) } i.instanceMatrix.needsUpdate = true
    }
    for (const t of trozos.values()) t?.molduras.forEach(m => { m.o.visible = Math.hypot(m.x - x, m.y - y) < calidad.molduras + 60 })
  }

  return {
    // Coche aparcado al alcance de la mano y cómo llevárselo
    aparcadoCerca(x, y) {
      let m = null, d0 = 2.1
      for (const t of trozos.values()) for (const s of t?.sectores ?? []) { if (Math.abs(s.x - x) > 70 || Math.abs(s.y - y) > 70) continue; for (const q of s.tipos) if (q.n.startsWith('COCHE_') && MODELOS[q.n.slice(6)]) for (let i = 0; i < q.xy.length / 2; i++) { const dx = x - q.xy[i * 2], dy = y - q.xy[i * 2 + 1], fx = -q.m[i * 16 + 8], fy = q.m[i * 16 + 10], l = Math.max(-1.5, Math.min(1.5, dx * fx + dy * fy)), d = Math.hypot(dx - fx * l, dy - fy * l); if (d < d0) { d0 = d; m = { q, i, s, x: q.xy[i * 2], y: q.xy[i * 2 + 1], ang: Math.atan2(fx, fy) } } } }
      return m
    },
    quitarAparcado({ q, i, s, x, y, ang }) {
      const pintura = [...q.c3.subarray(i * 3, i * 3 + 3)], l = aparcados[s.id]?.coches, k = l?.findIndex(c => Math.hypot(c.x - x, c.y - y) < .1) ?? -1; if (k >= 0) { l.splice(k, 1); aparcados[s.id].muros.splice(k, 1) }
      q.xy[i * 2] = 1e7; q.m.fill(0, i * 16, i * 16 + 15); sucio = true; const modelo = q.n.slice(6); plano.quitarMuros(x, y, modelo === 'bici' ? .9 : MOTOS.has(modelo) ? 1.02 : 2.75)
      return { modelo, x, y, ang, pintura, tinte: 0, largo: MODELOS[modelo].largo, ancho: MODELOS[modelo].ancho }
    },
    grupo, faroles, conReflejo: () => [...conReflejo, ...Object.values(calles), ...Object.values(muros ?? {})],
    calidad(c) { calidad = c; sucio = true },
    // Cambia el circuito (null = el de siempre): línea del suelo, aparcados que estorban y lo ya cargado
    circuito(c) {
      clasico ??= plano.circuito; c ??= clasico; if (c === plano.circuito) return
      plano.circuito = c; grupo.remove(guia); guia.geometry.dispose(); guia.material.dispose(); guia = trazar(c); grupo.add(guia); aparcados = repartirAparcados(plano); for (const [k, t] of [...trozos]) { trozos.delete(k); if (t) soltar(k, t) }
    },
    // En carrera no hay coches aparcados en el circuito: se vuelve a cargar lo cercano
    enCarrera(si) { if (si === carrera) return; carrera = si; for (const [k, t] of [...trozos]) { trozos.delete(k); if (t) soltar(k, t) } },
    abrir: cargarBase,
    // Al irse a otro mapa se suelta todo lo de la gráfica: Gràcia ocupa más que los otros tres juntos y era lo que acababa parando el juego
    vaciar() { if (!plano) return; for (const [k, t] of [...trozos]) { trozos.delete(k); if (t) soltar(k, t) } for (const m of Object.values(muros ?? {})) for (const k of ['map', 'normalMap', 'roughnessMap']) m[k]?.dispose(); texturasPiso.forEach(t => t.dispose()) },
    // Devuelve la fracción cargada de lo imprescindible (1 = ya se puede conducir)
    // mira = hacia dónde mira la cámara: lo que queda lejos y a la espalda no se dibuja
    actualizar(x, y, mira) {
      if (!plano) return 0
      const quiero = []
      for (let i = Math.floor((x - calidad.radio) / GRUPO); i <= Math.floor((x + calidad.radio) / GRUPO); i++) for (let j = Math.floor((y - calidad.radio) / GRUPO); j <= Math.floor((y + calidad.radio) / GRUPO); j++) {
        const k = i + '_' + j, d = Math.hypot(Math.max(i * GRUPO - x, 0, x - (i + 1) * GRUPO), Math.max(j * GRUPO - y, 0, y - (j + 1) * GRUPO)); if (d < calidad.radio && disponibles.has(k)) quiero.push([d, k])
      }
      quiero.sort((a, b) => a[0] - b[0])
      for (const [k, t] of trozos) { const [i, j] = k.split('_').map(Number); if (t && Math.hypot((i + .5) * GRUPO - x, (j + .5) * GRUPO - y) > calidad.radio + 400) { trozos.delete(k); soltar(k, t) } }
      for (const [, k] of quiero) if (cargando < 3 && !trozos.has(k)) traer(k)
      const salto = ultimo ? Math.hypot(ultimo.x - x, ultimo.y - y) : 1e9
      const vuelta = ultimo?.mira === undefined || mira === undefined ? 0 : Math.abs(mira - ultimo.mira - 6.283185 * Math.round((mira - ultimo.mira) / 6.283185))
      if (salto > 90) repartir(x, y, true, mira); else if (!reparto && (sucio || vuelta > .45 || salto > Math.max(14, calidad.lod[0] * .2))) repartir(x, y, false, mira)
      seguirReparto()
      const ya = quiero.filter(([d]) => d < 150); return ya.length ? ya.filter(([, k]) => trozos.get(k)).length / ya.length : 0
    },
    ver(visible, conGuia) { grupo.visible = visible; if (guia) guia.visible = conGuia },
    get plano() { return plano },
  }
}
