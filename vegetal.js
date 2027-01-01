// Material de plantas: hojas con silueta y relieve de atlas, corteza y cactus. Las mueve el viento, dejan pasar el sol y recogen musgo o nieve.
import { Color, DoubleSide, MeshDepthMaterial, MeshStandardMaterial, RGBADepthPacking, SRGBColorSpace, TextureLoader, Vector4 } from 'three'
import { RELIEVES } from './rocas_material.js'
import { FUNDIDO, LUZ_DENTRO } from './rocas_material.js'
const lector = new TextureLoader(), tex = (f, srgb) => { const t = lector.load(new URL('texturas/' + f, import.meta.url).href); t.anisotropy = 8; t.flipY = false; if (srgb) t.colorSpace = SRGBColorSpace; return t }
const u = { uHojaC: { value: tex('hojas_c.webp', true) }, uHojaF: { value: tex('hojas_f.webp') }, uRel: { value: RELIEVES.fractura }, uVT: { value: 0 }, uCorteza: { value: [new Color(), new Color()] }, uTinte: { value: new Color() }, uPosa: { value: new Color() }, uCuanto: { value: new Vector4() }, uUrbano: { value: 0 } }
export const vegetal = {
  // cuanto: x = musgo en troncos, y = nieve encima, z = polvo abajo, w = fuerza del viento
  pintarMapa({ vegetal: v, ciudad }) { u.uUrbano.value = ciudad ? 1 : 0; u.uCorteza.value.forEach((c, i) => c.set(v.corteza[i])); u.uTinte.value.set(v.tinte); u.uPosa.value.set(v.posa); u.uCuanto.value.set(...v.cuanto) },
  mover(t) { u.uVT.value = t },
}
const VERTICE = /* glsl */`#include <common>
  attribute vec4 aVeg; attribute vec2 aTramo; uniform float uVT; uniform vec4 uCuanto; varying vec2 vHoja; varying vec4 vVeg; varying vec3 vNorV, vPosV; flat varying vec3 vTramo;`
const VIENTO = /* glsl */`#include <begin_vertex>
  vec3 sitioV = instanceMatrix[3].xyz; float faseV = sitioV.x * .31 + sitioV.z * .23, racha = .6 + .4 * sin(uVT * .5 + sitioV.x * .02), hV = max(0., position.y);
  transformed.xz += uCuanto.w * racha * (vec2(sin(uVT * 1.1 + faseV), cos(uVT * .9 + faseV)) * hV * hV * .0011 + aVeg.g * vec2(sin(uVT * 3.1 + faseV + position.x * 1.7 + position.y), sin(uVT * 2.7 + faseV + position.z * 1.9)) * .055);
  transformed.y += uCuanto.w * racha * aVeg.g * sin(uVT * 3.7 + faseV + position.x * 2.3) * .03;
  vHoja = uv; vVeg = aVeg; vTramo = vec3(aTramo, length((modelViewMatrix * instanceMatrix[3]).xyz)); mat3 mV = mat3(instanceMatrix); vNorV = normalize(mV * normal); vPosV = mV * transformed;`
export function materialVegetal() {
  const m = new MeshStandardMaterial({ side: DoubleSide, alphaToCoverage: true, roughness: .8, envMapIntensity: .5 })
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u)
    s.vertexShader = s.vertexShader.replace('#include <common>', VERTICE).replace('#include <begin_vertex>', VIENTO)
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uHojaC, uHojaF, uRel; uniform vec3 uCorteza[2], uTinte, uPosa; uniform vec4 uCuanto; uniform float uUrbano; varying vec2 vHoja; varying vec4 vVeg; varying vec3 vNorV, vPosV; flat varying vec3 vTramo; vec3 traslucida = vec3(0.);')
      .replace('#include <lights_physical_pars_fragment>', '#include <lights_physical_pars_fragment>' + LUZ_DENTRO)
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>' + FUNDIDO)
      .replace('#include <color_fragment>', /* glsl */`
        bool hoja = vVeg.b > .75, cactus = vVeg.b > .25 && !hoja; vec3 cV, nV = normalize(vNorV); vec2 pendV; float rugV = .8, aireV = 1.;
        if (hoja) {
          vec4 f = texture2D(uHojaF, vHoja, -.8); vec2 dp = fwidth(vHoja) * vec2(2048., 1024.); float mipV = max(0., .5 * log2(max(dot(dp, dp), 1.))), a = f.b * (1. + mipV * .3);
          a = (a - .45) / max(fwidth(a), .02) + .5; if (a < .12) discard; aireV = clamp(a, 0., 1.);
          cV = texture2D(uHojaC, vHoja, -.8).rgb * uTinte * mix(vec3(.72, .80, .62), vec3(1.25, 1.12, .92), vVeg.a); pendV = (f.rg * 2. - 1.) * vec2(1.1, -1.1); rugV = .55 + .25 * f.g;
          traslucida = cV * vec3(1.35, 1.5, .55) * mix(.25, 1., vVeg.r);
        } else if (cactus) {
          float costilla = smoothstep(.72, .98, vVeg.r / .95), r1 = texture2D(uRel, vPosV.xy * .7 + vPosV.zy * .3).b, pua = step(.93, fract(sin(dot(floor(vec2(vHoja.x * 40., vPosV.y * 17.)), vec2(12.9, 78.2))) * 43758.5)) * costilla;
          cV = mix(vec3(.055, .125, .045), vec3(.15, .27, .10), costilla) * (.75 + .5 * r1); cV = mix(cV, vec3(.30, .24, .13), smoothstep(.62, .8, r1) * .6 * (1. - smoothstep(.2, 1.4, vPosV.y))); cV = mix(cV, vec3(.85, .78, .6), pua * (1. - smoothstep(14., 40., vTramo.z)));
          pendV = (texture2D(uRel, vHoja * vec2(1., 1.6)).rg * 2. - 1.) * .4; rugV = .62; traslucida = cV * vec3(.7, 1., .3) * .5;
        } else {
          vec3 g1 = texture2D(uRel, vHoja * vec2(1., .55)).rgb, g2 = texture2D(uRel, vHoja * vec2(3., 1.1) + .3).rgb; float h = mix(g1.b * .6 + g2.b * .4, .5, .55 * uUrbano);
          cV = mix(uCorteza[0], uCorteza[1], smoothstep(.28, .72, h)) * (.55 + .8 * h); pendV = (g1.rg * 2. - 1.) * 1.3 + (g2.rg * 2. - 1.) * .8; rugV = .92;
          float musgo = uCuanto.x * smoothstep(.35, .75, nV.y * .4 + g1.b * .7 + nV.x * .25 + .25 * (1. - smoothstep(0., 6., vPosV.y))); cV = mix(cV, vec3(.105, .125, .06) * (.45 + .9 * g2.b), musgo * .8); rugV = mix(rugV, 1., musgo);
        }
        cV *= mix(.32 + .26 * uUrbano, 1., vVeg.r); if (hoja && uUrbano > .5) cV *= mix(vec3(.86, .92, .80), vec3(1.18, 1.10, 1.02), fract(vVeg.a * 5.3));
        float nieveV = uCuanto.y * smoothstep(.62, .98, nV.y * (hoja ? .92 : .9) + (hoja ? texture2D(uHojaF, vHoja).g - .5 : 0.) * .9 + (texture2D(uRel, vPosV.xz * .23 + vPosV.y * .11).b - .5) * .8 + (fract(vVeg.a * 7.) - .5) * .3);
        cV = mix(cV, uPosa, nieveV); rugV = mix(rugV, .7, nieveV); traslucida = mix(traslucida, uPosa * .35, nieveV); pendV *= 1. - .6 * nieveV;
        cV = mix(cV, uPosa, uCuanto.z * (1. - smoothstep(0., .9, vPosV.y)) * .7);
        diffuseColor = vec4(cV, hoja ? aireV : 1.);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = rugV;')
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal); // la copa se ilumina como un volumen, no hoja a hoja')
      .replace('#include <normal_fragment_maps>', /* glsl */`{ vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition); vec2 s0 = dFdx(vHoja), s1 = dFdy(vHoja); vec3 T = q0 * s1.y - q1 * s0.y, B = q1 * s0.x - q0 * s1.x; float l = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-20)); normal = normalize(normal - (T * pendV.x + B * pendV.y) * l * .6); }`)
  }
  return m
}
// Sombra con la silueta de las hojas y el mismo viento
export function sombraVegetal() {
  const m = new MeshDepthMaterial({ depthPacking: RGBADepthPacking, side: DoubleSide })
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u)
    s.vertexShader = s.vertexShader.replace('#include <common>', VERTICE).replace('#include <begin_vertex>', VIENTO.replace(/mat3 mV[^`]*/, '')).replace('#include <beginnormal_vertex>', '')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uHojaF; varying vec2 vHoja; varying vec4 vVeg;').replace('#include <clipping_planes_fragment>', 'if (vVeg.b > .75 && texture2D(uHojaF, vHoja).b < .4) discard;')
  }
  return m
}
