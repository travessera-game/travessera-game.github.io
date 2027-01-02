// Materiales de calle de Gràcia, calculados en metros del mundo para que no haya cortes entre sectores.
import { MOJADO, RELOJ } from './hora.js'
import { MeshStandardMaterial, NearestFilter, RedFormat, RepeatWrapping, SRGBColorSpace, TextureLoader, Vector4 } from 'three'
import { RUIDO } from './terreno.js'

// Distancia al bordillo en todo el barrio: ver docs/PIPELINE.md (bordes.mjs). Oeste, sur, ancho y alto en metros
const bordes = new TextureLoader().load(new URL('ciudad/bordes.webp', import.meta.url).href), MARCO = new Vector4(-205, -1252, 3992 * .53, 4040 * .53)
bordes.anisotropy = 4
const hilo = new TextureLoader().load(new URL('ciudad/hilo.webp', import.meta.url).href); hilo.format = RedFormat; hilo.magFilter = hilo.minFilter = NearestFilter; hilo.generateMipmaps = false
export const texturasPiso = []
const piso = (n, srgb) => { const t = new TextureLoader().load(new URL(`texturas/piso_${n}.webp`, import.meta.url).href); t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = 16; texturasPiso.push(t); if (srgb) t.colorSpace = SRGBColorSpace; return { value: t } }
// Rampas del túnel de Lesseps (tunel_vista.js): dentro de estos tramos no se pinta el suelo del barrio
export const HUECO = { uFoso: { value: Array.from({ length: 32 }, () => new Vector4()) }, uFosoN: { value: 0 }, uFosoCaja: { value: new Vector4() }, uBoca: { value: Array.from({ length: 10 }, () => new Vector4()) } }
export const FOSO = `
  uniform vec4 uFoso[32], uFosoCaja, uBoca[10]; uniform int uFosoN; // uBoca: escaleras del metro, [x, y, hacia dónde bajan por su largo]
  bool enFoso(vec2 p) { for (int i = 0; i < 10; i++) { vec2 e = p - uBoca[i].xy, d = uBoca[i].zw; float l = length(d); if (l > 1. && abs(dot(e, d) / l - l * .5) < l * .5 && abs(e.x * d.y - e.y * d.x) < 1.27 * l) return true; } if (p.x < uFosoCaja.x || p.y < uFosoCaja.y || p.x > uFosoCaja.z || p.y > uFosoCaja.w) return false; for (int i = 0; i < 32; i++) { if (i >= uFosoN) break; vec2 d = uFoso[i].zw - uFoso[i].xy, e = p - uFoso[i].xy; float t = dot(e, d) / dot(d, d); if (t > -.004 && t < 1.004 && abs(e.x * d.y - e.y * d.x) < 3.95 * length(d)) return true; } return false; }`
export const PISOS = { uAdoC: piso('adoquin_c', true), uAdoF: piso('adoquin_f'), uLosC: piso('losa_c', true), uAsf: piso('asfalto'), uLosF: piso('losa_f'), uPanC: piso('panot_flor_c', true), uPanF: piso('panot_flor_f'), uPasC: piso('panot_pastilla_c', true), uPasF: piso('panot_pastilla_f') }

const COMUN = /* glsl */`
  uniform sampler2D uAsf, uHilo; uniform sampler2D uBordes, uAdoC, uAdoF, uLosC, uLosF, uPanC, uPanF, uPasC, uPasF; uniform vec4 uMarco;
  // x = metros desde el bordillo hacia dentro de la calle, y = lo mismo en la calle que cruza, z = media calzada
  // Leída con curva suave (B-spline, 4 lecturas): los escalones de 6 cm de la textura hacían ondular los bordillos
  vec3 alBordillo() { vec2 t = vec2(textureSize(uBordes, 0)), p = (vMundo - uMarco.xy) / uMarco.zw * t - .5, i = floor(p), f = p - i, g = 1. - f, w0 = g * g * g / 6., w1 = (4. - 6. * f * f + 3. * f * f * f) / 6., w3 = f * f * f / 6., w2 = 1. - w0 - w1 - w3, a = w0 + w1, b = w2 + w3, u = (i - .5 + w1 / a) / t, v = (i + 1.5 + w3 / b) / t;
    vec3 c = a.y * (a.x * texture2D(uBordes, u).rgb + b.x * texture2D(uBordes, vec2(v.x, u.y)).rgb) + b.y * (a.x * texture2D(uBordes, vec2(u.x, v.y)).rgb + b.x * texture2D(uBordes, v).rgb); return vec3(12. - c.xy * 16., c.z * 12.); }
  // Gira el dibujo del suelo para que vaya al hilo de la calle. x = a lo largo del bordillo (o cruzado: el ángulo va módulo 90°)
  vec2 alHilo(vec2 p) { float a = floor(texture2D(uHilo, (p - uMarco.xy) / uMarco.zw).r * 255. / 14. + .5) * .0872665; return vec2(cos(a) * p.x + sin(a) * p.y, -sin(a) * p.x + cos(a) * p.y); }
  float banda(float x, float a, float b) { float w = fwidth(x) * .75 + .004; return smoothstep(a - w, a + w, x) * (1. - smoothstep(b - w, b + w, x)); }
  float azar1(ivec2 c) { return gradiente(c).x * .5 + .5; }
  // Losas: x = junta (0-1), y = tono al azar. Las juntas se desvanecen cuando ya no caben en un píxel
  vec2 losas(vec2 p, vec2 t, float ancho, float desfase) {
    float f = floor(p.y / t.y); p.x += mod(f, 2.) * desfase * t.x; vec2 c = floor(p / t), q = p - c * t, m = min(q, t - q);
    float w = max(fwidth(p.x), fwidth(p.y)); return vec2((1. - smoothstep(ancho, ancho + w * 1.5, min(m.x, m.y))) * (1. - smoothstep(t.y * .15, t.y * .6, w)), azar1(ivec2(c)));
  }
`
const ASFALTO = /* glsl */`
  float m = octava(ivec2(1), ivec2(27), 11).x + .6 * octava(ivec2(1), ivec2(9), 57).x, g = octava(ivec2(9), ivec2(1), 5).x + .8 * octava(ivec2(30), ivec2(1), 83).x;
  vec3 B = alBordillo(); float cruce = smoothstep(-.6, .1, B.y), fuera = 1. - cruce;
  vec3 col = mix(vec3(.098, .096, .093), vec3(.148, .145, .140), smoothstep(-.4, .45, m)); // gris asfalto, neutro
  rug = .9; relieve = .012 * g;
  // Parches de obra
  ivec2 cp = ivec2(floor(vMundo / 9.)); vec2 q = vMundo - (vec2(cp) + .5) * 9. - 2. * gradiente(cp + 7), t = 1. + 1.4 * abs(gradiente(cp + 31));
  float d = max(abs(q.x) - t.x, abs(q.y) - t.y) + .06 * octava(ivec2(3), ivec2(1), 19).x, hayP = step(.62, azar1(cp + 3)), wp = fwidth(vMundo.x) + fwidth(vMundo.y);
  col = mix(col, col * mix(.82, 1.14, azar1(cp + 51)), hayP * (1. - smoothstep(0., .04 + wp, d))); col *= 1. - .3 * hayP * (1. - smoothstep(.02, .05 + wp, abs(d)));
  // Grietas finas, solo en zonas viejas
  float gr = abs(octava(ivec2(1), ivec2(3), 61).x + .6 * octava(ivec2(1), ivec2(1), 13).x + .3 * octava(ivec2(3), ivec2(1), 17).x), zona = smoothstep(.3, .5, octava(ivec2(1), ivec2(19), 29).x);
  col *= 1. - .35 * zona * (1. - smoothstep(.003, .008 + wp * .3, gr)) * (1. - smoothstep(.03, .1, wp));
  // Rodadas: por donde pasan las ruedas está más oscuro y pulido; pegado al bordillo se queda el polvo
  float eje = max(0., B.z - B.x), rod = (1. - smoothstep(.12, .4, abs(abs(mod(eje, 3.1) - 1.55) - .78))) * fuera; col *= 1. - .16 * rod; rug -= .08 * rod;
  col = mix(col, vec3(.17, .16, .145), .45 * fuera * (1. - smoothstep(.3, 1.3, B.x + .5 * m)));
  // Tapas de alcantarilla
  ivec2 ct = ivec2(floor(vMundo / 17.)); vec2 e = vMundo - (vec2(ct) + .5) * 17. - 5. * gradiente(ct + 77); float r = length(e);
  if (azar1(ct + 13) > .45 && r < .45) { float a = 1. - smoothstep(.33, .335 + wp, r); vec2 b = abs(fract(e * 11.) - .5); col = mix(col, vec3(.05) + .035 * step(.2, min(b.x, b.y)), a); col *= 1. - .6 * (1. - smoothstep(.012, .02 + wp, abs(r - .345))); rug = mix(rug, .45, a); }
  // Humedad: más oscuro y más liso
  float hum = smoothstep(.28, .5, octava(ivec2(1), ivec2(23), 101).x); col *= 1. - .35 * hum; rug = mix(rug, .42, hum);
  col *= 1. + .10 * g;
  // Grano y relieve de un asfalto de verdad (foto), leído a dos tamaños para que no se note la repetición
  { vec2 u1 = vMundo / 3., u2 = mat2(.8, .6, -.6, .8) * vMundo / 4.3; vec3 a1 = texture2D(uAsf, u1).rgb, a2 = texture2D(uAsf, u2).rgb; float mz = smoothstep(-.2, .2, m); vec3 a = mix(a1, a2, mz); col *= .42 + 1.16 * a.b; pend += (a.rg * 2. - 1.) * 1.1; rug = clamp(rug + (a.b - .5) * .25, .3, 1.); }
  // Charcos en lo hondo: agua quieta que refleja
  float pz = octava(ivec2(1), ivec2(31), 101).x + .35 * octava(ivec2(1), ivec2(5), 7).x, ch = smoothstep(.36, .43, pz) * step(.35, B.x + cruce); col *= 1. - .55 * ch; rug = mix(rug, .035, ch); relieve *= 1. - ch;
  // Rigola: franja de hormigón claro que recoge el agua junto al bordillo
  float rig = fuera * banda(B.x, -.6, .32); vec2 hiloR = alHilo(vMundo); if (abs(dFdx(B.x) * dFdy(hiloR.y) - dFdy(B.x) * dFdx(hiloR.y)) > abs(dFdx(B.x) * dFdy(hiloR.x) - dFdy(B.x) * dFdx(hiloR.x))) hiloR = hiloR.yx; vec2 lr = vec2(1. - smoothstep(.006, .012 + wp, abs(fract(hiloR.x / .6 + .5) - .5) * .6), azar1(ivec2(floor(hiloR.x / .6), 3)));
  col = mix(col, vec3(.33, .32, .30) * (.80 + .30 * lr.y) * (1. + .12 * g) * (1. - .45 * lr.x * (1. - smoothstep(.05, .2, wp))) * (1. - .35 * banda(B.x, .10, .2)), rig); rug = mix(rug, .8, rig);
  // Línea blanca de borde en las calles anchas
  float bl = fuera * step(3.6, B.z) * banda(B.x, .46, .58) * smoothstep(-.75, -.2, .5 - g); col = mix(col, vec3(.66, .66, .63), bl * .9);
`
// Losas, adoquines y panots: texturas de scripts/texturas_piso.py, repetidas cada 2 m. El desgaste a gran escala evita que se note la repetición
const LEER = /* glsl */`
  vec2 enHilo = alHilo(vMundo), uvP = enHilo / 2., gxP = dFdx(vMundo) / 2., gyP = dFdy(vMundo) / 2.; float m = octava(ivec2(1), ivec2(11), 11).x + .5 * octava(ivec2(1), ivec2(3), 57).x, sucio = smoothstep(.15, .6, octava(ivec2(1), ivec2(2), 71).x);
  vec3 B = alBordillo(); float cruce = smoothstep(-.6, .1, B.y);
`
const ADOQUIN = LEER + /* glsl */`
  vec4 cA = textureGrad(uAdoC, uvP, gxP, gyP), fA = textureGrad(uAdoF, uvP, gxP, gyP), cL = textureGrad(uLosC, uvP, gxP, gyP), fL = textureGrad(uLosF, uvP, gxP, gyP);
  // Sin bordillo: centro de paso oscuro, canal de desagüe y franja clara de losas para andar
  float ancho = clamp(B.z * .36, .5, 1.5), anda = (1. - smoothstep(ancho - .02, ancho + .02 + fwidth(B.x), B.x)) * (1. - cruce), canal = (1. - cruce) * banda(B.x, ancho, ancho + .22);
  vec3 col = mix(mix(cA.rgb, vec3(.215, .205, .19) * (.45 + 1.1 * fA.b), .55) * mix(.8, 1.1, clamp(.5 + m, 0., 1.)), cL.rgb * (.92 + .14 * m), anda); vec4 f = mix(fA, fL, anda); pend = (f.rg * 2. - 1.) * 1.15;
  col = mix(col, vec3(.40, .39, .37) * (.8 + .3 * fL.b), canal); pend *= 1. - .7 * canal; col *= 1. - .28 * sucio * (1. - .5 * f.b);
  float hum = smoothstep(.25, .5, octava(ivec2(1), ivec2(19), 101).x), charco = hum * (1. - smoothstep(.12, .3, f.b)) * (1. - anda); // el agua se queda en las juntas
  col *= 1. - .3 * hum; rug = mix(mix(.86, .62, smoothstep(.5, 1., f.b)), .4, hum * .6); rug = mix(rug, .06, charco); pend *= 1. - .8 * charco;
`
const ACERA = LEER + /* glsl */`
  vec3 col; vec4 cL = textureGrad(uLosC, uvP * .55 + .13, gxP * .55, gyP * .55); float g = octava(ivec2(20), ivec2(1), 5).x;
  float wl = fwidth(vMundo.x) + fwidth(vMundo.y); if (abs(dFdx(B.x) * dFdy(enHilo.y) - dFdy(B.x) * dFdx(enHilo.y)) > abs(dFdx(B.x) * dFdy(enHilo.x) - dFdy(B.x) * dFdx(enHilo.x))) enHilo = enHilo.yx; vec2 pieza = vec2((1. - smoothstep(.006, .012 + wl, .5 - abs(fract(enHilo.x) - .5))) * (1. - smoothstep(.05, .25, wl)), azar1(ivec2(floor(enHilo.x), 1))); // granito en piezas de 1 m
  if (vArriba < .5) { col = vec3(.40, .39, .375) * (.84 + .22 * pieza.y) * (1. + .16 * g + .12 * m) * (1. - .55 * pieza.x); rug = .74; } // cara del bordillo, de granito
  else {
    bool flor = azar1(ivec2(floor(vMundo / 130.)) + 5) > .34; // cada zona del barrio lleva un panot
    vec4 c = flor ? textureGrad(uPanC, uvP, gxP, gyP) : textureGrad(uPasC, uvP, gxP, gyP), f = flor ? textureGrad(uPanF, uvP, gxP, gyP) : textureGrad(uPasF, uvP, gxP, gyP);
    col = c.rgb * 1.12 * (1. + .22 * m) * (1. - .34 * sucio); pend = (f.rg * 2. - 1.) * 1.1; rug = .88 - .14 * smoothstep(.55, .9, f.b);
    // Obra tapada con cemento liso
    ivec2 cp = ivec2(floor(vMundo / 13.)); vec2 q = vMundo - (vec2(cp) + .5) * 13. - 3. * gradiente(cp + 7), t = .5 + .9 * abs(gradiente(cp + 31)); float d = max(abs(q.x) - t.x, abs(q.y) - t.y), ob = step(.72, azar1(cp + 3)) * (1. - smoothstep(0., .015 + fwidth(d), d)); col = mix(col, vec3(.25, .245, .235) * (1. + .12 * g + .2 * m), ob); pend *= 1. - .9 * ob;
    // Piedra del bordillo: granito en piezas de 1 m
    float piedra = banda(-B.x, -.3, .2) * (1. - cruce); vec2 lb = pieza;
    col = mix(col, vec3(.47, .46, .44) * (.7 + .55 * cL.g / .4) * (.9 + .16 * lb.y) * (1. - .5 * lb.x), piedra); rug = mix(rug, .66, piedra); pend *= 1. - piedra;
  }
`
// Lluvia: el suelo se oscurece y brilla, y en los charcos se ven los aros de las gotas
const LLUVIA = /* glsl */`
  if (uMojado > 0.) {
    float bajo = smoothstep(.02, .34, octava(ivec2(1), ivec2(7), 131).x + .4 * octava(ivec2(1), ivec2(2), 37).x) * step(.5, vArriba) * uMojado; col *= 1. - .42 * uMojado; rug = mix(rug, .30, .8 * uMojado); rug = mix(rug, .045, bajo); pend *= 1. - .85 * bajo; relieve *= 1. - .9 * bajo; brilla = uMojado * (.38 + .62 * bajo);
    float cercaG = 1. - smoothstep(.004, .02, fwidth(vMundo.x));
    if (cercaG > 0. && vArriba > .5) for (int k = 0; k < 2; k++) { vec2 g = vMundo * 2.4 + float(k) * 7.37; ivec2 cg = ivec2(floor(g)); float az = azar1(cg + k * 91), ti = fract(uReloj * 1.25 + az * 7.); vec2 pg = fract(g) - .5 - .22 * gradiente(cg + 17), dg = normalize(pg + 1e-4); float rg = length(pg) - ti * .34; pend += dg * cos(rg * 75.) * exp(-abs(rg) * 26.) * (1. - ti) * (1. - ti) * .42 * cercaG * (.25 + .75 * bajo); }
  }
`
const MARCA = /* glsl */`
  float g = octava(ivec2(8), ivec2(1), 5).x + octava(ivec2(1), ivec2(2), 57).x * .8; vec3 col = vec3(.72, .72, .69) * (1. + .1 * g); rug = .6;
  if (g > .55) discard; // pintura gastada
`
function calle(codigo, extra, sinFoso) {
  const m = new MeshStandardMaterial({ metalness: 0, envMapIntensity: .45, ...extra })
  m.customProgramCacheKey = () => codigo + Boolean(sinFoso) // sin esto three reutiliza el primer programa en todas y la acera sale de asfalto
  m.onBeforeCompile = s => {
    s.uniforms.uBase = { value: 0 }; s.uniforms.uBordes = { value: bordes }; s.uniforms.uHilo = { value: hilo }; s.uniforms.uMarco = { value: MARCO }; s.uniforms.uMojado = MOJADO; s.uniforms.uReloj = RELOJ; Object.assign(s.uniforms, PISOS, HUECO)
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vMundo; varying float vArriba;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvec4 enMundo = modelMatrix * vec4(position, 1.); vMundo = vec2(enMundo.x, -enMundo.z); vArriba = normal.y;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vArriba; uniform float uMojado, uReloj;\n' + RUIDO + COMUN + FOSO)
      .replace('#include <color_fragment>', (sinFoso ? '' : 'if (enFoso(vMundo)) discard;\n') + `float rug = .85, relieve = 0., brilla = 0.; vec2 pend = vec2(0.);\n{ ${codigo} ${LLUVIA} diffuseColor.rgb = max(col, 0.); }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(rug, .05, 1.);')
      // Mojado, a ras de suelo se ve el cielo reflejado
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n#ifdef USE_FOG\nif (brilla > 0.) totalEmissiveRadiance += fogColor * brilla * (.03 + .4 * pow(1. - saturate(dot(normal, normalize(vViewPosition))), 3.5));\n#endif')
      .replace('#include <normal_fragment_maps>', /* glsl */`{
        vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition), r1 = cross(py, normal), r2 = cross(normal, px); float det = dot(px, r1);
        normal = normalize(abs(det) * normal - sign(det) * (dFdx(relieve) * r1 + dFdy(relieve) * r2)); normal = normalize(normal + (viewMatrix * vec4(pend.x, 0., -pend.y, 0.)).xyz); }`)
  }
  return m
}
const encima = n => ({ polygonOffset: true, polygonOffsetFactor: -n, polygonOffsetUnits: -n })
export const calles = { Calzada: calle(ASFALTO), Plataforma: calle(ADOQUIN), Acera: calle(ACERA), marcas: calle(MARCA, encima(4)), amarillas: calle(MARCA.replace('vec3(.72, .72, .69)', 'vec3(.78, .50, .06)'), encima(5)), azules: calle(MARCA.replace('vec3(.72, .72, .69)', 'vec3(.05, .22, .62)'), encima(5)), verdes: calle(MARCA.replace('vec3(.72, .72, .69)', 'vec3(.05, .42, .16)'), encima(5)), rayaTunel: calle(MARCA + ' ', encima(4), true),
  // En el túnel no llueve: asfalto liso con dos rodadas y goteras
  tunel: calle(`float g = octava(ivec2(9), ivec2(1), 5).x, m = octava(ivec2(1), ivec2(17), 11).x; vec3 col = mix(vec3(.050, .050, .052), vec3(.095, .094, .092), smoothstep(-.4, .5, m)) * (1. + .2 * g); rug = .86 - .4 * smoothstep(.3, .5, octava(ivec2(1), ivec2(13), 71).x); relieve = .01 * g;`, {}, true) }
