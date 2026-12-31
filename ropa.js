// Material de las personas: piel, pelo y ropa salen de una sola hoja (scripts/personas_mh.py, con MakeHuman, CC0). La ropa y el pelo que se tiñen
// vienen en gris y cada persona pone su color. La postura de cada una se lee de la textura uPosturas.
import { LinearMipmapLinearFilter, MeshDepthMaterial, MeshStandardMaterial, RGBADepthPacking, SRGBColorSpace, TextureLoader } from 'three'
const CABEZA = /* glsl */`#include <common>
  uniform sampler2D uPosturas; attribute vec4 aHueso, aPeso; attribute vec3 iFilas;
  mat4 hueso(float fila, float h) {
    int x = int(h + .5) * 3, y = int(fila + .5);
    return transpose(mat4(texelFetch(uPosturas, ivec2(x, y), 0), texelFetch(uPosturas, ivec2(x + 1, y), 0), texelFetch(uPosturas, ivec2(x + 2, y), 0), vec4(0., 0., 0., 1.)));
  }
  mat4 postura(float f) { return hueso(f, aHueso.x) * aPeso.x + hueso(f, aHueso.y) * aPeso.y + hueso(f, aHueso.z) * aPeso.z + hueso(f, aHueso.w) * max(0., 1. - aPeso.x - aPeso.y - aPeso.z); }
`, POSE = 'mat4 pose = postura(iFilas.x); if (iFilas.z < .999) pose = postura(iFilas.y) * (1. - iFilas.z) + pose * iFilas.z;\n'

export function materialPersona(posturas) {
  const chica = matchMedia('(pointer:coarse)').matches ? '_p' : '', hoja = (n, srgb) => { const t = new TextureLoader().load(new URL(`texturas/personas_${n}${chica}.webp`, import.meta.url).href); t.flipY = false; t.anisotropy = 8; t.minFilter = LinearMipmapLinearFilter; if (srgb) t.colorSpace = SRGBColorSpace; return { value: t } }
  const mat = new MeshStandardMaterial({ roughness: .85 }), suyos = { uPosturas: { value: posturas }, uHoja: hoja('c', true), uRelieve: hoja('n') }
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, suyos)
    s.vertexShader = s.vertexShader.replace('#include <common>', CABEZA + /* glsl */`
      attribute vec2 aHoja; attribute vec3 iColor0, iColor1, iColor2, iColor3; attribute vec4 iRasgo;
      varying vec3 vTinte, vB; varying vec2 vHoja; flat varying float vZona, vPoli;`)
      .replace('#include <beginnormal_vertex>', POSE + /* glsl */`vec3 objectNormal = mat3(pose) * normal; vB = position; vHoja = aHoja; vZona = aPeso.w; vPoli = step(4.5, iRasgo.x);
        vTinte = vZona < .5 ? iColor0 : vZona < 1.5 ? iColor1 : vZona < 2.5 ? iColor2 : iColor3;`)
      .replace('#include <begin_vertex>', 'vec3 transformed = (pose * vec4(position, 1.)).xyz;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uHoja, uRelieve; varying vec3 vTinte, vB; varying vec2 vHoja; flat varying float vZona, vPoli; float aRugo = .85;')
      .replace('#include <color_fragment>', /* glsl */`
        vec4 t = texture2D(uHoja, vHoja); float z = floor(vZona + .5); vec3 c = t.rgb;
        if (z == 1. || z == 4. || z == 6.) { if (t.a < (z == 4. ? .3 : .42)) discard; }
        if (z < .5) { c *= vec3(.94, .87, .82) * mix(vec3(1.), vTinte / vec3(.60, .38, .26), .18); aRugo = .56; } // piel: cada uno un poco más o menos morena
        else if (z < 1.5) { c = vTinte * min(t.r * 3.1, 2.) + .003; aRugo = .5; } // pelo
        else if (z < 2.5) { if (vPoli < .5 && abs(t.r - t.b) < .02 && abs(t.r - t.g) < .02) c = vTinte * min(t.r * 3.5, 1.7); aRugo = .9; } // prendas de arriba: solo se tiñe lo que viene en gris
        else if (z < 3.5) { c = abs(t.r - t.b) < .012 && vPoli < .5 && t.r > .06 ? vTinte * min(t.r * 4.6, 1.9) : c * mix(vec3(1.), vTinte / max(.02, dot(vTinte, vec3(.33))), .25); aRugo = .9; }
        else if (z < 5.5) aRugo = .55;
        else aRugo = z > 6.5 ? .08 : .6; // ojos
        if (vPoli > .5 && z > 1.5 && z < 3.5 && abs(vB.x) < .2) { float b = 1. - smoothstep(.026, .028, abs(vB.y - 1.30)); c = mix(c, vec3(.62, .75, .06), b); c = mix(c, vec3(.86), 1. - smoothstep(.008, .010, abs(vB.y - 1.30))); } // franja reflectante de un uniforme inventado
        diffuseColor.rgb = c;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = aRugo;')
      .replace('#include <normal_fragment_maps>', /* glsl */`#include <normal_fragment_maps>
        if (vZona > 1.5 && vZona < 3.5) { vec3 q = texture2D(uRelieve, vHoja).xyz * 2. - 1.; q.xy *= 1.3; vec3 dx = dFdx(vViewPosition), dy = dFdy(vViewPosition); vec2 ux = dFdx(vHoja), uy = dFdy(vHoja); vec3 px = cross(normal, dx), py = cross(dy, normal), T = py * ux.x + px * uy.x, Bt = py * ux.y + px * uy.y; float m = max(dot(T, T), dot(Bt, Bt)); if (m > 0.) { float e = inversesqrt(m); normal = normalize(-T * e * q.x + Bt * e * q.y + normal * q.z); } }`)
      // Borde suave de tela y piel a contraluz
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += diffuseColor.rgb * pow(1. - abs(dot(normalize(vNormal), normalize(vViewPosition))), 3.) * .10;`)
  }
  // Su sombra, en la misma postura
  mat.sombra = new MeshDepthMaterial({ depthPacking: RGBADepthPacking })
  mat.sombra.onBeforeCompile = s => { s.uniforms.uPosturas = suyos.uPosturas; s.vertexShader = s.vertexShader.replace('#include <common>', CABEZA).replace('#include <begin_vertex>', POSE + 'vec3 transformed = (pose * vec4(position, 1.)).xyz;') }
  return mat
}
