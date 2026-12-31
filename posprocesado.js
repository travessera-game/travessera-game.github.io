// Último paso antes de la pantalla. Alta y Ultra: brillos suaves y sombra de contacto en rincones (GTAO), más fina en Ultra.
import { DepthTexture, HalfFloatType, UnsignedIntType, Vector2, WebGLRenderTarget } from 'three'
import { crearNiebla } from './niebla.js'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'

// Si la gráfica no llega, baja un poco la resolución interna; si sobra, la recupera. Cuenta la mediana, para que un tirón suelto no la cambie.
// paso(ms) devuelve la escala nueva solo cuando cambia, o -1 si ni con la más baja llega a unas 48 imágenes por segundo
export function crearRitmo(ESCALAS = [1, .86, .74, .64, .56]) {
  let t = [], antes = 0, i = 0, ahogo = 0, bien = 0, espera = 6, rapida = false
  return {
    get nivel() { return i },
    reiniciar() { t = []; antes = i = bien = ahogo = 0; espera = 6 },
    paso(ms) {
      const d = ms - antes; antes = ms; if (d > 0 && d < 200) t.push(d); if (t.length < 40) return 0
      const m = t.sort((a, b) => a - b)[20]; rapida ||= t[4] < 9.5; t = [] // pantalla de más de 100 Hz: se busca pasar de 80 imágenes por segundo, sin bajar de .74
      if (m > 19.5 || rapida && i < 2 && m > 12.5) { bien = 0; if (i < ESCALAS.length - 1) { if (i) espera = Math.min(60, espera * 2); i = Math.min(ESCALAS.length - 1, i + (m > 30 ? 2 : 1)); return ESCALAS[i] } if (m > 21 && ++ahogo > 2) { ahogo = 0; return -1 } } else if (i && ++bien > espera) { bien = 0; return ESCALAS[--i] }
      return 0
    },
  }
}

// En el móvil, antes de perder nitidez se quitan plantas y polvo: los tres primeros pasos no tocan la resolución. aligerar(parte que queda)
export const PASOS_MOVIL = [1, 1, 1, .92, .84]
export function crearPosprocesado(renderer, escena, camara, ahogado, aligerar) {
  let composer = null, w = 1, h = 1, ideal = 1, fondo = null
  const movil = matchMedia('(pointer:coarse)').matches, ritmo = crearRitmo(movil ? PASOS_MOVIL : undefined), carga = () => aligerar(movil ? [1, .6, .35][Math.min(2, ritmo.nivel)] : 1)
  return {
    calidad({ px, efectos }) {
      ideal = efectos ? Math.min(px * Math.max(1, Math.min(devicePixelRatio, 1.34)), 2) : Math.max(px, Math.min(devicePixelRatio, px * (movil ? 1.7 : 1.34))); ritmo.reiniciar(); carga(); renderer.setPixelRatio(ideal)
      composer?.dispose(); composer = null
      if (efectos) {
        composer = new EffectComposer(renderer, new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: 4, depthTexture: new DepthTexture(1, 1, UnsignedIntType) }))
        const pinta = new RenderPass(escena, camara), render = pinta.render; pinta.render = function (r, escribe, lee, ...resto) { fondo = lee.depthTexture; render.call(this, r, escribe, lee, ...resto) }
        composer.addPass(pinta); composer.addPass(crearNiebla(camara))
        { const g = new GTAOPass(escena, camara, w, h); g.updateGtaoMaterial({ radius: .9, distanceExponent: 1.4, thickness: 1.2, scale: 1.1, samples: efectos > 1 ? 16 : 8 }); g.blendIntensity = efectos > 1 ? 1 : .9;
          // A más de 300 m la profundidad pierde precisión y mancharía las montañas de negro
          const lejos = camara.far / (camara.far - camara.near) * (1 - camara.near / 300); g.gtaoMaterial.fragmentShader = g.gtaoMaterial.fragmentShader.replace('depth >= 1.0', `depth >= ${lejos.toFixed(6)}`);
          // Usa la profundidad que ya hay: por defecto este paso vuelve a dibujar la ciudad entera. Y a resolución reducida, que es una sombra suave
          g.setGBuffer(composer.renderTarget2.depthTexture); const ao = g.render, talla = g.setSize; g.render = function (...a) { this.gtaoMaterial.uniforms.tDepth.value = this.pdMaterial.uniforms.tDepth.value = fondo; ao.apply(this, a) }; g.setSize = function (a, b) { const k = efectos > 1 ? .7 : .5; talla.call(this, Math.ceil(a * k), Math.ceil(b * k)) }
          composer.addPass(g) }
        composer.addPass(new UnrealBloomPass(new Vector2(w, h), .28, .45, 1.7)); composer.addPass(new OutputPass())
      }
      this.tamano(w, h)
    },
    tamano(ancho, alto) { w = ancho; h = alto; renderer.setSize(w, h); composer?.setPixelRatio(renderer.getPixelRatio()); composer?.setSize(w, h) },
    dibujar() { const k = ritmo.paso(performance.now()); if (k < 0) ahogado(); else if (k) { carga(); renderer.setPixelRatio(ideal * k); this.tamano(w, h) } composer ? composer.render() : renderer.render(escena, camara) },
  }
}
