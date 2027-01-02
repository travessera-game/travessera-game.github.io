// Agua de charcos y ríos: ondas, anillos al pasar los coches, reflejo del cielo y cáusticas en lo poco hondo.
// El charco más cercano refleja la escena entera (espejo.js); los demás, el cielo del mapa de entorno.
import { Color, Matrix4, MeshStandardMaterial, Vector4 } from 'three'
const ANILLOS = 10, u = { uT: { value: 0 }, uBase: { value: 0 }, uAnillos: { value: Array.from({ length: ANILLOS }, () => new Vector4(0, 0, -99, 0)) }, uHondo: { value: new Color() }, uCaustica: { value: new Color() }, uTurbia: { value: .5 }, uEspejo: { value: null }, uMatEspejo: { value: new Matrix4() }, uHayEspejo: { value: 0 }, uHielo: { value: 0 } }
let sig = 0, ultimo = 0
export const agua = {
  pintarMapa({ agua: a }) { u.uHondo.value.set(a.hondo); u.uCaustica.value.set(a.luz); u.uTurbia.value = a.turbia; u.uHielo.value = a.hielo ?? 0 },
  espejo(t, m) { u.uHayEspejo.value = t ? 1 : 0; u.uEspejo.value = t; if (m) u.uMatEspejo.value.copy(m) },
  mover(t, base, coches) {
    u.uT.value = t; u.uBase.value = base
    if (u.uHielo.value || t - ultimo < .13) return
    for (const c of coches) if ((c.zona === 'charco' || c.zona === 'rio') && Math.abs(c.v) > .8) { ultimo = t; u.uAnillos.value[sig++ % ANILLOS].set(c.x, c.s, t, Math.min(1, Math.abs(c.v) / 18)) }
  },
}
export function materialAgua() {
  const m = new MeshStandardMaterial({ transparent: true, roughness: .05, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, envMapIntensity: 1.1 })
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u)
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uBase; attribute float aOrilla; varying float vOrilla; varying vec2 vA; uniform mat4 uMatEspejo; varying vec4 vE;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvec4 pA = modelMatrix * vec4(position, 1.); vA = vec2(pA.x, uBase - pA.z); vOrilla = aOrilla; vE = uMatEspejo * pA;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', /* glsl */`#include <common>
      uniform float uT, uTurbia, uHielo; uniform vec4 uAnillos[${ANILLOS}]; uniform vec3 uHondo, uCaustica; varying float vOrilla; varying vec2 vA; uniform sampler2D uEspejo; uniform float uHayEspejo; varying vec4 vE;
      vec2 celda(vec2 c) { return .5 + .42 * sin(uT * .9 * (1. - uHielo) + 6.283 * fract(sin(vec2(dot(c, vec2(127.1, 311.7)), dot(c, vec2(269.5, 183.3)))) * 43758.5453)); }
      // Red de líneas de luz: donde dos celdas están a la misma distancia
      float red(vec2 p) { vec2 i = floor(p), f = p - i; float a = 9., b = 9.; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(x, y); float d = length(g + celda(i + g) - f); if (d < a) { b = a; a = d; } else b = min(b, d); } return pow(1. - smoothstep(0., .28, b - a), 3.); }`)
      .replace('#include <color_fragment>', /* glsl */`
        vec2 q = mod(vA, 600.), g = vec2(0.); float espuma = 0.;
        for (int i = 0; i < 4; i++) { float k = 1.3 * pow(1.9, float(i)), a = float(i) * 2.4 + .7; vec2 d = vec2(cos(a), sin(a)); g += d * cos(dot(q, d) * k * 2. + uT * (1.1 + .5 * float(i))) * .032; } g *= 1. - .85 * smoothstep(12., 45., length(vViewPosition));
        // Donde pasa un coche el agua se pica, sin anillos
        float pica = 0.; for (int i = 0; i < ${ANILLOS}; i++) { vec4 o = uAnillos[i]; float e = uT - o.z; if (e < 0. || e > 2.6) continue; vec2 d = vA - o.xy; pica += exp(-dot(d, d) * .35) * (1. - e / 2.6) * o.w; }
        pica = min(pica, 1.); g *= 1. + 1.2 * pica; espuma = .34 * pica * smoothstep(.02, .12, g.x + g.y);
        // Orilla rota, no un óvalo de compás. Solo se mete hacia dentro: el borde de la malla queda siempre transparente
        float orillaA = vOrilla + .1 * (1. + .6 * sin(q.x * 1.1 + 1.7 * sin(q.y * .8)) + .4 * sin(q.y * 2.3 + 2. * sin(q.x * 1.9)));
        float hondo = smoothstep(0., .75, 1. - orillaA), poco = smoothstep(0., .22, 1. - orillaA) * (1. - .75 * hondo);
        float luzC = .5 * smoothstep(.02, .1, g.x - g.y);
        diffuseColor.rgb = mix(diffuseColor.rgb, uHondo, hondo * .85) + uCaustica * luzC * poco * (1. - uTurbia) + espuma;
        diffuseColor.a = smoothstep(0., .34, 1. - orillaA) * mix(.42, .93, max(hondo, uTurbia));
        // Hielo: liso y quieto, con grietas blancas, burbujas de aire dentro y nieve en polvo barrida por el viento
        if (uHielo > .5) { float gr = red(q * .33 + .13 * sin(q.yx * 2.1)) + .5 * red(q * 1.1 + 7. + .1 * sin(q.yx * 5.)), polv = smoothstep(.1, .9, sin(q.x * .7 + q.y * .25 + sin(q.y * .9)) * sin(q.y * .31 + 1.) + .35 * sin(q.x * 3.1 + sin(q.y * 2.3))), orla = smoothstep(.62, 1., orillaA);
          g = vec2(sin(q.x * 1.7 + q.y), cos(q.y * 1.3 - q.x)) * .012 + gr * .03; diffuseColor.rgb = mix(mix(vec3(.10, .27, .36), vec3(.24, .47, .56), .5 + .5 * sin(q.x * .23 + 2. * sin(q.y * .17))), vec3(.80, .90, .95), clamp(gr * .75 + polv * .38 + orla, 0., 1.)); diffuseColor.a = smoothstep(0., .16, 1. - orillaA); }`)
      .replace('#include <opaque_fragment>', /* glsl */`if (uHayEspejo > .5) {
        vec2 uE = vE.xy / vE.w + vec2(g.x, g.y) * .09; vec3 refl = texture2D(uEspejo, clamp(uE, .002, .998)).rgb; float F = .05 + .95 * pow(1. - saturate(dot(normal, normalize(vViewPosition))), 4.);
        outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + reflectedLight.directSpecular; outgoingLight = mix(outgoingLight, refl, F * .92); diffuseColor.a = max(diffuseColor.a, F * smoothstep(0., .34, 1. - orillaA)); }
        #include <opaque_fragment>`)
      .replace('#include <normal_fragment_maps>', 'normal = normalize(normal - (viewMatrix * vec4(g.x, 0., -g.y, 0.)).xyz);')
  }
  return m
}
