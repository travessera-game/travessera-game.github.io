// Reto diario: un circuito al día, el mismo para todo el mundo. Dos intentos y, viendo un anuncio, uno más.
import { delDia, hoy } from './circuitos.js'
import { tiempo } from './marcas.js'
const $ = id => document.getElementById(id), nodo = (e, txt, clase) => { const n = document.createElement(e); if (txt != null) n.textContent = txt; if (clase) n.className = clase; return n }
export const INTENTOS = 2, CLAVE = 'carrera-reto'
const FALLO = { 'sin-red': 'De momento tu marca se guarda solo en este aparato.' }

// Cuántos intentos quedan hoy. shortcut: se cuenta en este navegador, borrar sus datos los devuelve; contarlos en el servidor cuando haya premios
export function crearIntentos(almacen, dia = hoy) {
  const lee = () => { let d = null; try { d = JSON.parse(almacen.getItem(CLAVE)) } catch {} return d?.dia === dia() ? { dia: d.dia, usados: Math.max(0, Math.floor(+d.usados) || 0), extra: Boolean(d.extra) } : { dia: dia(), usados: 0, extra: false } }
  let mem = lee(); const pon = d => { mem = d; try { almacen.setItem(CLAVE, JSON.stringify(d)) } catch {} }, ahora = () => { const d = lee(); return d.usados >= mem.usados || d.dia !== mem.dia ? d : mem }
  return {
    get estado() { const d = ahora(), total = INTENTOS + d.extra; return { usados: Math.min(d.usados, total), total, quedan: Math.max(0, total - d.usados), extra: d.extra } },
    gastar() { const d = ahora(); pon({ ...d, usados: d.usados + 1 }) }, anuncio() { const d = ahora(); if (!d.extra) pon({ ...d, extra: true }) },
  }
}
export function falta(d = new Date()) { const p = new Intl.DateTimeFormat('es-ES', { timeZone: 'Europe/Madrid', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(d), v = t => +p.find(q => q.type === t).value, m = 1440 - v('hour') * 60 - v('minute'); return m > 59 ? `${Math.floor(m / 60)} h ${m % 60} min` : m + ' min' }

/* correr(circuito, fantasma | null); repinta() vuelve a pintar el menú; metros(circuito) = largo total */
export function crearReto({ almacen, marcas, correr, repinta, metros }) {
  const intentos = crearIntentos(almacen); let tabla = null, de = '', pedida = 0
  const circuito = () => delDia(hoy()), nombre = () => $('sala-nombre').value.trim()
  async function traer() { const c = circuito(); if (de === c.id && Date.now() - pedida < 20000) return; if (de !== c.id) tabla = null; de = c.id; pedida = Date.now(); const t = await marcas.tabla(c.id, metros(c)); if (de === c.id) { tabla = t; repinta() } }
  // Corre contra el récord del día; si es mío o no hay, contra mi mejor marca
  function rival(c) { const r = tabla?.filas[0], m = marcas.mia(c.id); return r && !r.yo && r.f.length > 6 ? { n: 'Récord: ' + r.n, t: r.t, f: r.f } : m ? { n: 'Tu mejor marca', t: m.t, f: m.f } : null }
  function anuncio() {
    const v = $('anuncio-video'), b = $('anuncio-cerrar'); let quedan = 15, listo = false, reloj
    const cierra = () => { clearInterval(reloj); v.pause(); $('anuncio').hidden = true; repinta(); $('jugar').focus() }
    const pinta = () => { $('anuncio-txt').textContent = listo ? 'Intento desbloqueado.' : `Un intento más en ${quedan} s`; b.textContent = listo ? 'Seguir' : 'Cerrar sin premio'; b.classList.toggle('naranja', listo) }
    $('anuncio').hidden = false; v.currentTime = 0; v.play?.().catch(() => {}); pinta(); b.focus(); b.onclick = cierra
    reloj = setInterval(() => { if (document.hidden) return; if (--quedan <= 0 && !listo) { listo = true; intentos.anuncio() } pinta() }, 1000)
  }
  $('reto-nombre').oninput = e => { $('sala-nombre').value = e.target.value; try { almacen.setItem('carrera-nombre', e.target.value.trim()) } catch {} }
  return {
    circuito, traer, falta, get intentos() { return intentos.estado }, gastar: () => intentos.gastar(),
    // Lo que dice y hace el botón grande
    boton() { const e = intentos.estado; return e.quedan ? ['Correr el reto', `Intento ${e.usados + 1} de ${e.total}`] : e.extra ? ['Vuelve mañana', `Nuevo reto en ${falta()}`, true] : ['Ver un anuncio', 'y correr una vez más'] },
    pulsa() { const e = intentos.estado; if (!e.quedan) return e.extra ? null : anuncio(); const c = circuito(); correr(c, rival(c)) },
    pinta(dibujo) { // dibujo: { svg, km, dato } del circuito
      const c = circuito(), e = intentos.estado, mia = marcas.mia(c.id), l = $('reto-tabla'); $('reto-dibujo').innerHTML = dibujo.svg; $('reto-datos').textContent = `${dibujo.km} km · ${dibujo.dato}`
      $('reto-vidas').replaceChildren(...Array.from({ length: INTENTOS + 1 }, (_, i) => nodo('i', null, i < e.usados ? 'usado' : i < e.total ? 'hay' : 'anuncio'))); $('reto-vidas').setAttribute('aria-label', `Quedan ${e.quedan} intentos`)
      $('reto-queda').textContent = e.quedan ? e.quedan > 1 ? `Te quedan ${e.quedan} intentos` : 'Te queda 1 intento' : e.extra ? 'Se acabó por hoy' : 'Sin intentos'
      l.replaceChildren(...(tabla?.filas ?? []).slice(0, 5).map((f, k) => { const q = nodo('li', null, f.yo ? 'yo' : ''); q.append(nodo('b', k + 1 + '.º'), nodo('span', f.yo ? 'Tú' : f.n), nodo('em', tiempo(f.t))); return q }))
      $('reto-nota').textContent = !tabla ? 'Buscando el récord…' : tabla.error ? FALLO[tabla.error] ?? 'No se ha podido leer la clasificación.' : tabla.filas.length ? '' : 'Nadie lo ha corrido hoy: el récord está libre.'
      $('reto-mia').textContent = mia ? 'Tu mejor marca: ' + tiempo(mia.t) : 'Aún no tienes marca hoy'; if (document.activeElement !== $('reto-nombre')) $('reto-nombre').value = nombre(); traer()
    },
    // Qué enseñar al llegar: { titulo, filas: [[puesto, nombre, tiempo, mío]], nota }
    async resultado(c, t, f, antes, total) {
      const { mejor, subida } = await marcas.guardar(c, t, f), solo = [...antes && !mejor ? [['', 'Tu mejor marca', tiempo(antes.t), false]] : [], ['', 'Ahora', tiempo(t), true], ...antes && mejor ? [['', 'Antes', tiempo(antes.t), false]] : []]
      if (!c.diario) return { titulo: mejor && antes ? '¡Marca batida!' : tiempo(t), filas: solo, nota: mejor ? 'Guardada como tu mejor marca.' : `A ${tiempo(t - antes.t)} de tu mejor marca.` }
      pedida = 0; const { filas, error } = await marcas.tabla(c.id, total), yo = filas.findIndex(q => q.yo), record = yo === 0 && mejor, q = intentos.estado, cola = q.quedan ? ` Te queda${q.quedan > 1 ? 'n' : ''} ${q.quedan}.` : q.extra ? ' Vuelve mañana.' : ' En el menú puedes ganar un intento más.'
      return { titulo: record ? '¡Récord del día!' : mejor && antes ? '¡Marca batida!' : tiempo(t), filas: filas.length ? [...filas.slice(0, 5).map((q, i) => [i + 1 + '.º', q.n, tiempo(q.t), q.yo]), ...yo > 4 ? [[yo + 1 + '.º', filas[yo].n, tiempo(filas[yo].t), true]] : [], ...!mejor || yo < 0 ? [['', 'Ahora', tiempo(t), yo < 0]] : []] : solo,
        nota: (subida === false ? FALLO[error] ?? 'Marca guardada en este aparato, pero no en la clasificación.' : record ? 'Nadie más rápido hoy.' : mejor ? 'Marca subida a la clasificación.' : 'Esta vez no la has mejorado.') + cola }
    },
  }
}
