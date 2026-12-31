// Carteles de los comercios. El nombre y el tipo de negocio son reales (censo de locales del Ayuntamiento); el diseño es nuestro, a medida de
// cada oficio y sin copiar logotipos. Un lienzo por sector: una celda por cartel y banderolas pequeñas para los que sobresalen de la fachada.
import { BufferAttribute, BufferGeometry, CanvasTexture, Mesh, MeshStandardMaterial, SRGBColorSpace } from 'three'
import { NOCHE } from './hora.js'
const W = 448, H = 98, COL = 4
// Por oficio: parejas [fondo, texto, detalle]
const PALETAS = [
  [['#ece7db', '#26221c', '#b5542f'], ['#23344f', '#f4f1ea', '#e0b04a'], ['#d9d6cf', '#7a1f1c', '#7a1f1c'], ['#2c4034', '#efe9d8', '#c9a24a'], ['#5b4330', '#f3e8d2', '#d98d3a']],
  [['#1b1512', '#f0c667', '#c4402b'], ['#7c1f1a', '#fbe9c8', '#f0c667'], ['#1f3b34', '#f4ead0', '#e0a03a'], ['#f3ead7', '#8e2a1c', '#2f5d4a'], ['#2a1a12', '#ffffff', '#e06a2c'], ['#d99a2b', '#23140a', '#23140a']],
  [['#f5f3ef', '#1a1a1a', '#1a1a1a'], ['#16171a', '#f3efe8', '#c7a36a'], ['#e7cfc6', '#4a2a2c', '#a0525a'], ['#c9d3cf', '#22393b', '#22393b'], ['#efe9df', '#6b4a3a', '#b88a5a']],
  [['#1e6b3a', '#ffffff', '#f2c230'], ['#c8281e', '#ffffff', '#f6d23c'], ['#f4f1e6', '#1e6b3a', '#d8472b'], ['#173f7a', '#ffffff', '#f2c230'], ['#f2c230', '#1d1a12', '#c8281e']],
  [['#f4f7f3', '#137a3a', '#137a3a'], ['#137a3a', '#ffffff', '#ffffff'], ['#e6efe9', '#0f5d57', '#0f5d57']],
  [['#17171a', '#f1e9e4', '#c78f7c'], ['#f3e3df', '#5b2f3a', '#b5647a'], ['#f6f4f2', '#1d1d1f', '#8b6fae'], ['#3b2f4a', '#f3ecf7', '#d9b36a'], ['#dfe7e6', '#24454a', '#3f8a8c']],
  [['#f4f4f2', '#1c4f7a', '#1c4f7a'], ['#1c4f7a', '#ffffff', '#8fc3e6'], ['#e9ebec', '#33383c', '#d2542e'], ['#24555a', '#f3f6f4', '#e6b64a'], ['#ffffff', '#2f2f33', '#4a8a4f']],
  [['#5a3318', '#f7e3bd', '#e0a24a'], ['#f3e1bf', '#5a3318', '#b8682a'], ['#c98a3c', '#2b1607', '#2b1607'], ['#2b1a12', '#f2d7a4', '#d98d3a']],
  [['#1f3f66', '#f6efdc', '#e2a93b'], ['#b93a26', '#fdf3df', '#fdf3df'], ['#f3ecdb', '#203a5c', '#c4482c'], ['#2f5a41', '#f5ecd6', '#e2a93b'], ['#e2a93b', '#2a1c0c', '#2a1c0c']],
  [['#2b2e31', '#f0a92b', '#f0a92b'], ['#e0a51f', '#1b1b1b', '#1b1b1b'], ['#1d4a7c', '#ffffff', '#e8c23a'], ['#d5d6d4', '#a32a1c', '#a32a1c']],
  [['#101113', '#d9bd84', '#d9bd84'], ['#0f3040', '#e9dcc0', '#d9bd84'], ['#f2eee6', '#3a2c20', '#a98147'], ['#4a1524', '#f0dcc0', '#d9bd84']],
  [['#f4f4f1', '#c22a1c', '#c22a1c'], ['#f2c230', '#1b1b1b', '#1b1b1b'], ['#ffffff', '#1c4f7a', '#1c4f7a']],
]
const F = { recta: '700 {}px "Helvetica Neue",Arial,sans-serif', fina: '400 {}px "Helvetica Neue",Arial,sans-serif', serif: '700 {}px Georgia,"Times New Roman",serif', cursiva: 'italic 700 {}px Georgia,serif', trebuchet: '700 {}px "Trebuchet MS",Verdana,sans-serif', ancha: '900 {}px "Arial Black","Helvetica Neue",Arial,sans-serif', maquina: '700 {}px "Courier New",monospace', palatino: '700 {}px Palatino,"Book Antiqua",Georgia,serif' }
const LETRAS = [['recta', 'serif', 'trebuchet', 'palatino'], ['serif', 'cursiva', 'ancha', 'palatino', 'trebuchet'], ['fina', 'serif', 'recta', 'cursiva'], ['ancha', 'recta', 'trebuchet'], ['recta', 'trebuchet'], ['fina', 'cursiva', 'palatino', 'recta'], ['recta', 'fina', 'trebuchet'], ['cursiva', 'palatino', 'serif'], ['serif', 'maquina', 'ancha', 'trebuchet'], ['ancha', 'recta', 'maquina'], ['palatino', 'serif', 'fina'], ['ancha']]

// Dibujos sencillos de cada oficio, centrados en 0,0 y de radio 1
const linea = (g, p, cerrar) => { g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); if (cerrar) g.closePath() }
const DIBUJOS = {
  1: g => { linea(g, [[-.35, -.8], [-.35, .8]]); g.stroke(); for (const x of [-.55, -.35, -.15]) { linea(g, [[x, -.8], [x, -.3]]); g.stroke() } linea(g, [[-.55, -.3], [-.15, -.3]]); g.stroke(); g.beginPath(); g.ellipse(.4, -.45, .2, .38, 0, 0, 7); g.fill(); linea(g, [[.4, -.1], [.4, .8]]); g.stroke() },
  2: g => { g.beginPath(); g.arc(0, -.55, .18, Math.PI, 2.2); g.stroke(); linea(g, [[0, -.3], [.85, .4], [-.85, .4]], true); g.stroke() },
  3: g => { g.beginPath(); g.arc(-.25, .15, .5, 0, 7); g.arc(.25, .15, .5, 0, 7); g.fill(); linea(g, [[0, -.25], [.12, -.8]]); g.stroke(); g.beginPath(); g.ellipse(.36, -.6, .26, .12, -.5, 0, 7); g.fill() },
  4: g => { g.fillRect(-.25, -.8, .5, 1.6); g.fillRect(-.8, -.25, 1.6, .5) },
  5: g => { for (const s of [-1, 1]) { g.beginPath(); g.arc(s * .4, .55, .22, 0, 7); g.stroke(); linea(g, [[s * .27, .36], [-s * .4, -.8]]); g.stroke() } },
  7: g => { g.beginPath(); g.ellipse(0, .1, .85, .42, -.25, 0, 7); g.fill(); g.save(); g.globalCompositeOperation = 'destination-out'; for (const x of [-.4, 0, .4]) { linea(g, [[x - .12, -.22 - x * .25], [x + .14, .3 - x * .25]]); g.stroke() } g.restore() },
  8: g => { linea(g, [[0, -.4], [-.85, -.6], [-.85, .5], [0, .7], [.85, .5], [.85, -.6]], true); g.stroke(); linea(g, [[0, -.4], [0, .7]]); g.stroke() },
  9: g => { g.save(); g.rotate(.78); g.fillRect(-.13, -.3, .26, 1.15); g.beginPath(); g.arc(0, -.5, .38, -1.05, 4.2); g.lineTo(0, -.42); g.fill(); g.restore() },
  10: g => { linea(g, [[-.8, -.2], [-.45, -.65], [.45, -.65], [.8, -.2], [0, .75]], true); g.stroke(); linea(g, [[-.8, -.2], [.8, -.2]]); g.stroke(); linea(g, [[-.3, -.2], [0, .75], [.3, -.2]]); g.stroke() },
}
function dibujo(g, o, letra, x, y, r, tinta) {
  g.save(); g.translate(x, y); g.fillStyle = g.strokeStyle = tinta
  if (DIBUJOS[o]) { g.scale(r, r); g.lineWidth = .13; g.lineCap = g.lineJoin = 'round'; DIBUJOS[o](g) } else { g.font = F.serif.replace('{}', r * 1.7); g.textAlign = 'center'; g.fillText(letra, 0, r * .06) }
  g.restore()
}
// "CORS & BEARS" → a veces "Cors & Bears": en la calle no todo va en mayúsculas
const titulo = t => t.toLowerCase().replace(/(^|[\s'’.\-(&])(\p{L})/gu, (_, a, b) => a + b.toUpperCase())

// De noche los letreros se encienden
const iluminado = m => { m.onBeforeCompile = s => { s.uniforms.uNoche = NOCHE; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNoche;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * uNoche * .8;') }; m.customProgramCacheKey = () => 'rotulo'; return m }
export function rotulos(l, escala = 1) {
  const celdas = new Map(), colgantes = new Map(), pos = [], uv = [], nor = [], idx = []
  // d = [fondo, letras, letra]: rótulo visto en la calle, sin adornos nuestros; el texto se compensa porque el cartel se estira a lo ancho
  const clave = (e, f, t, d) => d ? e + d + t : f + t
  const banderola = (f, o, t) => t && o !== 11 && (o === 4 || f % 100 < 34), claveB = (f, o, t) => [f % PALETAS[o].length, o, DIBUJOS[o] ? '' : t[0]].join('|')
  for (const [,,,, e, f, t, o, sub, d] of l) { const k = clave(e, f, t, d); if (!celdas.has(k)) celdas.set(k, [celdas.size, f, t, o, sub, d, e / 100]); if (!d && banderola(f, o, t) && !colgantes.has(claveB(f, o, t))) colgantes.set(claveB(f, o, t), [colgantes.size, f, o, t[0]]) }
  const n0 = celdas.size, filas = Math.ceil((n0 + Math.ceil(colgantes.size / 4)) / COL), c = document.createElement('canvas'); c.width = W * COL; c.height = H * filas
  const g = c.getContext('2d'); g.textBaseline = 'middle'
  const sitioB = i => { const q = n0 + (i >> 2); return [q % COL * W + (i & 3) * H, Math.floor(q / COL) * H] }
  for (const [i, f, t, o, sub, d, e] of celdas.values()) {
    if (d) {
      g.save(); g.beginPath(); g.rect(i % COL * W, Math.floor(i / COL) * H, W, H); g.clip(); g.translate(i % COL * W, Math.floor(i / COL) * H); g.fillStyle = '#' + d[0]; g.fillRect(0, 0, W, H); g.fillStyle = '#' + d[1]; g.textAlign = 'center'; g.translate(W / 2, H / 2 + 3); g.scale(1 / e, 1)
      let p = 84; g.font = F[d[2]].replace('{}', p); p = Math.min(p, p * (W - 34) * e / Math.max(1, g.measureText(t).width)); g.font = F[d[2]].replace('{}', p); g.shadowColor = '#0006'; g.shadowOffsetY = 2; g.shadowBlur = 1; g.fillText(t, 0, 0); g.restore(); continue
    }
    const x = i % COL * W, y = Math.floor(i / COL) * H, [fondo, tinta, extra] = PALETAS[o][f % PALETAS[o].length], letra = F[LETRAS[o][(f >> 2) % LETRAS[o].length]], estilo = o === 11 ? 3 : Math.floor(f / 7) % 6
    g.save(); g.beginPath(); g.rect(x, y, W, H); g.clip(); g.translate(x, y); g.fillStyle = fondo; g.fillRect(0, 0, W, H)
    if (estilo === 4) { g.globalAlpha = .16; for (let k = 0; k < 5; k++) { g.fillStyle = k % 2 ? '#000' : '#fff'; g.fillRect(0, k * H / 5, W, H / 5 - 1) } g.globalAlpha = .12; g.strokeStyle = '#000'; for (let k = 0; k < 14; k++) { g.beginPath(); g.moveTo(0, k * 7 + 3); g.bezierCurveTo(W * .3, k * 7 + (f * k) % 9, W * .6, k * 7 - 4, W, k * 7 + 4); g.stroke() } g.globalAlpha = 1 } // madera
    if (!t) { g.restore(); continue }
    const conDibujo = estilo === 0 || estilo === 2 || estilo === 5, izq = conDibujo ? 96 : 14, ancho = W - izq - 16, cx = izq + ancho / 2
    if (estilo === 2) { g.fillStyle = extra; g.fillRect(0, 0, 88, H) }
    if (estilo === 1) { g.strokeStyle = extra; g.lineWidth = 2; g.strokeRect(7, 7, W - 14, H - 14); g.strokeRect(11, 11, W - 22, H - 22) }
    if (estilo === 3 && o !== 11) { g.fillStyle = extra; g.fillRect(0, H - 9, W, 9) }
    if (conDibujo) dibujo(g, o, t[0], estilo === 2 ? 44 : 52, H / 2, 28, estilo === 2 ? fondo : extra)
    // Nombre en una línea si cabe; si no, en dos. Debajo, el oficio
    const nombre = o !== 11 && f % 3 && t.length > 3 ? titulo(t) : t, conSub = sub && o !== 11 && !nombre.toLowerCase().includes(sub.toLowerCase().slice(0, 5)), alto = H - (conSub ? 26 : 0) - (estilo === 1 ? 14 : estilo === 3 ? 9 : 0)
    const medir = p => { g.font = letra.replace('{}', p) }; let L = [nombre], p = 52; medir(p)
    if (g.measureText(nombre).width > ancho * 1.5 && nombre.includes(' ')) { const q = nombre.split(' '), m = nombre.length / 2; let a = '', k = 0; while (k < q.length - 1 && a.length + q[k].length / 2 < m) a += q[k++] + ' '; L = [a.trim(), q.slice(k).join(' ')].filter(Boolean) }
    p = Math.min(56, alto / L.length / 1.02); medir(p); p = Math.min(p, p * ancho / Math.max(...L.map(s => g.measureText(s).width))); medir(p)
    const centro = estilo === 1 || estilo === 3 || estilo === 4, y0 = (estilo === 1 ? 7 : 0) + alto / 2 + 2; g.textAlign = centro ? 'center' : 'left'
    if (estilo === 5) { g.shadowColor = tinta; g.shadowBlur = 9 } else if (estilo === 0 || estilo === 4) { g.shadowColor = '#0008'; g.shadowOffsetY = 2; g.shadowBlur = 1 } // letras luminosas o corpóreas
    g.fillStyle = tinta; L.forEach((s, j) => g.fillText(s, centro ? cx : izq, y0 + (j - (L.length - 1) / 2) * p * 1.02)); g.shadowColor = 'transparent'; g.shadowBlur = g.shadowOffsetY = 0
    if (conSub) { g.font = F[f % 2 ? 'fina' : 'recta'].replace('{}', 19); g.fillStyle = estilo === 2 ? tinta : extra; const s = f % 4 ? sub : sub.toUpperCase(); g.fillText(s, centro ? cx : izq + 1, H - (estilo === 1 ? 24 : estilo === 3 ? 22 : 17), ancho) }
    g.restore()
  }
  for (const [i, f, o, letra] of colgantes.values()) { const [x, y] = sitioB(i), [fondo, tinta, extra] = PALETAS[o][f % PALETAS[o].length]; g.fillStyle = fondo; g.fillRect(x, y, H, H); g.strokeStyle = extra; g.lineWidth = 4; g.strokeRect(x + 5, y + 5, H - 10, H - 10); dibujo(g, o, letra, x + H / 2, y + H / 2, 30, tinta) }

  // Cara: cuatro puntos [izquierda abajo, derecha abajo, derecha arriba, izquierda arriba] vistos de frente
  const cara = (P, n, x, y, w, h) => { const b = pos.length / 3, u = [x + 1, x + w - 1, x + w - 1, x + 1], v = [y + h - 1, y + h - 1, y + 1, y + 1]; P.forEach((q, k) => { pos.push(...q); nor.push(...n); uv.push(u[k] / c.width, 1 - v[k] / c.height) }); idx.push(b, b + 1, b + 2, b, b + 2, b + 3) }
  for (const [X, Y, Z, R, E, f, t, o, , d] of l) {
    const i = celdas.get(clave(E, f, t, d))[0], r = R / 100, e = E / 100, a = 1.1 * e, co = Math.cos(r), se = Math.sin(r), P = (p, d, z) => [X / 100 + co * p - se * d, Z / 100 + z, -(Y / 100 + se * p + co * d)]
    cara([P(a, .15, 2.69), P(-a, .15, 2.69), P(-a, .15, 3.17), P(a, .15, 3.17)], [-se, 0, -co], i % COL * W, Math.floor(i / COL) * H, W, H)
    if (d || !banderola(f, o, t)) continue
    const [x, y] = sitioB(colgantes.get(claveB(f, o, t))[0]), k = 1.16 * e, z0 = 2.72, z1 = 3.26 // por encima de las cabezas y de los toldos
    cara([P(k, .72, z0), P(k, .18, z0), P(k, .18, z1), P(k, .72, z1)], [co, 0, -se], x, y, H, H); cara([P(k - .05, .18, z0), P(k - .05, .72, z0), P(k - .05, .72, z1), P(k - .05, .18, z1)], [-co, 0, se], x, y, H, H)
  }
  // Fuera de Alta va algo más pequeño, y el lienzo se vacía en cuanto está en la gráfica: había unos 30 a la vez, cientos de megas
  let z = c; if (escala < 1) { z = document.createElement('canvas'); z.width = Math.round(c.width * escala); z.height = Math.round(c.height * escala); z.getContext('2d').drawImage(c, 0, 0, z.width, z.height); c.width = c.height = 1 }
  const m = new CanvasTexture(z); m.onUpdate = () => { z.width = z.height = 1 }; m.colorSpace = SRGBColorSpace; m.anisotropy = 8
  const q = new Mesh(new BufferGeometry().setIndex(idx).setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)).setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3)).setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)), iluminado(new MeshStandardMaterial({ name: 'Rotulos', map: m, roughness: .5 })))
  q.receiveShadow = true; return q
}
