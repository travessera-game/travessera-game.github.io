// Une todos los módulos: aquí solo está el arranque y el bucle del juego
import { ACESFilmicToneMapping, AgXToneMapping, PCFSoftShadowMap, Scene, Vector3, WebGLRenderer } from 'three'
import { conFoto } from './cielo.js'
import { crearMedidor } from './medidor.js'
import { MAPAS } from './escenarios/index.js'
const LARGOS = { g1: 1783, g2: 2271, g3: 2749, g4: 3624 } // antes de cargar Gràcia
import { nuevaCarrera, avanzar, piloto, nuevaSemilla, DISTANCIAS } from './fisicas.js'
import { crearVistaTurbo } from './turbo_vista.js'
import { crearSenales } from './senales.js'
import { crearAmigos, limpiaEleccion } from './amigos.js'
import { nuevaCarreraCiudad, avanzarCiudad } from './fisicas_ciudad.js'
import { CALIDADES, recomendada } from './calidad.js'
import { pintarMapa } from './materiales.js'
import { moverTerreno } from './terreno.js'
import { centro, rumbo } from './trazado.js'
import { crearLuces } from './luces.js'
import { luzDeMapa } from './luz_calle.js'
import { crearEntorno } from './entorno.js'
import { crearPosprocesado } from './posprocesado.js'
import { crearMundo } from './mundo.js'
import { crearCiudad } from './ciudad.js'
import { crearCoche } from './vehiculos.js'
import { crearPolvo } from './polvo.js'
import { crearHuellas } from './huellas.js'
import { crearManto } from './manto.js'
import { crearClima } from './clima.js'
import { crearVistaPeatones, DENSIDADES } from './peatones.js'
import { conHora, HORAS } from './hora.js'
import { crearMapaGrande } from './mapa_grande.js'
import { crearRutas, avance } from './ruta.js'
import { crearVistaTrafico, TRAFICOS } from './trafico_vista.js'
import { redReal } from './peatones_red.js'
import { crearCamara } from './camara.js'
import { crearInterfaz } from './interfaz.js'
import { crearPerfiles } from './garaje.js'
import { crearControles } from './controles.js'
import { niebla } from './niebla.js'
import { agua } from './agua.js'
import { crearEspejo } from './espejo.js'
import { vegetal } from './vegetal.js'
import { andar, bajarse } from './andar.js'
import { crearPartida } from './partida.js'
import { PROPUESTOS, caminoCerrado, crearCircuito, largoDe, mapaDe } from './circuitos.js'
import { crearReto } from './reto.js'
import { crearTaller } from './taller.js'
import { crearMarcas, grabadora, moverFantasma } from './marcas.js'
import { crearRecords } from './records.js'
import { inicial, resolver } from './garaje.js'
import { crearCampeonatos, nombreDe, GANA, PREMIO, PRECIO } from './campeonato.js'
import { orden } from './fisicas.js'
import { TIPOS } from './garaje.js'
import { crearHud } from './hud.js'
import { crearMirada } from './mirada.js'
import { crearTemas, TEMAS } from './temas.js'
import { luzFuego } from './fuego.js'

const renderer = new WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
renderer.toneMapping = ACESFilmicToneMapping
renderer.shadowMap.enabled = true; renderer.shadowMap.type = PCFSoftShadowMap
document.body.prepend(renderer.domElement)
// Si algo se rompe se dice en pantalla: antes se quedaba el marcador puesto y nada detrás
let nivel, avisado = false; const avisar = txt => { if (avisado) return; avisado = true; interfaz.aviso(txt + ' Recarga la página; si sigue, manda una captura de este mensaje.') }
renderer.domElement.addEventListener('webglcontextlost', () => { const N = Object.keys(CALIDADES); try { almacen.setItem('carrera-calidad', N[Math.max(0, N.indexOf(nivel) - 1)]) } catch {} avisar('La tarjeta gráfica se ha parado. Ya he bajado un nivel la calidad.') })
addEventListener('error', e => { if (e.message) avisar('Error: ' + e.message) }); addEventListener('unhandledrejection', e => avisar('Error: ' + (e.reason?.message ?? e.reason)))
const escena = new Scene(), vista = crearCamara(), pos = crearPosprocesado(renderer, escena, vista.camara, () => { const N = Object.keys(CALIDADES), i = N.indexOf(nivel); if (i < 1) return; const e = document.getElementById('calidad'); e.value = N[i - 1]; e.onchange(); hud.aviso(`Para que vaya fluido he bajado los gráficos a «${N[i - 1]}»`) }, f => { mundo.plantas(f * calidad.plantas); polvo.cantidad(f) })
const luces = crearLuces(escena), entorno = crearEntorno(renderer), mundo = crearMundo(escena), ciudad = crearCiudad(escena, renderer, e => avisar('No se ha podido cargar una parte de Gràcia (' + (e?.message ?? e) + ').')), espejo = crearEspejo(renderer, escena, vista.camara)
const polvo = crearPolvo(escena), huellas = crearHuellas(escena), manto = crearManto(escena, renderer), clima = crearClima(escena), peatones = crearVistaPeatones(escena), trafico = crearVistaTrafico(escena), turbos = crearVistaTurbo(escena), senales = crearSenales(escena)
let almacen; try { almacen = localStorage } catch { almacen = { getItem: () => null, setItem() { throw new Error('sin almacén') } } } // algunos visores lo prohíben
const controles = crearControles(almacen), lumbre = luzFuego(escena)
const interfaz = crearInterfaz(MAPAS, controles, (nombre, semilla, pista) => pista ? correr(pista, false) : empezar(nombre, true, { semilla }), () => empezar('desierto', false), () => { pide.add('bajar') }, () => abrirMapa(), a => { if (a === 'sala-soy') soy(); else pide.add(a) })
const hud = crearHud(), partida = crearPartida(escena, almacen, hud, vista), mirada = crearMirada(renderer.domElement), temas = crearTemas(escena, luces), pide = new Set()

let hora, horaMia, distancia, elegido = 'Modo libre', partidaOnline = null // partidaOnline: lo que ha elegido el anfitrión de la sala
let entrando = false // primera carga de Gràcia: con pantalla propia
let propio // el estado del coche del garaje, lo lleve o lo haya dejado aparcado
let carrera, coches = [], jugando = false, calidad, modo, gta = false, turno = 0, enGaraje = false
let viaje = null, rutas = null // destino marcado en el mapa: { x, y, ruta, falta }
let pie = null, apuntaFijo = false // pie: el jugador cuando va andando
const perfiles = crearPerfiles(almacen)
const garaje = new Map() // los 6 coches de cada mapa
const copas = crearCampeonatos(almacen, perfiles.nombres.flatMap(n => { const t = Object.keys(TIPOS).find(k => TIPOS[k] === perfiles.de(n).tipo); return t ? [t] : [] })); interfaz.copas(copas)
// Los coches que aún no son míos: se ganan en su campeonato o se compran
const tienda = {
  falta(n) { const t = Object.keys(TIPOS).find(k => TIPOS[k] === n); if (!t || copas.mio(t)) return null; const m = Object.keys(GANA).find(k => GANA[k] === t), d = partida.guardado.dinero; return { precio: PRECIO, llega: d >= PRECIO, txt: `${n}: gana el campeonato de ${MAPAS[m].titulo} o cómpralo. Tienes ${d.toLocaleString('es-ES')} €.` } },
  compra(n) { const f = this.falta(n); if (!f?.llega) return false; partida.premio(-PRECIO); copas.dar(Object.keys(TIPOS).find(k => TIPOS[k] === n)); return true },
}
interfaz.garaje(perfiles, () => { for (const seis of garaje.values()) seis[0].vestir(perfiles.cfg) }, abierto => { enGaraje = abierto; vista.garaje(abierto); if (!abierto) empezar('desierto', false) }, tienda)
const guardada = almacen.getItem('carrera-calidad')
interfaz.opcion('calidad', Object.keys(CALIDADES), CALIDADES[guardada] ? guardada : recomendada(), v => { nivel = v; calidad = CALIDADES[v]; pos.calidad(calidad); luces.calidad(calidad, renderer.capabilities.maxTextureSize, renderer); ciudad.calidad(calidad); mundo.calidad(calidad); peatones.calidad(calidad); manto.calidad(calidad); espejo.calidad(calidad) })
interfaz.opcion('modo', ['Carreras', 'Modo libre', 'Récords', 'Reto diario', 'Circuitos'], 'Carreras', v => { elegido = v; interfaz.modo(v); interfaz.progreso(partida.guardado) })
let facil; interfaz.opcion('dificultad', ['Fácil', 'Normal'], 'Normal', v => { facil = v === 'Fácil' })
interfaz.opcion('distancia', Object.keys(DISTANCIAS), 'Corta', v => { distancia = v })
const medidor = crearMedidor(renderer); interfaz.opcion('medidor', ['No', 'Sí'], 'No', v => medidor.ver(v === 'Sí'))
interfaz.opcion('tema', TEMAS, 'Normal', v => { temas.elegir(v); partida.tema(v); if (carrera) alumbrar(MAPAS.desierto) })
interfaz.volumen(70, v => partida.sonido.volumen(v))
interfaz.opcion('hora', HORAS, 'Día', v => { hora = horaMia = v; if (carrera) alumbrar(MAPAS.desierto) })
interfaz.opcion('peatones', Object.keys(DENSIDADES), 'Normal', peatones.densidad)
interfaz.opcion('trafico', Object.keys(TRAFICOS), 'Normal', trafico.densidad)

function alumbrar(mapa) {
  const m = conFoto(temas.aire(conHora(mapa, hora)), hora === 'Noche'); pintarMapa(m); entorno.pintarMapa(m, ciudad.conReflejo()); luces.pintarMapa(m); luzDeMapa(m, hora, luces.sol); renderer.toneMapping = m.ciudad ? AgXToneMapping : ACESFilmicToneMapping; renderer.toneMappingExposure = m.ciudad ? 1.2 : 1; niebla.pintarMapa(m, luces.sol); ciudad.faroles.encender(hora === 'Noche')
}
// op: en las salas { distancia, semilla, amigos, sitio }; en un circuito con nombre, sus datos y { circuito, solo, fantasma: { n, t, f } }
// La gráfica prepara los materiales con la pantalla de carga puesta: antes el juego se quedaba clavado unos segundos al salir
let preparando = false
async function preparar(nombre, mio) {
  const espera = ms => new Promise(r => setTimeout(r, ms)), t0 = performance.now(); preparando = true; interfaz.cargar(nombre, .3); await espera(40); if (mio !== turno) return
  renderer.compile(escena, vista.camara); while (mio === turno && performance.now() - t0 < 9000 && !renderer.info.programs.every(p => p.isReady())) await espera(40)
  if (mio !== turno) return
  preparando = false; interfaz.cargar(nombre, null); if (partidaOnline) amigos.cargado()
}
async function empezar(nombre, juega, op) {
  if (!op?.amigos) { if (partidaOnline) amigos.dejar(); partidaOnline = null; hora = horaMia; op = { distancia, facil, semilla: nuevaSemilla(), ...op } } else hora = partidaOnline.hora
  const m = juega && partidaOnline ? partidaOnline.modo : op.circuito ? 'Carreras' : elegido; modo = juega && m === 'Modo libre' ? 'libre' : 'carrera'
  const mapa = mapaDe(MAPAS[nombre], op.circuito), mio = ++turno; ultimo = nombre; repetir = op.circuito?.diario ? otroIntento : op.copa ? () => correrCopa(op.copa) : op.circuito ? () => correr(op.circuito, op.solo, op.solo && mejorDe(op)) : () => empezar(nombre, true)
  rehacer = op.circuito?.diario ? otroIntento : () => empezar(nombre, true, op); pausado = false
  interfaz.aviso(null); preparando = false; if (juega && !mapa.ciudad) ciudad.vaciar()
  if (mapa.ciudad) {
    interfaz.mostrar(true); interfaz.cargar(nombre, 0); entrando = true
    try { await ciudad.abrir() } catch (e) { console.error(e); if (mio === turno) { interfaz.cargar(nombre, null); empezar('desierto', false); interfaz.aviso('No se ha podido cargar Gràcia. Revisa la conexión y recarga la página.') } return }
    if (mio !== turno) return
    ciudad.circuito(op.circuito?.puntos ? circuitoDe(op.circuito) : null)
    carrera = nuevaCarreraCiudad(mapa, ciudad.plano, modo, op)
  } else carrera = nuevaCarrera(mapa, modo, juega ? op : {})
  carrera.batir = op.fantasma; carrera.circuito = op.circuito; carrera.copa = op.copa; cinta = op.solo ? grabadora() : null
  jugando = juega; pie = viaje = null; mapa2.cerrar()
  if (!juega) carrera.espera = 0
  if (partidaOnline) { carrera.esperando = carrera.modo !== 'libre'; }
  coches.forEach(c => { c.grupo.visible = false })
  const taller = MAPAS[nombre]
  if (!garaje.has(taller)) {
    const seis = mapa.vehiculos.map((tipo, i) => crearCoche(tipo, i, nombre, perfiles.cfg))
    garaje.set(taller, seis); escena.add(...seis.map(c => c.grupo)); seis.forEach(c => { c.grupo.visible = false })
  }
  coches = garaje.get(taller); coches.forEach((c, i) => { if (i) c.disfrazar(partidaOnline ? amigos.ficha(i).g ?? {} : carrera.solo ? perfiles.cfg : null) })
  if (mapa.ciudad) mundo.ocultar()
  else mundo.cambiar(mapa, carrera.suelo, carrera.modo === 'libre')
  ciudad.enCarrera(modo === 'carrera'); ciudad.ver(Boolean(mapa.ciudad), modo === 'carrera')
  alumbrar(mapa)
  peatones.cambiar(mapa.ciudad ? redReal(ciudad.plano.peatonal, modo === 'libre', ciudad.plano.mesas) : null) // en carrera, las calles peatonales son pista
  trafico.cambiar(mapa.ciudad && modo === 'libre' ? ciudad.plano.red : null)
  temas.cambiar(mapa.ciudad ? ciudad.plano : null, carrera)
  polvo.vaciar(); huellas.vaciar(0); manto.cambiar(mapa.capa); vista.reiniciar(carrera.coches[0]); interfaz.mostrar(juega); propio = carrera.coches[0]; mirada.modo(juega && 'coche'); pide.clear()
  if (juega && !mapa.ciudad) preparar(nombre, mio)
  partida.empezar(carrera, { libre: juega && carrera.modo === 'libre', gta, mapa: nombre, sim: peatones.sim, trafico, ciudad }); if (!juega) interfaz.progreso(partida.guardado)
}

// Circuitos con nombre y contrarreloj
const trazados = new Map(), porCalles = (...p) => (rutas ??= crearRutas(ciudad.plano.red))(...p)
const circuitoDe = c => { const k = JSON.stringify(c.puntos); if (!trazados.has(k)) trazados.set(k, crearCircuito(caminoCerrado(c.puntos, porCalles), ciudad.plano)); return trazados.get(k) }
const marcas = crearMarcas(almacen, () => document.getElementById('sala-nombre').value.trim() || 'Jugador')
const correr = (c, solo, fantasma) => empezar(c.mapa, true, { ...c, circuito: c, solo, fantasma })
// Al repetir se corre contra lo mejor de los dos: el rival de antes o la marca que acabo de hacer
const records = crearRecords(almacen)
const mejorDe = op => { if (!op.circuito.diario) return records.mejor(op.circuito); const m = marcas.mia(op.circuito.id); return m && (!op.fantasma || m.t < op.fantasma.t) ? { n: 'Tu mejor marca', t: m.t, f: m.f } : op.fantasma }
const metrosDe = c => c.mapa === 'gracia' ? (LARGOS[PROPUESTOS.find(p => p.n === c.n)?.id] ?? 1500) * (c.vueltas ?? 1) : c.metros
const reto = crearReto({ almacen, marcas, correr: (c, f) => correr(c, true, f), repinta: () => { if (interfaz.enMenu()) interfaz.pintar() }, metros: metrosDe })
const otroIntento = () => reto.intentos.quedan ? correr(carrera.circuito, true, mejorDe({ circuito: carrera.circuito, fantasma: carrera.batir })) : empezar('desierto', false)
const taller = crearTaller({ almacen, mapas: MAPAS, foto: interfaz.foto,
  async dibujar(fin) { await ciudad.abrir(); mapa2.editar(ciudad.plano, p => { const camino = caminoCerrado(p, porCalles); return camino && { camino, largo: largoDe(camino) } }, p => { const q = p && caminoCerrado(p, porCalles); if (!q) return fin(null); const n = Math.ceil(q.length / 80); fin({ puntos: p, dib: q.filter((_, i) => i % n === 0).map(([a, b]) => [Math.round(a), Math.round(b)]), largo: Math.round(largoDe(q)) }) }) },
  alGuardar(c, ya, pega) { interfaz.elegirMio(c.id); if (pega) hud.aviso(pega); if (ya) correr(c, false) },
})
interfaz.modos(reto, taller, (c, solo) => correr(c, solo, solo ? mejorDe({ circuito: c }) : null), records)
// Campeonatos: la carrera que toca de ese mapa
const correrCopa = m => { const c = copas.siguiente(m); empezar(m, true, { ...c, circuito: c, copa: m }) }
function podio() {
  carrera.apuntada = true; const l = orden(carrera), puesto = l.indexOf(carrera.coches[0]); if (partidaOnline) return
  if (!carrera.copa) { carrera.premio = PREMIO[puesto]; return partida.premio(PREMIO[puesto]) }
  const r = copas.apunta(carrera.copa, l.map(c => c.i ?? 0)); partida.premio(r.premio)
  carrera.resultado = { titulo: r.fin ? r.campeon ? '¡Campeón!' : `${r.tabla.findIndex(f => !f.i) + 1}.º del campeonato` : puesto ? `${puesto + 1}.º` : '¡Has ganado!', filas: r.tabla.map((f, i) => [i + 1 + '.º', nombreDe(f), f.p + (f.p === 1 ? ' punto' : ' puntos'), !f.i]),
    nota: `Premio: ${r.premio} €. ` + (r.coche ? `Te llevas el ${TIPOS[r.coche]} para todos los mapas: está en el garaje.` : r.fin ? 'Campeonato terminado.' : `Carrera ${r.n} de ${r.de}.`) }
}
{ const $ = id => document.getElementById(id), e = (t, x, c) => { const n = document.createElement(t); if (x) n.textContent = x; if (c) n.className = c; return n }
  $('cerrar-copas').onclick = () => { $('copas').hidden = true; $('abrir-copas').focus() }
  $('abrir-copas').onclick = () => {
    $('copas-lista').replaceChildren(...Object.keys(GANA).map(m => { const c = copas.copa(m), s = e('section'), b = e('button', c.n ? 'Seguir' : 'Empezar', 'boton naranja'), l = e('ol', null, 'tabla'); b.onclick = () => { $('copas').hidden = true; correrCopa(m) }
      l.append(...(c.n ? c.tabla : []).map((f, i) => { const q = e('li', null, f.i ? '' : 'yo'); q.append(e('b', i + 1 + '.º'), e('span', nombreDe(f)), e('em', String(f.p))); return q }))
      s.append(e('h3', MAPAS[m].titulo), e('p', (c.titulos ? `Ganado ${c.titulos === 1 ? 'una vez' : c.titulos + ' veces'}. ` : `Premio: ${TIPOS[GANA[m]]}${copas.mio(GANA[m]) ? ' (ya es tuyo)' : ''}. `) + `Toca la carrera ${c.n + 1} de ${c.de}: ${copas.siguiente(m).n}.`), l, b); return s }))
    $('copas').hidden = false; $('cerrar-copas').focus()
  }
  $('pausa-seguir').onclick = () => pausar(false); $('pausa-otra').onclick = () => rehacer(); $('pausa-salir').onclick = () => { pausar(false); empezar('desierto', false) }
}
// En una partida con amigos los demás siguen: se enseña el panel, pero el juego no se para
function pausar(si) { pausado = si; interfaz.pausa(si, !partidaOnline && (!carrera.circuito?.diario || reto.intentos.quedan > 0)); controles.vaciar(); if (si) partida.sonido.callar() }
document.addEventListener('visibilitychange', () => { if (document.hidden && jugando && !partidaOnline && !carrera.fin) pausar(true) })
function llegada() {
  const { circuito: c, coches: [yo] } = carrera, total = carrera.plano ? carrera.plano.circuito.largo * carrera.vueltas : carrera.meta - carrera.salida, esta = carrera; carrera.apuntada = true
  if (!c.diario) { carrera.resultado = records.apuntar(c, yo.fin, cinta.f); return }
  reto.resultado(c, yo.fin, cinta.f, marcas.mia(c.id), total).then(r => { esta.resultado = r })
}

// Devuelve el coche a la calle o pista más cercana, parado y mirando en su sentido
function recolocar(c) {
  let ang = rumbo(c.s), x = centro(c.s), s = c.s
  if (carrera.plano) { const { tramo: t } = (c.tunel ?? carrera.plano).calle(c.x, c.s); if (!t) return; const dx = t.bx - t.ax, dy = t.by - t.ay, u = Math.min(1, Math.max(0, ((c.x - t.ax) * dx + (c.s - t.ay) * dy) / (dx * dx + dy * dy || 1))); x = t.ax + dx * u; s = t.ay + dy * u; ang = Math.atan2(dx, dy); if (Math.cos(ang - c.ang) < 0) ang += Math.PI }
  Object.assign(c, { x, s, ang, dir: ang, v: 0, vy: 0, d: carrera.plano ? c.d : 0 }); c.y = carrera.plano ? (c.tunel ?? carrera.suelo).enMalla(x, s) : carrera.suelo.enMalla(0, s); vista.reiniciar(c)
}

// Mapa a pantalla completa: el juego queda en pausa mientras está abierto
const trazarRuta = d => { const f = pie ?? carrera.coches[0]; rutas ??= crearRutas(carrera.plano.red); return { ...d, ruta: rutas(f.x, f.s, d.x, d.y, Boolean(pie)), falta: 0 } }
const mapa2 = crearMapaGrande({
  alMarcar: d => { viaje = d && trazarRuta(d); return viaje?.ruta }, alCerrar: () => mapa2.cerrar(),
  alAparecer({ x, y }) { const c = carrera.coches[0]; pie = null; c.tunel = null; Object.assign(c, { x, s: y, v: 0 }); recolocar(c); carrera.lista = false; viaje = viaje && trazarRuta(viaje); mapa2.cerrar() },
})
const abrirMapa = () => { if (jugando && carrera?.plano && carrera.lista !== false) { controles.vaciar(); mapa2.abrir(carrera.plano, pie ?? carrera.coches[0], viaje, viaje?.ruta, carrera.modo === 'libre') } }

// Bajar o subir del coche. Solo al ir por libre: en carrera el coche no se deja
const terreno = c => [c.tunel ?? carrera.plano ?? carrera.campo, c.tunel ?? carrera.hundido ?? carrera.pisado ?? carrera.suelo]
function cambiarDePie(yo) {
  if (pie) return partida.usar()
  if (Math.abs(yo.v) < 2.5 && !yo.aire) { const p = bajarse(yo, ...terreno(yo)); if (p) { pie = p; pie.tunel = yo.tunel; yo.v = 0; vista.reiniciar(pie); partida.bajar(pie) } }
}
const sitioDe = (p, mio) => { if (mio) return { x: pie.x, y: pie.y, z: base - pie.s, ang: -pie.ang }; const s = SITIO; s.x = p.x; s.y = carrera.plano.enMalla(p.x, p.y); s.z = -p.y; s.ang = -p.ang; return s }, SITIO = {}
let base = 0, ultimo = 'desierto', rehacer = null, pausado = false, repetir = null, cinta = null
// Salas con amigos
const amigos = crearAmigos({
  cambio: e => { interfaz.salaPinta(e); if (e.error && partidaOnline) hud.aviso('Se ha cortado la conexión con la sala') },
  empieza(s, sitio, cuantos) {
    const q = limpiaEleccion(s), c = q?.circuito ?? (q?.modo === 'Carreras' && PROPUESTOS.find(p => p.id === q.pista)); if (!q) return
    partidaOnline = { modo: q.circuito ? 'Carreras' : q.modo, hora: q.hora }; sala.cerrar(); empezar(q.mapa, true, { distancia: q.distancia, semilla: q.semilla, ...c && { ...c, circuito: c }, amigos: cuantos, sitio })
  },
  salida() { if (carrera) carrera.esperando = false },
})
const lanzar = otra => { const q = amigos.estado().eleccion; if (q) amigos.lanzar(otra ? { ...q, semilla: nuevaSemilla() } : q) } // otra: repetir al llegar; si era al azar, sale un recorrido nuevo
const soy = () => amigos.soy(sala.nombre, perfiles.cfg), sala = interfaz.sala(amigos, almacen, lanzar), V = new Vector3()
function nombres() {
  interfaz.placas(partidaOnline || carrera.batir ? carrera.coches.flatMap((c, i) => { if (!i || c.ido || c.fantasma && !coches[i].grupo.visible || Math.hypot(c.x - carrera.coches[0].x, c.s - carrera.coches[0].s) > 260) return []; V.set(c.x, c.y + 2.3, base - c.s).project(vista.camara); return V.z < 1 && Math.abs(V.x) < 1 && Math.abs(V.y) < 1 ? [{ n: c.fantasma ? carrera.batir.n : amigos.ficha(i).n, x: (V.x * .5 + .5) * innerWidth, y: (-V.y * .5 + .5) * innerHeight }] : [] }) : [])
}

function tamano() { pos.tamano(innerWidth, innerHeight); vista.tamano(innerWidth, innerHeight) }
addEventListener('resize', tamano)

// Las cuentas del coche van a pasos cortos: igual de finas a 30 que a 144 imágenes por segundo. El turbo se pide una vez
function porPasos(dt, avanza, mando) {
  if (carrera.batir && carrera.coches[1]) moverFantasma(carrera.coches[1], carrera.batir.f, carrera.reloj)
  const n = Math.max(1, Math.ceil(dt * 100 - .05)); for (let i = 0; i < n; i++) { avanza(dt / n, mando); if (mando.turbo) mando = { ...mando, turbo: false } }
}
let antes = 0
function cuadro(ms) {
  const dt = Math.min(.05, (ms - antes) / 1000); antes = ms; medidor.empieza(ms)
  if (!carrera || preparando || interfaz.enMenu()) return // el menú tapa el juego: no se dibuja debajo
  if (mapa2.abierto) { if (controles.accion('mapa') || controles.accion('menu')) mapa2.cerrar(); return }
  if (jugando && (controles.accion('menu') || pide.delete('menu'))) pausar(!pausado)
  if (pausado && !partidaOnline) return
  const yo = carrera.coches[0], enCiudad = Boolean(carrera.plano), mando = jugando ? interfaz.mando(Boolean(pie)) : enGaraje ? { gas: -1, giro: 0 } : piloto(yo)
  if (!yo.modelo) yo.tipo = coches[0].tipo; if (carrera.solo) yo.tune = carrera.serie ??= resolver(inicial(), carrera.mapa.vehiculos[0], ultimo).tune; // el mismo coche para todos
  else if (!yo.modelo) yo.tune = temas.llueve && coches[0].tune ? { ...coches[0].tune, agarre: coches[0].tune.agarre * .82 } : coches[0].tune
  const toca = a => controles.accion(a) || pide.delete(a)
  if (jugando) {
    if (toca('mapa')) return abrirMapa()
    if (toca('recolocar') && !partida.guion) { if (pie) { pie = bajarse(yo, ...terreno(yo)) ?? pie; pie.tunel = yo.tunel; partida.bajar(pie) } else recolocar(yo) }
    if (toca('reiniciar') && carrera.solo && !carrera.circuito.diario) return repetir()
    if (toca('bajar') && carrera.modo === 'libre' && carrera.lista !== false && !partida.guion) cambiarDePie(yo)
    if (toca('mision')) partida.mision()
    if (toca('claxon')) partida.claxon()
    if (toca('radio')) partida.radio()
    const cambio = toca('arma'); if (cambio && pie) partida.arma(1)
    for (const g of ['saludar', 'bailar', 'animar']) if (toca(g)) partida.gesto(g)
    if (toca('apuntar') && hud.tactil) apuntaFijo = !apuntaFijo
  }
  const [mx, my, clic] = mirada.leer(controles.leer(), dt); if (jugando) vista.mirar(mx, my, dt)
  const quieto = partida.quieto(dt), apunta = Boolean(pie && jugando && (mirada.apunta || controles.sostiene('apuntar') || apuntaFijo) && partida.accion?.J.arma !== 'punos' && partida.accion?.J.arma !== 'bate')
  if (jugando && pie && (toca('atacar') || clic)) partida.atacar()
  mando.mano = jugando && !pie && controles.sostiene('mano'); mando.turbo = jugando && !pie && toca('turbo')
  if (partidaOnline) amigos.mover(carrera, dt)
  if (pie) {
    const a = quieto ? { giro: 0, gas: 0 } : mando.palanca ? { giro: mando.palanca[0], gas: mando.palanca[1] } : mando, volante = mando.nombre === 'Volante'
    pie.tunel = carrera.plano?.tunel?.de(pie.x, pie.s, pie.y, pie.tunel) ?? null; pie.armado = partida.accion?.J.arma !== 'punos'; pie.fijaCamara = volante
    andar(pie, a, controles.sostiene('correr') || mando.corre || mando.palanca && Math.hypot(...mando.palanca) > .93, [yo, ...partida.flota], ...terreno(pie), dt, volante ? undefined : vista.rumbo, apunta && !quieto); yo.v = 0
  }
  const foco = pie ?? yo, alCoche = pie || quieto ? { gas: 0, giro: 0 } : mando
  base = 0
  if (enCiudad) {
    const listo = ciudad.actualizar(foco.x, foco.s, vista.rumbo)
    if (!carrera.lista) { carrera.lista = listo === 1; if (entrando) interfaz.cargar('gracia', carrera.lista ? null : listo); else interfaz.aviso(carrera.lista ? null : `Cargando Gràcia… ${Math.round(listo * 100)} %`); if (carrera.lista) { entrando = false; if (partidaOnline) amigos.cargado() } }
    porPasos(dt, (h, m) => avanzarCiudad(carrera, m, h), alCoche)
    if (carrera.lista && carrera.modo === 'libre') {
      const extra = partida.flota.filter(c => c.modelo).map(c => ({ ...c, y: c.s, sola: true })), mio = c => ({ x: c.x, y: c.s, ang: c.ang, v: Math.abs(c.v), largo: c.largo ?? 4.4, ancho: c.ancho ?? 1.8 }), quietos = partida.flota.map(mio), patrullas = partida.accion?.patrullas ?? []
      if (!yo.tunel) yo.golpe = Math.max(yo.golpe ?? 0, trafico.chocar(yo, [...quietos, ...patrullas]))
      if (yo.modelo) { yo.mece ??= { p: 0, r: 0, vp: 0, vr: 0 }; yo.rueda += yo.v * dt; yo.freno = mando.gas < 0; extra.push({ ...yo, y: yo.s, alto: yo.tunel ? yo.y : undefined }) }
      trafico.mover({ x: foco.x, y: foco.s }, [...(yo.tunel ? [] : [mio(yo)]), ...quietos, ...patrullas], pie && !pie.tunel ? [...peatones.gente(), { x: pie.x, y: pie.s }] : peatones.gente(), carrera.plano, dt, [...extra, ...patrullas])
    }
    escena.fog.near = calidad.radio * .45; escena.fog.far = calidad.radio - 10
  } else { porPasos(dt, (h, m) => avanzar(carrera, m, h), alCoche); base = mundo.colocar(foco.s, foco.x); moverTerreno(base, ms / 1000) }
  if (jugando && carrera.circuito?.diario && !carrera.gastado && carrera.reloj > 0) { carrera.gastado = true; reto.gastar() } // el intento cuenta desde que se da la salida
  if (cinta && jugando) { cinta.mover(carrera); if (yo.fin && !carrera.apuntada) llegada() }
  else if (jugando && yo.fin && !carrera.apuntada) podio()
  carrera.coches.forEach((c, i) => {
    if (!i) c = propio // el del garaje, aunque lleves otro
    const lejos = c.s - foco.s
    coches[i].grupo.visible = enGaraje ? i === 0 : enCiudad ? Math.hypot(c.x - foco.x, lejos) < 400 : lejos > (pie ? -600 : -25) && lejos < 600
    if (c.fantasma && (Math.hypot(c.x - foco.x, lejos) < 6.5 || carrera.espera > 0 || carrera.batir.f.length < 6)) coches[i].grupo.visible = false // no se atraviesa: se aparta de la vista
    if (!coches[i].grupo.visible) return
    coches[i].colocar(c, base, dt, Math.hypot(c.x - foco.x, lejos), calidad.rocas, enCiudad ? (x, y) => (c.tunel ?? carrera.plano).enMalla(x, y) : (x, s) => carrera.pisado.enMalla(x - centro(s), s))
    polvo.soltar(c, carrera.mapa.colores, dt, c.i ? 1 : carrera.mapa.polvareda)
  })
  if (carrera.mapa.terreno.viento) polvo.viento(foco, carrera.suelo, centro, carrera.mapa.colores.polvo, dt)
  polvo.mover(base, dt); turbos.mover(carrera, foco, base, ms / 1000); senales.mover(carrera, foco, base)
  if (yo.recoge) { yo.recoge = false; partida.sonido.toca('recoge') } if (yo.enciende) { yo.enciende = false; partida.sonido.toca('turbo'); controles.vibrar(.6) }
  if (jugando) { interfaz.final(carrera, c => partidaOnline ? (c.i ? amigos.ficha(c.i).n : sala.nombre + ' (tú)') : nombreDe(c), !partidaOnline || amigos.estado().anfitrion, () => partidaOnline ? lanzar(true) : repetir()); nombres() }
  peatones.mover({ x: foco.x, y: foco.s, v: Math.abs(foco.v) }, carrera.coches.map(c => ({ x: c.x, y: c.s, ang: c.v < 0 ? c.dir + Math.PI : c.dir, v: Math.abs(c.v) })).concat(trafico.coches(), partida.accion?.patrullas ?? []), dt, (p, sitio) => {
    sitio.x = p.x; sitio.y = carrera.plano.enMalla(p.x, p.y); sitio.z = -p.y; sitio.ang = -p.ang
  }, pie && { ...pie, y: pie.s, colocado: { x: pie.x, y: pie.y, z: base - pie.s, ang: -pie.ang } })
  huellas.marcar(coches, carrera, base); manto.mover(foco, coches, carrera, pie, base, dt)
  if (enGaraje) { yo.v = 0; polvo.vaciar(); vista.orbitar(yo, base, dt) } else vista.seguir(foco, foco.tunel ?? carrera.suelo, base, dt, apunta)
  const rutaMision = partida.mover({ yo, base, dt, mando, apunta, jugando, gente: peatones.gente(), hueso: peatones.hueso, sitioDe, camara: vista.camara, llevar(p) { const c = carrera.coches[0]; if (pie) { Object.assign(pie, { x: p[0], s: p[1], v: 0, tunel: null }); pie.y = carrera.plano.enMalla(...p) } else { c.tunel = null; Object.assign(c, { x: p[0], s: p[1], v: 0, dano: 0, averia: false }); recolocar(c) } carrera.lista = false } }, dt)
  if (pie && partida.pie !== pie) pie = null
  mirada.modo(!jugando ? false : pie ? 'pie' : 'coche'); if (!pie) apuntaFijo = false
  if (yo.golpe) { controles.vibrar(Math.min(1, yo.golpe / 18)); yo.golpe = 0 }
  const t = ms / 1000; vegetal.mover(t); luces.cielo.mover(t); niebla.mover(foco.y, base, t, luces.hacia, luces.sol); if (!enCiudad) agua.mover(t, base, carrera.coches)
  lumbre.intensity = coches[0].llama * 4; lumbre.position.set(yo.x - Math.sin(yo.ang) * 2.8, yo.y + .4, base - yo.s + Math.cos(yo.ang) * 2.8)
  luces.seguir(foco.x, foco.y, base - foco.s, Math.sin(foco.dir), Math.cos(foco.dir))
  ciudad.faroles.mover(yo, foco, base, enCiudad ? trafico.coches() : [], carrera.plano, carrera.coches)
  clima.mover(carrera.mapa, vista.camara, base, ms / 1000)
  if (viaje?.ruta && enCiudad) { const a = avance(viaje.ruta, foco.x, foco.s); viaje.falta = a.falta; if (a.lejos > 45 && !foco.tunel) viaje = trazarRuta(viaje); else if (a.falta < 14) { viaje = null; interfaz.aviso('Has llegado'); setTimeout(() => { if (carrera.lista !== false) interfaz.aviso(null) }, 2500) } }
  if (jugando) interfaz.marcador(carrera, foco, viaje ?? (rutaMision ? { ruta: rutaMision, falta: avance(rutaMision, foco.x, foco.s).falta } : null), { marcas: partida.marcas(), punto: partida.objetivo(), policia: partida.accion?.J.estrellas ? [...partida.accion.patrullas, ...peatones.gente().filter(p => p.poli && !p.ko)] : [] })
  temas.mover(vista.camara, foco, dt, ms / 1000, { base, gente: peatones.gente(), sitioDe, toca: partida.sonido.toca, noche: hora === 'Noche' })
  const lamina = enCiudad ? null : mundo.agua(foco.s, base); espejo.pintar(lamina?.y ?? null, lamina?.laminas ?? [])
  medidor.dibuja(); pos.dibujar(); medidor.acaba()
}

tamano()
empezar('desierto', false)
// Un error en un cuadro no puede parar el juego: three deja de pedir cuadros si el bucle lanza una excepción
let fallos = 0
renderer.setAnimationLoop(ms => { try { cuadro(ms); fallos = 0 } catch (e) { if (!fallos++) console.error('Fallo en un cuadro', e); if (fallos === 40) avisar('Error: ' + e.message + '.') } })
