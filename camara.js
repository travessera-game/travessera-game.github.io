// Tercera persona: detrás y por encima del coche, sin meterse nunca en el terreno
import { PerspectiveCamera } from 'three'
import { V_MAX } from './fisicas.js'
import { centro } from './trazado.js'

export function crearCamara() {
  const camara = new PerspectiveCamera(62, 1, .5, 4000)
  let empuja = 0, ang = 0, alto = 0, lejos = 8, orbita = null, tira = null, gira = 0, sube = 0, sinMirar = 9, cerca = 0, tiembla = 0
  addEventListener('pointerdown', e => { if (orbita !== null && e.target.tagName === 'CANVAS') tira = e.clientX })
  addEventListener('pointermove', e => { if (tira !== null) { orbita -= (e.clientX - tira) * .008; tira = e.clientX } })
  addEventListener('pointerup', () => { tira = null })
  return {
    camara,
    reiniciar(c) { ang = c.ang; alto = c.y; gira = sube = 0 },
    // A pie manda la cámara: hacia dónde mira ahora
    get rumbo() { return ang + gira }, sacude(k) { tiembla = Math.max(tiembla, k) },
    mirar(dx, dy, dt) { if (dx || dy) { gira += dx; sube = Math.max(-.55, Math.min(.75, sube + dy)); sinMirar = 0 } else sinMirar += dt },
    tamano(ancho, alto) { camara.aspect = ancho / alto },
    // En el garaje la cámara da vueltas al coche; se puede girar arrastrando
    garaje(si) { orbita = si ? .6 : null; if (!si) camara.clearViewOffset() },
    orbitar(c, base, dt) {
      if (tira === null) orbita += dt * .18
      const a = c.ang + orbita, w = innerWidth, h = innerHeight, r = w < 700 ? 8 : 6.4
      camara.position.set(c.x + Math.sin(a) * r, c.y + 1.9, base - c.s - Math.cos(a) * r); camara.lookAt(c.x, c.y + .75, base - c.s); camara.fov = 42
      if (w < 700) camara.setViewOffset(w, h, 0, h * .25, w, h); else camara.setViewOffset(w, h, 190, 0, w, h)
      camara.updateProjectionMatrix()
    },
    seguir(c, suelo, base, dt, apunta) {
      cerca += ((apunta ? 1 : 0) - cerca) * Math.min(1, 9 * dt); const L = c.pie ? 3.4 - 1.5 * cerca : c.largo > 6 ? 5 + c.largo : c.largo < 2.5 ? 5.4 : 7, corto = a => a - 6.283185 * Math.round(a / 6.283185)
      if (c.pie) { ang += gira; gira = 0; const f = corto(c.dir - ang); if (sinMirar > 1.6 && !apunta && Math.abs(c.v) > .6 && Math.cos(f) > -.35) ang += f * Math.min(1, 1.5 * dt); if (c.fijaCamara) ang += f * Math.min(1, 7 * dt) }
      else { ang += corto(c.dir - ang) * Math.min(1, 6 * dt); if (sinMirar > 1.3) { const k = Math.exp(-3 * dt); gira *= k; sube *= k } }
      alto += (c.y - alto) * Math.min(1, 9 * dt)
      const A = ang + gira, sen = Math.sin(A), cos = Math.cos(A), x = c.x - sen * L, s = c.s - cos * L
      // En ciudad se acerca si hay una pared detrás
      const libre = suelo.rayo ? Math.max(c.pie ? 1.1 : 2.2, suelo.rayo(c.x, c.s, -sen, -cos, L + .6) - .6) : L, corta = lejos += (libre - lejos) * Math.min(1, (libre < lejos ? 14 : 2.5) * dt)
      const hombro = c.pie ? .28 + .3 * cerca : 0, px = cos * hombro, pz = sen * hombro, T = tiembla * Math.sin(performance.now() * .09); tiembla *= Math.exp(-7 * dt)
      camara.position.set(c.x - sen * corta * Math.cos(sube) + px, Math.max(alto + (c.pie ? 1.72 : c.largo > 6 ? 4 : c.largo < 2.5 ? 2 : 2.15) + corta * .14 + Math.sin(sube) * corta, suelo.enMalla(x - centro(s), s) + (c.pie ? .5 : 1)) + T, base - c.s + cos * corta * Math.cos(sube) + pz)
      camara.lookAt(c.x + sen * 8 + px, alto + 1.3 + (c.pie ? .1 : 0) + Math.tan(c.cabeceo ?? 0) * 4 - Math.sin(sube) * 9 + T * 3, base - c.s - cos * 8 + pz)
      camara.fov = (camara.aspect < 1 ? 72 : 58) + Math.min(1.5, Math.abs(c.v) / V_MAX) * 14 - 12 * cerca + (empuja += ((c.impulso > 0 ? 9 : 0) - empuja) * Math.min(1, 5 * dt))
      camara.updateProjectionMatrix()
    },
  }
}
