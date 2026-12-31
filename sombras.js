// Sombras con penumbra de verdad: nítidas donde el objeto toca el suelo y más abiertas cuanto más lejos está lo que las da.
// Sustituye al filtro PCFSoft de three (Alta y Ultra); shadow.radius = apertura por unidad de profundidad
import { ShaderChunk } from 'three'
const k = 'shadowmap_pars_fragment', s = ShaderChunk[k], a = s.indexOf('#elif defined( SHADOWMAP_TYPE_PCF_SOFT )'), b = s.indexOf('#elif defined( SHADOWMAP_TYPE_VSM )', a)
if (a < 0 || b < 0) console.error('sombras.js: ha cambiado three, se quedan las sombras normales')
else ShaderChunk[k] = s.slice(0, a) + /* glsl */`#elif defined( SHADOWMAP_TYPE_PCF_SOFT )
      float texel = 1. / shadowMapSize.x, gira = 6.2831853 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))), hondo = 0., tapan = 0., busca = min(.0035, max(3. * texel, shadowRadius * .05));
      for (int i = 0; i < 8; i++) { float r = sqrt((float(i) + .5) / 8.), g = float(i) * 2.3999632 + gira, z = unpackRGBAToDepth(texture2D(shadowMap, shadowCoord.xy + busca * r * vec2(cos(g), sin(g)))); if (z < shadowCoord.z) { hondo += z; tapan += 1.; } }
      if (tapan > 0.) {
        float abre = clamp((shadowCoord.z - hondo / tapan) * shadowRadius, 1.1 * texel, .0035), luz = 0.;
        for (int i = 0; i < 14; i++) { float r = sqrt((float(i) + .5) / 14.), g = float(i) * 2.3999632 + gira; luz += texture2DCompare(shadowMap, shadowCoord.xy + abre * r * vec2(cos(g), sin(g)), shadowCoord.z); }
        shadow = luz / 14.;
      }
      vec2 orilla = abs(shadowCoord.xy - .5); shadow = mix(shadow, 1., smoothstep(.46, .5, max(orilla.x, orilla.y))); // sin corte donde acaba el mapa de sombras
    ` + s.slice(b)
