// Roderas: cada coche va dejando dos surcos en la arena, el barro o la nieve
import { Mesh, BufferGeometry, BufferAttribute } from 'three'
import { materiales as m } from './materiales.js'
import { centro } from './trazado.js'
const MAX = 1800, CADA = 1.6, MEDIO = .17

export function crearHuellas(escena) {
  const pos = new BufferAttribute(new Float32Array(MAX * 12), 3), caras = []
  for (let i = 0; i < MAX; i++) caras.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2)
  const malla = new Mesh(new BufferGeometry().setAttribute('position', pos).setIndex(caras), m.huella)
  malla.frustumCulled = false; malla.renderOrder = 1
  escena.add(malla)
  let ancla = 0, sig = 0, ultimas = []
  const vaciar = s => { ancla = s; ultimas = []; pos.array.fill(0); pos.needsUpdate = true }
  return { vaciar, marcar(coches, carrera, base) {
    if (base - ancla > 20000) vaciar(base)
    malla.position.z = base - ancla
    carrera.coches.forEach((c, n) => {
      const previa = ultimas[n]
      if (c.aire || c.zona || c.limpio) { ultimas[n] = null; return }
      if (previa && Math.hypot(c.s - previa.s, (c.x - previa.x) || 0) < CADA) return
      const sen = Math.sin(c.ang), cos = Math.cos(c.ang), { eje, trocha } = c.largo < 2.5 ? { eje: .65, trocha: 0 } : coches[n] // las motos dejan una sola marca
      const puntos = [-trocha, trocha].flatMap(r => [r - MEDIO, r + MEDIO]).map(a => {
        const s = c.s - eje * cos - a * sen, x = c.x - eje * sen + a * cos
        return [x, (carrera.suelo.enNieve ?? carrera.suelo.enMalla)(x - centro(s), s) + .05, ancla - s]
      })
      if (previa) for (const k of [0, 2]) {
        const i = sig++ % MAX * 4
        ;[previa.puntos[k], previa.puntos[k + 1], puntos[k], puntos[k + 1]].forEach((p, j) => pos.setXYZ(i + j, ...p))
        pos.needsUpdate = true
      }
      ultimas[n] = { s: c.s, x: c.x, puntos }
    })
  } }
}
