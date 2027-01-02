// Todos los materiales del juego: suelo y camino en terreno.js, chapa de los coches en pintura.js y el resto aquí, en color plano.
import { Color, MeshLambertMaterial, MeshStandardMaterial, PointsMaterial, CanvasTexture, TextureLoader, DoubleSide, SRGBColorSpace } from 'three'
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
const MONTE = { value: null }
function materialMonte(aire, niebla, [roca, clara] = []) { // con colores: sierra de roca pelada, sin nieve
  const seca = roca !== undefined && roca !== 0x33425a // nieve en lo tendido, roca en lo empinado, glaciar azulado en las hondonadas; la luz propia viene horneada en el azul de la textura
  if (!MONTE.value) { MONTE.value = new TextureLoader().load(new URL('fondos/sierra_nieve.webp', import.meta.url).href); MONTE.value.anisotropy = 8; MONTE.value.flipY = false }
  const x = new MeshLambertMaterial({ fog: false }), u = { uMonte: MONTE, uRel: { value: RELIEVES.fractura }, uRelE: { value: RELIEVES.estratos }, uAire: { value: new Color(aire) }, uNiebla: { value: niebla }, uRocaA: { value: new Color(roca ?? 0) }, uRocaB: { value: new Color(clara ?? 0) } }
  x.customProgramCacheKey = () => 'monte' + seca
  x.onBeforeCompile = s => {
    Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPS;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPS = position;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uMonte, uRel, uRelE; uniform vec3 uAire, uRocaA, uRocaB; uniform float uNiebla; varying vec3 vPS; float luzM = 1.;')
      .replace('#include <color_fragment>', `vec3 mo = texture2D(uMonte, vPS.xz / 6000. + .5).rgb; vec2 nM = mo.xy * 2. - 1.; float nyM = sqrt(max(.02, 1. - dot(nM, nM))), lado = abs(nM.x) > abs(nM.y) ? vPS.z : vPS.x; luzM = mo.b;
        float d1 = texture2D(uRel, vPS.xz / 190.).b, d2 = texture2D(uRel, vec2(lado, vPS.y) / 74.).b, es = texture2D(uRelE, vec2(lado / 260., vPS.y / 120.)).b, d3 = texture2D(uRel, vPS.xz / 31.).b;
        float agarra = smoothstep(.49, .66, nyM + (d1 - .5) * .20 + (d2 - .5) * .36 + (d3 - .5) * .16 - .03 * smoothstep(300., 800., vPS.y)); // la nieve no aguanta en la pared
        vec3 rocaM = mix(vec3(.075, .078, .088), vec3(.27, .25, .235), es * .6 + d2 * .5) * (.55 + .8 * d2); vec3 nieveM = mix(vec3(.74, .83, .96), vec3(.90, .95, 1.02), d1) * (.93 + .12 * d3);
        ${seca ? 'rocaM = mix(uRocaA, uRocaB, es * .65 + d1 * .35) * (.55 + .85 * d2); nieveM = uRocaB * (1.02 + .15 * d3); agarra = smoothstep(.72, .92, nyM + (d1 - .5) * .2); ' : ''}diffuseColor.rgb = mix(rocaM, nieveM, agarra);`)
      .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(nM.x + (d2 - .5) * .35 * (1. - agarra), nyM, nM.y + (d1 - .5) * .22, 0.)).xyz);')
      .replace('#include <opaque_fragment>', `outgoingLight = diffuseColor.rgb * RECIPROCAL_PI * 0. + reflectedLight.directDiffuse * smoothstep(.12, .75, luzM) + reflectedLight.indirectDiffuse * mix(vec3(.55, .66, .92), vec3(1.), luzM) * (.5 + .5 * luzM);
        float lejosM = length(vPS.xz); outgoingLight = mix(outgoingLight, uAire, clamp(uNiebla * smoothstep(500., 2900., lejosM) * (1. - .55 * smoothstep(0., 520., vPS.y)) + .55 * (1. - smoothstep(-10., 110., vPS.y)), 0., .95));\n#include <opaque_fragment>`)
  }
  return x
}
export const materialSierra = (aire, niebla, tipo, colores) => {
  if (tipo === 'monte') return materialMonte(aire, niebla, colores)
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
  const via = mapa.capa && (!terreno.hielo || terreno.fango) ? { curvas: mapa.curvas, tonos: colores.pista } : null // en la nieve virgen el camino no se ve: lo marcan las balizas
  suelo.pintar(colores.suelo, terreno, mediaPista, via); manto.pintar(colores.suelo, terreno, mediaPista, via)
  pista.pintar(colores.pista, terreno, mediaPista); suelo.envMapIntensity = manto.envMapIntensity = terreno.mojado ? .35 : 1 // el barro no refleja el cielo entero: tiene los árboles encima
}
