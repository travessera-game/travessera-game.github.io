// Mapa de entorno HDR que reflejan los coches: cielo, sol, montañas y suelo con los colores de cada mapa.
import { DataTexture, DataUtils, HalfFloatType, EquirectangularReflectionMapping, LinearFilter, PMREMGenerator, Color, SRGBColorSpace, Vector3 } from 'three'
import { conReflejos } from './materiales.js'
import { dirSol } from './luces.js'
import { conLuz } from './luz_calle.js'
import { fotoCielo, giroFoto } from './cielo.js'

const W = 1024, H = 512

function panorama(mapa, foto) {
  const { colores: c, bruma, sierra } = mapa, SOL = dirSol(mapa)
  const col = n => new Color(n), cielo = col(c.cielo), claro = col(bruma.color)
  const monte = col(sierra.colores[0]).lerp(claro, .3), suelo = col(c.suelo[1]), hondo = col(c.suelo[0]), p = new Color(), dir = new Vector3(), f = mapa.cieloFoto, giro = giroFoto(f, SOL)
  const datos = new Uint16Array(W * H * 4)
  for (let j = 0, k = 0; j < H; j++) {
    const el = ((j + .5) / H - .5) * Math.PI
    for (let i = 0; i < W; i++, k += 4) {
      const az = ((i + .5) / W - .5) * 2 * Math.PI
      dir.set(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az))
      const cima = .16 + .07 * Math.sin(az * 5) + .04 * Math.sin(az * 13)
      if (el < 0) p.copy(hondo).lerp(suelo, Math.min(1, -el * 1.5))
      else if (el < cima) p.copy(monte).multiplyScalar(dir.x < 0 ? .5 : .9)
      else {
        if (foto) { // los reflejos salen de la misma foto que el cielo
          const x = Math.floor(((Math.atan2(dir.z, dir.x) / (2 * Math.PI) + .5 + giro) % 1 + 1) % 1 * foto.w), y = Math.min(foto.h - 1, Math.floor((90 - el * 180 / Math.PI) / 180 * 2048 / 1064 * foto.h)), q = (y * foto.w + x) * 4
          p.setRGB(foto.pix[q] / 255, foto.pix[q + 1] / 255, foto.pix[q + 2] / 255, SRGBColorSpace).multiplyScalar(f.brillo * 1.25)
        } else p.copy(claro).lerp(cielo, Math.min(1, el * 1.1)).multiplyScalar(1.25)
        const s = Math.max(0, dir.dot(SOL)); p.addScalar(Math.min(1, mapa.sol.fuerza / 3) * (45 * s ** 1500 + .6 * s ** 30))
      }
      datos[k] = DataUtils.toHalfFloat(p.r); datos[k + 1] = DataUtils.toHalfFloat(p.g); datos[k + 2] = DataUtils.toHalfFloat(p.b); datos[k + 3] = 15360
    }
  }
  const t = new DataTexture(datos, W, H, undefined, HalfFloatType, EquirectangularReflectionMapping)
  t.magFilter = t.minFilter = LinearFilter; t.needsUpdate = true
  return t
}

export function crearEntorno(renderer) {
  const filtro = new PMREMGenerator(renderer), hechos = new Map(); let turno = 0, listas = new Map()
  return { pintarMapa(mapa, otros = []) {
    const mio = ++turno, n = mapa.cieloFoto.n; if (!listas.has(n)) fotoCielo(n).then(f => { if (f) listas.set(n, f); if (f && mio === turno) { hechos.get(mapa)?.dispose(); hechos.delete(mapa); this.pintarMapa(mapa, otros) } })
    if (!hechos.has(mapa)) {
      const t = panorama(mapa, listas.get(n))
      hechos.set(mapa, filtro.fromEquirectangular(t).texture); t.dispose()
    }
    // Material a material y no con scene.environment, que ignoraría envMapIntensity
    for (const m of [...conReflejos(), ...otros]) { conLuz(m); m.envMap = hechos.get(mapa); m.needsUpdate = true }
  } }
}
