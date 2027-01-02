// Lo que llevan pintado todos los coches, vayan cerca o aparcados: habitáculo tras las lunas, ópticas con fondo, parrilla y matrícula.
// Todo se calcula en coordenadas del coche (morro a -z) a partir de las plantillas; no añade geometría.
import { CanvasTexture, SRGBColorSpace, Vector2, Vector3, Vector4 } from 'three'

// cab = [medio ancho, suelo, techo, base de las lunas], cab2 = [z del parabrisas, z de la luneta, z del respaldo delantero, alto del salpicadero],
// faro = [x, y, separación entre ópticas, radio], placa = [y delante, y detrás, x detrás], pil = [alto del piloto, medio alto], eje = [z delante, z detrás, radio]
const urbano = { cab: [.76, .32, 1.44, .96], cab2: [-1.0, 1.72, .2, .98], faro: [.63, .775, .105, .047], pil: [.895, .085], placa: [.555, .715, 0], eje: [-1.24, 1.22, .32] }
const FICHAS = { urbano, taxi: urbano, furgoneta: { cab: [.8, .45, 1.88, 1.14], cab2: [-1.58, 2.15, -.42, 1.16], faro: [.66, .885, .115, .055], pil: [1.04, .24], placa: [.56, .6, 0], eje: [-1.4, 1.36, .34] }, suv: { cab: [.8, .6, 1.8, 1.21], cab2: [-1.0, 2.0, .14, 1.22], faro: [.62, 1.005, .09, .05], pil: [1.19, .19], placa: [.775, .93, 0], eje: [-1.35, 1.32, .42] },
  todoterreno: { cab: [.80, .62, 1.9, 1.26], cab2: [-.7, 1.88, .30, 1.26], faro: [.63, .98, 0, .105], pil: [1.075, .075], placa: [.69, .80, -.50], eje: [-1.32, 1.24, .44] },
  jeep: { cab: [.7, .6, 1.7, 1.1], cab2: [-.5, 1.4, .4, 1.2], faro: [.38, .88, 0, .09], pil: [.92, .1], placa: [.6, .62, -.35], eje: [-1.24, 1.24, .41] }, buggy: { cab: [.5, .5, 1.5, 1.0], cab2: [-.6, .5, .3, 1], faro: [.2, .74, 0, .078], pil: [.82, .035], placa: [-9, -9, 0], eje: [-1.3, 1.35, .42] } }

// Matrícula inventada, la misma para todos. Cuatro cifras y tres letras, sin país ni escudo
let chapita
export function placa() {
  if (chapita) return chapita
  const l = document.createElement('canvas'), c = l.getContext('2d'); l.width = 512; l.height = 112
  c.fillStyle = '#e9e9e4'; c.fillRect(0, 0, 512, 112); c.fillStyle = '#1d3f8f'; c.fillRect(0, 0, 44, 112); c.strokeStyle = '#17181a'; c.lineWidth = 7; c.strokeRect(4, 4, 504, 104)
  c.fillStyle = '#15161a'; c.font = '700 92px "Barlow Condensed","Arial Narrow",Arial,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('4071 TVS', 280, 61, 410)
  chapita = new CanvasTexture(l); chapita.colorSpace = SRGBColorSpace; chapita.anisotropy = 8; return chapita
}
export const fichaCoche = (u, tipo) => { const f = FICHAS[tipo]; u.uCab ??= { value: new Vector4() }; u.uCab2 ??= { value: new Vector4() }; u.uFar ??= { value: new Vector4() }; u.uPla ??= { value: new Vector3() }; u.uEje ??= { value: new Vector3() }; u.uPil ??= { value: new Vector2() }; u.uPlaca ??= { value: placa() }
  u.uCab.value.set(...f.cab); u.uCab2.value.set(...f.cab2); u.uFar.value.set(...f.faro); u.uPla.value.set(...f.placa); u.uEje.value.set(...f.eje); u.uPil.value.set(...f.pil); return u }

// Va detrás de <envmap_physical_pars_fragment>: usa el mapa de reflejos. Necesita uMasc y uLuces declaradas
export const CARRO = /* glsl */`
uniform vec4 uCab, uCab2, uFar; uniform vec3 uPla, uEje; uniform vec2 uPil; uniform sampler2D uPlaca;
vec3 cieloEn(vec3 d, float r) {
#ifdef ENVMAP_TYPE_CUBE_UV
  return textureCubeUV(envMap, envMapRotation * d, r).rgb * envMapIntensity;
#else
  return vec3(.5);
#endif
}
float cajaC(vec3 p, vec3 inv, vec3 c, vec3 h) { vec3 m = (c - p) * inv, k = abs(inv) * h, a = m - k, b = m + k; float n = max(max(a.x, a.y), a.z), f = min(min(b.x, b.y), b.z); return n < f && n > 0. ? n : 1e3; }
float bolaC(vec3 p, vec3 d, vec3 c, vec3 r) { vec3 q = (p - c) / r, e = d / r; float a = dot(e, e), b = dot(q, e), h = b * b - a * (dot(q, q) - 1.); return h > 0. ? (-b - sqrt(h)) / a : 1e3; }
// Habitáculo: un rayo contra asientos, salpicadero, volante y conductor. a = cuánta calle se ve al otro lado, por las lunas de enfrente
vec4 habitaculo(vec3 p, vec3 d, float con) {
  d += vec3(1e-4); vec3 inv = 1. / d, lo = vec3(-uCab.x, uCab.y, uCab2.x), hi = vec3(uCab.x, uCab.z, uCab2.y), s = max((lo - p) * inv, (hi - p) * inv); float T = min(min(s.x, s.y), s.z), w = uCab.w, zs = uCab2.z;
  vec3 q = p + d * T, c = vec3(.020); float ve = 0.;
  if (T == s.y) c = d.y > 0. ? vec3(.075, .072, .067) : vec3(.010);
  else if (q.y > w) { vec2 uv = T == s.x ? vec2(2.4 - q.z, q.y) : vec2(q.x + (q.z > 0. ? 1. : 3.5), 4.1 + q.y); ve = textureLod(uMasc, uv / vec2(4.8, 6.2), 1.5).r; c = vec3(.03); }
  // Respaldos y reposacabezas de delante, banco de atrás, salpicadero
  float a = 1e3, x = .37; for (float k = -1.; k < 2.; k += 2.) a = min(a, min(cajaC(p, inv, vec3(k * x, w - .17, zs), vec3(.235, .33, .065)), cajaC(p, inv, vec3(k * x, w + .235, zs + .03), vec3(.12, .075, .04))));
  a = min(a, cajaC(p, inv, vec3(0., w - .17, zs + .88), vec3(.62, .29, .08))); if (a < T) { T = a; ve = 0.; q = p + d * a; c = vec3(.026, .025, .024) * (.75 + .5 * step(.03, abs(abs(q.x) - x - sign(abs(q.x) - x) * .13))); }
  a = cajaC(p, inv, vec3(0., uCab2.w - .2, uCab2.x + .28), vec3(.74, .2, .34)); if (a < T) { T = a; ve = 0.; q = p + d * a; c = vec3(.014) + .02 * step(.6, fract(q.x * 3.)) * step(q.z, uCab2.x + .1); }
  if (con > .5) { vec3 b = vec3(-x, w + .2, zs - .17); a = bolaC(p, d, b, vec3(.082, .118, .10)); if (a < T) { T = a; ve = 0.; q = p + d * a; c = q.y > b.y + .045 || q.z > b.z + .03 ? vec3(.022, .015, .011) : vec3(.20, .115, .075); }
    a = bolaC(p, d, vec3(-x, w - .2, zs - .15), vec3(.22, .30, .14)); if (a < T) { T = a; ve = 0.; q = p + d * a; c = vec3(.030, .038, .055); } }
  a = (zs - .52 - .35 * (w - p.y) - p.z) / (d.z - .35 * d.y); vec3 v = p + d * a; float r = length(v.xy - vec2(-x, w - .01)); if (a > 0. && a < T && (abs(r - .175) < .016 || r < .055 || r < .17 && abs(v.y - w + .01) < .018)) { q = v; ve = 0.; c = vec3(.012); }
  return vec4(c * smoothstep(uCab.y - .1, w + .25, q.y) * 1.3, ve);
}
// Óptica de un faro: dos proyectores hundidos en una carcasa oscura con labio cromado y una guía de luz blanca abajo
void faroC(vec3 p, vec3 d, vec3 dW, vec3 nW, inout vec3 col, inout vec3 brilla) {
  vec3 q = p + d * (.055 / max(.3, abs(d.z))); vec2 c = vec2(abs(q.x) - uFar.x, q.y - uFar.y); c.x = uFar.z > 0. ? abs(c.x) - uFar.z : c.x; float r = length(c) / uFar.w, w = fwidth(r) + .01;
  vec3 lado = normalize(vec3(-nW.z, 0., nW.x)), m = normalize(nW + (lado * c.x * sign(q.x) + vec3(0., c.y, 0.)) / uFar.w * .75);
  float costilla = .5 + .5 * sin(q.y * 620.) * (1. - smoothstep(.001, .004, fwidth(q.y)));
  vec3 fondo = vec3(.018) + .05 * costilla + cieloEn(reflect(dW, normalize(nW + vec3(0., .5 * costilla - .25, 0.))), .35) * .16, aro = cieloEn(reflect(dW, m), .18) * .75, lente = vec3(.012, .015, .02) + cieloEn(reflect(dW, normalize(mix(nW, m, .8))), .08) * .22 + cieloEn(dW * vec3(-1., 1., -1.), .3) * .25 * (1. - r);
  col = vec3(.01); brilla = mix(mix(lente, aro, smoothstep(.80 - w, .80 + w, r)), fondo, smoothstep(1.06 - w, 1.06 + w, r));
  brilla += vec3(.95, .97, 1.) * (.55 * exp(-r * r * 9.));
  if (uFar.z > 0.) { float b = abs(p.y - uFar.y + .043 - .05 * max(0., abs(p.x) - uFar.x)); brilla = mix(brilla, vec3(1.25, 1.3, 1.4), 1. - smoothstep(.0025, .0035 + fwidth(p.y), b)); }
}
// Piloto: plástico rojo con la pieza de dentro más honda, guía de luz encendida y franjas de intermitente y marcha atrás
void pilotoC(vec3 p, vec3 d, vec3 dW, vec3 nW, float freno, float alto, float medio, inout vec3 col, inout vec3 brilla) {
  vec3 q = p + d * (.035 / max(.35, max(abs(d.z), abs(d.x)))); float y = (q.y - medio) / alto, w = fwidth(y) + .02, f = smoothstep(0., w * 2., abs(y) - .06), celda = .72 + .28 * smoothstep(.1, .35, abs(fract(q.y * 42.) - .5)) * smoothstep(.1, .35, abs(fract((abs(q.x) + q.z) * 42.) - .5));
  celda = mix(celda, .8, smoothstep(.15, .6, fwidth(q.y * 42.))); vec3 t = vec3(.42, .006, .008); float guia = 1. - smoothstep(.09, .09 + w, abs(y - .62));
  if (y < -.28 && y > -.62) t = abs(q.x) < .735 ? vec3(.5, .5, .48) : vec3(.55, .16, .01);
  col = t * celda * .7; brilla = t * celda * (.10 + .25 * pow(max(0., -d.y + .6), 2.)) + cieloEn(reflect(dW, nW), .3) * t * .25 + vec3(1., .03, .02) * (guia * (.55 + 1.6 * freno) + step(-.28, y) * celda * 1.5 * freno);
}
vec3 parrillaC(vec3 p, vec3 dW, vec3 nW) { // lamas: la de arriba tapa a la de abajo y coge un filo de cielo
  float k = p.y / .032, f = fract(k), lod = smoothstep(.25, .8, fwidth(k)), l = mix(smoothstep(.45, .6, f) * (1. - smoothstep(.9, 1., f)), .35, lod); return vec3(.006) + l * (vec3(.02) + cieloEn(reflect(dW, normalize(nW + vec3(0., .5, 0.))), .4) * .10);
}
// Marco y números sobre la chapa; devuelve cuánto tapa
float placaC(vec3 p, vec3 n, inout vec3 col) {
  if (abs(p.z) < 1.7 || abs(n.z) < .5) return 0.; float at = step(0., p.z); vec2 c = vec2((p.x - at * uPla.z) * (at * 2. - 1.), p.y - mix(uPla.x, uPla.y, at)), b = abs(c) - vec2(.255, .055), w = fwidth(c) + 1e-4; if (b.x > .02 || b.y > .02) return 0.;
  vec2 d = smoothstep(-w, w, -b), e = smoothstep(-w, w, .008 - b); vec3 t = texture2D(uPlaca, c / vec2(.51, .11) + .5).rgb * .62; col = mix(vec3(.01), t, d.x * d.y); return e.x * e.y;
}
// Cuánto cielo llega: paso de rueda, bajos y faldón
float hondoC(vec3 p, vec3 n) { float r = min(length(p.zy - vec2(uEje.x, uEje.z)), length(p.zy - vec2(uEje.y, uEje.z))) / uEje.z; return mix(1., smoothstep(1.02, 1.42, r), .6 * smoothstep(.5, .75, abs(p.x))) * mix(.45, 1., smoothstep(.12, .62, p.y + max(0., n.y) * .5)); }
`
// Versión barata para aparcados y tráfico: chapa, lunas, ópticas, juntas y sombra de contacto. Va donde se calcula la rugosidad, tras declarar roughnessFactor
export const CHAPA = /* glsl */`
uniform sampler2D uMasc, uDesg, uLuces; vec3 brillaC = vec3(0.); float hondo = 1., metalC = 0.;
` + CARRO + /* glsl */`
void chapaC(vec3 p, vec3 n, vec3 d, vec3 dW, vec3 nW, float lejos, float chapa, float freno, float con, inout vec3 col, inout float rug) {
  // Tapiz negro bajo el coche: se deshace en puntos hacia los bordes y queda como sombra suave
  if (p.y < .016 && n.y > .9 && col.g < .01) { vec2 b = smoothstep(vec2(0.), vec2(.42, .5), vec2(.98, uEje.z > .4 ? 2.3 : 2.2) - abs(p.xz)); if (b.x * b.y * .85 < fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))))) discard; rug = 1.; return; }
  hondo = hondoC(p, n);
  if (chapa < .5) { if (rug < .36 && col.r > .35 && col.b > .35) metalC = .9; return; }
  vec3 dx = dFdx(p), dy = dFdy(p); vec2 uv, gx, gy; const vec2 T = vec2(4.8, 6.2);
  if (abs(n.z) > .33 && abs(n.z) > abs(n.x) * .8) { uv = vec2(p.x + (n.z > 0. ? 1. : 3.5), 4.1 + p.y); gx = dx.xy; gy = dy.xy; }
  else if (abs(n.x) > .55) { uv = vec2(2.4 - p.z, p.y); gx = vec2(-dx.z, dx.y); gy = vec2(-dy.z, dy.y); }
  else { uv = vec2(2.4 - p.z, 3.1 + p.x); gx = vec2(-dx.z, dx.x); gy = vec2(-dy.z, dy.x); }
  uv /= T; gx /= T; gy /= T; vec3 ms = textureGrad(uMasc, uv, gx, gy).rgb; float ju = textureGrad(uDesg, uv, gx, gy).g;
  rug = .14; ms.g = max(ms.g, smoothstep(.35, .7, -n.y)); col *= mix(1., .08, clamp((.5 - ju) * 3.2, 0., 1.) * (1. - ms.r)); col = mix(col, vec3(.012), ms.g); rug = mix(rug, .7, ms.g);
  if (ms.r > .01) { vec4 h = lejos < 30. ? habitaculo(p, d, con) : vec4(.012, .013, .014, .3); col = mix(col, h.rgb, ms.r); rug = mix(rug, .05, ms.r); brillaC = cieloEn(dW, .15) * vec3(.20, .245, .225) * h.a * ms.r; }
  if (abs(p.z) > 1.45) {
    vec3 lu = textureGrad(uLuces, uv, gx, gy).rgb, c1 = vec3(0.), b1 = vec3(0.); float o = clamp(lu.r + lu.g + lu.b, 0., 1.);
    if (o > .02) { if (lu.r > max(lu.g, lu.b)) { faroC(p, d, dW, nW, c1, b1); if (con < .5) b1 = min(b1, vec3(.45)); } else if (lu.g > lu.b) pilotoC(p, d, dW, nW, freno, uPil.y, uPil.x, c1, b1); else c1 = parrillaC(p, dW, nW);
      float f = smoothstep(.55, .95, o); col = mix(mix(col, vec3(.008), smoothstep(.1, .5, o)), c1, f); brillaC += b1 * f * (con < .5 ? .7 : 1.); rug = mix(rug, lu.b > .5 ? .6 : .08, o); }
    vec3 pl; float k = placaC(p, n, pl); col = mix(col, pl, k); rug = mix(rug, .45, k); }
}
`
