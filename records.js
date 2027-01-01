// Récords por turnos en un mismo aparato: varios pilotos, una tabla por pista y el fantasma del más rápido. Se guarda en este navegador.
import { tiempo } from './marcas.js'
const CLAVE = 'carrera-records', CABEN = 12
const nombreLimpio = n => String(n ?? '').replace(/\s+/g, ' ').trim().slice(0, 16)
// Un circuito propio que se cambia es otra pista: sus tiempos de antes no valen
const claveDe = c => c.id.startsWith('m') ? c.id + ':' + [...JSON.stringify([c.mapa, c.semilla, c.metros, c.curvas, c.cuestas, c.via, c.vueltas, c.puntos])].reduce((h, q) => Math.imul(h ^ q.charCodeAt(0), 16777619) >>> 0, 2166136261).toString(36) : c.id

export function crearRecords(almacen) {
  let d = null; try { d = JSON.parse(almacen.getItem(CLAVE)) } catch {}
  let pilotos = [...new Set((Array.isArray(d?.pilotos) ? d.pilotos : []).map(nombreLimpio).filter(Boolean))].slice(0, CABEN); if (!pilotos.length) pilotos = ['Jugador 1']
  let ahora = pilotos.includes(d?.ahora) ? d.ahora : pilotos[0]; const tablas = d?.tablas && typeof d.tablas === 'object' ? d.tablas : {}
  const guarda = () => { try { almacen.setItem(CLAVE, JSON.stringify({ pilotos, ahora, tablas })); return true } catch { return false } }
  const tabla = c => { const l = tablas[claveDe(c)]; return Array.isArray(l) ? l.filter(r => r && typeof r.n === 'string' && Number.isFinite(r.t)) : [] }
  return {
    get pilotos() { return pilotos }, get ahora() { return ahora }, tabla,
    elegir(n) { if (pilotos.includes(n)) { ahora = n; guarda() } },
    // Devuelve si lo ha apuntado. El «Jugador 1» de fábrica deja su sitio si aún no ha corrido
    anadir(n) {
      n = nombreLimpio(n); const ya = pilotos.find(p => p.toLowerCase() === n.toLowerCase()); if (!n) return false
      if (!ya) { if (pilotos.length >= CABEN) return false; if (pilotos.length === 1 && pilotos[0] === 'Jugador 1' && !Object.values(tablas).flat().some(r => r?.n === 'Jugador 1')) pilotos = []; pilotos = [...pilotos, n] }
      ahora = ya ?? n; guarda(); return true
    },
    quitar(n) { if (pilotos.length < 2) return; pilotos = pilotos.filter(p => p !== n); for (const k in tablas) if (Array.isArray(tablas[k])) tablas[k] = tablas[k].filter(r => r?.n !== n); if (ahora === n) ahora = pilotos[0]; guarda() },
    // El tiempo a batir, con su recorrido si es el que se guardó
    mejor(c) { const r = tabla(c)[0]; return r && { n: 'Récord: ' + r.n, t: r.t, f: Array.isArray(r.f) ? r.f : [] } },
    // Apunta la vuelta de quien va ahora. Solo el primero guarda el recorrido: es el fantasma y lo que más ocupa
    apuntar(c, t, f) {
      const l = tabla(c), antes = l.find(r => r.n === ahora), record = l[0], mejora = !antes || t < antes.t; let bien = true
      if (mejora) { const nueva = [...l.filter(r => r !== antes), { n: ahora, t: Math.round(t * 1000) / 1000, f }].sort((a, b) => a.t - b.t); tablas[claveDe(c)] = nueva.map((r, i) => i ? { n: r.n, t: r.t } : r); bien = guarda() }
      const filas = tabla(c), yo = filas.findIndex(r => r.n === ahora), nuevo = mejora && !yo, lejos = record && t - record.t
      return {
        titulo: nuevo ? '¡Récord de la pista!' : mejora && antes ? '¡Mejoras tu tiempo!' : tiempo(t),
        filas: [...filas.map((r, i) => [i + 1 + '.º', r.n, tiempo(r.t), i === yo]).filter((r, i) => i < 6 || i === yo), ...mejora ? [] : [['', 'Ahora', tiempo(t), false]]],
        nota: !bien ? 'Este navegador no deja guardar: el tiempo dura hasta que cierres el juego.' : nuevo ? record ? `${tiempo(-lejos)} más rápido que ${record.n === ahora ? 'antes' : record.n}.` : 'Es el primer tiempo de esta pista.' : `A ${tiempo(lejos)} del récord de ${record.n}.`,
      }
    },
  }
}

// Botones para decir quién coge el volante. alElegir(nombre) al tocar uno o apuntar a alguien nuevo; con borra, también se puede quitar al que está elegido
export function pintarPilotos(caja, records, alElegir, borra) {
  const e = (t, x) => { const n = document.createElement(t); if (x) n.textContent = x; return n }
  const f = e('form'), i = e('input'), b = e('button', 'Añadir'); i.maxLength = 16; i.placeholder = 'Otro piloto'; i.autocomplete = 'off'; i.setAttribute('aria-label', 'Nombre del piloto nuevo'); f.append(i, b)
  f.onsubmit = ev => { ev.preventDefault(); if (records.anadir(i.value)) alElegir(records.ahora); else i.focus() }
  caja.replaceChildren(...records.pilotos.map(n => { const q = e('button', n); q.type = 'button'; q.setAttribute('aria-pressed', n === records.ahora); q.onclick = () => { records.elegir(n); alElegir(n) }; return q }), f)
  if (borra && records.pilotos.length > 1) { const q = e('button', 'Quitar a ' + records.ahora); q.type = 'button'; q.className = 'quita'; q.onclick = () => { if (q.dataset.ya) { records.quitar(records.ahora); return alElegir(records.ahora) } q.dataset.ya = 1; q.textContent = '¿Borrar sus tiempos?' }; caja.append(q) }
}
