// Campeonatos: tres carreras por mapa, puntos, dinero y un coche para quien gane. Sin dibujo
import { PROPUESTOS } from './circuitos.js'
import { TIPOS } from './garaje.js'
export const PUNTOS = [10, 7, 5, 3, 2, 1], PREMIO = [300, 180, 100, 50, 25, 10], PILOTOS = ['Nura', 'Bastos', 'Kiko', 'Ilse', 'Marlo'], PRECIO = 1500
export const GANA = { desierto: 'buggy', jungla: 'jeep', nieve: 'suv', gracia: 'taxi' } // qué coche se lleva el campeón
const DE_SERIE = ['urbano', 'furgoneta'], MAPAS = Object.keys(GANA), CARRERAS = 3
export const nombreDe = c => c.i ? PILOTOS[c.i - 1] ?? 'Rival ' + c.i : 'Tú'

// usados: tipos de coche que ya tenía elegidos antes de que hubiera que ganarlos; esos no se quitan
export function crearCampeonatos(almacen, usados = []) {
  let d = null; try { d = JSON.parse(almacen.getItem('carrera-campeonatos')) } catch {}
  const viejo = d, copa = m => { const c = viejo?.copas?.[m], bien = Number.isInteger(c?.n) && c.n >= 0 && c.n < CARRERAS && Array.isArray(c.p) && c.p.length === 6 && c.p.every(Number.isFinite); return { n: bien ? c.n : 0, p: bien ? c.p : [0, 0, 0, 0, 0, 0], titulos: Math.max(0, Math.floor(+c?.titulos) || 0) } }
  d = { copas: Object.fromEntries(MAPAS.map(m => [m, copa(m)])), coches: (viejo?.coches ?? usados).filter(t => TIPOS[t]), ultimo: MAPAS.includes(viejo?.ultimo) ? viejo.ultimo : null }
  const guardar = () => { try { almacen.setItem('carrera-campeonatos', JSON.stringify(d)) } catch {} }; if (!viejo) guardar()
  const tabla = p => p.map((v, i) => ({ i, p: v })).sort((a, b) => b.p - a.p || a.i - b.i)
  return {
    copa: m => ({ ...d.copas[m], de: CARRERAS, tabla: tabla(d.copas[m].p) }),
    siguiente: m => PROPUESTOS.filter(c => c.mapa === m)[d.copas[m].n],
    // El que tengo a medias; si no, el primero que me falta por ganar
    get toca() { return d.ultimo && d.copas[d.ultimo].n ? d.ultimo : MAPAS.find(m => !d.copas[m].titulos) ?? d.ultimo ?? MAPAS[0] },
    mio: t => DE_SERIE.includes(t) || d.coches.includes(t), dar(t) { if (!this.mio(t)) d.coches.push(t); guardar() },
    // orden: números de coche del primero al último. Devuelve cómo queda todo
    apunta(m, orden) {
      const c = d.copas[m], puesto = orden.indexOf(0); orden.forEach((i, k) => { c.p[i] += PUNTOS[k] }); c.n++; d.ultimo = m
      const t = tabla(c.p), fin = c.n === CARRERAS, r = { puesto, premio: PREMIO[puesto], tabla: t, n: c.n, de: CARRERAS, fin, campeon: fin && t[0].i === 0, coche: null }
      if (r.campeon) { c.titulos++; r.premio += 700; if (!this.mio(GANA[m])) { r.coche = GANA[m]; d.coches.push(GANA[m]) } }
      if (fin) { c.n = 0; c.p = [0, 0, 0, 0, 0, 0] } guardar(); return r
    },
  }
}
