// Cielo: foto real de 360° (Poly Haven, CC0; preparadas con scripts/cielos.py) girada para que su sol caiga donde está el del mapa. Mientras llega la foto se ve uno calculado
import { BackSide, Color, LinearFilter, Mesh, ShaderMaterial, SphereGeometry, SRGBColorSpace, TextureLoader, Vector3 } from 'three'
// alto y u = dónde está el sol en la foto; pie = color del horizonte; brillo = cuánto se sube al ponerla
export const FOTOS = {
  nubes: { alto: 47.9, u: .5951, pie: [.285, .305, .371], brillo: 1.7 }, raso: { sube: 1.35, alto: 28.3, u: .5973, pie: [.31, .391, .486], brillo: 1.7 }, cumulos: { alto: 43, u: .6005, pie: [.314, .335, .298], brillo: 1.45 }, frio: { alto: 29, u: .6007, pie: [.428, .567, .675], brillo: 1.35 },
  ocaso: { alto: 8, u: .6068, pie: [.364, .3, .259], brillo: 1.25 }, luna: { alto: 17, u: .599, pie: [.269, .319, .378], brillo: .075 }, cubierto: { alto: 64, u: .2555, pie: [.36, .361, .386], brillo: .62 },
}
const FILAS = 1064 / 2048 * 180, cargas = new Map(), hechos = new Map()
export function fotoCielo(n) {
  if (!cargas.has(n)) cargas.set(n, new TextureLoader().loadAsync(new URL(`fondos/cielo_${n}.webp`, import.meta.url).href).then(tex => {
    tex.colorSpace = SRGBColorSpace; tex.generateMipmaps = false; tex.minFilter = LinearFilter; tex.anisotropy = 1
    const c = document.createElement('canvas'); c.width = 512; c.height = 133; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(tex.image, 0, 0, 512, 133); return { tex, w: 512, h: 133, pix: g.getImageData(0, 0, 512, 133).data }
  }).catch(e => { console.error('No se ha podido cargar el cielo', n, e); return null }))
  return cargas.get(n)
}
// El mapa con la foto que le toca (hora y tiempo que hace) y la bruma del color de su horizonte
export function conFoto(mapa, noche) {
  if (hechos.has(mapa)) return hechos.get(mapa)
  const n = mapa.nubes === 1 ? 'cubierto' : mapa.foto, f = { n, ...FOTOS[n] }; if (n === 'cubierto' && noche) f.brillo = .05
  const pie = new Color(...f.pie.map(v => v * f.brillo * 1.25)), m = { ...mapa, cieloFoto: f, bruma: { ...mapa.bruma, color: new Color(mapa.bruma.color).lerp(pie, n === 'cubierto' ? .35 : .6).getHex() } }
  hechos.set(mapa, m); return m
}
export const giroFoto = (f, sol) => f.u - (Math.atan2(sol.z, sol.x) / (2 * Math.PI) + .5)
export function crearCielo(escena) {
  const u = { uAlto: { value: new Color() }, uBajo: { value: new Color() }, uSol: { value: new Vector3() }, uLuz: { value: new Color() }, uFoto: { value: null }, uHay: { value: 0 }, uGiro: { value: 0 }, uBrillo: { value: 1 }, uTinte: { value: new Color() }, uVelo: { value: 0 } }
  const m = new Mesh(new SphereGeometry(3000, 32, 24), new ShaderMaterial({ uniforms: u, side: BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: /* glsl */`varying vec3 vD; uniform vec3 uAlto, uBajo, uSol, uLuz, uTinte; uniform sampler2D uFoto; uniform float uHay, uGiro, uBrillo, uVelo;
      void main() { vec3 d = normalize(vD); float y = max(d.y, 0.), s = max(0., dot(d, uSol));
        vec3 c = mix(uBajo, uAlto, pow(smoothstep(0., .75, y), .62));
        if (uHay > .5) {
          vec2 q = vec2(fract(atan(d.z, d.x) / 6.2831853 + .5 + uGiro), 1. - (90. - degrees(asin(clamp(d.y, -.03, 1.)))) / ${FILAS.toFixed(4)});
          c = texture2D(uFoto, q).rgb * uBrillo * uTinte; c += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5) / 255. * uBrillo;
          c = mix(uBajo, c, smoothstep(-.01, .085, d.y) * (1. - uVelo)); // el horizonte se funde con la bruma
        }
        c += uLuz * (.35 * pow(s, 90.) + 9. * smoothstep(.99985, .99992, s)) * (1. - uVelo);
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` }))
  m.renderOrder = -1; m.frustumCulled = false
  m.onBeforeRender = (_, __, camara) => { m.matrixWorld.setPosition(camara.position); m.modelViewMatrix.multiplyMatrices(camara.matrixWorldInverse, m.matrixWorld) }
  escena.add(m); let turno = 0
  return { mover() {}, pintarMapa({ colores, bruma, sol, ciudad, cieloFoto: f, tinteCielo }, hacia) {
    const mio = ++turno, el = f.alto * Math.PI / 180, az = Math.atan2(hacia.z, hacia.x); u.uAlto.value.set(colores.cielo).multiplyScalar(.92); u.uBajo.value.set(bruma.color); u.uSol.value.set(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az))
    u.uLuz.value.set(sol.color).multiplyScalar(f.n === 'cubierto' ? 0 : Math.min(1, sol.fuerza / 2.2)); u.uGiro.value = giroFoto(f, hacia); u.uBrillo.value = f.brillo * (f.sube ?? 1) * (ciudad && f.n === 'nubes' ? 1.55 : ciudad && f.n === 'luna' ? .85 : 1); u.uTinte.value.set(f.n === 'luna' ? ciudad ? 0xc8b9b4 : 0x9fb6ff : tinteCielo ?? 0xffffff); u.uVelo.value = bruma.lejos < 200 ? .85 : 0; u.uHay.value = 0
    fotoCielo(f.n).then(r => { if (r && mio === turno) { u.uFoto.value = r.tex; u.uHay.value = 1 } })
  } }
}
