// Material único de los coches: chapa, cristal, cromo, goma y suciedad salen de los vértices y de dos máscaras por carrocería
// (scripts/mascaras_coches.py); _l = R faro, G piloto, B parrilla. Así cada coche se dibuja de una vez.
import { CanvasTexture, Color, DoubleSide, MeshPhysicalMaterial, MeshStandardMaterial, SRGBColorSpace, TextureLoader, Vector2, Vector3, DataTexture, LinearFilter, LinearMipmapLinearFilter } from 'three'
import { fbm } from './ruido.js'
import { ACABADOS } from './garaje.js'
import { CARRO, fichaCoche } from './carro_glsl.js'

// Cromo del resto del juego: rugosidad de 0,1 a 0,2, con vetas. B = 1 porque metalnessMap lee ese canal
export function mapaCromo() {
  const w = 128, d = new Uint8Array(w * w * 4)
  for (let j = 0, k = 0; j < w; j++) for (let i = 0; i < w; i++, k += 4) d.set([0, (.1 + .1 * fbm(i / 16, j / 3)) * 255, 255, 255], k)
  const t = new DataTexture(d, w, w); t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t
}

const lector = new TextureLoader(), hojas = new Map()
export const hoja = n => { if (!hojas.has(n)) hojas.set(n, ['m', 'd', 'l'].map(c => { const t = lector.load(new URL(`texturas/${n}_${c}.webp`, import.meta.url).href); t.anisotropy = 8; return t })); return hojas.get(n) }
// Lo que ensucia cada mapa, común a todos los coches
const mapa = { uSuciedad: { value: new Color() }, uPosado: { value: new Color() }, uCuanta: { value: 0 }, uCuantoPosado: { value: 0 }, uOxido: { value: 1 }, uMojado: { value: 0 }, uSol: { value: new Vector3(0, 1, 0) } }
export function ensuciar({ suciedad, arriba, oxido, terreno }, sol) {
  mapa.uOxido.value = oxido; mapa.uSuciedad.value.set(suciedad.color); mapa.uCuanta.value = suciedad.cantidad; mapa.uPosado.value.set(arriba.color); mapa.uCuantoPosado.value = arriba.cantidad; mapa.uMojado.value = terreno.mojado ?? 0; mapa.uSol.value.copy(sol)
}

// Vinilo y pegatinas en la misma hoja que las máscaras: 4,8 x 6,2 m
function dibujarVinilo(cfg, l) {
  const S = 160, c = l.getContext('2d'); l.width = 4.8 * S; l.height = 6.2 * S
  c.setTransform(S, 0, 0, -S, 0, l.height); c.fillStyle = cfg.c3
  const caja = (x, y, w, h) => c.fillRect(x, y, w, h), poli = p => { c.beginPath(); p.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.fill() }
  if (cfg.vinilo === 'Franjas') for (const x of [-.26, .08]) { caja(0, 3.1 + x, 4.8, .18); caja(1 + x, 4.1, .18, 2.1); caja(3.5 + x, 4.1, .18, 2.1) }
  if (cfg.vinilo === 'Banda lateral') { caja(0, .62, 4.8, .13); caja(0, .57, 4.8, .025) }
  if (cfg.vinilo === 'Cuadros') for (let i = 0; i < 60; i++) for (let j = 0; j < 3; j++) if ((i + j) % 2) caja(i * .08, .56 + j * .08, .08, .08)
  if (cfg.vinilo === 'Rayo') poli([[4.4, .84], [2.6, .74], [2.75, .62], [.3, .46], [2.2, .58], [2.05, .72], [4.4, .9]])
  if (cfg.pegatina === 'Ninguna') return
  // Disco blanco en puertas y capó. shortcut: en el lado izquierdo la hoja se ve en espejo, y el shader lo corrige dándole la vuelta al número
  for (const [x, y, r] of [[2.4 + .15, .62, .2], [2.4 + 1.4, 3.1, .26]]) {
    c.fillStyle = '#f4f2ea'; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.fillStyle = '#15171b'
    c.save(); c.translate(x, y); if (y > 2) c.rotate(Math.PI / 2); else c.scale(1, -1) // la planta se ve desde arriba, sin espejo
    if (cfg.pegatina === 'Número') { c.scale(r / 100, r / 100); c.font = `800 135px "Barlow Condensed","Arial Narrow",sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(cfg.numero, 0, 8) } // en píxeles grandes: el lienzo no dibuja letras de menos de 1
    else { c.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, q = i % 2 ? r * .36 : r * .85; c.lineTo(Math.cos(a) * q, Math.sin(a) * q) } c.fill() }
    c.restore()
  }
}

const GLSL = /* glsl */`
uniform vec3 uC1, uC2, uSuciedad, uPosado; uniform vec2 uAcabado; uniform float uCuanta, uCuantoPosado, uOxido, uMojado, uSucio, uFreno; uniform sampler2D uMasc, uDesg, uVinilo, uLuces;
varying vec3 vObj, vNObj, vOjo; varying vec4 vMat; float laca = 0., hueco = 1.; vec3 brilla = vec3(0.); // barniz sobre la pintura, cielo que llega y luz propia de lunas y ópticas
`
export function materialCoche(cfg) {
  const m = new MeshPhysicalMaterial({ vertexColors: true, roughness: 1, metalness: 1, clearcoat: 1, clearcoatRoughness: .045, envMapIntensity: 1.15 }), lienzo = document.createElement('canvas'), vinilo = new CanvasTexture(lienzo); vinilo.colorSpace = SRGBColorSpace; vinilo.anisotropy = 4
  const u = m.userData.u = { uC1: { value: new Color() }, uC2: { value: new Color() }, uAcabado: { value: new Vector2() }, uSucio: { value: .4 }, uFreno: { value: 0 }, uMasc: { value: null }, uDesg: { value: null }, uLuces: { value: null }, uVinilo: { value: vinilo }, ...mapa }
  m.vestir = c => { const [a, b, l] = hoja(c.tipo === 'todoterreno' ? 'jeep' : c.tipo) ; u.uMasc.value = a; u.uDesg.value = b; u.uLuces.value = l; fichaCoche(u, c.tipo); u.uC1.value.set(c.c1); u.uC2.value.set(c.c2); u.uAcabado.value.set(...ACABADOS[c.acabado]); dibujarVinilo(c, lienzo); vinilo.dispose(); vinilo.needsUpdate = true }
  m.vestir(cfg)
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u)
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aMat; varying vec3 vObj, vNObj, vOjo; varying vec4 vMat;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position; vNObj = normal; vMat = aMat; vOjo = position - (vec4(cameraPosition - modelMatrix[3].xyz, 0.) * modelMatrix).xyz;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>' + GLSL).replace('#include <envmap_physical_pars_fragment>', '#include <envmap_physical_pars_fragment>' + CARRO)
      .replace('#include <color_fragment>', /* glsl */`
        // clase: 0 pieza con su color, 1 chapa con máscara, 2 color principal, 3 secundario, 4 rueda
        float clase = floor(vMat.w + .5), rug = vMat.x, met = vMat.y, luz = vMat.z, alturaC = vObj.y; vec3 nO = normalize(vNObj), col = vColor;
        // Proyección de la hoja. Las derivadas se toman de la posición para que no salgan rayas al cambiar de cara
        vec3 dx = dFdx(vObj), dy = dFdy(vObj); vec2 uv, gx, gy; const vec2 T = vec2(4.8, 6.2); bool lado = false;
        if (abs(nO.z) > .33 && abs(nO.z) > abs(nO.x) * .8) { uv = vec2(vObj.x + (nO.z > 0. ? 1. : 3.5), 4.1 + vObj.y); gx = dx.xy; gy = dy.xy; }
        else if (abs(nO.x) > .55) { uv = vec2(2.4 - vObj.z, vObj.y); gx = vec2(-dx.z, dx.y); gy = vec2(-dy.z, dy.y); lado = true; }
        else { uv = vec2(2.4 - vObj.z, 3.1 + vObj.x); gx = vec2(-dx.z, dx.x); gy = vec2(-dy.z, dy.x); }
        vec2 uvV = uv; if (lado && vObj.x < 0. && abs(uv.x - 2.55) < .2 && abs(uv.y - .62) < .2) uvV.x = 5.1 - uv.x;
        uv /= T; gx /= T; gy /= T;
        vec4 des = textureGrad(uDesg, uv, gx, gy); float mancha = des.b * 2. - .5, junta = 0.;
        float cristal = 0., optica = 0., suelta = 0.; vec3 dO = normalize(vOjo), dW = inverseTransformDirection(normalize(-vViewPosition), viewMatrix), nW = inverseTransformDirection(normalize(vNormal), viewMatrix);
        if (clase > 4.5) { vec4 h = habitaculo(vObj, dO, 1.); col = h.rgb; cristal = 1.; brilla = cieloEn(dW, .12) * vec3(.20, .245, .225) * h.a; clase = 0.; } // luna del todoterreno
        if (clase > .5 && clase < 3.5) {
          vec3 ms = clase < 1.5 ? textureGrad(uMasc, uv, gx, gy).rgb : vec3(0., 0., clase - 2.);
          col = mix(uC1, uC2, ms.b); rug = uAcabado.x; met = uAcabado.y;
          if (clase < 1.5) {
            vec4 vi = textureGrad(uVinilo, uvV / T, gx, gy); if (vi.a > .01) col = mix(col, vi.rgb / vi.a, vi.a); met *= 1. - vi.a;
            float ox = des.r * .4 * uOxido * (1. - vi.a * .6) * smoothstep(.25, .6, mancha); // óxido solo en juntas, bordes y bajos
            col = mix(col, mix(vec3(.09, .030, .012), vec3(.36, .115, .022), smoothstep(.25, .85, mancha)), clamp(ox, 0., 1.)); rug = mix(rug, .93, clamp(ox, 0., 1.)); met *= 1. - clamp(ox, 0., 1.);
            suelta = clamp((.5 - des.g) * 3.2, 0., 1.) * (1. - ms.r) * (1. - ms.g); col *= mix(1., .06, suelta); junta = min(des.g, .47);
          }
          ms.g = max(ms.g, step(clase, 1.5) * smoothstep(.35, .7, -nO.y)); col = mix(col, vec3(.012), ms.g); rug = mix(rug, .75, ms.g); met *= 1. - ms.g;
          cristal = ms.r; if (cristal > .01) { vec4 h = habitaculo(vObj, dO, 1.); col = mix(col, h.rgb, cristal); rug = mix(rug, .04, cristal); met *= 1. - cristal; brilla = cieloEn(dW, .12) * vec3(.20, .245, .225) * h.a * cristal; }
          if (clase < 1.5 && abs(vObj.z) > 1.45) { vec3 lu = textureGrad(uLuces, uv, gx, gy).rgb, c1 = vec3(0.), b1 = vec3(0.); optica = clamp(lu.r + lu.g + lu.b, 0., 1.) * smoothstep(-.35, -.05, -nO.y + .6);
            if (optica > .02) { if (lu.r > max(lu.g, lu.b)) faroC(vObj, dO, dW, nW, c1, b1); else if (lu.g > lu.b) pilotoC(vObj, dO, dW, nW, uFreno, uPil.y, uPil.x, c1, b1); else c1 = parrillaC(vObj, dW, nW);
              float filo = smoothstep(.55, .95, optica); col = mix(mix(col, vec3(.008), smoothstep(.1, .5, optica)), c1, filo); brilla += b1 * filo; met *= 1. - optica; rug = mix(rug, lu.b > .5 ? .6 : .08, optica); }
            vec3 pl; float k = placaC(vObj, nO, pl); col = mix(col, pl, k); met *= 1. - k; rug = mix(rug, .45, k); }
          rug += (mancha - .5) * .1 * (1. - ms.r); laca = (1. - smoothstep(.5, .86, uAcabado.x) * .9) * (1. - ms.g * (1. - optica)) * (1. - smoothstep(.75, .95, rug)) * (1. - suelta);
          col = mix(col * .93, col * 1.05, smoothstep(.2, .9, alturaC)); // la chapa baja recibe siempre algo menos de luz
        } else if (met > .5) { float ox = uOxido * smoothstep(.62, .85, mancha - alturaC * .12) * .8; col = mix(col, vec3(.21, .068, .018), ox); rug = mix(rug + (mancha - .5) * .06, .9, ox); met *= 1. - ox; }
        // Faros y pilotos que son pieza aparte (jeep, buggy y accesorios), placa y goma
        if (clase < .5 && luz > .5) { vec3 c1, b1; if (col.r > col.g * 4.) pilotoC(vObj, dO, dW, nW, uFreno, uPil.y, uPil.x, c1, b1); else if (col.r > .5) { if (abs(vObj.y - uFar.y) < .12) faroC(vObj, dO, dW, nW, c1, b1); else { c1 = vec3(.05); b1 = cieloEn(reflect(dW, normalize(nW + vec3(0., .35 * sin(vObj.y * 260.), 0.))), .2) * .6 + .12; } } else { c1 = col; b1 = col; } col = c1; brilla = b1; optica = 1.; rug = .08; laca = .8; }
        else if (clase < .5 && col.r > .7 && met < .5) { vec3 pl; float k = placaC(vObj, nO, pl); col = mix(col, pl, k); }
        if (clase > 3.5) { float r = length(vObj.yz), dentro = smoothstep(-.35, .30, vObj.x); hueco = mix(.18, 1., r > .68 ? 1. : dentro); if (r > .66 && met < .5) { float an = fwidth(r); col = vec3(.016, .016, .017) * (1. + .5 * smoothstep(.3, 1., sin(r * 190.)) * (1. - smoothstep(.01, .03, an)) * step(r, .93)); rug = r > .95 ? .95 : .72; } else if (met > .5) { rug = .26; laca = .5; col *= mix(1., 1.25, step(.4, col.r)); } }
        else hueco = hondoC(vObj, nO) * (clase < .5 && met > .5 && abs(vObj.x) < .8 && vObj.y < 2. * uEje.z ? .35 : 1.);
        // Suciedad: sube desde los bajos y se posa en lo que mira arriba. uSucio crece al conducir
        float abajo = clase > 3.5 ? .10 + .30 * uSucio : 1. - smoothstep(.15, .5 + .8 * uSucio, alturaC + (.5 - mancha) * .34), encima = clase > 3.5 ? 0. : smoothstep(.55, .95, nO.y) * smoothstep(.1, 1.1, mancha) * uCuantoPosado * .8;
        float sucio = clamp(abajo * uCuanta * (.35 + 1.1 * uSucio) * (.7 + .5 * mancha) , 0., .96) * (1. - .7 * cristal) * (1. - .7 * optica); encima = clamp(encima * (.5 + uSucio), 0., .95) * (1. - .7 * cristal);
        col = mix(col, uSuciedad * (.7 + .5 * mancha), sucio); col = mix(col, uPosado, encima); float tapa = max(sucio, encima); rug = mix(rug, mix(.95, .5, uMojado * mancha), tapa); met *= 1. - tapa; laca *= 1. - smoothstep(.02, .4, tapa);
        // Bajos, pasos de rueda y habitáculo: les llega menos cielo
        float cielo = mix(.32, 1., smoothstep(-.75, .35, nO.y + (alturaC - .45) * .7)) * hueco;
        diffuseColor.rgb = col;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(rug, .04, 1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = met;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += brilla * (1. - .7 * tapa);')
      // Contorno fino y cálido: se nota a la sombra y casi desaparece a pleno sol
      .replace('#include <opaque_fragment>', /* glsl */`float alSol = clamp(dot(reflectedLight.directDiffuse, vec3(.33)) / (dot(diffuseColor.rgb, vec3(.33)) * .8 + .02), 0., 1.);
        outgoingLight += vec3(1., .80, .55) * pow(1. - saturate(dot(normal, normalize(vViewPosition))), 4.) * mix(.05, .015, alSol) * (1. - .6 * tapa);
        #include <opaque_fragment>`)
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.clearcoat *= laca;')
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectDiffuse *= cielo; reflectedLight.indirectSpecular *= cielo; clearcoatSpecularIndirect *= cielo;')
      // Juntas de puertas y capó: relieve fino
      .replace('#include <normal_fragment_maps>', /* glsl */`if (junta > 0.) {
        vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition), r1 = cross(py, normal), r2 = cross(normal, px); float det = dot(px, r1), hx = dFdx(junta) * .012, hy = dFdy(junta) * .012;
        normal = normalize(abs(det) * normal - sign(det) * (hx * r1 + hy * r2)); }`)
  }
  return m
}

// Bandera de tela fina: el mástil no se mueve; el extremo libre va con el viento, la velocidad, los frenazos y los giros
export function materialBandera() {
  const m = new MeshStandardMaterial({ roughness: .9, side: DoubleSide }), u = m.userData.u = { uT: { value: 0 }, uAire: { value: new Vector2() }, uTira: { value: 0 }, uA: { value: new Color() }, uB: { value: new Color(0xf2efe6) }, uDibujo: { value: 0 }, ...mapa }
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u)
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT, uTira; uniform vec2 uAire; varying vec2 vF;').replace('#include <beginnormal_vertex>', /* glsl */`
        // La tela nace en el mástil (x = 0). Con viento se estira hacia atrás; parada, cuelga
        vF = uv; float l = position.x, f = clamp(length(uAire) / 9., 0., 1.), cae = mix(1.15, .06, f), onda = sin(l * 9. - uT * (4. + 11. * f) + position.y * 2.) * .10 * l * (.45 + f) + sin(l * 21. - uT * 17. + position.y * 5.) * .025 * l * f;
        vec2 va = length(uAire) > .01 ? normalize(uAire) : vec2(0., 1.); vec3 atras = vec3(va.x, 0., va.y), lat = vec3(va.y, 0., -va.x);
        vec3 pB = atras * (l * cos(cae) + uTira * l * l * .25) + lat * onda + vec3(0., position.y - l * sin(cae) * .95, 0.);
        float pend = cos(l * 9. - uT * (4. + 11. * f) + position.y * 2.) * .9 * l * (.45 + f); vec3 objectNormal = normalize(lat - atras * pend);`)
      .replace('#include <begin_vertex>', 'vec3 transformed = pB;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uA, uB, uSuciedad; uniform float uDibujo, uCuanta; uniform vec3 uSol; varying vec2 vF;\nfloat hz(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }')
      .replace('#include <color_fragment>', /* glsl */`
        // Borde libre deshilachado, a hilos
        float hilo = hz(vec2(floor(vF.y * 70.), 1.)), roto = .06 * hilo + .035 * sin(vF.y * 23.) * sin(vF.y * 9.); if (vF.x > .93 + roto * .8 || (vF.x > .55 && min(vF.y, 1. - vF.y) < .02 * hz(vec2(floor(vF.x * 90.), 3.)))) discard;
        vec3 tela = uDibujo > 1.5 ? mix(vec3(.02), uB, mod(floor(vF.x * 6.) + floor(vF.y * 4.), 2.)) : uDibujo > .5 && vF.y < .5 ? uB : uA;
        tela *= .86 + .14 * sin(vF.x * 900.) * sin(vF.y * 520.); tela = mix(tela, uSuciedad, uCuanta * .35 * smoothstep(.2, 1., vF.x)); diffuseColor.rgb = tela;`)
      // A contraluz la tela deja pasar parte del sol
      .replace('#include <emissivemap_fragment>', 'vec3 solV = normalize((viewMatrix * vec4(uSol, 0.)).xyz); totalEmissiveRadiance += diffuseColor.rgb * .9 * max(0., -dot(normalize(vNormal) * faceDirection, solV));')
  }
  return m
}
