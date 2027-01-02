// Lo que se puede elegir de cada coche y los perfiles guardados. Sin dibujo: lo prueban prueba_garaje.mjs y lo usan vehiculos.js e interfaz.js
export const TIPOS = { buggy: 'Buggy', jeep: 'Jeep', suv: '4x4', todoterreno: 'Todoterreno', urbano: 'Urbano', taxi: 'Taxi', furgoneta: 'Furgoneta' }
// [rugosidad, metal]. «Usada» es la chapa de siempre, entre 0,5 y 0,6
export const ACABADOS = { Usada: [.55, 0], Mate: [.85, 0], Satinado: [.38, .1], Brillante: [.14, 0], Metalizado: [.3, .7] }
const AUTO = 'Según el mapa', si = ['Sin', 'Con'], color = v => ({ color: v })
// Cada opción: etiqueta y valores, o un color por defecto. La primera es la que sale de serie
export const OPCIONES = {
  tipo: ['Coche', [AUTO, ...Object.values(TIPOS)]], c1: ['Color principal', color('#19a9a0')], c2: ['Color secundario', color('#f2efe6')], acabado: ['Pintura', Object.keys(ACABADOS)],
  llanta: ['Llantas', [AUTO, 'Cinco radios', 'Multirradio', 'Acero']], neumatico: ['Neumáticos', [AUTO, 'Asfalto', 'Tacos', 'Nieve con clavos']],
  vinilo: ['Vinilo', ['Ninguno', 'Franjas', 'Banda lateral', 'Cuadros', 'Rayo']], c3: ['Color del vinilo', color('#1b1d22')], pegatina: ['Pegatina', ['Ninguna', 'Número', 'Estrella']], numero: ['Número', { numero: 7 }],
  defensa: ['Defensa delantera', [AUTO, ...si]], barras: ['Barras y estribos', [AUTO, ...si]], faros: ['Faros extra', [AUTO, ...si]], carga: ['Baca con equipaje', [AUTO, ...si]], escape: ['Escape o tubo de vadeo', [AUTO, ...si]], trasera: ['Alerón o rueda de repuesto', [AUTO, ...si]],
  estilo: ['Conducción', ['Arcade', 'Realista', 'Simulación']], altura: ['Altura', ['Normal', 'Baja', 'Alta']], muelles: ['Suspensión', ['Normal', 'Blanda', 'Dura']], cambio: ['Cambio automático', ['Equilibrado', 'Corto', 'Largo']],
  bandera: ['Bandera', ['Sin bandera', 'Lisa', 'Dos colores', 'A cuadros']], c4: ['Color de la bandera', color('#d8232a')],
}
export const ACCESORIOS = ['defensa', 'barras', 'faros', 'carga', 'escape', 'trasera']
const esColor = v => /^#[0-9a-f]{6}$/i.test(v)
export const inicial = () => Object.fromEntries(Object.entries(OPCIONES).map(([k, [, v]]) => [k, Array.isArray(v) ? v[0] : v.color ?? v.numero]))
// Deja solo valores válidos: un perfil viejo o estropeado nunca rompe el juego
export function sanear(cfg) {
  const r = inicial()
  for (const [k, [, v]] of Object.entries(OPCIONES)) {
    const x = cfg?.[k]
    if (Array.isArray(v) ? v.includes(x) : v.color ? esColor(x) : Number.isInteger(+x) && +x >= 0 && +x <= 99 && x !== '' && x !== null) r[k] = v.numero !== undefined ? +x : x
  }
  return r
}
// «#abc», «abcdef» o «25, 169, 160» → #rrggbb, o null
export function leerColor(t) {
  t = t.trim().toLowerCase(); const rgb = /^(?:rgb\()?\s*(\d{1,3})[\s,]+(\d{1,3})[\s,]+(\d{1,3})\s*\)?$/.exec(t), h = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/.exec(t)
  if (rgb) return rgb.slice(1).every(n => +n < 256) ? '#' + rgb.slice(1).map(n => (+n).toString(16).padStart(2, '0')).join('') : null
  return h ? '#' + (h[1].length === 3 ? [...h[1]].map(c => c + c).join('') : h[1]) : null
}
const CLAVE = 'carrera-garaje'
export function crearPerfiles(almacen) {
  let d = { activo: 'Mi coche', perfiles: { 'Mi coche': inicial() } }
  try { const g = JSON.parse(almacen.getItem(CLAVE)); if (g?.perfiles?.[g.activo]) d = { activo: g.activo, perfiles: Object.fromEntries(Object.entries(g.perfiles).map(([n, c]) => [n, sanear(c)])) } } catch {}
  const guardar = () => { try { almacen.setItem(CLAVE, JSON.stringify(d)); return true } catch { return false } }
  return {
    get activo() { return d.activo }, get nombres() { return Object.keys(d.perfiles) }, get cfg() { return d.perfiles[d.activo] }, de: n => d.perfiles[n],
    poner(k, v) { d.perfiles[d.activo] = sanear({ ...d.perfiles[d.activo], [k]: v }); return guardar() },
    usar(n) { if (d.perfiles[n]) { d.activo = n; guardar() } },
    copiar(n) { n = n.trim().slice(0, 24); if (!n || d.perfiles[n]) return false; d.perfiles[n] = { ...d.perfiles[d.activo] }; d.activo = n; guardar(); return true },
    borrar() { if (Object.keys(d.perfiles).length < 2) return false; delete d.perfiles[d.activo]; d.activo = Object.keys(d.perfiles)[0]; guardar(); return true },
  }
}
// Cómo es cada coche en carrera: corre, acelera, agarra, cuánto le frena salirse y lo que pesa en un choque. Lo que se gana por un lado se pierde por otro
const FICHA = {
  buggy: { punta: .98, acelera: 1.1, agarre: 1, blando: .75, peso: .75 }, jeep: { punta: .97, acelera: 1.02, agarre: 1.04, blando: .65, peso: 1.1 }, suv: { punta: 1.03, acelera: .95, agarre: 1.05, blando: .9, peso: 1.3 }, todoterreno: { punta: 1, acelera: .99, agarre: 1.04, blando: .9, peso: 1.35 },
  urbano: { punta: 1.05, acelera: 1, agarre: .95, blando: 1.4, peso: .9 }, taxi: { punta: 1.04, acelera: 1.04, agarre: .97, blando: 1.35, peso: .95 }, furgoneta: { punta: .94, acelera: .92, agarre: .92, blando: 1.2, peso: 1.6 },
}
export const fichaDe = tipo => FICHA[tipo] ?? FICHA.jeep
// Ajustes mecánicos: multiplican lo que hace fisicas.js. Lo que se gana por un lado se pierde por otro
export const NEUTRO = { agarre: 1, acelera: 1, punta: 1, blando: 1, muelle: 1, alto: 0, vuelco: 1, deriva: 1, peso: 1 }
const GOMA = { // agarre de cada neumático según lo que pisa
  Asfalto: { gracia: 1.12, desierto: .78, jungla: .68, nieve: .6 }, Tacos: { gracia: .86, desierto: 1.12, jungla: 1.18, nieve: .95 }, 'Nieve con clavos': { gracia: .8, desierto: .95, jungla: 1, nieve: 1.45 },
}
export function tuning(c, mapa) {
  const f = fichaDe(c.tipo), t = { ...NEUTRO, ...f }; t.agarre *= GOMA[c.neumatico][mapa] ?? 1
  if (c.neumatico === 'Asfalto') t.punta *= 1.03; else t.punta *= .98
  if (c.altura === 'Baja') { t.alto = -.05; t.agarre *= 1.06; t.vuelco = .7; t.blando *= 1.35 } if (c.altura === 'Alta') { t.alto = .07; t.agarre *= .95; t.vuelco = 1.35; t.blando *= .7 }
  if (c.muelles === 'Blanda') { t.muelle = .6; t.vuelco *= 1.35; t.blando *= .88 } if (c.muelles === 'Dura') { t.muelle = 1.7; t.vuelco *= .65; t.blando *= 1.12 }
  if (c.cambio === 'Corto') { t.acelera *= 1.18; t.punta *= .9 } if (c.cambio === 'Largo') { t.acelera *= .88; t.punta *= 1.08 }
  if (c.estilo === 'Realista') { t.agarre *= .84; t.acelera *= .82; t.deriva = 1.3 } if (c.estilo === 'Simulación') { t.agarre *= .68; t.acelera *= .66; t.punta *= .95; t.deriva = 1.7 }
  t.acelera *= 1 - c.puestos.length * .012 // cada accesorio pesa
  return t
}
// De serie en cada mapa: ruedas y accesorios que pide el terreno
const SERIE = { desierto: ['Tacos', 'defensa', 'faros'], jungla: ['Tacos', 'defensa', 'escape', 'carga', 'barras'], nieve: ['Nieve con clavos', 'faros', 'carga', 'defensa', 'trasera', 'barras'], gracia: ['Asfalto'] }
export function resolver(cfg, tipo, mapa) {
  const s = SERIE[mapa] ?? SERIE.gracia, elegido = Object.keys(TIPOS).find(k => TIPOS[k] === cfg.tipo), t = elegido ?? tipo, r = { ...cfg, tipo: t }
  if (r.neumatico === AUTO) r.neumatico = s[0]
  if (t === 'todoterreno' && r.c1 === OPCIONES.c1[1].color && r.c2 === OPCIONES.c2[1].color) { r.c1 = '#8c1517'; r.c2 = '#d9dad6' } // de serie sale rojo; si has elegido color, manda el tuyo
  if (r.llanta === AUTO) r.llanta = t === 'furgoneta' || t === 'jeep' || t === 'todoterreno' ? 'Acero' : t === 'buggy' || t === 'suv' ? 'Multirradio' : 'Cinco radios'
  r.puestos = ACCESORIOS.filter(a => cfg[a] === 'Con' || (cfg[a] === AUTO && s.includes(a)))
  r.tune = tuning(r, mapa)
  return r
}
