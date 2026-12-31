// Nevada alrededor de la cámara: los copos que salen por un lado vuelven a entrar por el otro
import { Points, BufferGeometry, BufferAttribute } from 'three'
import { materiales as m } from './materiales.js'
const N = 900, CAJA = [50, 24, 70]
const vuelta = (n, l) => ((n % l) + l) % l - l / 2

export function crearClima(escena) {
  const pos = new BufferAttribute(new Float32Array(N * 3), 3), copos = Array.from({ length: N }, () => CAJA.map(l => Math.random() * l))
  const puntos = new Points(new BufferGeometry().setAttribute('position', pos), m.copo)
  puntos.frustumCulled = false
  escena.add(puntos)
  return { mover(mapa, camara, base, seg) {
    puntos.visible = Boolean(mapa.nieva)
    if (!puntos.visible) return
    const { x, y, z } = camara.position, zMundo = z - base
    copos.forEach((c, i) => pos.setXYZ(i,
      x + vuelta(c[0] + Math.sin(seg + i) * .6 - seg * 1.5 - x, CAJA[0]), y + vuelta(c[1] - seg * (2.5 + i % 5 * .4) - y, CAJA[1]), z + vuelta(c[2] - zMundo, CAJA[2]) - 30))
    pos.needsUpdate = true
  } }
}
