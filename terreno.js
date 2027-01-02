// Material procedural del suelo: 3 escalas de ruido fbm en coordenadas del mundo (metros reales de la carrera).
// Las celdas del ruido se cuentan con enteros, así que no se repite ni pierde detalle tras muchos km.
import { MeshStandardMaterial, Color, Vector2, Vector4 } from 'three'
import { frenada, casilla, mapaActual, charco, cadaCharco, rioCerca, humedad } from './trazado.js'
// Cuadrado alrededor del jugador que dibuja manto.js: ahí el terreno corriente se quita. x, s, medio lado
export const HUECO_NIEVE = { value: new Vector4() }
import { RELIEVES, TRIPLANAR, LUZ_DENTRO, textura } from './rocas_material.js'
import { SRGBColorSpace } from 'three'
const HOJAS = textura('hojarasca_c.webp'), HOJAS_F = textura('hojarasca_f.webp'), GUIJARROS = textura('guijarros_f.webp'); HOJAS.colorSpace = SRGBColorSpace

const quiebros = { value: Array.from({ length: 5 }, () => new Vector4()) }
// Carretera dibujada: 24 laterales alrededor de la base. uDibujoEn = [dónde cae el primero respecto a la base, metros entre puntos, 1 si la hay]
const dibujo = { value: new Float32Array(24) }, dibujoEn = { value: new Vector4() }
const base = { value: 0 }, soplo = { value: 0 }
// Charcos cercanos, para pintar de barro sus alrededores: x, s respecto a la base, radios. uRio = distancia del río a la base
const barros = { value: Array.from({ length: 10 }, () => new Vector4(0, 1e6, 1, 1)) }, uRio = { value: 1e6 }
export const moverTerreno = (s, t = 0) => {
  base.value = s; soplo.value = t % 4000
  { const q = mapaActual().quiebro ?? 0, k = casilla(s) - 2; quiebros.value.forEach((v, i) => { const f = frenada(k + i); v.set(f.s, f.l, q * f.lado, i ? 0 : f.lado > 0 ? 0 : q) }) }
  { const v = mapaActual().via; if (v) { const k = Math.floor((s - v.desde) / v.paso) - 4; for (let i = 0; i < 24; i++) dibujo.value[i] = v.v[Math.min(v.v.length - 1, Math.max(0, k + i))]; dibujoEn.value.set(v.desde + k * v.paso - s, v.paso, 1, 0) } else dibujoEn.value.z = 0 }
  const k0 = Math.floor((s - 430) / cadaCharco()), moja = humedad(charco(k0).x, charco(k0).s) > 0
  barros.value.forEach((v, i) => { const p = charco(k0 + i); moja ? v.set(p.x, p.s - s, p.rx, p.rs) : v.set(0, 1e6, 1, 1) }); uRio.value = moja ? rioCerca(s + 150) - s : 1e6
}

// Ruido compartido con ciudad_calles.js
export const RUIDO = /* glsl */`
uniform int uBase;
varying vec2 vMundo;

vec2 gradiente(ivec2 c) {
  uint n = uint(c.x) * 1597334677u ^ uint(c.y) * 3812015801u;
  n = (n ^ (n >> 15)) * 2246822519u; n = (n ^ (n >> 13)) * 3266489917u; n ^= n >> 16;
  return vec2(n & 65535u, n >> 16) / 32767.5 - 1.;
}
// Ruido de gradiente: x = valor, yz = pendiente
vec3 ruido(vec2 p, ivec2 desfase) {
  vec2 e = floor(p), f = p - e;
  ivec2 c = ivec2(e) + desfase;
  vec2 u = f*f*f*(f*(f*6.-15.)+10.), du = 30.*f*f*(f*(f-2.)+1.);
  vec2 ga = gradiente(c), gb = gradiente(c + ivec2(1,0)), gc = gradiente(c + ivec2(0,1)), gd = gradiente(c + ivec2(1,1));
  float a = dot(ga, f), b = dot(gb, f - vec2(1,0)), d = dot(gc, f - vec2(0,1)), g = dot(gd, f - vec2(1,1)), k = a-b-d+g;
  return vec3(a + u.x*(b-a) + u.y*(d-a) + u.x*u.y*k,
    ga + u.x*(gb-ga) + u.y*(gc-ga) + u.x*u.y*(ga-gb-gc+gd) + du*(u.yx*k + vec2(b,d) - a));
}
// Una octava de n/d celdas por metro. Se apaga cuando la celda es menor que un pixel, para que no parpadee
vec3 octava(ivec2 n, ivec2 d, int semilla) {
  vec2 f = vec2(n) / vec2(d), p = vMundo * f;
  int b = uBase * n.y;
  p.y += float(b % d.y) / float(d.y);
  vec2 w = fwidth(vMundo) * f;
  vec3 r = ruido(p, ivec2(semilla, b / d.y)) * (1. - smoothstep(.25, .8, max(w.x, w.y)));
  return vec3(r.x, r.yz * f);
}
`
const GLSL = /* glsl */`
uniform vec3 uTonos[3];
uniform float uDunas, uGrano, uUrbano;
uniform sampler2D uEstratos, uFractura, uHojas, uHojasF, uGuij; uniform vec4 uManto; // x = hojarasca, y = guijarros, z = ondas de arena, w = destellos
vec3 traslucida = vec3(0.); float destello = 0.;
 uniform vec2 uLadera; uniform vec4 uEstado; // x = grietas secas, y = barro mojado, z = hielo, w = estratos en la ladera
varying vec3 vNorT; varying float vAltoT;
float franja(float x, float medio, float w) { return 1. - smoothstep(medio - w * .5, medio + w, abs(x)); }
` + RUIDO + TRIPLANAR

// Compartido por el vértice y el píxel del manto: x, s respecto a la base → sitio en el lienzo
const LIENZO = /* glsl */`
uniform sampler2D uLienzo; uniform vec4 uLugar, uTabla; uniform highp sampler2D uAlturas;
vec2 enLienzo(vec2 m) { return (m - uLugar.xy) / 64. + .5; }
vec2 celda(vec2 c) { return texelFetch(uAlturas, ivec2(mod(c + uTabla.zw, 128.)), 0).rg; }
vec4 tablaEn(vec2 m) { vec2 q = clamp((m - uTabla.xy) / .5, vec2(0.), vec2(126.99)), c = floor(q), f = q - c; vec2 a = celda(c), b = celda(c + vec2(1., 0.)), d = celda(c + vec2(0., 1.)), e = celda(c + 1.); vec2 h = mix(mix(a, b, f.x), mix(d, e, f.x), f.y); float A = a.x + a.y, B = b.x + b.y, D = d.x + d.y, E = e.x + e.y; return vec4(h, mix(B - A, E - D, f.y) * 2., mix(D - A, E - B, f.x) * 2.); }
`
// Altura final y pendiente (x, z) del terreno nevado. El lienzo empuja el vértice hacia abajo
const MANTO_V = `
uniform vec4 uHuecoNieve;` + LIENZO + /* glsl */`
float ter(vec2 c) { return texelFetch(uAlturas, ivec2(mod(c + uTabla.zw, 128.)), 0).b; }
float lejana(vec2 m) { vec2 q = clamp((m - uTabla.xy) / .5, vec2(0.), vec2(126.99)), c = floor(q), f = q - c; return mix(mix(ter(c), ter(c + vec2(1., 0.)), f.x), mix(ter(c + vec2(0., 1.)), ter(c + 1.), f.x), f.y); }
vec3 alturaNieve(vec2 xz) { vec2 m = vec2(xz.x, -xz.y); vec4 t = tablaEn(m); vec2 p = texture2D(uLienzo, enLienzo(m)).rg; float borde = max(abs(m.x - uLugar.z), abs(m.y - uLugar.w)); t.y = mix(t.y, lejana(m), smoothstep(uHuecoNieve.z - 6., uHuecoNieve.z - .5, borde)); return vec3(t.x + t.y * (1. - p.r * .94) + p.g * (1. - p.r) * min(.11, t.y * .4), t.z, -t.w); }
`
const MANTO_F = LIENZO + /* glsl */`
float alto(vec2 u) { vec2 p = texture2D(uLienzo, u).rg; return -p.r * .94; }
float reborde(vec2 u) { vec2 p = texture2D(uLienzo, u).rg; return p.g * (1. - p.r); }
// xy = pendiente en x y en z; z = hay huella
vec3 hundida(vec2 m) { vec2 u = enLienzo(m); float e = 1.2 / float(textureSize(uLienzo, 0).x), capa = tablaEn(m).y, r = min(.11, capa * .4), k = 2. * e * 64.; vec2 g = vec2(alto(u + vec2(e, 0.)) - alto(u - vec2(e, 0.)), alto(u + vec2(0., e)) - alto(u - vec2(0., e))) * capa + r * vec2(reborde(u + vec2(e, 0.)) - reborde(u - vec2(e, 0.)), reborde(u + vec2(0., e)) - reborde(u - vec2(0., e))); g = clamp(g / k, -2.2, 2.2); return vec3(g.x, -g.y, smoothstep(.02, .2, texture2D(uLienzo, u).r)); }
`

function materialTerreno(esPista, esManto) {
  const uniforms = {
    uHuecoNieve: HUECO_NIEVE,
    uBase: base, uQuiebros: quiebros, uDibujo: dibujo, uDibujoEn: dibujoEn, uTonos: { value: [new Color(), new Color(), new Color()] },
    uDunas: { value: 1 }, uGrano: { value: .3 }, uAncho: { value: 11 }, uHierba: { value: 0 }, uUrbano: { value: 0 },
    uEstratos: { value: RELIEVES.estratos }, uFractura: { value: RELIEVES.fractura }, uLadera: { value: new Vector2(-1, -2) }, uHojas: { value: HOJAS }, uHojasF: { value: HOJAS_F }, uGuij: { value: GUIJARROS }, uManto: { value: new Vector4() }, uEstado: { value: new Vector4() }, uTonosRoca: { value: [new Color(), new Color()] },
    uVia: { value: new Vector4() }, uRodera: { value: 0 }, uTonosVia: { value: [new Color(), new Color(), new Color()] }, uTinteH: { value: new Color() }, uSombraH: { value: new Color() }, uMojaH: { value: 1 }, uBarros: barros, uRio, uSoplo: soplo, uViento: { value: 0 },
  }
  const mat = new MeshStandardMaterial(esPista ? { roughness: 1, transparent: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 } : { roughness: 1 })
  mat.defines = esPista ? { ES_PISTA: 1 } : esManto ? { MANTO: 1 } : {}
  if (esManto) mat.manto = Object.assign(uniforms, { uLienzo: { value: null }, uAlturas: { value: null }, uLugar: { value: new Vector4() }, uTabla: { value: new Vector4() } })
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, uniforms)
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vMundo;\nvarying float vLado, vAltoT; varying vec3 vNorT;' + (esManto ? MANTO_V : ''))
      .replace('#include <beginnormal_vertex>', esManto ? 'vec2 lugar = position.xz + vec2(uLugar.z, -uLugar.w); vec3 nieve = alturaNieve(lugar); vec3 objectNormal = nieve.yzx; objectNormal = normalize(vec3(-nieve.y, 1., -nieve.z));' : '#include <beginnormal_vertex>')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        ${esManto ? 'transformed = vec3(position.x, nieve.x, position.z); vMundo = vec2(lugar.x, -lugar.y); vNorT = objectNormal; vAltoT = nieve.x;' : 'vMundo = vec2(position.x, -position.z); vNorT = normal; vAltoT = position.y;'}
        vLado = float(gl_VertexID % 2) * 2. - 1.; // la tira tiene 2 columnas: borde izquierdo -1, derecho 1`)
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vLado; uniform vec4 uHuecoNieve;\nuniform float uAncho, uHierba; uniform vec3 uTonosRoca[2], uTonosVia[3], uTinteH, uSombraH; uniform vec4 uVia, uBarros[10], uQuiebros[5]; uniform float uDibujo[24]; uniform vec4 uDibujoEn; uniform float uRodera, uMojaH, uRio, uSoplo, uViento; // uVia: curvas, media anchura, 1 si el suelo pinta el camino\n' + GLSL + (esManto ? MANTO_F : ''))
      .replace('#include <color_fragment>', /* glsl */`
        #ifndef MANTO
          if (uHuecoNieve.w > 0. && max(abs(vMundo.x - uHuecoNieve.x), abs(vMundo.y - uHuecoNieve.y)) < uHuecoNieve.z) discard;
        #endif
        // Barro alrededor del agua; misma cuenta que humedad() en trazado.js
        float hum = 1. - smoothstep(9., 30., abs(vMundo.y - uRio));
        for (int i = 0; i < 10; i++) { vec4 b = uBarros[i]; hum = max(hum, 1. - smoothstep(1.1, 2.7, length((vMundo - b.xy) / b.zw))); }
        // 1. Manchas grandes de color (70, 31 y 13 m)
        float mancha = octava(ivec2(1), ivec2(70), 11).x + .5 * octava(ivec2(1), ivec2(31), 57).x + .3 * octava(ivec2(1), ivec2(13), 91).x;
        // 2. Dunas medianas, alargadas de lado a lado
        vec3 duna = octava(ivec2(1), ivec2(15, 5), 23) + .4 * octava(ivec2(1), ivec2(5, 2), 71);
        // 3. Grano fino (de 25 a 4 cm)
        vec3 grano = octava(ivec2(4), ivec2(1), 37) + .8 * octava(ivec2(11), ivec2(1), 5) + .8 * octava(ivec2(27), ivec2(1), 83);
        float t = .5 + mancha * 1.1 + duna.x * .45 * uDunas;
        vec3 tono = mix(uTonos[0], uTonos[1], smoothstep(.05, .5, t));
        tono = mix(tono, uTonos[2], smoothstep(.5, .95, t));
        float enVia = 0., lodo = 0.;
        #ifndef ES_PISTA
          // El camino pintado en el propio suelo, para que la capa de arena o barro sea la misma dentro y fuera. Misma cuenta que trazado.js
          if (uVia.z > 0.) {
            float sV = float(uBase) + vMundo.y, qV = uQuiebros[0].w; for (int i = 0; i < 5; i++) qV += uQuiebros[i].z * smoothstep(0., 1., (sV - uQuiebros[i].x) / uQuiebros[i].y);
            float cV = 0.; if (uDibujoEn.z > .5) { float uD = clamp((vMundo.y - uDibujoEn.x) / uDibujoEn.y, 1., 21.99); int iD = int(uD); float tD = uD - float(iD), a = uDibujo[iD - 1], b = uDibujo[iD], c = uDibujo[iD + 1], d = uDibujo[iD + 2]; cV = .5 * (2. * b + (c - a) * tD + (2. * a - 5. * b + 4. * c - d) * tD * tD + (3. * b - a - 3. * c + d) * tD * tD * tD); }
            float dS = vMundo.x - cV - qV - uVia.x * ((58. + 34. * sin(sV / 710. + .6)) * sin(sV / 230.) + (27. + 15. * sin(sV / 430. + 2.)) * sin(sV / 95.)), rotoV = octava(ivec2(1), ivec2(4), 43).x, dV = abs(dS) + rotoV * 1.6 + grano.x * .5;
            enVia = (1. - smoothstep(uVia.y - 1.6, uVia.y + 1.2, dV)) * (1. - .75 * uHierba * (1. - smoothstep(.4, 1.4, dV)));
            vec3 tonoV = mix(mix(uTonosVia[0], uTonosVia[1], smoothstep(.05, .5, t)), uTonosVia[2], smoothstep(.5, .95, t)); tono = mix(tono, tonoV, enVia * .85);
            // Rodadas de los que ya han pasado: dos carriles, cuatro surcos oscuros a trozos
            float carrilV = abs(abs(dS + rotoV * .5) - uVia.y * .36); tono *= 1. - uVia.w * enVia * (1. - smoothstep(.22, .5, abs(carrilV - .85))) * smoothstep(-.7, .3, rotoV + .4);
            // Nieve pisada y embarrada: surcos largos en el sentido de la marcha, más juntos donde pasan las ruedas
            if (uRodera > 0.) {
              #define SURCO(fx, largo, k) ruido(vec2((dS + rotoV * .7) * fx, vMundo.y / float(largo) + float(uBase % largo) / float(largo)), ivec2(k, uBase / largo)).x
              float s1 = SURCO(.9, 24, 211), s2 = SURCO(2.6, 11, 223), s3 = SURCO(7.5, 5, 229) * (1. - smoothstep(.06, .25, fwidth(dS))), junto = 1. - smoothstep(.3, 1.7, abs(abs(dS + rotoV * .8) - uVia.y * .34));
              lodo = uRodera * enVia * smoothstep(-.02, .34, s1 * .55 + s2 * .6 + s3 * .35 + .46 * junto + .02 + mancha * .28);
              vec3 fango = mix(vec3(.066, .044, .031), vec3(.20, .140, .098), clamp(.5 + s3 + s2 * .6, 0., 1.)); tono = mix(tono, tono * vec3(.70, .68, .70), enVia * uRodera * .55); tono = mix(tono, fango, lodo * .92);
            }
          }
        #endif
        diffuseColor.rgb = tono * (1. + grano.x * uGrano);
        // Relieve fino medido en fotos de 600 m, para no perder precisión tras muchos km
        float rugosa = .95; vec3 pendR = vec3(0.);
        vec3 pT = vec3(vMundo.x, vAltoT, -(float(uBase % 600) + vMundo.y)), nT = normalize(vNorT);
        vec3 gravilla = texture2D(uFractura, pT.xz / 2.5).rgb, placa = texture2D(uFractura, pT.xz / 6.).rgb;
        #ifndef ES_PISTA
          // La roca asoma donde la ladera es demasiado empinada para que se aguante la arena, la tierra o la nieve
          float asoma = smoothstep(uLadera.x, uLadera.y, nT.y + (placa.b - .5) * .14 + mancha * .05);
          if (asoma > .001) {
            vec3 wT = pesos(nT); vec4 r1 = uEstado.w > .5 ? triplanar(uEstratos, pT / 7.5, wT) : triplanar(uFractura, pT / 7.5, wT), r2 = triplanar(uFractura, pT / 1.5, wT);
            float a = r1.w * .7 + r2.w * .3;
            diffuseColor.rgb = mix(diffuseColor.rgb, mix(uTonosRoca[0], uTonosRoca[1], smoothstep(.25, .75, a)) * (.65 + .6 * a), asoma);
            pendR += (r1.xyz * .6 + r2.xyz * .3) * asoma;
          }
        #else
          const float asoma = 0.;
        #endif
        float llano = (1. - asoma) * (1. - uUrbano); rugosa = mix(rugosa, .42, lodo); pendR.xz += (gravilla.rg * 2. - 1.) * .55 * lodo;
        // Barro mojado: más oscuro y con brillo en lo hondo
        float barro = uEstado.y * llano * smoothstep(.12, .6, hum + (.5 - gravilla.b) * .5 + mancha * .2);
        diffuseColor.rgb = mix(diffuseColor.rgb, uTonosVia[0] * .42, barro * .8); rugosa = mix(rugosa, mix(.62, .16, smoothstep(.55, .3, gravilla.b)), barro);
        // Suelo seco cuarteado, a corros
        float seco = uEstado.x * (1. - barro) * (1. - .6 * uManto.x * (1. - enVia)) * llano * smoothstep(.02, .2, mancha) * smoothstep(1., .25, uDunas * abs(duna.x) * 2.);
        diffuseColor.rgb *= 1. - seco * .4 * smoothstep(.45, .2, placa.b); pendR.xz += (placa.rg * 2. - 1.) * vec2(1.) * seco * .5;
        // Placas de hielo entre la nieve
        float helado = uEstado.z * llano * (1. - enVia * uRodera) * smoothstep(.22, .34, -mancha + (placa.b - .5) * .3);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.42, .62, .76), helado * .55); rugosa = mix(rugosa, .2, helado);
        pendR.xz += (gravilla.rg * 2. - 1.) * vec2(1.) * .16 * llano * (1. - helado) * (1. - uEstado.z * .7);
        // Manto: hojas caídas, guijarros y ondas que hace el viento en la arena
        float lejosT = length(vViewPosition), borde = 1. - .9 * enVia;
        #ifdef ES_PISTA
          borde = 1. - smoothstep(.4, 2.6, (1. - abs(vLado)) * uAncho);
        #endif
        if (uManto.x > 0.) { vec2 p1 = pT.xz / 2.6, p2 = mat2(.8, .6, -.6, .8) * pT.xz / 3.7 + .4; vec3 f1 = texture2D(uHojasF, p1).rgb, f2 = texture2D(uHojasF, p2).rgb; float cual = step(f1.b, f2.b), alto = max(f1.b, f2.b), hay = uManto.x * llano * borde * smoothstep(.42, .62, alto + mancha * .55 + .1); vec3 hc = mix(texture2D(uHojas, p1).rgb, texture2D(uHojas, p2).rgb, cual); diffuseColor.rgb = mix(diffuseColor.rgb, hc * 1.25, hay); pendR.xz += (mix(f1.rg, f2.rg, cual) * 2. - 1.) * hay * .8; rugosa = mix(rugosa, .75, hay); }
        if (uManto.y > 0.) { vec3 g1 = texture2D(uGuij, pT.xz / 1.7).rgb, g2 = texture2D(uGuij, pT.zx / 4.3 + .3).rgb; float hay = uManto.y * llano, alto = g1.b * .5 + g2.b * .5; pendR.xz += ((g1.rg * 2. - 1.) * .7 + (g2.gr * 2. - 1.) * .6) * hay; diffuseColor.rgb *= 1. + hay * (alto - .42) * 1.1; }
        if (uManto.z > 0.) { vec2 q = vec2(pT.x * .35 + pT.z * .94, pT.x); float tuerce = octava(ivec2(1), ivec2(3), 131).x * 3.2 + octava(ivec2(1), ivec2(11), 133).x * 5., f = q.x * 21. + tuerce, hay = uManto.z * llano * borde * (1. - smoothstep(18., 60., lejosT)) * smoothstep(-.35, .25, mancha + .15); float o = sin(f) + .35 * sin(f * 2. + 1.); pendR.xz += vec2(.35, .94) * cos(f) * .34 * hay; diffuseColor.rgb *= 1. + .085 * o * hay; }
        // El viento arrastra velos de arena a ras de suelo
        if (uViento > 0. && lejosT < 140.) { vec2 q = vec2(pT.x * .94 - pT.z * .35, pT.x * .35 + pT.z * .94); q.x -= uSoplo * 7.5; float v1 = ruido(q * vec2(.05, .38), ivec2(3, 8)).x, v2 = ruido(q * vec2(.16, 1.1), ivec2(17, 5)).x, velo = smoothstep(.12, .6, v1 + v2 * .5) * uViento * llano * (1. - smoothstep(70., 140., lejosT)); diffuseColor.rgb = mix(diffuseColor.rgb, uTonos[2] * 1.12, velo * .55); pendR *= 1. - velo * .6; }
        // Oclusión: los huecos del relieve reciben menos luz
        diffuseColor.rgb *= 1. - .22 * smoothstep(.45, .1, gravilla.b) * (1. - smoothstep(25., 90., lejosT));
        // Granos que brillan al sol según por dónde se miren
        if (uManto.w > 0. && lejosT < 45.) { vec2 c = floor(pT.xz * 90.); float a1 = fract(sin(dot(c, vec2(12.9898, 78.233))) * 43758.5453), a2 = fract(a1 * 57.31), giro = fract(a2 * 7. + dot(normalize(vViewPosition), vec3(31., 47., 23.))); destello = uManto.w * step(.994, a1) * smoothstep(.93, 1., giro) * (1. - smoothstep(15., 45., lejosT)) * (1. - asoma); }
        // La nieve deja pasar la luz y la devuelve azulada
        traslucida = vec3(.55, .74, .95) * .5 * uEstado.z * (1. - asoma) * (1. - lodo);
        #ifdef MANTO
          // Surcos y pisadas: la pendiente sale del lienzo píxel a píxel; lo hondo recibe menos luz y se ve azul
          vec3 huella = hundida(vMundo); pendR = pendR * (1. - huella.z * .7) + vec3(huella.x, 0., huella.y);
          float fondoH = texture2D(uLienzo, enLienzo(vMundo)).r, sombraH = 0.;
          #if NUM_DIR_LIGHTS > 0
            // Sombra del propio surco: se camina hacia el sol por el lienzo mirando si el borde lo tapa
            if (lejosT < 40.) { vec3 solM = (vec4(directionalLights[0].direction, 0.) * viewMatrix).xyz; vec2 haciaSol = normalize(vec2(solM.x, -solM.z)); float subeSol = solM.y / max(length(solM.xz), .05), capaH = tablaEn(vMundo).y, aquiH = -fondoH * .94 * capaH + reborde(enLienzo(vMundo)) * .1;
              for (int i = 1; i < 8; i++) { float lejosH = .055 * float(i) + .012 * float(i * i); vec2 uH = enLienzo(vMundo + haciaSol * lejosH); sombraH = max(sombraH, smoothstep(0., .05, alto(uH) * capaH + reborde(uH) * .1 - aquiH - lejosH * subeSol)); } }
          #endif
          diffuseColor.rgb *= mix(vec3(1.), uTinteH, fondoH * .75) * mix(vec3(1.), uSombraH, sombraH * .85); rugosa = min(rugosa, mix(1., uMojaH, hum * smoothstep(.15, .6, fondoH + (.5 - gravilla.b) * .4))); traslucida *= (1. - fondoH * .6) * (1. - sombraH * .8); destello *= 1. - max(fondoH, sombraH);
        #endif
        // En ciudad: s dentro de cada manzana de 120 m; los 10 primeros son la bocacalle
        float calle = mod(float(uBase % 120) + vMundo.y, 120.);
        #ifdef ES_PISTA
          float roto = octava(ivec2(1), ivec2(4), 43).x * 1.6 + grano.x * .4;
          float alBorde = (1. - abs(vLado)) * uAncho;
          diffuseColor.a = smoothstep(.2, 1.3, alBorde + roto);
          diffuseColor.a *= 1. - .85 * uHierba * (1. - smoothstep(.5, 1.3, abs(vLado) * uAncho + roto));
          if (uUrbano > .5) {
            float lado = vLado * uAncho, aw = fwidth(lado), sw = fwidth(vMundo.y), linea = franja(lado, .07, aw) * step(mod(calle, 8.), 3.5);
            linea = max(linea, franja(abs(lado) - uAncho + .35, .06, aw));
            float paso = franja(calle + 3. - 120. * step(60., calle), 1.6, sw);
            linea = mix(linea, franja(mod(lado, 1.1) - .55, .27, aw), paso);
            diffuseColor = vec4(mix(diffuseColor.rgb, vec3(.72), linea * .85), 1.);
          }
        #else
          if (uUrbano > .5) {
            vec2 losa = abs(fract(vMundo) - .5), w = fwidth(vMundo);
            float junta = smoothstep(.47 - max(w.x, w.y), .5, max(losa.x, losa.y)) * (1. - smoothstep(.15, .5, max(w.x, w.y)));
            diffuseColor.rgb *= 1. - .3 * junta;
            if (calle < 10.) diffuseColor.rgb = vec3(.09, .092, .097) * (1. + grano.x * uGrano);
          }
        #endif`)
      .replace('#include <lights_physical_pars_fragment>', '#include <lights_physical_pars_fragment>' + LUZ_DENTRO)
      .replace('#include <opaque_fragment>', 'outgoingLight += destello * 5. * min(vec3(1.), reflectedLight.directDiffuse * 1.6);\n#include <opaque_fragment>')
      .replace('#include <normal_fragment_maps>', /* glsl */`
        vec2 pend = duna.yz * 1.5 * uDunas * (1. - asoma) + grano.yz * .06 * uGrano;
        #ifdef ES_PISTA
          pend *= .5; // la pista está pisada
        #endif
        normal = normalize(normal + (viewMatrix * (vec4(-pend.x, 0., pend.y, 0.) - vec4(pendR, 0.))).xyz);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = rugosa;')
  }
  mat.pintar = (tonos, terreno, ancho, via) => {
    uniforms.uVia.value.set(via?.curvas ?? 0, ancho, via ? 1 : 0, terreno.rodadas ?? 0); via?.tonos.forEach((c, i) => uniforms.uTonosVia.value[i].set(c)); uniforms.uTinteH.value.set(terreno.hondo ?? 0xffffff); uniforms.uSombraH.value.set(terreno.sombra ?? 0xffffff); uniforms.uMojaH.value = terreno.moja ?? 1; uniforms.uRodera.value = terreno.fango ?? 0; uniforms.uViento.value = terreno.viento ?? 0
    tonos.forEach((c, i) => uniforms.uTonos.value[i].set(c))
    uniforms.uDunas.value = terreno.dunas; uniforms.uGrano.value = terreno.grano
    uniforms.uAncho.value = ancho; uniforms.uHierba.value = terreno.hierbaCentral; uniforms.uUrbano.value = terreno.urbano ? 1 : 0
    if (terreno.manto) uniforms.uManto.value.set(...terreno.manto)
    if (terreno.roca) { uniforms.uLadera.value.set(...terreno.roca); uniforms.uEstado.value.set(terreno.grietas, terreno.mojado, terreno.hielo, terreno.grietas); terreno.piedra.forEach((c, i) => uniforms.uTonosRoca.value[i].set(c)) }
    else { uniforms.uLadera.value.set(-1, -2); uniforms.uEstado.value.set(0, 0, 0, 0) }
  }
  return mat
}
export const suelo = materialTerreno(false), pista = materialTerreno(true), manto = materialTerreno(false, true)
