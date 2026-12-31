// Material de roca: relieve fino por proyección triplanar en metros reales (no se estira) y lo que cada clima deja encima.
import { MeshStandardMaterial, TextureLoader, RepeatWrapping, Color, Vector2 } from 'three'

const lector = new TextureLoader()
export const textura = f => { const t = lector.load(new URL('texturas/' + f, import.meta.url).href); t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = 8; return t }
// R,G = pendiente; B = altura. Los hace scripts/texturas_roca.py
export const RELIEVES = { estratos: textura('roca_estratos.webp'), fractura: textura('roca_fractura.webp') }

// Devuelve pendiente (xyz) y altura (w). A lo lejos los mipmaps la aplanan solos, así que no chispea
export const TRIPLANAR = /* glsl */`
vec3 pesos(vec3 n) { vec3 w = pow(abs(n), vec3(6.)); return w / (w.x + w.y + w.z); }
vec4 triplanar(sampler2D t, vec3 p, vec3 w) {
  vec3 a = texture2D(t, p.zy).rgb, b = texture2D(t, p.xz + .37).rgb, c = texture2D(t, p.xy + .71).rgb;
  a.xy = a.xy * 2. - 1.; b.xy = b.xy * 2. - 1.; c.xy = c.xy * 2. - 1.;
  return vec4(vec3(0., a.y, a.x) * w.x + vec3(b.x, 0., b.y) * w.y + vec3(c.xy, 0.) * w.z, a.z * w.x + b.z * w.y + c.z * w.z);
}
`
// Fundido por puntos entre niveles de detalle y al aparecer a lo lejos: un nivel tapa justo los puntos que deja el otro
export const FUNDIDO = /* glsl */`
  float punto = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
  if (vTramo.x > 0. && punto < 1. - smoothstep(vTramo.x * .86, vTramo.x, vTramo.z)) discard;
  if (punto >= 1. - smoothstep(vTramo.y * .86, vTramo.y, vTramo.z)) discard;`
// Dispersión subsuperficial aproximada: el sol que entra por detrás sale por delante teñido, y respeta las sombras
export const LUZ_DENTRO = /* glsl */`
  void RE_Direct_Dentro(const in IncidentLight luzD, const in vec3 posD, const in vec3 norD, const in vec3 verD, const in vec3 ccD, const in PhysicalMaterial matD, inout ReflectedLight refD) {
    RE_Direct_Physical(luzD, posD, norD, verD, ccD, matD, refD);
    float atras = saturate(.25 - dot(norD, luzD.direction)), mira = pow(saturate(dot(verD, -normalize(luzD.direction + norD * .35))), 4.);
    refD.directDiffuse += luzD.color * traslucida * RECIPROCAL_PI * (.75 * atras + 1.6 * mira);
  }
  #undef RE_Direct
  #define RE_Direct RE_Direct_Dentro`
/* tonos = [hueco, medio, claro]; mapa = relieve fino; metros = lo que mide una repetición;
   cubre = color de lo que se posa encima (arena, musgo, nieve) y desde qué inclinación; hendidura = cuánto se mete en las grietas;
   pie = [color del suelo pegado abajo, hasta qué altura]; mojado, hielo: 0 a 1; grosor = metros de nieve acumulada */
const CLIMAS = {
  D: { tonos: [0x6e2f16, 0xb35a2c, 0xd98f56], mapa: 'estratos', metros: 5, cubre: [0xe0a262, .72, 1.02], hendidura: .22, pie: [0xe09a50, .5], mojado: 0, hielo: 0, grosor: 0 },
  J: { tonos: [0x2b2e27, 0x5d6256, 0x8b8f80], mapa: 'fractura', metros: 4, cubre: [0x46512c, .4, .86], hendidura: .55, pie: [0x4a3018, .45], mojado: 1, hielo: 0, grosor: .03 },
  N: { tonos: [0x35414f, 0x66768a, 0x98a6b5], mapa: 'fractura', metros: 5, cubre: [0xf2f7fd, .42, .66], hendidura: .3, pie: [0xe6eef7, .45], mojado: .25, hielo: .35, grosor: .14 },
  H: { tonos: [0x2f86b8, 0x8fcbe8, 0xd4eefa], mapa: 'fractura', metros: 6, cubre: [0xf2f7fd, .74, .95], hendidura: 0, pie: [0xe6eef7, .3], mojado: 0, hielo: 1, grosor: .05 },
}
export function materialRoca(clima) {
  const c = CLIMAS[clima], m = new MeshStandardMaterial({ color: 0xffffff, roughness: 1 })
  const u = {
    uTonos: { value: c.tonos.map(x => new Color(x)) }, uRelieve: { value: RELIEVES[c.mapa] }, uMetros: { value: c.metros }, uCubre: { value: new Color(c.cubre[0]) }, uDesde: { value: new Vector2(c.cubre[1], c.cubre[2]) },
    uHendidura: { value: c.hendidura }, uPie: { value: new Color(c.pie[0]) }, uAltoPie: { value: c.pie[1] }, uMojado: { value: c.mojado }, uHielo: { value: c.hielo }, uGrosor: { value: c.grosor },
  }
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u)
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aRoca; attribute vec2 aTramo; uniform float uGrosor; varying vec3 vPos, vNor, vRoca; flat varying vec3 vTramo;')
      .replace('#include <begin_vertex>', /* glsl */`#include <begin_vertex>
        mat3 mR = mat3(instanceMatrix);
        vNor = normalize(mR * (objectNormal / vec3(dot(mR[0], mR[0]), dot(mR[1], mR[1]), dot(mR[2], mR[2]))));
        transformed.y += uGrosor * smoothstep(.45, .9, vNor.y) * (1. - aRoca.b); // la nieve abulta
        vPos = mR * transformed;
        vRoca = aRoca;
        vTramo = vec3(aTramo, length((modelViewMatrix * instanceMatrix[3]).xyz));
        vPosAzar = fract(instanceMatrix[3].xz * vec2(.137, .173)) * 7.;`)
      .replace('varying vec3 vPos,', 'flat varying vec2 vPosAzar; varying vec3 vPos,')
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        flat varying vec2 vPosAzar; varying vec3 vPos, vNor, vRoca; flat varying vec3 vTramo;
        uniform vec3 uTonos[3], uCubre, uPie; uniform sampler2D uRelieve; uniform vec2 uDesde; uniform float uMetros, uHendidura, uAltoPie, uMojado, uHielo; vec3 traslucida = vec3(0.);` + TRIPLANAR)
      .replace('#include <lights_physical_pars_fragment>', '#include <lights_physical_pars_fragment>' + LUZ_DENTRO)
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>' + FUNDIDO)
      .replace('#include <color_fragment>', /* glsl */`
        vec3 nR = normalize(vNor), wR = pesos(nR), pR = vPos + vec3(vPosAzar.x, 0., vPosAzar.y);
        vec4 gordo = triplanar(uRelieve, pR / uMetros, wR), fino = triplanar(uRelieve, pR / (uMetros * .19), wR), lento = triplanar(uRelieve, pR / (uMetros * 5.3), wR);
        float altoR = gordo.w * .65 + fino.w * .35, hueco = clamp(vRoca.r, 0., 1.);
        vec3 pend = gordo.xyz * .55 + fino.xyz * .3;
        float tono = clamp(vRoca.g * .55 + lento.w * .35 + (altoR - .5) * .9 + .05, 0., 1.);
        vec3 roca = mix(uTonos[0], uTonos[1], smoothstep(.0, .5, tono)); roca = mix(roca, uTonos[2], smoothstep(.5, 1., tono));
        roca *= mix(1., .42, hueco) * (.72 + .5 * altoR);
        float rugosa = .93;
        // Agua que escurre: zonas oscuras y brillantes
        float agua = uMojado * smoothstep(.42, .6, lento.w + hueco * .25 + (1. - altoR) * .12);
        roca *= 1. - .35 * agua; rugosa = mix(rugosa, .28, agua);
        // Hielo en huecos y placas
        float helado = max(step(.99, uHielo), uHielo * 2.2 * smoothstep(.45, .7, lento.w * .6 + hueco * .7));
        helado = clamp(helado, 0., 1.); if (uHielo < .99) roca = mix(roca, vec3(.36, .6, .76), helado * .7);
        rugosa = mix(rugosa, .16, helado); pend *= 1. - .6 * helado;
        // Lo que se posa: arena, musgo o nieve. Primero en los planos y en las grietas, y con el borde roto por el relieve
        float posa = nR.y - dot(pend, vec3(0., .25, 0.)) + (altoR - .5) * -.45 + hueco * uHendidura + (lento.w - .5) * .5;
        float cubierto = smoothstep(uDesde.x, uDesde.y, posa);
        float pie = smoothstep(uAltoPie, uAltoPie * .25, vPos.y + (altoR - .5) * .5 + (lento.w - .5) * .5);
        vec3 capa = uCubre * (.8 + .4 * fino.w) * (.85 + .3 * lento.w);
        roca = mix(roca, capa, cubierto); roca = mix(roca, uPie * (.85 + .3 * fino.w), pie);
        rugosa = mix(rugosa, .95, max(cubierto, pie * (1. - .5 * uMojado)));
        pend *= 1. - .7 * max(cubierto, pie);
        // Matas nacidas en las grietas
        float mata = step(.5, vRoca.b);
        roca = mix(roca, mix(vec3(.05, .16, .03), vec3(.16, .36, .07), fract(vPosAzar.x + vPos.y * .7)), mata); rugosa = mix(rugosa, .8, mata); pend *= 1. - mata;
        diffuseColor.rgb *= roca;
        // La nieve y el hielo dejan pasar la luz
        traslucida = vec3(.55, .75, .95) * uHielo * max(helado, cubierto * .5) * .5 + vec3(.10, .22, .03) * mata;
        #ifdef USE_COLOR
          diffuseColor.rgb *= mix(vec3(1.), vColor, 1. - .8 * cubierto);
        #endif`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = rugosa;')
      // La pendiente solo inclina la luz: la silueta es la de la malla
      .replace('#include <normal_fragment_maps>', 'normal = normalize(normal - (viewMatrix * vec4(pend - nR * dot(pend, nR), 0.)).xyz * faceDirection);')
  }
  return m
}
