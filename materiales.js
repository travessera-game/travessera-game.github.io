// Todos los materiales del juego: suelo y camino en terreno.js, chapa de los coches en pintura.js y el resto aquí, en color plano.
import { Color, MeshLambertMaterial, MeshStandardMaterial, PointsMaterial, CanvasTexture, DoubleSide, SRGBColorSpace } from 'three'
import { suelo, pista, manto, HUECO_NIEVE } from './terreno.js'
import { dirSol } from './luces.js'
import { agua, materialAgua } from './agua.js'
import { mapaCromo, ensuciar } from './pintura.js'
import { materialRoca, RELIEVES, TRIPLANAR } from './rocas_material.js'
import { materialVegetal, sombraVegetal, vegetal } from './vegetal.js'
import { ROTULOS } from './escenarios/gracia.js'

const plano = (color, extra) => new MeshLambertMaterial({ color, flatShading: true, ...extra })
const pbr = (color, roughness, metalness = 0, extra) => new MeshStandardMaterial({ color, roughness, metalness, ...extra })
const encima = n => ({ polygonOffset: true, polygonOffsetFactor: -n, polygonOffsetUnits: -n }) // evita parpadeos entre superficies pegadas
const vetas = mapaCromo()

// Rótulos de los comercios: un cartel por fila
function letreros() {
  const l = document.createElement('canvas'), c = l.getContext('2d'), alto = 64
  l.width = 512; l.height = alto * ROTULOS.length
  c.textAlign = 'center'; c.textBaseline = 'middle'
  const fondos = ['#7a4a22', '#1f6b43', '#a33a2a', '#22384f', '#5b1f2b', '#3b3f42', '#6a3560', '#35603a', '#f1ede2']
  ROTULOS.forEach((t, i) => {
    c.fillStyle = fondos[i]; c.fillRect(0, i * alto, 512, alto)
    c.fillStyle = i === 8 ? '#22262a' : '#f7f0de'; c.font = `bold ${i === 8 ? 44 : 42}px Georgia, serif`
    c.fillText(t, 256, i * alto + alto / 2 + 2, 490)
  })
  const x = new CanvasTexture(l); x.colorSpace = SRGBColorSpace; x.anisotropy = 4
  return x
}

export const materiales = {
  suelo, pista, manto,
  charco: materialAgua(), huella: plano(0xffffff, { transparent: true, opacity: .5, depthWrite: false, side: DoubleSide, ...encima(3) }),
  planta: plano(0xffffff, { vertexColors: true }), rotulos: new MeshLambertMaterial({ map: letreros() }),
  copo: new PointsMaterial({ color: 0xffffff, size: .16, fog: false, transparent: true, depthWrite: false }),
  cromo: pbr(0xf2f4f6, 1, 1, { roughnessMap: vetas, metalnessMap: vetas }), // la rugosidad (0,1-0,2) sale del mapa
  cristal: pbr(0x141c24, .08), rueda: pbr(0x1b1b1d, .95), metal: pbr(0xb4b9bf, .35, 1), hueco: pbr(0x0c0c0d, 1),
  faro: pbr(0xfff6dc, .2, 0, { emissive: 0xfff0c8, emissiveIntensity: .5 }), piloto: pbr(0xb01820, .3, 0, { emissive: 0x80000a, emissiveIntensity: .5 }),
  rocaD: materialRoca('D'), rocaJ: materialRoca('J'), rocaN: materialRoca('N'), rocaH: materialRoca('H'),
  vegetal: materialVegetal(),
  amarillo: pbr(0xf2c21a, .45), lona: pbr(0xc05a1e, .9),
}

export const sombraHojas = sombraVegetal()
export const conCoches = new Set() // materiales de los coches, para darles reflejos
export const conReflejos = () => [...Object.values(materiales), ...conCoches].filter(x => x.isMeshStandardMaterial)

// Montaña lejana: cuanta más niebla, más se funde con el color del aire
export const materialSierra = (aire, niebla, tipo, colores) => {
  const x = new MeshLambertMaterial({ vertexColors: true, fog: false }), u = { uRel: { value: RELIEVES[tipo === 'mesa' ? 'estratos' : 'fractura'] }, uAire: { value: new Color(aire) }, uNiebla: { value: tipo === 'mesa' ? niebla : niebla * .5 }, uRocaS: { value: new Color(colores[0]) }, uNieveS: { value: new Color(colores[1]) } }
  x.onBeforeCompile = s => {
    Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPS, vNS;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPS = position; vNS = normal;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uRel; uniform vec3 uAire, uRocaS, uNieveS; uniform float uNiebla; varying vec3 vPS, vNS;' + TRIPLANAR)
      .replace('#include <color_fragment>', '#include <color_fragment>\nvec3 wS = pesos(normalize(vNS)); vec4 r1 = triplanar(uRel, vPS / 210., wS), r2 = triplanar(uRel, vPS / 47., wS); diffuseColor.rgb *= .45 + .75 * r1.w + .4 * (r2.w - .5);' + (tipo === 'pico' ? '\n// La nieve se agarra en lo llano; en lo empinado asoma la roca\nfloat agarraS = smoothstep(.36, .52, normalize(vNS).y + (r1.w - .5) * .6 + (r2.w - .5) * .35 + .08 * smoothstep(0., 500., vPS.y)); diffuseColor.rgb = mix(uRocaS * (.4 + r1.w), uNieveS * (.86 + .22 * r2.w), agarraS);' : ''))
      .replace('#include <normal_fragment_maps>', `normal = normalize(normal - (viewMatrix * vec4(r1.xyz * ${tipo === 'mesa' ? '.9' : '1.5'} + r2.xyz * ${tipo === 'mesa' ? '.5' : '.9'}, 0.)).xyz);`)
      .replace('#include <opaque_fragment>', 'outgoingLight = mix(outgoingLight, uAire, uNiebla * (1. - .25 * smoothstep(0., 400., vPS.y)));\n#include <opaque_fragment>')
  }
  return x
}

// Copos redondos de borde blando, cada uno de su tamaño; los pegados a la cámara no pasan de unos puntos
materiales.copo.onBeforeCompile = s => {
  s.vertexShader = s.vertexShader.replace('#include <fog_vertex>', '#include <fog_vertex>\ngl_PointSize = min(gl_PointSize * (.6 + .9 * fract(float(gl_VertexID) * .618)), 14.);')
  s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.a *= .85 * smoothstep(.5, .12, length(gl_PointCoord - .5));')
}

// Las roderas planas no se pintan donde la nieve ya se hunde de verdad
materiales.huella.onBeforeCompile = s => { s.uniforms.uHuecoNieve = HUECO_NIEVE; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vPlano;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPlano = (modelMatrix * vec4(position, 1.)).xz;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vPlano; uniform vec4 uHuecoNieve;').replace('#include <color_fragment>', '#include <color_fragment>\nif (uHuecoNieve.w > 0. && max(abs(vPlano.x - uHuecoNieve.x), abs(-vPlano.y - uHuecoNieve.y)) < uHuecoNieve.z) discard;') }
export function pintarMapa(mapa) {
  const { colores, terreno, mediaPista } = mapa
  materiales.huella.opacity = terreno.hielo ? .8 : .3; materiales.charco.color.set(colores.charco); materiales.charco.envMapIntensity = mapa.agua.refleja ?? 1.1; materiales.huella.color.set(mapa.huella)
  ensuciar(mapa, dirSol(mapa)); agua.pintarMapa(mapa); vegetal.pintarMapa(mapa); materiales.vegetal.envMapIntensity = mapa.ciudad ? .22 : .5
  const via = mapa.capa && !terreno.hielo ? { curvas: mapa.curvas, tonos: colores.pista } : null // en la nieve el camino no se ve: lo marcan las balizas
  suelo.pintar(colores.suelo, terreno, mediaPista, via); manto.pintar(colores.suelo, terreno, mediaPista, via)
  pista.pintar(colores.pista, terreno, mediaPista); suelo.envMapIntensity = manto.envMapIntensity = terreno.mojado ? .35 : 1 // el barro no refleja el cielo entero: tiene los árboles encima
}
