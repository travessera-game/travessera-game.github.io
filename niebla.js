// Niebla volumétrica: catorce pasos por rayo, más juntos cerca, con rayos de sol donde el mapa de sombras deja pasar luz. Más densa cerca del suelo y a lo lejos, con ruido lento. Solo en Alta y Ultra.
import { Color, Matrix4, Vector3, Vector4 } from 'three'
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js'

const datos = { tDiffuse: { value: null }, tDepth: { value: null }, uProy: { value: new Matrix4() }, uVista: { value: new Matrix4() }, uOjo: { value: new Vector3() }, uSol: { value: new Vector3() }, uColor: { value: new Color() }, uLuz: { value: new Color() }, uSuelo: { value: 0 }, uBase: { value: 0 }, uT: { value: 0 }, uDensa: { value: 0 }, uAlto: { value: 6 }, uLejos: { value: 600 }, tSombra: { value: null }, uSombra: { value: new Matrix4() }, uHay: { value: 0 }, uGrado: { value: new Vector4(1, 1, 0, .25) }, uTono: { value: new Color(1, 1, 1) } }
const fragmentShader = /* glsl */`
#include <packing>
uniform sampler2D tDiffuse, tDepth, tSombra; uniform mat4 uSombra; uniform float uHay; uniform vec4 uGrado; uniform vec3 uTono; uniform mat4 uProy, uVista; uniform vec3 uOjo, uSol, uColor, uLuz; uniform float uSuelo, uBase, uT, uDensa, uAlto, uLejos; varying vec2 vUv;
float h3(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float n3(vec3 p) { vec3 i = floor(p), f = p - i; f = f * f * (3. - 2. * f); vec2 e = vec2(0., 1.); return mix(mix(mix(h3(i), h3(i + e.yxx), f.x), mix(h3(i + e.xyx), h3(i + e.yyx), f.x), f.y), mix(mix(h3(i + e.xxy), h3(i + e.yxy), f.x), mix(h3(i + e.xyy), h3(i + e.yyy), f.x), f.y), f.z); }
void main() {
  vec4 c = texture2D(tDiffuse, vUv); float d = texture2D(tDepth, vUv).x;
  vec4 v = uProy * vec4(vUv * 2. - 1., d * 2. - 1., 1.); v.xyz /= v.w; vec3 ray = (uVista * vec4(v.xyz, 0.)).xyz; float largo = d >= 1. ? 2500. : length(ray); ray = normalize(ray);
  float fin = min(largo, uLejos), azar = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))), pasa = 1., antes = 0.; vec3 brillo = vec3(0.); float mira = max(0., dot(ray, uSol)), fase = .05 + .55 * pow(mira, 6.) + .8 * pow(mira, 40.);
  for (int i = 0; i < 14; i++) { float t = (float(i) + azar) / 14.; t = fin * t * t; float paso = t - antes; antes = t; vec3 p = uOjo + ray * t; float n = n3(vec3(p.x, p.y * 2., p.z - uBase) * .022 + vec3(uT * .05, 0., uT * .03)), de = uDensa * exp(-max(0., p.y - uSuelo) / uAlto) * (.35 + 1.3 * n);
    if (uHay > .5 && t < 150.) { vec4 q = uSombra * vec4(p, 1.); q.xyz /= q.w; if (all(greaterThan(q.xy, vec2(0.))) && all(lessThan(q.xy, vec2(1.)))) { float luz = step(q.z - .002, unpackRGBAToDepth(texture2D(tSombra, q.xy))); brillo += uLuz * luz * fase * pasa * (de * 2.2 + .0011) * paso * (1. - smoothstep(90., 150., t)); } }
    pasa *= exp(-de * paso); }
  float tapa = min(.62, 1. - pasa) * smoothstep(12., 60., largo), sol = pow(mira, 12.);
  // Lo lejano pierde color además de contraste
  c.rgb = mix(c.rgb, vec3(dot(c.rgb, vec3(.21, .72, .07))), .35 * smoothstep(150., 900., largo) * step(d, .999999));
  vec3 o = mix(c.rgb, uColor + uLuz * sol * .5, tapa) + brillo;
  // Grado de color del mapa: saturación, contraste, viñeta y tono en las sombras
  float l = dot(o, vec3(.21, .72, .07)); o = max(vec3(0.), mix(vec3(l), o, uGrado.x)); o = pow(o / .35, vec3(uGrado.y)) * .35; o = mix(o * uTono, o, smoothstep(0., .45, l)); vec2 e = vUv - .5; o *= 1. - uGrado.w * smoothstep(.25, .85, length(e * vec2(1., .8)) * 1.25);
  gl_FragColor = vec4(o, c.a);
}`
export function crearNiebla(camara) {
  const p = new ShaderPass({ uniforms: datos, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 1., 1.); }', fragmentShader }), u = p.uniforms, pintar = p.render
  p.render = function (r, escribe, lee, ...resto) { u.tDepth.value = lee.depthTexture; u.uProy.value.copy(camara.projectionMatrixInverse); u.uVista.value.copy(camara.matrixWorld); camara.getWorldPosition(u.uOjo.value); Object.keys(estado).forEach(k => { const v = u[k].value; k !== 'tSombra' && v?.copy ? v.copy(estado[k]) : u[k].value = estado[k] }); pintar.call(this, r, escribe, lee, ...resto) }
  return p
}
const estado = { uSol: new Vector3(), uColor: new Color(), uLuz: new Color(), uSuelo: 0, uBase: 0, uT: 0, uDensa: 0, uAlto: 6, uLejos: 600, tSombra: null, uSombra: new Matrix4(), uHay: 0, uGrado: new Vector4(1, 1, 0, .25), uTono: new Color(1, 1, 1) }
export const niebla = {
  pintarMapa({ bruma, grado }, sol) { estado.uGrado.set(grado[0], grado[1], 0, grado[2]); estado.uTono.set(grado[3]); estado.uColor.set(bruma.color); estado.uLuz.copy(sol.color).multiplyScalar(Math.min(1, sol.intensity / 2.2)); estado.uDensa = bruma.densa; estado.uAlto = bruma.alto; estado.uLejos = bruma.lejos },
  mover(y, base, t, dir, sol) { const mapaS = sol.castShadow && sol.shadow.map; estado.tSombra = mapaS ? mapaS.texture : null; estado.uHay = mapaS ? 1 : 0; estado.uSombra.copy(sol.shadow.matrix); estado.uSuelo += (y - estado.uSuelo) * .1; estado.uBase = base; estado.uT = t; estado.uSol.copy(dir) },
}
