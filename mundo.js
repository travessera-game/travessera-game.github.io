// Dibuja el escenario infinito: terreno, camino, agua, lo que se reparte por los lados y montañas al fondo.
// Solo se calcula lo que va apareciendo por delante. Sirve para cualquier mapa de escenarios/.
import { Group, Mesh, BufferGeometry, BufferAttribute, Float32BufferAttribute, RingGeometry, PlaneGeometry, InstancedMesh, Object3D, Color } from 'three'
import { materiales as m, materialSierra, sombraHojas } from './materiales.js'
import { sitio, porFila as cuantas } from './reparto.js'
import { crearRocas } from './rocas.js'
import { suave, ruido, fbm } from './ruido.js'
import { PASO } from './relieve.js'
import { centro, azar, charco, rioCerca, alturaRio, cadaCharco } from './trazado.js'

const DELANTE = 151 // filas de terreno por delante; por detrás, 5 en carrera y tantas como delante en modo libre

function indices(filas, columnas) {
  const caras = []
  for (let i = 0; i < filas - 1; i++) for (let j = 0; j < columnas - 1; j++) {
    const a = i * columnas + j, b = a + columnas
    caras.push(a, a + 1, b, a + 1, b + 1, b)
  }
  return caras
}
const punto3 = n => new BufferAttribute(new Float32Array(n * 3), 3)

// Malla de FILAS x cols que sigue el camino; cols son distancias al centro
function crearTira(material, cols, altura, ATRAS) {
  const FILAS = DELANTE + ATRAS, n = cols.length, pos = punto3(FILAS * n), nor = punto3(FILAS * n)
  const malla = new Mesh(new BufferGeometry().setAttribute('position', pos).setAttribute('normal', nor).setIndex(indices(FILAS, n)), material)
  malla.frustumCulled = false; malla.receiveShadow = true
  return { malla, colocar(base, previa) {
    const nuevas = previa === null || base < previa ? FILAS : Math.min(FILAS, (base - previa) / PASO)
    if (nuevas < FILAS) for (const a of [pos.array, nor.array]) a.copyWithin(0, nuevas * n * 3)
    for (let i = 0; i < FILAS; i++) for (let j = 0; j < n; j++) {
      const k = i * n + j
      if (i < FILAS - nuevas) { pos.setZ(k, (ATRAS - i) * PASO); continue }
      const s = base + (i - ATRAS) * PASO, d = cols[j], e = 3
      const dx = (altura(d + e, s) - altura(d - e, s)) / (2 * e), dz = -(altura(d, s + e) - altura(d, s - e)) / (2 * e), l = Math.hypot(dx, 1, dz)
      pos.setXYZ(k, centro(s) + d, altura(d, s), (ATRAS - i) * PASO); nor.setXYZ(k, -dx / l, 1 / l, -dz / l)
    }
    pos.needsUpdate = nor.needsUpdate = true
  } }
}

/* Reparto de cosas por el escenario. Cada especie:
   geos = variantes; paso = metros entre filas; n = unidades por fila y lado; desde/hasta = distancia al centro;
   alcance = hasta dónde se dibuja; escala = [min, max]; claros = parte del terreno que queda vacía; tintes = colores al azar;
   fijo = sin azar en la posición (con offset); alineado = gira con la calle; frente = mira siempre al que llega;
   cruza = una sola pieza de lado a lado; roca = familia modelada en Blender (rocas.js); hueco(k) = filas que se saltan */
const aux = new Object3D(), tinte = new Color()
function crearEspecie(e, semilla, suelo, atras) {
  const porFila = cuantas(e), detras = atras ? e.alcance : 40, filas = Math.ceil((e.alcance + detras) / e.paso) + 1
  const mallas = e.geos.map(g => { const i = new InstancedMesh(g, m[e.material ?? 'planta'], filas * porFila); i.frustumCulled = false; i.castShadow = i.receiveShadow = true; if (e.material === 'vegetal') i.customDepthMaterial = sombraHojas; i.setColorAt(0, tinte.set(0xffffff)); return i })
  const vivas = new Map() // fila -> piezas ya colocadas
  let ancla = 0, ultima = null

  function pieza(k, q) {
    const p = sitio(e, semilla, k, q, suelo)
    if (!p) return null
    aux.position.set(p.x, p.y, ancla - p.s); aux.rotation.set(p.rx, p.ry, p.rz); aux.scale.setScalar(p.escala); aux.updateMatrix()
    if (e.tintes) tinte.set(e.tintes[Math.floor(p.azar7 * e.tintes.length)])
    else tinte.setScalar(p.claro)
    return { v: p.v, matriz: aux.matrix.toArray(), color: tinte.toArray() }
  }
  return { mallas, reiniciar() { ultima = null }, colocar(base) {
    if (ultima === null || base - ancla > 20000) { ancla = base; ultima = null; vivas.clear() }
    for (const i of mallas) i.position.z = base - ancla
    const k0 = Math.floor((base - detras) / e.paso), k1 = k0 + filas - 1
    if (k1 === ultima) return
    ultima = k1
    for (const k of vivas.keys()) if (k < k0 || k > k1) vivas.delete(k)
    for (let k = k0; k <= k1; k++) if (!vivas.has(k)) vivas.set(k, e.hueco?.(k) ? [] : Array.from({ length: porFila }, (_, q) => pieza(k, q)).filter(Boolean))
    const cuenta = mallas.map(() => 0)
    for (const fila of vivas.values()) for (const { v, matriz, color } of fila) {
      const i = cuenta[v]++
      mallas[v].instanceMatrix.array.set(matriz, i * 16); mallas[v].instanceColor.array.set(color, i * 3)
    }
    mallas.forEach((i, v) => { i.count = cuenta[v]; i.instanceMatrix.needsUpdate = i.instanceColor.needsUpdate = true })
  } }
}

// Montañas lejanas: tres cordilleras, cada una más alta, más lejos y más fundida con el aire
const FORMA = {
  mesa: (x, z) => { const n = fbm(x, z); return suave(.47, .52, n) * (.6 + .4 * ruido(x * .7, z * .7)) + suave(.36, .47, n) * .25 },
  pico: (x, z) => .25 + .75 * (1 - Math.abs(2 * fbm(x, z) - 1)) ** 3 * (.55 + .45 * ruido(x * 3, z * 3)),
  cerro: (x, z) => fbm(x * 1.3, z * 1.3) ** 1.4 * 1.5,
}
// Sierra nevada: terreno levantado y erosionado de antemano (herramientas: luz/monte.py). Cabecera [gajos, anillos] y alturas en decímetros, de dentro afuera
function sierraErosionada(bruma, colores, escala) {
  const g = new Group(), geo = new BufferGeometry(), malla = new Mesh(geo, materialSierra(bruma.color, .5, 'monte', colores)); malla.frustumCulled = false; malla.visible = false; g.add(malla)
  fetch(new URL('fondos/sierra_nieve.bin', import.meta.url).href).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer() }).then(b => {
    const d = new Int16Array(b), [G, A] = d, pos = new Float32Array(A * (G + 1) * 3)
    for (let i = 0, k = 0; i < A; i++) for (let j = 0; j <= G; j++, k += 3) { const r = 800 * (2850 / 800) ** (i / (A - 1)), a = j / G * 2 * Math.PI; pos[k] = Math.cos(a) * r; pos[k + 1] = d[2 + i * G + j % G] / 10 * escala - 14; pos[k + 2] = Math.sin(a) * r }
    geo.setAttribute('position', new Float32BufferAttribute(pos, 3)).setIndex(indices(A, G + 1)); geo.computeVertexNormals(); malla.visible = true
  }).catch(e => console.error('Sin sierra', e))
  return g
}
function crearSierra({ tipo, alto, colores }, bruma) {
  if (tipo === 'monte') return sierraErosionada(bruma, colores, alto / 690)
  const g = new Group(), [abajo, arriba] = colores.map(c => new Color(c)), c = new Color(), GAJOS = 420, ANILLOS = 22
  for (const [R, niebla, escala] of [[1000, .42, .5], [1450, .62, .85], [2000, .78, 1.3]]) {
    const pos = [], col = []
    for (let i = 0; i < ANILLOS; i++) for (let j = 0; j <= GAJOS; j++) {
      const a = (j % GAJOS) / GAJOS * 2 * Math.PI, t = i / (ANILLOS - 1), r = R * (1 + t * .35), x = Math.cos(a) * r, z = Math.sin(a) * r
      const h = (FORMA[tipo](x / R * 4 + R, z / R * 4 + 50) + (fbm(x / R * 22, z / R * 22 + R) - .5) * (tipo === 'mesa' ? .13 : .34) - (tipo === 'mesa' ? 0 : .16 * Math.abs(2 * fbm(x / R * 11 + 7, z / R * 11 + R) - 1))) * Math.sin(Math.PI * Math.min(1, .05 + t * .95))
      pos.push(x, h * alto * escala - 12, z)
      c.copy(abajo).lerp(arriba, suave(.42, .6, h + (azar(i * 7 + j) - .5) * .12)); col.push(c.r, c.g, c.b)
    }
    const geo = new BufferGeometry().setAttribute('position', new Float32BufferAttribute(pos, 3)).setAttribute('color', new Float32BufferAttribute(col, 3)).setIndex(indices(ANILLOS, GAJOS + 1))
    geo.computeVertexNormals(); const malla = new Mesh(geo, materialSierra(bruma.color, niebla, tipo, colores))
    malla.frustumCulled = false
    g.add(malla)
  }
  return g
}

function crearEscenario(mapa, suelo, libre) {
  const ATRAS = libre ? DELANTE : 5
  const grupo = new Group(), ancho = mapa.mediaPista
  const tiras = [crearTira(m.suelo, suelo.cols, mapa.capa ? (d, s) => suelo.altura(d, s) + suelo.capa(d, s) : suelo.altura, ATRAS), ...(mapa.capa ? [] : [crearTira(m.pista, [-ancho, ancho], (d, s) => suelo.altura(0, s) + .03, ATRAS)])] // con nieve, arena o barro encima, el camino lo pinta el propio suelo
  const especies = mapa.especies.map((e, i) => e.roca ? crearRocas(e, i + 1, suelo, grupo, libre, (libre ? 150 : mapa.limite) + 8) : crearEspecie(e, i + 1, suelo, libre)), sierra = crearSierra(mapa.sierra, mapa.bruma)
  // El charco se amolda al suelo; el río es una lámina plana que tapa la hondonada
  const disco = new RingGeometry(.001, 1, 28, 6).rotateX(-Math.PI / 2)
  const orilla = (g, f) => g.setAttribute('aOrilla', new Float32BufferAttribute(Array.from({ length: g.attributes.position.count }, (_, i) => f(g.attributes.position, i)), 1))
  orilla(disco, (p, i) => Math.hypot(p.getX(i), p.getZ(i)))
  const charcos = Array.from({ length: Math.ceil((libre ? 2100 : 1250) / cadaCharco()) + 1 }).map(() => new Mesh(disco.clone(), m.charco))
  const rio = new Mesh(orilla(new PlaneGeometry(700, 34, 1, 8).rotateX(-Math.PI / 2), (p, i) => Math.abs(p.getZ(i)) / 17), m.charco)
  rio.visible = Boolean(mapa.rio); rio.frustumCulled = false
  grupo.add(...tiras.map(t => t.malla), ...especies.flatMap(e => e.mallas ?? []), sierra, ...charcos, rio)

  const laminas = [...charcos, rio]
  return { grupo, sierra, laminas,
    // Altura del agua que tiene delante la cámara, o null
    altura(s, base) { let m = 110, y = null; charcos.forEach(o => { const q = o.userData; if (q.s && Math.abs(q.s - s - 20) < m) { m = Math.abs(q.s - s - 20); y = q.y } }); if (rio.visible && Math.abs(base - rio.position.z - s - 20) < m) y = rio.position.y; return y }, detalle(f) { especies.forEach(e => e.detalle?.(f)) }, plantas(f) { especies.forEach(e => e.plantas?.(f)) }, colocar(base, previa) {
    tiras.forEach(t => t.colocar(base, previa))
    especies.forEach(e => { if (previa === null) e.reiniciar(); e.colocar(base) })
    const k0 = Math.floor((base - (libre ? 1000 : 230)) / cadaCharco())
    charcos.forEach((malla, i) => {
      const c = charco(k0 + i); malla.userData = { s: c.s, y: suelo.enMalla(c.x - centro(c.s), c.s) + .06 }; const p = malla.geometry.attributes.position, q = disco.attributes.position
      for (let v = 0; v < p.count; v++) {
        const s = c.s - q.getZ(v) * c.rs, x = c.x + q.getX(v) * c.rx
        p.setXYZ(v, x, suelo.enMalla(x - centro(s), s) + .06, base - s)
      }
      p.needsUpdate = true; malla.frustumCulled = false
    })
    if (mapa.rio) { const s = rioCerca(base + (libre ? 0 : 350)); rio.position.set(centro(s), alturaRio(s), base - s) }
  } }
}

export function crearMundo(escena) {
  const hechos = new Map()
  let base = null, actual, factor = 1, parte = 1
  return {
    cambiar(mapa, suelo, libre) {
      const clave = mapa.titulo + Boolean(libre)
      if (actual) actual.grupo.visible = false
      if (!hechos.has(clave)) { hechos.set(clave, crearEscenario(mapa, suelo, libre)); hechos.get(clave).detalle(factor); hechos.get(clave).plantas(parte); escena.add(hechos.get(clave).grupo) }
      actual = hechos.get(clave); actual.grupo.visible = true
      base = null
    },
    calidad({ rocas }) { factor = rocas; for (const e of hechos.values()) e.detalle(factor) },
    plantas(f) { if (f !== parte) { parte = f; for (const e of hechos.values()) e.plantas(f) } },
    agua: (s, base) => actual?.grupo.visible ? { y: actual.altura(s, base), laminas: actual.laminas } : null,
    ocultar() { if (actual) actual.grupo.visible = false },
    // Devuelve la s que se dibuja en z = 0: así las coordenadas nunca crecen y no hay temblores tras muchos km
    colocar(s, x) {
      const nueva = Math.floor(s / PASO) * PASO
      actual.sierra.position.set(x * .85, 0, nueva - s) // tan lejos que casi no se mueve
      if (nueva !== base) { actual.colocar(nueva, base); base = nueva }
      return base
    },
  }
}
