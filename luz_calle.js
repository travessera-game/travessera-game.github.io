// Luz de calle en Gràcia: cuánto cielo se ve y cuánto sol rebota en las fachadas de enfrente, en cada punto y a tres alturas (1,5, 8 y 17 m).
// Horneado con los edificios del propio mapa (hornea.py). Sin esto el portal recibía la misma luz que el ático.
import { ShaderChunk, ClampToEdgeWrapping, Color, DataTexture, DataUtils, HalfFloatType, LinearFilter, RGBAFormat, Vector4 } from 'three'
// El tono AgX solo se usa en la ciudad: con algo más de contraste y color, también en las calidades sin posprocesado
ShaderChunk.tonemapping_pars_fragment = ShaderChunk.tonemapping_pars_fragment.replace('color = agxDefaultContrastApprox( color );', 'color = agxDefaultContrastApprox( color ); color = pow( max( color, vec3( 0. ) ), vec3( 1.16 ) ); color = mix( vec3( dot( color, vec3( .2126, .7152, .0722 ) ) ), color, 1.24 );')
const X0 = -208, Y0 = -1328, W = 1094, H = 1186 // un punto cada 2 m
const nada = new DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); nada.needsUpdate = true
export const LUZ = { uLuzC: { value: nada }, uLuzR: { value: nada }, uLuzMarco: { value: new Vector4(X0, Y0, W * 2, H * 2) }, uLuzSi: { value: 0 }, uLuzSol: { value: new Color() }, uLuzAire: { value: new Color() } }
let base = null, turno = 0; const rebotes = {}
const bandas = async n => { const r = await fetch(new URL(`ciudad/luz_${n}.webp`, import.meta.url).href); if (!r.ok) throw new Error(n + ': ' + r.status); const b = await createImageBitmap(await r.blob()), c = document.createElement('canvas'); c.width = W; c.height = H * 3; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(b, 0, 0); b.close(); return g.getImageData(0, 0, W, H * 3).data }
const textura = (datos, tipo) => { const t = new DataTexture(datos, W, H, RGBAFormat, ...(tipo ? [tipo] : [])); t.magFilter = t.minFilter = LinearFilter; t.wrapS = t.wrapT = ClampToEdgeWrapping; t.needsUpdate = true; return t }
const cada = (p, f) => { for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const k = (H - 1 - j) * W + i; f((j * W + i) * 4, p[k * 4], p[(k + W * H) * 4], p[(k + W * H * 2) * 4], i, j) } }
// Las imágenes se piden una vez; si fallan, la ciudad se ve como antes
export async function prepararLuz(plano) {
  try {
    const p = await bandas('cielo'), d = new Uint16Array(W * H * 4), h = DataUtils.toHalfFloat; cada(p, (o, a, b, c, i, j) => { d[o] = h((a / 255) ** 2); d[o + 1] = h((b / 255) ** 2); d[o + 2] = h((c / 255) ** 2); d[o + 3] = h(plano.altura(X0 + i * 2 + 1, Y0 + j * 2 + 1)) })
    base = textura(d, HalfFloatType); LUZ.uLuzC.value = base; if (LUZ.pide) LUZ.pide()
  } catch (e) { console.error('Sin luz de calle', e) }
}
export function luzDeMapa(mapa, hora, sol) {
  const mio = ++turno, n = hora === 'Atardecer' ? 'tarde' : 'dia'; LUZ.uLuzSi.value = 0; LUZ.pide = null; if (!mapa.ciudad) return
  LUZ.uLuzSol.value.copy(sol.color).multiplyScalar(sol.intensity * .42).multiply(new Color(1.06, .97, .84)) // las fachadas devuelven la luz más cálida
  LUZ.uLuzAire.value.set(mapa.sol.cielo).multiplyScalar(mapa.sol.ambiente * .30)
  const pon = async () => { if (!base) return; try { rebotes[n] ??= bandas(n).then(p => { const d = new Uint8Array(W * H * 4); cada(p, (o, a, b, c) => { d[o] = a; d[o + 1] = b; d[o + 2] = c; d[o + 3] = 255 }); return textura(d) }); const t = await rebotes[n]; if (mio === turno) { LUZ.uLuzR.value = t; LUZ.uLuzSi.value = 1 } } catch (e) { delete rebotes[n]; console.error('Sin luz de calle', e) } }
  LUZ.pide = pon; return pon()
}
const DECLARA = /* glsl */`
  uniform sampler2D uLuzC, uLuzR; uniform vec4 uLuzMarco; uniform float uLuzSi; uniform vec3 uLuzSol, uLuzAire;
  float porAlto(vec3 c, float h, float arriba) { return h < 8. ? mix(c.r, c.g, clamp((h - 1.5) / 6.5, 0., 1.)) : mix(mix(c.g, c.b, clamp((h - 8.) / 9., 0., 1.)), arriba, smoothstep(17., 28., h)); }
`
const APLICA = /* glsl */`
  #if defined( RE_IndirectDiffuse )
  if (uLuzSi > .5) {
    vec3 nL = inverseTransformDirection(normal, viewMatrix), pL = cameraPosition - (vec4(vViewPosition, 0.) * viewMatrix).xyz;
    vec2 uvL = (vec2(pL.x, -pL.z) + 1.6 * vec2(nL.x, -nL.z) - uLuzMarco.xy) / uLuzMarco.zw; vec4 cL = texture2D(uLuzC, uvL); vec3 rL = texture2D(uLuzR, uvL).rgb; rL *= rL / .6;
    float hL = pL.y - cL.a; if (hL > -1.5) { // por debajo de la calle es el túnel, con su propia luz
    float azotea = step(4., hL) * smoothstep(.5, .8, nL.y), cie = porAlto(cL.rgb, hL, mix(.55, 1., max(nL.y, 0.))), reb = porAlto(rL, hL, .12);
    float pared = 1. - abs(nL.y), ve = mix(mix(mix(.35, cie, step(0., nL.y)), min(1., cie / .52), pared), 1., azotea); // en una pared, la mitad del cielo la tapa su propia casa
    vec3 rebL = uLuzSol * reb * mix(nL.y > 0. ? .95 : 1.25, 1., pared);
    irradiance = irradiance * ve + rebL;
    #if defined( USE_ENVMAP ) && defined( STANDARD )
      iblIrradiance *= ve;
      #if defined( RE_IndirectSpecular )
      // Lo que se refleja por debajo de las cornisas no es cielo: son las casas de enfrente, con sus ventanas
      { vec3 dL = inverseTransformDirection(reflect(-geometryViewDir, normal), viewMatrix); float lh = max(length(dL.xz), 1e-3), borde = sqrt(max(1. / max(cie, .03) - 1., 0.)) * 1.15, sube = dL.y / lh, tapa = (1. - smoothstep(borde - .12 - material.roughness, borde + .12 + material.roughness, sube)) * (1. - azotea);
        vec3 tL = pL + dL * (9. / lh); vec2 vL = vec2(abs(dL.x) > abs(dL.z) ? tL.z : tL.x, tL.y - cL.a); vec2 gL = abs(fract(vL / vec2(2.7, 3.2)) - .5); float hueco = (1. - smoothstep(.16, .22 + material.roughness, max(gL.x, gL.y * .72))) * step(.02, vL.y), bajo = step(vL.y, .3);
        vec3 casaL = (rebL * .8 + (irradiance - rebL) * .5 + uLuzAire * ve) * RECIPROCAL_PI * mix(vec3(.62, .54, .44) * (1. - .72 * hueco), vec3(.28), bajo);
        radiance = mix(radiance, casaL, tapa); }
      #endif
    #endif
    }
  }
  #endif
`
// Añade la luz de calle a un material sin perder lo que ya tuviera. Se puede llamar las veces que haga falta
export function conLuz(m) {
  if (m.userData.conLuz || !m.isMeshStandardMaterial) return m
  const antes = m.onBeforeCompile, clave = m.customProgramCacheKey === Object.getPrototypeOf(m).customProgramCacheKey ? antes.toString() : m.customProgramCacheKey(); m.userData.conLuz = true
  m.onBeforeCompile = function (s, r) { antes.call(this, s, r); for (const k of ['uLuzC', 'uLuzR', 'uLuzMarco', 'uLuzSi', 'uLuzSol', 'uLuzAire']) s.uniforms[k] = LUZ[k]; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + DECLARA).replace('#include <lights_fragment_end>', APLICA + '\n#include <lights_fragment_end>') }
  m.customProgramCacheKey = () => 'luz' + clave; m.needsUpdate = true; return m
}
