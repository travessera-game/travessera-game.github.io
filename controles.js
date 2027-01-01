// Entrada única: volante, mando y teclado dan siempre { giro: -1..1, gas: -1..1 }. El cambio es automático.
// Los ejes no se dan por sabidos: el asistente mira cuál se mueve en cada paso y guarda su recorrido real.
const limitar = (n, a, b) => Math.min(b, Math.max(a, n)), CLAVE = 'carrera-controles'
export const TECLAS = { acelerar: ['ArrowUp', 'KeyW'], frenar: ['ArrowDown', 'KeyS'], izquierda: ['ArrowLeft', 'KeyA'], derecha: ['ArrowRight', 'KeyD'], recolocar: ['KeyR'], reiniciar: ['Backspace'], bajar: ['KeyE'], mapa: ['KeyM'], atacar: ['KeyF'], apuntar: ['KeyC'], arma: ['KeyQ'], mision: ['KeyG'], mano: ['Space'], turbo: ['ShiftLeft', 'KeyN'], claxon: ['KeyH'], radio: ['KeyT'], saludar: ['Digit1'], bailar: ['Digit2'], animar: ['Digit3'], correr: ['ShiftLeft', 'ShiftRight'], menu: ['Escape'] }
export const deSerie = () => ({ muerta: 1, sensibilidad: 100, linealidad: 100, invertir: false, vibrar: true, teclas: structuredClone(TECLAS), aparatos: {} })
const BOTON = { bajar: 2, atacar: 5, apuntar: 4, arma: 15, mision: 1, claxon: 10, mano: 0, reiniciar: 8, turbo: 5, correr: 0, bailar: 12, saludar: 13, radio: 14 } // X o cuadrado en un mando
// G29: turbo en el círculo (2), la leva izquierda (5) o el centro de la rueda roja (23); bajar del coche pasa a L2 (7)
const BOTON_VOLANTE = { turbo: [2, 5, 23], bajar: 7 }
const ES_VOLANTE = /wheel|c24f|c260|c262|c266|c267|c29b|driving force/i

// Lo que se supone de un aparato sin calibrar. G29: 0 volante, 2 gas, 5 freno, medido en el PC de Francesc
export function mapaInicial(g) {
  if (ES_VOLANTE.test(g.id)) return { tipo: 'Volante', giro: { eje: 0, izq: -.42, der: .42, centro: 0 }, gas: { eje: 2, suelto: 1, fondo: -1 }, freno: { eje: 5, suelto: 1, fondo: -1 }, recolocar: 3, menu: 9, supuesto: true }
  if (g.mapping === 'standard') return { tipo: 'Mando', giro: { eje: 0, izq: -1, der: 1, centro: 0 }, gas: { boton: 7 }, freno: { boton: 6 }, recolocar: 3, menu: 9, supuesto: true }
  return null
}
export const curva = (x, { muerta, sensibilidad, linealidad, invertir }, extra = 0) => {
  const m = muerta / 100 + extra, a = Math.abs(x); if (a <= m) return 0
  const v = ((a - m) / (1 - m)) ** (linealidad / 100) * sensibilidad / 100; return limitar(v, 0, 1) * Math.sign(x) * (invertir ? -1 : 1)
}
// Un pedal que nunca se ha tocado marca 0 en algunos navegadores: no vale hasta que se mueve
export function leerPedal(g, p, vistos) {
  if (!p) return 0
  if (p.boton !== undefined) return g.buttons[p.boton]?.value ?? 0
  const v = g.axes[p.eje]; if (v === undefined) return 0
  const k = g.index + ':' + p.eje; if (v !== 0) vistos.add(k)
  return vistos.has(k) || p.suelto === 0 ? limitar(((v - p.suelto) / (p.fondo - p.suelto) - .03) / .94, 0, 1) : 0
}
export function leerGiro(g, q) { const v = (g.axes[q.eje] ?? q.centro) - q.centro; return limitar(v / ((v * (q.der - q.centro) >= 0 ? q.der : q.izq) - q.centro) * (v * (q.der - q.centro) >= 0 ? 1 : -1), -1, 1) }

// Asistente: en cada paso gana el eje o botón que más se aparta de cómo estaba en reposo
export const PASOS = [['reposo', 'Suelta el volante y los pedales y pulsa «Siguiente».'], ['izq', 'Gira a la izquierda hasta donde quieras que sea el tope, mantenlo y pulsa «Siguiente».'], ['der', 'Ahora a la derecha, mantenlo y pulsa «Siguiente».'], ['gas', 'Pisa el acelerador a fondo, mantenlo y pulsa «Siguiente».'], ['freno', 'Suelta el acelerador, pisa el freno a fondo y pulsa «Siguiente».']]
export const foto = mandos => mandos.map(g => ({ id: g.id, index: g.index, axes: [...g.axes], buttons: g.buttons.map(b => b.value) }))
export function deducir(fotos) {
  const { reposo, izq, der, gas, freno } = fotos; let mejor = null
  for (const a of izq) { const b = der.find(x => x.index === a.index); a.axes.forEach((v, eje) => { const d = b ? Math.abs(b.axes[eje] - v) : 0; if (!mejor || d > mejor.d) mejor = { d, index: a.index, id: a.id, eje, izq: v, der: b?.axes[eje] } }) }
  if (!mejor || mejor.d < .15) return { error: 'No he visto moverse el volante. Repite girándolo más.' }
  const r = reposo.find(x => x.index === mejor.index), centro = r.axes[mejor.eje], pedal = f => {
    let m = null; const p = f.find(x => x.index === mejor.index), q = r
    p.axes.forEach((v, eje) => { if (eje === mejor.eje) return; const d = Math.abs(v - q.axes[eje]); if (!m || d > m.d) m = { d, eje, suelto: q.axes[eje], fondo: v } })
    p.buttons.forEach((v, boton) => { const d = v - q.buttons[boton]; if (d > (m?.d ?? 0)) m = { d, boton } })
    if (!m || m.d < .3) return null
    // Sin tocar aún, el pedal marcaba 0 aunque suelto sea el extremo contrario
    if (m.eje !== undefined && m.suelto === 0 && Math.abs(m.fondo) > .9) m.suelto = -Math.sign(m.fondo)
    delete m.d; return m
  }
  const g = pedal(gas); if (g?.eje !== undefined) r.axes[g.eje] = g.suelto // ya se sabe dónde descansa: que no se confunda con el freno
  const b = pedal(freno)
  if (!g || !b) return { error: `No he visto moverse el ${g ? 'freno' : 'acelerador'}. Repite pisándolo a fondo.` }
  if (g.eje !== undefined && g.eje === b.eje && Math.sign(g.fondo - g.suelto) === Math.sign(b.fondo - b.suelto)) return { error: 'He visto el mismo pedal las dos veces. Repite, por favor.' }
  return { id: mejor.id, mapa: { tipo: ES_VOLANTE.test(mejor.id) ? 'Volante' : 'Mando', giro: { eje: mejor.eje, izq: mejor.izq, der: mejor.der, centro }, gas: g, freno: b, recolocar: 3, menu: 9 } }
}

export function crearControles(almacen, leer = () => navigator.getGamepads?.() ?? []) {
  let cfg = deSerie(), bloqueado = false
  try { const g = JSON.parse(almacen.getItem(CLAVE)); if (g) cfg = { ...cfg, ...g, teclas: { ...cfg.teclas, ...g.teclas }, aparatos: g.aparatos ?? {} } } catch {}
  const guardar = () => { try { almacen.setItem(CLAVE, JSON.stringify(cfg)) } catch {} }, teclas = new Set(), vistos = new Set(), antes = {}
  const mandos = () => { try { bloqueado = false; return [...leer()].filter(Boolean) } catch { bloqueado = true; return [] } }
  // Manda el calibrado; si no, el volante; si no, un mando normal. El resto de aparatos (palancas de vuelo...) se ignora
  function elegido() { const l = mandos().map(g => ({ g, m: cfg.aparatos[g.id] ?? mapaInicial(g) })).filter(x => x.m); return l.find(x => cfg.aparatos[x.g.id]) ?? l.find(x => x.m.tipo === 'Volante') ?? l[0] ?? null }
  const boton = a => { const e = elegido(); return Boolean(e) && [e.m[a] ?? (e.m.tipo === 'Volante' ? BOTON_VOLANTE[a] : null) ?? BOTON[a]].flat().some(i => e.g.buttons[i]?.pressed) }
  const pulsada = a => cfg.teclas[a].some(k => teclas.has(k))
  return {
    get cfg() { return cfg }, mandos,
    poner(k, v) { cfg[k] = v; guardar() }, asignar(id, mapa) { cfg.aparatos[id] = mapa; guardar() }, tecla(a, k) { for (const l of Object.values(cfg.teclas)) { const i = l.indexOf(k); if (i >= 0 && l.length > 1) l.splice(i, 1) } cfg.teclas[a] = [k]; guardar() },
    restaurar() { cfg = deSerie(); guardar() },
    baja(k) { teclas.add(k) }, sube(k) { teclas.delete(k) }, vaciar() { teclas.clear() }, esMia: k => Object.values(cfg.teclas).some(l => l.includes(k)),
    leer() {
      const gt = pulsada('derecha') - pulsada('izquierda'), at = pulsada('frenar') ? -1 : +pulsada('acelerar')
      if (gt || at) return { nombre: 'Teclado', giro: gt, gas: at }
      const e = elegido(); if (!e) return null
      const { g, m } = e, crudo = leerGiro(g, m.giro), freno = leerPedal(g, m.freno, vistos), gas = leerPedal(g, m.gas, vistos)
      return { nombre: m.tipo, id: g.id, supuesto: m.supuesto, crudo, giro: curva(crudo, cfg, m.tipo === 'Mando' ? .1 : 0), gas: freno > .02 ? -freno : gas, pedales: [gas, freno], fino: true, g, palanca: m.tipo === 'Mando' ? [Math.abs(g.axes[0]) > .15 ? g.axes[0] : 0, Math.abs(g.axes[1]) > .15 ? -g.axes[1] : 0] : null }
    },
    sostiene: a => pulsada(a) || boton(a),
    // Acciones de un toque: devuelve true solo al pulsar
    accion(a) { const v = pulsada(a) || boton(a), r = v && !antes[a]; antes[a] = v; return r },
    // Vibración real, solo si el aparato la tiene. El G29 no la ofrece en el navegador
    vibrar(f) { const e = elegido(), v = e?.g.vibrationActuator; if (!cfg.vibrar || !v?.playEffect) return false; v.playEffect('dual-rumble', { duration: 140, strongMagnitude: limitar(f, 0, 1), weakMagnitude: limitar(f * .6, 0, 1) }).catch(() => {}); return true },
    estado() {
      const r = this.leer(); if (bloqueado) return 'Este visor no deja usar el volante. Funciona abriendo el juego fuera de Claude.'
      if (r && r.nombre !== 'Teclado') return `${r.nombre} conectado${r.supuesto ? ', sin calibrar' : ' y calibrado'}.`
      const l = mandos(); return l.length ? `Veo «${l[0].id}», pero no sé qué es. Calíbralo en Controles.` : 'Volante o mando: pulsa uno de sus botones para que aparezca.'
    },
  }
}
