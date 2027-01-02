// Dibujo del tráfico: una malla instanciada por modelo, con ruedas que giran, taxis negros y amarillos y luz de freno
import { BufferAttribute, Color, DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh, Matrix4, MeshStandardMaterial, SRGBColorSpace, TextureLoader, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { cargarAparcados } from './aparcados.js'
import { conCoches } from './materiales.js'
import { hoja } from './pintura.js'
import { CHAPA, fichaCoche } from './carro_glsl.js'
import { MOTOS, crearTrafico, chocarTrafico } from './trafico.js'
import { mecer } from './dinamica.js'
export const TRAFICOS = { Nada: 0, Poco: 12, Normal: 26, Mucho: 32 }
const MAX = 48, url = f => new URL(f, import.meta.url).href
const PINTURA = [0xb9b9b5, 0xb9b9b5, 0x8d9196, 0x4a4d52, 0x15161a, 0x15161a, 0x24344f, 0x1c4a5c, 0x7d1512, 0x6e6a5c, 0x3c4a40].map(c => new Color(c))
// Radio, semiancho, ejes y vía de las ruedas de los coches propios (scripts/aparcados.mjs)
const MED = { urbano: [.32, .215, [-1.24, 1.22], .755], suv: [.42, .285, [-1.35, 1.32], .83], furgoneta: [.34, .215, [-1.4, 1.36], .77] }
// tipo: los coches propios llevan la misma plantilla que los aparcados
function material(mapa, chapa, tipo) {
  const [a, b, l] = tipo ? hoja(tipo) : [], ficha = tipo && fichaCoche({ uMasc: { value: a }, uDesg: { value: b }, uLuces: { value: l } }, tipo)
  const m = new MeshStandardMaterial({ roughness: .5, map: mapa ?? null, vertexColors: !mapa, envMap: [...conCoches].find(q => q.envMap)?.envMap ?? null }); conCoches.add(m) // reflejan el cielo como los demás coches
  m.onBeforeCompile = s => {
    if (mapa) s.uniforms.uChapa = { value: chapa }; if (tipo) Object.assign(s.uniforms, ficha)
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec3 aEje, iPinta, iCoche, iMece; varying vec3 vPinta, vLocal, vCaraL, vOjoL; varying float vFreno, vRueda, vMarca; ${mapa ? '' : 'attribute float aRug, aTinte; varying vec2 vRugT;'}
      vec2 rodar(vec2 p, float a) { float s = sin(a), c = cos(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }
      // iMece = (rueda delantera, morro arriba, tumbada): solo se inclina la carrocería; las ruedas siguen en el suelo
      vec3 inclina(vec3 p) { p.yz = rodar(p.yz, iMece.y); p.xy = rodar(p.xy, iMece.z); return p; }`)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nif (aEje.z > .5) objectNormal.yz = rodar(objectNormal.yz, -iCoche.x / max(.2, aEje.x));\nif (aEje.z > .5 && aEje.y < 0.) objectNormal.xz = rodar(objectNormal.xz, iMece.x); else if (aEje.z < .5) objectNormal = inclina(objectNormal);')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nif (aEje.z > .5) transformed.yz = rodar(transformed.yz - aEje.xy, -iCoche.x / max(.2, aEje.x)) + aEje.xy;
        if (aEje.z > .5 && aEje.y < 0.) { vec2 centro = vec2(aEje.z > 1.5 ? 0. : sign(position.x) * aEje.z, aEje.y); transformed.xz = rodar(transformed.xz - centro, iMece.x) + centro; } else if (aEje.z < .5 && position.y > .016) transformed = inclina(transformed - vec3(0., .35, 0.)) + vec3(0., .35, 0.);
        vPinta = iPinta; vLocal = position; vCaraL = normal; vOjoL = (vec4((modelMatrix * instanceMatrix * vec4(position, 1.)).xyz - cameraPosition, 0.) * (modelMatrix * instanceMatrix)).xyz; vFreno = iCoche.y; vMarca = iCoche.z; vRueda = step(.5, aEje.z); ${mapa ? '' : 'vRugT = vec2(aRug, aTinte);'}`)
    // La goma, la chapa y el cristal responden distinto a la luz
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vPinta, vLocal, vCaraL, vOjoL; varying float vFreno, vRueda, vMarca; ${mapa ? 'uniform sampler2D uChapa;' : 'varying vec2 vRugT;'}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float chapa = ${mapa ? 'texture2D(uChapa, vMapUv).r * (1. - vRueda)' : 'step(.99, vRugT.y)'}; vec3 pinta = vPinta;
        if (vMarca > .5 && vMarca < 1.5) pinta = abs(vLocal.x) > .62 && vLocal.z > -.62 && vLocal.z < 1.25 && vLocal.y < .98 ? vec3(.86, .52, .02) : vec3(.012);
        if (vMarca > 1.5 && vMarca < 2.5) pinta = vLocal.y > .50 && vLocal.y < .86 && abs(vLocal.x) > .5 ? (fract(vLocal.z / .62) < .5 == vLocal.y > .68 ? vec3(.02, .10, .42) : vec3(.72)) : vec3(.74); // patrulla inventada: blanca con damero azul
        // taxi de Barcelona: negro con las puertas amarillas
        ${mapa ? 'float lum = max(max(diffuseColor.r, diffuseColor.g), diffuseColor.b); diffuseColor.rgb = mix(diffuseColor.rgb, pinta * min(1.15, .35 + lum * .95), chapa);' : 'diffuseColor.rgb = mix(vColor, pinta, chapa);'}
        float rojo = smoothstep(.12, .3, diffuseColor.r - max(diffuseColor.g, diffuseColor.b) * 1.5) * (1. - chapa) * step(vMarca > 2.5 ? .7 : 1.2, vLocal.z)${tipo ? ' * 0.' : ''};`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor = ${mapa ? 'mix(mix(.16, .8, vRueda), .20, chapa)' : 'mix(vRugT.x, .20, chapa)'};`).replace('#include <metalnessmap_fragment>', 'float metalnessFactor = .35 * chapa;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(1., .03, .02) * rojo * (.25 + 1.8 * vFreno);')
  }
  const antes = m.onBeforeCompile
  if (tipo) m.onBeforeCompile = s => { antes(s); s.fragmentShader = s.fragmentShader.replace('#include <envmap_physical_pars_fragment>', '#include <envmap_physical_pars_fragment>' + CHAPA).replace('float metalnessFactor = .35 * chapa;', `chapaC(vLocal, normalize(vCaraL), normalize(vOjoL), inverseTransformDirection(normalize(-vViewPosition), viewMatrix), inverseTransformDirection(normalize(vNormal), viewMatrix), length(vViewPosition), chapa, vFreno, 1., diffuseColor.rgb, roughnessFactor); float metalnessFactor = metalC;`)
    .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= hondo; reflectedLight.indirectSpecular *= hondo;').replace('vec3 outgoingLight =', 'totalEmissiveRadiance += brillaC;\nvec3 outgoingLight =') }
  m.customProgramCacheKey = () => 'trafico' + Boolean(mapa) + Boolean(tipo); return m
}
// aEje.z = 1 en las ruedas pasa a ser la distancia del centro de la rueda al eje del coche: así las de delante doblan sobre sí mismas
function conVia(e, p) {
  let a = 0, n = 0; for (let i = 0; i < e.count; i++) if (e.getZ(i) > .5) { a += Math.abs(p.getX(i)); n++ }
  const r = new Float32Array(e.count * 3), via = Math.max(.55, a / Math.max(1, n)); for (let i = 0; i < e.count; i++) r.set([e.getX(i), e.getY(i), e.getZ(i) > .5 ? via : 0], i * 3); return new BufferAttribute(r, 3)
}
async function cargarModelos() {
  const T = new TextureLoader(), [{ scene }, propios] = await Promise.all([new GLTFLoader().loadAsync(url('trafico.glb')), cargarAparcados()]), r = {}, propio = material()
  for (const n of ['hatchback', 'bus', 'ambulancia']) {
    const [a, b] = await Promise.all([T.loadAsync(url(`texturas/trafico_${n}.webp`)), T.loadAsync(url(`texturas/trafico_${n}_m.webp`))]); a.colorSpace = SRGBColorSpace; a.flipY = b.flipY = false; a.anisotropy = 8
    const g = scene.getObjectByName(n).geometry; g.setAttribute('aEje', conVia(g.attributes._eje ?? g.attributes._EJE, g.attributes.position)); r[n] = [g, material(a, b)]
  }
  r.taxi = [r.hatchback[0].clone(), r.hatchback[1]]; r.policia = [r.hatchback[0].clone(), r.hatchback[1]]
  for (const [n, [R, A, ejes, via]] of Object.entries(MED)) {
    const g = propios['COCHE_' + n][0].clone(), p = g.attributes.position, e = new Float32Array(p.count * 3)
    for (let i = 0; i < p.count; i++) { const x = Math.abs(p.getX(i)), z0 = ejes.find(z => Math.hypot(p.getY(i) - R, p.getZ(i) - z) < R + .004 && x > via - A / 2 - .004 && x < via + A / 2 + .004); if (z0 !== undefined) e.set([R, z0, via], i * 3) }
    g.setAttribute('aEje', new BufferAttribute(e, 3)); r[n] = [g, material(null, null, n)]
  }
  // scripts/motos.mjs: las motos salen con piloto; _sola es la que nadie lleva
  for (const n of MOTOS) { r[n] = [propios[`COCHE_${n}_piloto`][0], propio]; r[n + '_sola'] = [propios['COCHE_' + n][0].clone(), propio] }
  r.monovolumen = [propios.COCHE_monovolumen[0], propio]
  return r
}
export function crearVistaTrafico(escena) {
  let sim = null, cuantos = TRAFICOS.Normal, mallas, promesa
  const m = new Matrix4(), tumba = new Matrix4(), f = new Vector3(), d = new Vector3(), w = new Vector3()
  const cargar = () => promesa ??= cargarModelos().then(r => { mallas = Object.fromEntries(Object.entries(r).map(([n, [g, mat]]) => {
    const i = new InstancedMesh(g, mat, MAX); i.instanceMatrix.setUsage(DynamicDrawUsage); i.frustumCulled = false; i.castShadow = i.receiveShadow = true; i.count = 0
    for (const a of ['iPinta', 'iCoche', 'iMece']) g.setAttribute(a, new InstancedBufferAttribute(new Float32Array(MAX * 3), 3).setUsage(DynamicDrawUsage)); escena.add(i); return [n, i]
  })) }).catch(e => console.error('No se ha podido cargar el tráfico', e)) // el juego sigue sin él
  return {
    densidad(n) { cuantos = TRAFICOS[n] ?? TRAFICOS.Normal; sim?.poner(cuantos) },
    cambiar(red) { sim = red ? crearTrafico(red, cuantos) : null; for (const i of Object.values(mallas ?? {})) i.count = 0; if (sim) cargar() },
    coches: () => sim?.coches ?? [],
    chocar: (yo, mas = []) => sim ? chocarTrafico(yo, [...sim.coches, ...mas]) : 0, quitar: c => sim?.quitar(c),
    // aparte: coches que no son del tráfico pero se dibujan igual (patrullas, el que llevas, los que has dejado)
    mover(foco, otros, gente, plano, dt, aparte = []) {
      if (!sim || !mallas) return
      sim.avanzar(foco, otros, gente, dt); const cuenta = {}
      for (const c of [...sim.coches, ...aparte]) {
        const dos = MOTOS.has(c.modelo), cual = dos && c.sola ? c.modelo + '_sola' : c.modelo, malla = mallas[cual]; if ((cuenta[cual] ?? -1) >= MAX - 1) continue; const i = cuenta[cual] = (cuenta[cual] ?? -1) + 1, sen = Math.sin(c.ang), cos = Math.cos(c.ang), l = c.largo * .32, h0 = plano.altura(c.x + sen * l, c.y + cos * l), h1 = plano.altura(c.x - sen * l, c.y - cos * l)
        f.set(sen, (h0 - h1) / (2 * l), -cos).normalize(); d.set(cos, 0, sen); w.crossVectors(d, f); m.makeBasis(d, w, f.negate()); m.setPosition(c.x, c.alto ?? (h0 + h1) / 2 + .07, -c.y);
        const p = c.modelo === 'bus' ? { r: .52, g: .02, b: .02 } : c.pintura ? { r: c.pintura[0], g: c.pintura[1], b: c.pintura[2] } : PINTURA[Math.floor(c.tinte * PINTURA.length)], a = malla.geometry.attributes
        a.iPinta.setXYZ(i, p.r, p.g, p.b); a.iCoche.setXYZ(i, c.rueda, c.freno ? 1 : 0, c.modelo === 'taxi' ? 1 : c.modelo === 'policia' ? 2 : dos ? 3 : 0)
        // Volante y balanceo: los del jugador los da la conducción; los demás salen de cómo se han movido
        const k = c.mece ??= { p: 0, r: 0, vp: 0, vr: 0 }; let vol = c.volante, ax = c.ax, ay = c.ay
        if (vol === undefined) { const gira = dt && k.a !== undefined ? Math.atan2(Math.sin(c.ang - k.a), Math.cos(c.ang - k.a)) / dt : 0, v = c.v ?? 0; ax = dt && k.v !== undefined ? (v - k.v) / dt : 0; ay = v * gira; k.a = c.ang; k.v = v; const pide = Math.abs(v) > .4 ? Math.max(-.6, Math.min(.6, Math.atan(c.largo * .6 * gira / v))) : k.d ?? 0; vol = k.d = (k.d ?? 0) + (pide - (k.d ?? 0)) * Math.min(1, 8 * dt) }
        mecer(c, ax, ay, dt, c.modelo === 'bus' ? .7 : 1); if (dos) { k.l = (k.l ?? 0) + (-Math.atan(Math.max(-9, Math.min(9, ay ?? 0)) / 9.81) - (k.l ?? 0)) * Math.min(1, 7 * dt); m.multiply(tumba.makeRotationZ(k.l)) } // la moto entera se tumba hacia dentro de la curva
        malla.setMatrixAt(i, m); dos ? a.iMece.setXYZ(i, vol * .4, k.p * .5, 0) : a.iMece.setXYZ(i, vol, k.p, k.r)
      }
      for (const [n, i] of Object.entries(mallas)) { i.count = (cuenta[n] ?? -1) + 1; if (i.count) for (const a of [i.instanceMatrix, i.geometry.attributes.iPinta, i.geometry.attributes.iCoche, i.geometry.attributes.iMece]) a.needsUpdate = true }
    },
  }
}
