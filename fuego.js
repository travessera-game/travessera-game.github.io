// Llama de escape: núcleo casi blanco, cuerpo amarillo y puntas rojas. Sale al cambiar de marcha y al soltar gas a muchas vueltas.
import { AdditiveBlending, DoubleSide, Mesh, PlaneGeometry, ShaderMaterial, Group, PointLight } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
const plano = new PlaneGeometry(1, 1).translate(0, -.5, 0).rotateX(-Math.PI / 2), GEO = mergeGeometries([0, 1, 2].map(i => plano.clone().rotateZ(i * Math.PI / 3)))
export function crearFuego(bocas) {
  const m = new ShaderMaterial({ uniforms: { uT: { value: 0 }, uF: { value: 0 } }, transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending,
    vertexShader: 'varying vec2 vU; void main() { vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: /* glsl */`uniform float uT, uF; varying vec2 vU;
      float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); } float n(vec2 p) { vec2 i = floor(p), f = p - i; f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.), f.x), f.y); }
      void main() { float l = 1. - vU.y, r = abs(vU.x - .5) * 2., z = n(vec2(vU.x * 5., l * 4. - uT * 14.)) * .6 + n(vec2(vU.x * 11., l * 9. - uT * 25.)) * .4;
        float k = (1. - l) * (1. - r / (.35 + .5 * (1. - l))) * 1.6 + (z - .5) * (.5 + l) - (1. - uF) * .7; if (k <= .02) discard;
        vec3 c = mix(vec3(.8, .07, .005), vec3(1.7, .62, .05), smoothstep(.05, .4, k)); c = mix(c, vec3(2.6, 2.2, 1.5), smoothstep(.62, 1.1, k)); gl_FragColor = vec4(c * smoothstep(0., .2, k) * uF, 1.); }` })
  const g = new Group(), llamas = bocas.map(([x, y, z]) => { const o = new Mesh(GEO, m); o.position.set(x, y, z); o.frustumCulled = false; g.add(o); return o }); g.visible = false
  let marcha = 0, fuerza = 0, antes = 0
  return { grupo: g, get fuerza() { return fuerza },
    mover(v, acel, t, dt, turbo) {
      const nueva = Math.min(5, Math.floor(Math.max(0, v) / 11)); if (nueva > marcha && acel > 1) fuerza = 1; else if (antes > 3 && acel < -2 && v > 18) fuerza = .85; marcha = nueva; antes = acel
      fuerza = turbo ? 1.25 : Math.max(0, fuerza - dt * 3.6); g.visible = fuerza > .02; if (!g.visible) return
      m.uniforms.uT.value = t; m.uniforms.uF.value = fuerza; for (const o of llamas) o.scale.set(turbo ? .34 : .2, turbo ? .34 : .2, (.35 + Math.min(.75, v * .016)) * (.6 + .4 * fuerza))
    } }
}
// Una sola luz para el coche del jugador: siempre en escena para que no haya que recompilar materiales al encenderse
export function luzFuego(escena) { const l = new PointLight(0xffa040, 0, 7, 2); escena.add(l); return l }
