// Menú, marcador y mandos (flechas o botones táctiles)
import { puesto, orden, nuevaSemilla, DISTANCIAS } from './fisicas.js'
import { recorrido, tumbado } from './recorrido.js'
import { vuelta } from './fisicas_ciudad.js'
import { OPCIONES, TIPOS, leerColor } from './garaje.js'
import { GANA } from './campeonato.js'
import { PROPUESTOS, mapaDe } from './circuitos.js'
import { PISTAS } from './pistas_gracia.js'
import { tiempo } from './marcas.js'
import { pintarPilotos } from './records.js'
import { PASOS, foto, deducir } from './controles.js'
const $ = id => document.getElementById(id)
const texto = (el, v) => { if (el.textContent !== v) el.textContent = v }

const FICHAS = { // orden del menú y texto de la pantalla de carga
  desierto: 'Pista rápida entre dunas, con saltos largos y arena que se hunde.',
  jungla: 'Camino estrecho entre árboles, con barro, charcos y ríos que cruzar.',
  nieve: 'Nieve profunda y placas de hielo. Quien frena tarde se sale.',
  gracia: 'El barrio de Barcelona a escala real, calle por calle.',
}
const reloj = t => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0').replace('.', ',')}`
export function crearInterfaz(mapas, controles, alElegir, alVolver, alBajar, alMapa, alPulsar) {
  let copas = null, modo = '', reto = null, taller = null, alCorrer = null, records = null
  let otra = () => {}
  const foto = (n, chica) => new URL(`fondos/${n}${chica ? '_mini' : ''}.webp`, import.meta.url).href
  const nombres = Object.keys(FICHAS), recuerda = v => { try { if (v) localStorage.setItem('carrera-mapa', v); return localStorage.getItem('carrera-mapa') } catch { return null } }
  let mapa = nombres.includes(recuerda()) ? recuerda() : nombres[0], guardado = { dinero: 0 }
  const botones = nombres.map(n => {
    const b = document.createElement('button'), i = new Image(), s = document.createElement('span'); b.id = 'mapa-' + n; i.src = foto(n, true); i.alt = ''; s.append(mapas[n].titulo, document.createElement('small')); b.append(i, s); b.onclick = () => elegir(n); return b
  })
  $('mapas').append(...botones)
  const fondos = nombres.map(() => { const i = new Image(); i.alt = ''; i.decoding = 'async'; $('fondos').append(i); return i })
  const semillas = Object.fromEntries(nombres.map(n => [n, nuevaSemilla()])), km = m => (m / 1000).toLocaleString('es-ES', { maximumFractionDigits: 1 })
  // Pistas de cada mundo: las que tienen nombre y, en el campo, una al azar (null) que cambia cada vez que se toca
  const pistas = Object.fromEntries(nombres.map(n => { const l = PROPUESTOS.filter(c => c.mapa === n); return [n, l.length < 4 ? [...l, null] : l] })), elegida = Object.fromEntries(nombres.map(n => [n, 0]))
  const conRecords = () => modo === 'Récords' && !cuarto, aBatir = () => { const l = pistas[mapa]; return l[elegida[mapa]] ?? l[0] } // en los récords no hay pista al azar: cada una tiene su tabla
  let dibujado = ''
  function dibujo(c, metros, mapa) { // { svg, km, dato }
    // Misma escala para todas: así una recta se ve recta al lado de una revirada
    const W = 300, H = 96, m = mapas[mapa]; let P, monte = '', largo, dato
    if (m.ciudad) {
      const g = PISTAS[c.diario ? PROPUESTOS.find(p => p.n === c.n)?.id : c.id] ?? { p: c.dib ?? [[0, 0], [100, 0], [100, 60], [0, 60]], largo: c.largo ?? 1500 }, q = tumbado(g.p), X = q.map(v => v[0]), Y = q.map(v => v[1]), x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y), e = Math.min((W - 24) / (x1 - x0), (H - 20) / (y1 - y0))
      P = q.map(v => [W / 2 + (v[0] - (x0 + x1) / 2) * e, H / 2 + (v[1] - (y0 + y1) / 2) * e]); largo = g.largo * c.vueltas; dato = c.vueltas > 1 ? c.vueltas + ' vueltas' : '1 vuelta'
    } else {
      largo = c?.metros ?? metros; const r = recorrido(mapaDe(m, c), c?.semilla ?? semillas[mapa], largo), Y = r.linea.map(v => v[1]), y0 = Math.min(...Y), y1 = Math.max(...Y), h0 = Math.min(...r.perfil), h1 = Math.max(...r.perfil)
      P = r.linea.map(([s, x]) => [10 + (W - 20) * s / largo, 35 + 50 * (x - (y0 + y1) / 2) / Math.max(290, y1 - y0)])
      monte = `<path class="monte" d="M10 ${H}${r.perfil.map((a, i) => `L${P[i][0].toFixed(1)} ${(H - 3 - 22 * (a - h0) / Math.max(24, h1 - h0)).toFixed(1)}`).join('')}L${W - 10} ${H}Z"/>`
      dato = r.rios ? r.rios + (r.rios > 1 ? ' ríos' : ' río') : mapa === 'nieve' ? r.charcos + ' placas' : r.saltos + ' saltos'
    }
    const cadena = 'M' + P.map(q => q.map(v => v.toFixed(1)).join(' ')).join('L') + (m.ciudad ? 'Z' : ''), a = P[0], b = P.at(-1), quieto = matchMedia('(prefers-reduced-motion:reduce)').matches
    return { km: km(largo), dato, svg: `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true">${monte}<path class="via" pathLength="1" d="${cadena}"/><circle class="salida" cx="${a[0]}" cy="${a[1]}" r="5"/>${m.ciudad ? '' : `<path class="meta" d="M${b[0]} ${b[1] - 9}v18"/>`}${quieto ? '' : `<circle class="coche" r="6"><animateMotion dur="6s" repeatCount="indefinite" path="${cadena}"/></circle>`}</svg>` }
  }
  // Los circuitos de cada uno, con su tarjeta de «crear» delante
  let miId = null
  const elMio = () => cuarto && invitado() ? cuarto.eleccion?.circuito : taller?.mios.find(c => c.id === miId) ?? taller?.mios[0]
  function tarjeta(c, metros, m, dice) {
    const b = document.createElement('button'), n = document.createElement('b'), s = document.createElement('small'), k = document.createElement('strong'), d = dibujo(c, metros, m)
    b.innerHTML = d.svg; n.textContent = c?.n ?? 'Al azar'; k.textContent = d.km + ' km'; s.append(k, dice ?? (c ? d.dato : 'toca y cambia')); b.prepend(n); b.append(s); return b
  }
  function pintarPistas(metros, propios) {
    const suyos = propios ? invitado() ? [elMio()].filter(Boolean) : taller.mios : null, clave = propios ? 'mios' + invitado() + JSON.stringify(suyos.map(c => [c.id, c.n, c.mapa, c.metros, c.via, c.dib, c.vueltas])) : [mapa, semillas[mapa], metros, conRecords() && pistas[mapa].map(c => c && records.tabla(c)[0]?.t)].join(), l = conRecords() ? pistas[mapa].filter(Boolean) : pistas[mapa]
    if (clave !== dibujado) {
      dibujado = clave
      if (propios) {
        const crea = document.createElement('button'); crea.className = 'crear'; crea.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg><b>Crear circuito</b><small>Dibújalo con el dedo</small>'; crea.onclick = () => taller.abrir(null, mapa)
        $('pistas').replaceChildren(...invitado() ? [] : [crea], ...suyos.map(c => { const b = tarjeta(c, 0, c.mapa, mapas[c.mapa].titulo); b.dataset.id = c.id; b.onclick = () => { miId = c.id; pintar() }; return b }))
      } else $('pistas').replaceChildren(...l.map((c, i) => { const r = conRecords() && records.tabla(c)[0], b = tarjeta(c, metros, mapa, conRecords() ? r ? `${tiempo(r.t)} ${r.n}` : 'sin récord' : undefined); b.onclick = () => { if (!c && elegida[mapa] === i) semillas[mapa] = nuevaSemilla(); elegida[mapa] = i; pintar(); $('pistas').children[i].focus({ preventScroll: true }) }; return b }))
    }
    [...$('pistas').children].forEach((b, i) => { if (!b.classList.contains('crear')) b.setAttribute('aria-pressed', propios ? b.dataset.id === elMio()?.id : conRecords() ? l[i] === aBatir() : i === elegida[mapa]) })
  }
  // Sala con amigos: la portada hace de sala. El anfitrión elige con los mismos botones y a los demás se les pinta lo suyo
  let cuarto = null, red = null, dicho = '', pintado = ''
  const invitado = () => Boolean(cuarto) && !cuarto.anfitrion
  function pintarCuarto() {
    $('inicio').classList.toggle('en-sala', Boolean(cuarto)); $('cuarto').hidden = $('sala-hora').hidden = !cuarto; $('rotulo').hidden = Boolean(cuarto); if (!cuarto) return
    const { caben, codigo } = cuarto, J = [...cuarto.jugadores].sort((a, b) => b.manda - a.manda), faltan = J.filter(j => !j.manda && !j.listo).length, solo = J.length < 2, yo = J.find(j => j.yo), h = $('sala-hora')
    texto($('sala-clave'), codigo.toUpperCase())
    $('sala-gente').replaceChildren(...Array.from({ length: caben }, (_, i) => {
      const j = J[i], l = document.createElement('li'), a = document.createElement('i'), n = document.createElement('b'), s = document.createElement('small'); l.append(a, n, s)
      if (!j) { l.className = 'libre'; n.textContent = 'Libre'; return l }
      const c = /^#[0-9a-f]{6}$/i.test(j.g?.c1) ? j.g.c1 : '#19a9a0', v = parseInt(c.slice(1), 16); a.style.background = c; a.style.color = (v >> 16) * .3 + (v >> 8 & 255) * .59 + (v & 255) * .11 > 140 ? '#0b0d10' : '#fff'; a.textContent = j.n[0].toUpperCase()
      l.className = j.listo || j.manda ? 'listo' : ''; n.textContent = j.yo ? 'Tú' : j.n; s.textContent = j.corre ? 'Corriendo' : j.manda ? 'Manda' : j.listo ? 'Listo' : 'Sin listo'; return l
    }))
    texto($('sala-dice'), solo ? `Tus amigos tocan «Amigos» y escriben ${codigo.toUpperCase()}.` : !cuarto.hayAnfitrion ? 'Quien mandaba se ha ido. Sal y crea otra sala.' : invitado() ? `Elige ${J.find(j => j.manda)?.n ?? 'el anfitrión'}. Tú di cuándo estás listo.` : J.length > caben ? `Corren los ${caben} primeros.` : faltan ? `${J.length} en la sala, ${faltan === 1 ? 'falta 1' : 'faltan ' + faltan} por estar ${faltan === 1 ? 'listo' : 'listos'}.` : `${J.length} en la sala, todos listos.`)
    const b = $('jugar'); b.disabled = invitado() && !cuarto.hayAnfitrion; texto(b.firstElementChild, invitado() ? yo?.listo ? 'Listo' : 'Estoy listo' : 'Empezar'); if (solo && !invitado()) texto(b.lastElementChild, 'Tú solo, o espera a que entren'); else if (invitado() && yo?.listo) texto(b.lastElementChild, 'Esperando la salida')
    if (!h.length) h.append(...$('hora').options.length ? [...$('hora').options].map(o => new Option(o.value)) : []); h.value = invitado() ? cuarto.eleccion?.hora ?? '' : $('hora').value; h.disabled = invitado()
  }
  // Los modos se eligen con botones; el desplegable, escondido, es el que los guarda (opcion)
  function elegir(n) { if (invitado()) return; mapa = n; recuerda(n); pintar() }
  function pintar() {
    if (!reto || !modo) return
    const q = invitado() ? cuarto.eleccion : null, pone = q?.modo ?? (cuarto && ['Reto diario', 'Récords'].includes(modo) ? 'Carreras' : modo), metros = DISTANCIAS[q?.distancia ?? $('distancia').value] ?? DISTANCIAS.Corta
    if (q) { mapa = q.mapa; semillas[mapa] = q.semilla; elegida[mapa] = Math.max(0, pistas[mapa].findIndex(c => (c?.id ?? null) === q.pista)) }
    const libre = pone === 'Modo libre', diario = pone === 'Reto diario', propios = pone === 'Circuitos', mio = propios ? elMio() : null, dia = diario ? reto.circuito() : null
    const turnos = conRecords(); $('records').hidden = !turnos; if (turnos) pintarRecords()
    const ve = dia?.mapa ?? mio?.mapa ?? mapa, k = nombres.indexOf(ve), c = copas?.copa(mapa), jugar = $('jugar'), [b1, b2] = jugar.children
    if (!fondos[k].src) fondos[k].src = foto(ve)
    fondos.forEach((i, j) => i.classList.toggle('ve', j === k)); botones.forEach((b, j) => b.setAttribute('aria-pressed', nombres[j] === mapa)); $('inicio').dataset.mapa = ve; $('inicio').dataset.modo = pone
    $('mapas').hidden = diario || propios; $('pistas').hidden = libre || diario; $('reto').hidden = !diario; $('propio').hidden = !mio || Boolean(cuarto)
    if (!libre && !diario) pintarPistas(metros.metros, propios); if (diario) reto.pinta(dibujo(dia, 0, dia.mapa))
    texto($('lugar'), diario ? dia.n : propios ? mio?.n ?? 'Tus circuitos' : mapas[mapa].titulo)
    texto($('que'), diario ? `Reto diario en ${mapas[dia.mapa].titulo}. El mismo para todos, cambia en ${reto.falta()}.` : libre ? 'A tu aire, sin rivales ni reloj.' : turnos ? 'Uno corre, los demás miran. El mismo coche para todos.' : propios ? mio ? `Tu circuito en ${mapas[mio.mapa].titulo}` : 'Dibuja tu carretera y córrela, solo o con amigos.' : 'Elige una de sus cuatro pistas')
    nombres.forEach((n, i) => { const q = copas?.copa(n); texto(botones[i].querySelector('small'), libre || turnos ? '' : q?.n ? `Campeonato ${q.n} de ${q.de}` : q?.titulos ? 'Campeonato ganado' : 'Sin ganar') })
    const [t1, t2, no] = diario ? reto.boton() : libre ? ['Conducir', ''] : propios ? mio ? ['Correr', cuarto ? mio.n : 'contra 5 rivales'] : ['Crear circuito', ''] : turnos ? ['Correr', 'al volante, ' + records.ahora] : ['Correr', pistas[mapa][elegida[mapa]]?.n ?? 'Al azar']
    texto(b1, t1); texto(b2, t2); jugar.disabled = Boolean(no); $('abrir-copas').hidden = libre || turnos || diario || propios || !c || Boolean(cuarto); $('contra').hidden = !mio || Boolean(cuarto); $('lanzar').classList.toggle('uno', diario || turnos || libre || propios && !mio)
    if (c) texto($('correr-que'), c.n ? `Pista ${c.n + 1} de ${c.de}` : copas.mio(GANA[mapa]) ? '3 pistas seguidas' : `3 pistas, gana el ${TIPOS[GANA[mapa]]}`)
    texto($('cartera'), `${guardado.dinero.toLocaleString('es-ES')} €`); for (const b of $('modos').children) { b.setAttribute('aria-pressed', b.value === pone); b.hidden = Boolean(cuarto) && ['Reto diario', 'Récords'].includes(b.value) }
    for (const b of [...$('modos').children, ...botones, ...$('pistas').children]) b.disabled = invitado()
    pintarCuarto()
    if (cuarto?.anfitrion) { const el = { mapa: ve, modo: propios && !mio ? 'Carreras' : pone, circuito: mio ?? null, pista: pistas[ve][elegida[ve]]?.id ?? null, semilla: semillas[ve], distancia: $('distancia').value, hora: $('hora').value }, t = cuarto.codigo + JSON.stringify(el); if (t !== dicho) { dicho = t; red.elige(el) } }
  }
  // Quién va ahora y los mejores tiempos de la pista elegida
  function pintarRecords() {
    const c = aBatir(), l = records.tabla(c).slice(0, 5); texto($('records-pista'), c.n)
    $('records-tabla').replaceChildren(...l.map((r, i) => { const q = document.createElement('li'), a = document.createElement('b'), n = document.createElement('span'), t = document.createElement('em'); a.textContent = i + 1 + '.º'; n.textContent = r.n; t.textContent = tiempo(r.t); q.className = r.n === records.ahora ? 'yo' : ''; q.append(a, n, t); return q }))
    $('records-nota').hidden = l.length > 0
    const k = records.pilotos.join('\n') + '\n\n' + records.ahora; if (k !== $('records-pilotos').dataset.k) { $('records-pilotos').dataset.k = k; pintarPilotos($('records-pilotos'), records, pintar, true) }
  }
  const progreso = p => { guardado = p; pintar() }
  $('jugar').onclick = () => {
    if (cuarto) return invitado() ? red.listo(!cuarto.jugadores.find(j => j.yo)?.listo) : red.lanza()
    const ve = $('inicio').dataset.mapa; $('foto-carga').src = foto(ve)
    if (modo === 'Reto diario') return reto.pulsa()
    if (modo === 'Récords') { $('jugar').blur(); return alCorrer(aBatir(), true) }
    if (modo === 'Circuitos') { const c = elMio(); if (!c) return taller.abrir(null, mapa); $('jugar').blur(); return alCorrer(c, false) }
    $('jugar').blur(); alElegir(mapa, semillas[mapa], modo === 'Carreras' ? pistas[mapa][elegida[mapa]] : null); semillas[mapa] = nuevaSemilla() }
  $('contra').onclick = () => { const c = elMio(); $('contra').blur(); $('foto-carga').src = foto(c.mapa); alCorrer(c, true) }
  $('propio-editar').onclick = () => taller.abrir(elMio())
  $('propio-borrar').onclick = e => { const b = e.currentTarget; if (b.textContent !== '¿Seguro?') { b.textContent = '¿Seguro?'; setTimeout(() => { b.textContent = 'Borrar' }, 2500); return } b.textContent = 'Borrar'; taller.borrar(elMio().id); miId = null; pintar() }
  $('volver').onclick = () => { $('volver').blur(); alPulsar('menu') }
  for (const id of ['opciones']) { $('abrir-' + id).onclick = () => { $(id).hidden = false; $('cerrar-' + id).focus() }; $('cerrar-' + id).onclick = () => { $(id).hidden = true; $('abrir-' + id).focus() } }

  $('bajar').onclick = () => { $('bajar').blur(); alBajar() }
  $('mapa').onclick = () => { $('mapa').blur(); alMapa() }
  const tocados = new Set(), tactil = matchMedia('(pointer:coarse)').matches
  $('ayuda').textContent = tactil ? 'Acelera solo: tú giras y frenas.' : 'WASD o flechas, volante o mando. Escape es pausa.'
  $('ayuda-larga').textContent = tactil ? 'Flechas para girar, freno y gas. En modo libre puedes bajarte: palanca para andar y arrastra la pantalla para mirar.' : 'WASD o flechas, Espacio freno de mano, H claxon, T radio. Mayús izquierda gasta un turbo. En el volante: círculo para el turbo, L2 para bajar del coche y Share para empezar de cero en los récords. En modo libre, E sube y baja del coche, Mayús corre y M abre el mapa.'
  for (const [id, a] of [['t-pega', 'atacar'], ['t-arma', 'arma'], ['t-gesto', 'bailar'], ['t-pito', 'claxon'], ['t-turbo', 'turbo'], ['hacer', 'bajar'], ['aceptar', 'mision']]) $(id).onclick = () => { $(id).blur(); alPulsar(a) }
  $('t-mira').onclick = () => { $('t-mira').blur(); alPulsar('apuntar') }
  // Palanca del móvil para andar: a fondo se corre
  const palo = { x: 0, y: 0, id: null }, mueve = e => { const c = $('palanca').getBoundingClientRect(), x = (e.clientX - c.left - c.width / 2) / (c.width / 2), y = -(e.clientY - c.top - c.height / 2) / (c.height / 2), l = Math.max(1, Math.hypot(x, y)); palo.x = x / l; palo.y = y / l; $('palanca').firstElementChild.style.transform = `translate(${palo.x * 42}px,${-palo.y * 42}px)` }, suelta = () => { palo.id = null; palo.x = palo.y = 0; $('palanca').firstElementChild.style.transform = '' }
  $('palanca').onpointerdown = e => { palo.id = e.pointerId; $('palanca').setPointerCapture(e.pointerId); mueve(e) }; $('palanca').onpointermove = e => { if (e.pointerId === palo.id) mueve(e) }; $('palanca').onlostpointercapture = suelta
  const escribe = e => /SELECT|INPUT/.test(e.target.tagName)
  addEventListener('keydown', e => {
    if (escribe(e)) return
    const jugando = $('inicio').hidden && $('garaje').hidden && $('controles').hidden && $('sala').hidden && $('mapa-grande').hidden && $('taller').hidden && $('anuncio').hidden && $('copas').hidden && $('opciones').hidden
    if (jugando && controles.esMia(e.code)) { e.preventDefault(); controles.baja(e.code) }
    if ($('inicio').hidden || !e.key.startsWith('Arrow') || $('mapas').hidden || document.querySelector('.panel:not([hidden]),#taller:not([hidden])')) return
    e.preventDefault()
    const paso = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key], i = (nombres.indexOf(mapa) + paso + botones.length) % botones.length
    elegir(nombres[i]); botones[i].focus()
  })
  addEventListener('keyup', e => controles.sube(e.code))
  addEventListener('blur', () => { controles.vaciar(); tocados.clear() })
  for (const [id, lado] of [['izq', 'I'], ['der', 'D'], ['freno', 'F'], ['gas', 'G']]) {
    $(id).onpointerdown = e => { $(id).setPointerCapture(e.pointerId); tocados.add(lado) }
    $(id).onlostpointercapture = () => tocados.delete(lado)
  }
  panelControles(controles)
  $('final-otra').onclick = () => { $('final').hidden = true; otra() }; $('final-menu').onclick = () => { $('final').hidden = true; alVolver(); $('jugar').focus() }
  return {
    // Desplegable del menú que recuerda lo elegido en este navegador
    opcion(id, valores, inicial, alCambiar) {
      const e = $(id), clave = 'carrera-' + id
      let v = inicial
      try { v = localStorage.getItem(clave) ?? inicial } catch {}
      if (!valores.includes(v)) v = inicial
      e.append(...valores.map(t => new Option(t, t, false, t === v)))
      e.onchange = () => { alCambiar(e.value); try { localStorage.setItem(clave, e.value) } catch {} pintar() }
      if (id === 'modo') $('modos').append(...valores.map(t => { const b = document.createElement('button'); b.value = t; b.textContent = t; b.onclick = () => { e.value = t; e.onchange() }; return b }))
      alCambiar(v)
    },
    // Panel del garaje. alCambiar() viste el coche; alAbrir(si) coloca la cámara
    garaje(perfiles, alCambiar, alAbrir, tienda) {
      const caja = $('opciones-coche'), lista = $('perfil'), campos = new Map()
      const nota = t => { $('nota-garaje').textContent = t }, poner = (k, v) => { if (!perfiles.poner(k, v)) nota('Este visor no deja guardar: los cambios duran hasta que cierres el juego.'); alCambiar() }
      const texto2 = texto
      for (const [k, [texto, v]] of Object.entries(OPCIONES)) {
        const l = document.createElement('label'); l.append(texto)
        if (Array.isArray(v)) { const s = document.createElement('select'); s.append(...v.map(t => new Option(t))); s.onchange = () => { $('comprar').hidden = true; const falta = k === 'tipo' && tienda.falta(s.value); if (!falta) return poner(k, s.value); const que = s.value; s.value = perfiles.cfg.tipo; nota(falta.txt); $('comprar').hidden = !falta.precio; $('comprar').disabled = !falta.llega; texto2($('comprar'), `Comprar por ${falta.precio} €`); $('comprar').onclick = () => { if (!tienda.compra(que)) return; $('comprar').hidden = true; nota(`${que}: ya es tuyo.`); s.value = que; poner(k, que) } }; l.append(s); campos.set(k, x => { s.value = x }) }
        else if (v.color) {
          const g = document.createElement('span'), c = document.createElement('input'), t = document.createElement('input'); c.type = 'color'; t.type = 'text'; t.size = 9; t.spellcheck = false; t.setAttribute('aria-label', texto + ', en HEX o RGB')
          c.oninput = () => { t.value = c.value; poner(k, c.value) }; t.onchange = () => { const x = leerColor(t.value); if (x) { t.value = c.value = x; nota(''); poner(k, x) } else { t.value = c.value; nota('Escribe el color como #19a9a0 o como 25, 169, 160.') } }
          g.append(c, t); l.append(g); campos.set(k, x => { c.value = t.value = x })
        } else { const n = document.createElement('input'); n.type = 'number'; n.min = 0; n.max = 99; n.onchange = () => { poner(k, n.value); n.value = perfiles.cfg[k] }; l.append(n); campos.set(k, x => { n.value = x }) }
        caja.append(l)
      }
      const refrescar = () => { lista.replaceChildren(...perfiles.nombres.map(n => new Option(n, n, false, n === perfiles.activo))); for (const [k, f] of campos) f(perfiles.cfg[k]); $('borrar-perfil').disabled = perfiles.nombres.length < 2 }
      lista.onchange = () => { perfiles.usar(lista.value); refrescar(); alCambiar() }
      $('nuevo-perfil').onsubmit = e => { e.preventDefault(); const c = $('nombre-perfil'); if (perfiles.copiar(c.value)) { c.value = ''; nota('Perfil guardado.'); refrescar() } else nota('Escribe un nombre que no uses ya.') }
      $('borrar-perfil').onclick = () => { if (perfiles.borrar()) { nota('Perfil borrado.'); refrescar(); alCambiar() } }
      const abrir = si => { $('garaje').hidden = !si; $('inicio').hidden = si; alAbrir(si); if (si) { refrescar(); lista.focus() } }
      $('abrir-garaje').onclick = () => abrir(true); $('cerrar-garaje').onclick = () => { abrir(false); $('abrir-garaje').focus() }
    },
    mando(aPie) {
      const m = controles.leer(); if (m) return m
      if (tactil && aPie) return { giro: palo.x, gas: palo.y, corre: Math.hypot(palo.x, palo.y) > .9 }
      // Sin botón de gas (carreras) acelera solo. El freno manda sobre el gas
      if (tactil) return { giro: tocados.has('D') - tocados.has('I'), gas: tocados.has('F') ? -1 : +($('gas').hidden || tocados.has('G')) }
      return { giro: 0, gas: 0 }
    },
    copas(c) { copas = c }, modo(m) { modo = m }, foto, pintar,
    // Reto diario, taller de circuitos y cómo se corre uno: correr(circuito, solo)
    modos(r, t, correr, rec) { reto = r; taller = t; alCorrer = correr; records = rec; pintar() }, elegirMio(id) { miId = id; const e = $('modo'); if (e.value !== 'Circuitos') { e.value = 'Circuitos'; e.onchange() } else pintar() },
    pausa(si, reinicia) { $('pausa').hidden = !si; if (si) { $('pausa-otra').hidden = !reinicia; $('pausa-seguir').focus() } },
    progreso, enMenu: () => !$('inicio').hidden,
    // Pantalla de carga con la foto del mapa. parte: de 0 a 1, o null para quitarla
    cargar(nombre, parte) { $('carga').hidden = parte === null; if (parte === null) return; texto($('titulo-carga'), mapas[nombre].titulo); texto($('texto-carga'), FICHAS[nombre]); $('barra-carga').value = parte },
    volumen(v, alCambiar) { try { v = +(localStorage.getItem('carrera-volumen') ?? v) } catch {} $('volumen').value = v; alCambiar(v / 100); $('volumen').oninput = () => { alCambiar($('volumen').value / 100); try { localStorage.setItem('carrera-volumen', $('volumen').value) } catch {} } },
    bajar(txt) { $('bajar').hidden = !txt; if (txt) texto($('bajar'), tactil ? txt : `${txt} (E)`) },
    // Panel de salas. amigos: amigos.js; lanzar(mapa) empieza la carrera de todos
    sala(amigos, almacen, lanzar) {
      const nota = t => texto($('sala-nota'), t), nombre = $('sala-nombre'); let abierta = false
      try { nombre.value = almacen.getItem('carrera-nombre') ?? '' } catch {}
red = { elige: amigos.elige, listo: amigos.listo, lanza: () => lanzar(false) }
      const abrir = si => { abierta = si; $('sala').hidden = !si; if (si) { $('inicio').hidden = false; nombre.focus() } }
      const prueba = async f => { const n = nombre.value.trim(); if (!n) { nota('Escribe tu nombre para que te reconozcan.'); return nombre.focus() } try { almacen.setItem('carrera-nombre', n) } catch {} alPulsar('sala-soy'); nota('Conectando…'); try { await f(); nota(''); abrir(false); $('sala-invitar').focus() } catch (e) { nota(e.message === 'sin-red' || e.code === 'not_granted' || e.code === 'not_permitted' ? 'Aquí no hay conexión para jugar online. Hay que abrir el enlace del juego con la sesión de Claude iniciada y estar invitado.' : 'No se ha podido conectar. Prueba otra vez en un momento.') } }
      $('abrir-sala').onclick = () => abrir(true); $('cerrar-sala').onclick = () => { abrir(false); $('abrir-sala').focus() }
      $('sala-crear').onclick = () => prueba(() => amigos.crear()); $('sala-entrar').onsubmit = e => { e.preventDefault(); if ($('sala-codigo').value.replace(/[^a-z]/gi, '').length !== 4) return nota('El código son 4 letras.'); prueba(() => amigos.entrar($('sala-codigo').value)) }
      $('sala-salir').onclick = async () => { await amigos.salir(); this.salaPinta(amigos.estado()); $('abrir-sala').focus() }
      $('sala-hora').onchange = e => { $('hora').value = e.target.value; $('hora').onchange() }
      $('sala-invitar').onclick = async () => { const b = $('sala-invitar'); try { await navigator.clipboard.writeText(`Entra en mi sala de Travessera. Abre el juego, toca «Amigos» y escribe ${cuarto.codigo.toUpperCase()}`); texto(b, 'Copiado') } catch { texto(b, 'Dicta el código') } setTimeout(() => texto(b, 'Invitar'), 2500) }
      nombre.onchange = () => alPulsar('sala-soy'); return { get nombre() { return nombre.value }, cerrar: () => abrir(false), abrir: () => abrir(true) }
    },
    salaPinta(e) {
      const antes = cuarto, clave = JSON.stringify(e); cuarto = e.codigo ? e : null; if (e.error) { texto($('sala-nota'), 'Se ha cortado la conexión con la sala.'); if (!$('inicio').hidden) $('sala').hidden = false }
      if (antes && !cuarto) { mapa = nombres.includes(recuerda()) ? recuerda() : nombres[0]; dicho = ''; $('jugar').disabled = false }
      if (clave !== pintado && !$('inicio').hidden) { pintado = clave; pintar() }
    },
    // Tabla de llegada. nombre(i) = cómo se llama cada coche; puede = si puedo pedir otra
    final(carrera, nombre, puede, alOtra) {
      if (!carrera.fin) { $('final').hidden = true; return }
      const pon = (t, clave) => { if (clave === $('final-l').dataset.clave) return; $('final-l').dataset.clave = clave; $('final-l').replaceChildren(...t.map(([p, n, r, mio]) => { const i = document.createElement('li'), b = document.createElement('b'), s = document.createElement('span'), e = document.createElement('em'); b.textContent = p; s.textContent = n; e.textContent = r; i.className = mio ? 'yo' : ''; i.append(b, s, e); return i })) }
      if (!carrera.solo) $('final-turno').hidden = $('final-pilotos').hidden = true
      texto($('final-otra'), carrera.solo ? carrera.circuito.diario ? 'Intentarlo otra vez' : `Repite ${records.ahora}` : carrera.copa ? 'Siguiente carrera' : 'Otra carrera')
      if (carrera.solo || carrera.copa) { // contrarreloj: el resultado llega cuando contesta la tabla
        const r = carrera.resultado ?? { titulo: tiempo(carrera.coches[0].fin), filas: [], nota: 'Mirando la tabla…' }; otra = alOtra; if ($('final').hidden) { $('final').hidden = false; $('final-otra').hidden = false; $('final-otra').focus(); const t = carrera.solo && !carrera.circuito.diario; $('final-turno').hidden = $('final-pilotos').hidden = !t; if (t) pintarPilotos($('final-pilotos'), records, () => $('final-otra').click()) }
        if (carrera.circuito?.diario) { const q = reto.intentos; $('final-otra').hidden = !q.quedan; texto($('final-otra'), `Otro intento (queda${q.quedan > 1 ? 'n' : ''} ${q.quedan})`) }
        texto($('final-t'), r.titulo); texto($('final-n'), r.nota); return pon(r.filas, JSON.stringify(r))
      }
      const l = orden(carrera), yo = l.indexOf(carrera.coches[0]); otra = alOtra; if ($('final').hidden) { $('final').hidden = false; (puede ? $('final-otra') : $('final-menu')).focus() }
      texto($('final-t'), yo ? `${yo + 1}.º` : '¡Has ganado!'); $('final-otra').hidden = !puede; texto($('final-n'), puede ? carrera.premio ? `Premio: ${carrera.premio} €` : '' : 'El anfitrión decide la siguiente carrera.')
      const t = l.map((c, i) => [`${i + 1}.º`, nombre(c), c.fin ? reloj(c.fin) : c.ido ? 'Se ha ido' : 'En carrera', c === carrera.coches[0]]), clave = JSON.stringify(t); pon(t, clave)
    },
    // Nombre encima del coche de cada amigo: [{ n, x, y }] en píxeles
    placas(l) { const c = $('placas'); while (c.children.length < l.length) c.append(document.createElement('b')); [...c.children].forEach((e, i) => { const p = l[i]; e.hidden = !p; if (p) { texto(e, p.n); e.style.transform = `translate(${p.x}px,${p.y}px) translate(-50%,-100%)` } }) },
    aviso(txt) { $('aviso').hidden = !txt; texto($('aviso'), txt ?? '') },
    aPie: si => document.body.classList.toggle('apie', si),
    mostrar(jugando) {
      controles.vaciar(); tocados.clear(); suelta(); if (!jugando) document.body.classList.remove('apie')
      document.body.classList.toggle('jugando', jugando)
      $('inicio').hidden = jugando
      $('final').hidden = $('turbos').hidden = $('pausa').hidden = true; $('placas').replaceChildren()
      for (const id of ['puesto', 'velocidad', 'volver', 'cuenta']) $(id).hidden = !jugando
      $('mapa').hidden = $('calle').hidden = $('bajar').hidden = true
    },
    marcador(carrera, yo, viaje, extra) {
      const ciudad = carrera.plano, libre = carrera.modo === 'libre'
      $('gas').hidden = !libre; document.body.classList.toggle('libre', libre); $('puesto').hidden = libre; $('mapa').hidden = !ciudad; $('calle').hidden = !ciudad && !carrera.meta
      document.body.classList.toggle('contra', Boolean(carrera.solo))
      if (carrera.solo) { texto($('puesto').firstElementChild, tiempo(yo.fin || carrera.reloj)); texto($('puesto').lastElementChild, carrera.batir ? `${carrera.batir.n} ${tiempo(carrera.batir.t)}` : 'Primera marca') }
      else { if (!libre) texto($('puesto').firstElementChild, puesto(carrera) + '.º'); texto($('puesto').lastElementChild, ' de ' + carrera.coches.length) }
      const sinTurbo = Boolean(ciudad && libre); if ($('turbos').hidden !== sinTurbo) $('turbos').hidden = sinTurbo; [...$('turbos').children].forEach((e, i) => e.classList.toggle('hay', i < (yo.turbo ?? 0))); $('turbos').classList.toggle('va', yo.impulso > 0); $('t-turbo').hidden = sinTurbo
      texto($('velocidad').firstElementChild, String(Math.abs(Math.round(yo.v * 3.6)))); texto($('velocidad').lastElementChild, ' km/h' + (yo.marcha ? ' · ' + (yo.atrasMetida ? 'R' : yo.marcha + 'ª') : ''))
      $('cuenta').hidden = carrera.espera <= 0 || carrera.lista === false || Boolean(carrera.esperando)
      if (carrera.espera > 0) texto($('cuenta'), String(Math.ceil(carrera.espera)))
      if (!ciudad) { if (carrera.meta) texto($('calle'), carrera.fin ? 'Meta' : `Faltan ${((carrera.meta - Math.max(carrera.salida, yo.s)) / 1000).toFixed(1).replace('.', ',')} km`); return }
      const c = (yo.tunel ?? ciudad).calle(yo.x, yo.s)
      texto($('calle'), (c.via?.n || 'Gràcia') + (viaje ? ` · Destino a ${viaje.falta < 950 ? Math.round(viaje.falta / 10) * 10 + ' m' : (viaje.falta / 1000).toFixed(1).replace('.', ',') + ' km'}` : libre ? '' : carrera.fin ? carrera.solo ? ' · Meta' : ` · Final: ${carrera.fin}.º` : ` · Vuelta ${vuelta(carrera)}/${carrera.vueltas}`))
      minimapa(carrera, yo, viaje?.ruta, extra)
    },
  }
}

// Plano de las calles alrededor del coche, girado para que el frente quede arriba
let trazos
function minimapa({ plano, coches, modo }, yo, ruta, extra) {
  const e = $('mapa'), c = e.getContext('2d'), L = e.width, Z = .62
  if (trazos?.plano !== plano || trazos.de !== plano.circuito) {
    const linea = l => { const p = new Path2D(); for (const q of l) q.forEach(([x, y], i) => i ? p.lineTo(x, -y) : p.moveTo(x, -y)); return p }
    trazos = { plano, de: plano.circuito, calles: linea(plano.red.map(r => r.p)), circuito: linea([[...plano.circuito.p, plano.circuito.p[0]]]) }
  }
  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, L, L); c.save(); c.beginPath(); c.arc(L / 2, L / 2, L / 2 - 2, 0, 7); c.clip(); c.fillStyle = '#14171cd9'; c.fillRect(0, 0, L, L)
  c.translate(L / 2, L * .62); c.rotate(-yo.ang); c.scale(Z, Z); c.translate(-yo.x, yo.s); c.lineJoin = c.lineCap = 'round'
  c.strokeStyle = '#7d8590'; c.lineWidth = 8; c.stroke(trazos.calles)
  if (modo !== 'libre') { c.strokeStyle = '#1670d0'; c.lineWidth = 9; c.stroke(trazos.circuito) }
  if (ruta) { c.strokeStyle = '#ffb52e'; c.lineWidth = 9; c.beginPath(); ruta.forEach(([x, y], i) => i ? c.lineTo(x, -y) : c.moveTo(x, -y)); c.stroke() }
  for (const o of coches) if (o !== yo) { c.fillStyle = '#fff'; c.beginPath(); c.arc(o.x, -o.s, 8, 0, 7); c.fill() }
  // Misiones, objetivo y policía: lo que cae fuera del círculo se queda en el borde
  const R = (L / 2 - 12) / Z, punto = (x, y, col, r) => { const oy = L * .12 / Z, dx = x - yo.x, dy = y - yo.s, cx = Math.sin(yo.ang) * oy, cy = Math.cos(yo.ang) * oy, ex = dx - cx, ey = dy - cy, l = Math.hypot(ex, ey), k = l > R ? R / l : 1; c.fillStyle = col; c.strokeStyle = '#0c0e12'; c.lineWidth = 4; c.beginPath(); c.arc(yo.x + cx + ex * k, -(yo.s + cy + ey * k), r, 0, 7); c.stroke(); c.fill() }
  for (const q of extra?.marcas ?? []) if (Math.hypot(q.x - yo.x, q.y - yo.s) < 420) punto(q.x, q.y, q.hecha ? '#8f7a3e' : '#ffb52e', 11)
  for (const q of extra?.policia ?? []) punto(q.x, q.y, performance.now() % 500 < 250 ? '#3f7bff' : '#e5322d', 9)
  if (extra?.punto) punto(...extra.punto, '#5cc3ff', 13)
  c.restore(); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(L / 2, L * .62 - 13); c.lineTo(L / 2 + 9, L * .62 + 9); c.lineTo(L / 2 - 9, L * .62 + 9); c.fill()
}

// Controles: estado y ejes en directo, asistente de calibrado, ajustes y teclas
function panelControles(controles) {
  let paso = -1, fotos = {}, espera = null
  const nota = t => { $('nota-controles').textContent = t }, nombres = { acelerar: 'Acelerar', frenar: 'Frenar y marcha atrás', izquierda: 'Izquierda', derecha: 'Derecha', recolocar: 'Volver a la calle', reiniciar: 'Empezar de cero (récords)', bajar: 'Bajar o subir del coche', mapa: 'Abrir el mapa', correr: 'Correr a pie', atacar: 'Pegar o disparar', apuntar: 'Apuntar', arma: 'Cambiar de arma', mision: 'Aceptar o dejar misión', mano: 'Freno de mano', turbo: 'Turbo', claxon: 'Claxon', radio: 'Cambiar de radio', saludar: 'Saludar', bailar: 'Bailar', animar: 'Animar', menu: 'Pausa' }
  const lindo = k => k.replace(/^Key|^Digit/, '').replace('ArrowUp', '↑').replace('ArrowDown', '↓').replace('ArrowLeft', '←').replace('ArrowRight', '→').replace('Space', 'Espacio')
  function pintar() {
    for (const k of ['muerta', 'sensibilidad', 'linealidad']) { $(k).value = controles.cfg[k]; $(k + '-v').textContent = controles.cfg[k] + ' %' }
    $('pausa-giro').value = controles.cfg.sensibilidad; $('pausa-giro-v').textContent = controles.cfg.sensibilidad + ' %'
    $('invertir').checked = controles.cfg.invertir; $('vibrar').checked = controles.cfg.vibrar
    $('teclas').replaceChildren(...Object.entries(nombres).map(([a, t]) => { const l = document.createElement('label'), b = document.createElement('button'); b.textContent = espera === a ? 'Pulsa una tecla…' : controles.cfg.teclas[a].map(lindo).join(' o '); b.onclick = () => { espera = a; pintar(); $('teclas').querySelectorAll('button')[Object.keys(nombres).indexOf(a)].focus() }; l.append(t, b); return l }))
  }
  for (const k of ['muerta', 'sensibilidad', 'linealidad']) $(k).oninput = () => { controles.poner(k, +$(k).value); $(k + '-v').textContent = $(k).value + ' %'; $('pausa-giro').value = controles.cfg.sensibilidad; $('pausa-giro-v').textContent = controles.cfg.sensibilidad + ' %' }
  // El mismo ajuste en la pausa, para probarlo sin salir de la carrera
  $('pausa-giro').oninput = () => { controles.poner('sensibilidad', +$('pausa-giro').value); pintar() }; pintar()
  $('invertir').onchange = () => controles.poner('invertir', $('invertir').checked); $('vibrar').onchange = () => controles.poner('vibrar', $('vibrar').checked)
  addEventListener('keydown', e => { if (!espera || $('controles').hidden) return; e.preventDefault(); e.stopPropagation(); if (e.code !== 'Escape' || espera === 'menu') controles.tecla(espera, e.code); espera = null; pintar() }, true)
  $('calibrar').onclick = () => {
    if (!controles.mandos().length) return nota('No veo ningún volante ni mando. Pulsa uno de sus botones y prueba otra vez.')
    if (paso >= 0) {
      fotos[PASOS[paso][0]] = foto(controles.mandos())
      if (paso === PASOS.length - 1) { const d = deducir(fotos); paso = -1; $('calibrar').textContent = 'Calibrar volante o mando'; if (d.error) return nota(d.error); controles.asignar(d.id, d.mapa); return nota('Calibrado y guardado. Mueve el volante y los pedales para ver las barras.') }
    }
    paso++; if (!paso) fotos = {}; $('calibrar').textContent = 'Siguiente'; nota(`${paso + 1} de ${PASOS.length}. ${PASOS[paso][1]}`)
  }
  $('restaurar-controles').onclick = () => { controles.restaurar(); paso = -1; espera = null; $('calibrar').textContent = 'Calibrar volante o mando'; pintar(); nota('Ajustes de fábrica.') }
  const abrir = si => { $('controles').hidden = !si; $('inicio').hidden = si; paso = -1; espera = null; $('calibrar').textContent = 'Calibrar volante o mando'; nota(''); if (si) { pintar(); $('calibrar').focus() } else $('abrir-controles').focus() }
  $('abrir-controles').onclick = () => abrir(true); $('cerrar-controles').onclick = () => abrir(false)
  setInterval(() => {
    const panel = !$('controles').hidden; if (!panel && $('inicio').hidden) return
    texto($(panel ? 'estado-controles' : 'estado-volante'), controles.estado()); if (!panel) return
    const m = controles.leer(); $('barra-giro').style.left = 50 + (m?.giro ?? 0) * 48 + '%'; $('barra-gas').style.width = Math.max(0, m?.pedales?.[0] ?? m?.gas ?? 0) * 100 + '%'; $('barra-freno').style.width = Math.max(0, m?.pedales?.[1] ?? -(m?.gas ?? 0)) * 100 + '%'
    texto($('ejes'), controles.mandos().map(g => `${g.id.slice(0, 40)}: ${g.axes.map((v, i) => `${i}: ${v.toFixed(2)}`).join('   ')}`).join('\n'))
  }, 60)
}
