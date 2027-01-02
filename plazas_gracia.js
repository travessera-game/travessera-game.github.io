// Lo que distingue a cada plaza de Gràcia. Sitios en metros del mapa (x = este, y = norte).
// Comprobado en fuentes del Ajuntament y Wikimedia: qué hay en cada plaza, el astrolabi del Sol (sitio y medidas) y los accesos al refugio del Diamant.
// shortcut: figuras y fachada de Sant Joan son esquemáticas y su punto exacto dentro de la plaza es aproximado, afinar con fotos cuando las haya
import { BoxGeometry, CircleGeometry, CylinderGeometry, Group, LatheGeometry, Mesh, MeshStandardMaterial, Shape, ExtrudeGeometry, SphereGeometry, TorusGeometry, Vector2 } from 'three'
import { juntar } from './escenarios/piezas.js'
import { conLuz } from './luz_calle.js'
import { RELIEVES } from './rocas_material.js'
const BRONCE = 0x4a3a26, PATINA = 0x3e4a3c, PIEDRA = 0xb9a88c, CLARA = 0xcfc4ae, GRIS = 0x8d8a84, HIERRO = 0x22282a, MADERA = 0x7a5230, AGUA = 0x39545a, HIERBA = 0x4c6a2c
const caja = (w, h, d, x, y, z, g = 0) => new BoxGeometry(w, h, d).rotateY(g).translate(x, y, z), cil = (a, b, h, x, y, z, n = 20) => new CylinderGeometry(a, b, h, n).translate(x, y, z), bola = (r, x, y, z, ey = 1) => new SphereGeometry(r, 14, 10).scale(1, ey, 1).translate(x, y, z)
const torno = (p, n = 32) => new LatheGeometry(p.map(q => new Vector2(...q)), n)
const palo = (r, [ax, ay, az], [bx, by, bz]) => { const l = Math.hypot(bx - ax, by - ay, bz - az); return new CylinderGeometry(r * .8, r, l, 9).rotateX(Math.acos((by - ay) / l) ).rotateY(Math.atan2(bx - ax, bz - az)).translate((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2) }
const mover = (l, x, z, g = 0) => l.map(([q, c]) => [q.clone().rotateY(g).translate(x, 0, z), c])
// Persona de bronce de pie. brazos abiertos o recogidos; falda
const figura = (c, brazos, h = 1.75) => { const k = h / 1.75, e = [[torno([[.0, 0], [.24, 0], [.21, .35], [.15, .8], [.13, 1.0], [.19, 1.22], [.20, 1.38], [.07, 1.47], [.06, 1.52]], 18), c], [bola(.105, 0, 1.64, 0, 1.2), c], [bola(.075, 0, 1.69, -.09), c]]
  for (const s of [-1, 1]) e.push([palo(.05, [s * .18, 1.38, 0], brazos ? [s * .50, 1.52, .08] : [s * .25, 1.08, .10]), c], [palo(.04, brazos ? [s * .50, 1.52, .08] : [s * .25, 1.08, .10], brazos ? [s * .74, 1.80, .12] : [s * .06, 1.0, .24]), c])
  return e.map(([g, col]) => [g.scale(k, k, k), col]) }
const banco = () => [[caja(1.9, .05, .42, 0, .45, 0), MADERA], [caja(1.9, .32, .05, 0, .72, -.21), MADERA], [caja(.06, .45, .4, -.75, .22, 0), HIERRO], [caja(.06, .45, .4, .75, .22, 0), HIERRO]]
const parterre = (w, d) => [[caja(w, .22, d, 0, .11, 0), GRIS], [caja(w - .24, .07, d - .24, 0, .235, 0), HIERBA], ...Array.from({ length: Math.round(w * d / 3) }, (_, i) => [bola(.28 + .16 * ((i * 7) % 5) / 5, ((i * 2.7) % (w - 1)) - (w - 1) / 2, .38, ((i * 1.9) % (d - .8)) - (d - .8) / 2, .8), i % 3 ? 0x3f5e26 : 0x58742f])]
const columpios = () => [...[-2, 0, 2].flatMap(x => [[palo(.05, [x, 0, -1], [x, 2.3, 0]), 0xb5342a], [palo(.05, [x, 0, 1], [x, 2.3, 0]), 0xb5342a]]), [new CylinderGeometry(.05, .05, 4.2, 10).rotateZ(Math.PI / 2).translate(0, 2.3, 0), 0x2f5f8a], ...[-1, 1].flatMap(x => [[caja(.45, .05, .2, x, .5, 0), 0x222222], [caja(.015, 1.78, .015, x - .2, 1.4, 0), 0x999999], [caja(.015, 1.78, .015, x + .2, 1.4, 0), 0x999999]])]
const trampilla = () => [[caja(2.2, .16, 1.5, 0, .08, 0), GRIS], [caja(1.9, .05, 1.2, 0, .18, 0), 0x3a4144], ...Array.from({ length: 7 }, (_, i) => [caja(.03, .03, 1.15, -.84 + i * .28, .215, 0), 0x555d60])]
const fuentePilar = () => [[cil(.42, .48, .22, 0, .11, 0, 8), GRIS], [cil(.11, .15, 1.7, 0, 1.05, 0, 14), PATINA], [cil(.20, .14, .12, 0, 1.95, 0, 14), PATINA], [bola(.13, 0, 2.08, 0), PATINA], [caja(.3, .04, .04, 0, .95, .2), 0xb08d3c]]

// Cada plaza: [x, y, giro, piezas, radio que no se puede pisar con el coche]
function iglesia() { // Sant Joan: frontón, rosetón, portal con tres arcos y espadaña
  const f = new Shape(); f.moveTo(-8.6, 0); f.lineTo(-8.6, 11.2); f.lineTo(0, 15.6); f.lineTo(8.6, 11.2); f.lineTo(8.6, 0); f.lineTo(-8.6, 0)
  const l = [[new ExtrudeGeometry(f, { depth: .7, bevelEnabled: false }).translate(0, 0, -.7), CLARA]], arco = (w, h, d, x, z, c) => { const s = new Shape(); s.moveTo(-w, 0); s.lineTo(-w, h); s.absarc(0, h, w, Math.PI, 0, true); s.lineTo(w, 0); return [new ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 18 }).translate(x, 0, z), c] }
  for (const [x, w, h] of [[-4.6, .95, 2.5], [0, 1.45, 3.3], [4.6, .95, 2.5]]) { l.push(arco(w + .35, h, .22, x, 0, PIEDRA), arco(w + .14, h, .3, x, 0, GRIS), arco(w, h, .33, x, 0, 0x3b2616)) }
  l.push([new TorusGeometry(1.5, .2, 10, 40).translate(0, 8.9, .05), PIEDRA], [new CircleGeometry(1.4, 36).translate(0, 8.9, .04), 0x1d2a3a]); for (let i = 0; i < 8; i++) l.push([new BoxGeometry(.09, 2.8, .1).rotateZ(i * Math.PI / 8).translate(0, 8.9, .07), PIEDRA])
  for (const s of [-1, 1]) { l.push([caja(.9, 11.6, .5, s * 8.2, 5.8, .1), PIEDRA], [caja(.55, 9.9, .28, s * 2.9, 4.95, .05), PIEDRA], arco(.5, 1.7, .12, s * 5.5, .02, 0x22303c)); l[l.length - 1][0].translate(0, 6.2, 0); l.push([new BoxGeometry(9.9, .42, .6).rotateZ(-s * .472).translate(s * 4.35, 13.5, .08), PIEDRA]) }
  l.push([caja(17.2, .35, .35, 0, 5.4, .08), PIEDRA], [caja(.55, 2.6, .8, -1.1, 16.2, -.3), CLARA], [caja(.55, 2.6, .8, 1.1, 16.2, -.3), CLARA], [caja(3, .4, .9, 0, 17.6, -.3), PIEDRA], [torno([[0, .9], [.18, .88], [.3, .5], [.42, .05], [.5, 0]], 18).translate(0, 16, -.3), BRONCE], [caja(.09, 1.3, .09, 0, 18.4, -.3), HIERRO], [caja(.6, .09, .09, 0, 18.6, -.3), HIERRO])
  for (let i = 0; i < 4; i++) l.push([caja(8 - i * .7, .16, 2 - i * .45, 0, .08 + i * .16, 1 - i * .2), GRIS])
  return l
}
const disco = () => { const l = [[cil(1.5, 1.5, .07, 0, 0, 0, 56), 0x191a1c], [cil(.5, .5, .09, 0, 0, 0, 32), 0xa9762e], [cil(.05, .05, .11, 0, 0, 0, 12), 0x111111]]; for (let r = .6; r < 1.48; r += .09) l.push([new TorusGeometry(r, .006, 5, 56).rotateX(Math.PI / 2).translate(0, .037, 0), 0x5b5f63]); return [...l.map(([g, c]) => [g.rotateX(1.15).translate(0, 1.5, 0), c]), [caja(.5, .5, .5, 0, .25, -.15), GRIS]] }
const PLAZAS = [
  [559, -494.5, .6, () => { const l = [[cil(1.15, 1.25, .18, 0, .09, 0, 40), GRIS]], R = .92, y = 1.06; for (const g of [[0, 0], [Math.PI / 2, 0], [Math.PI / 2 - .72, 0], [0, Math.PI / 2]]) l.push([new TorusGeometry(R, .045, 10, 56).rotateX(g[0]).rotateY(g[1]).translate(0, y, 0), BRONCE]); l.push([palo(.022, [0, y - R * .75, R * .66], [0, y + R * .75, -R * .66]), BRONCE], [bola(.1, 0, y, 0), 0x6a5632]); for (let i = 0; i < 24; i++) { const a = i * Math.PI / 12; l.push([caja(.03, .07, .1, Math.cos(a) * R, y, Math.sin(a) * R, -a), 0x7d6639]) } return l }, 1.2], // Sol: astrolabi de Joaquim Camps, 1,94 m
  [497, -232, -.74, () => [[caja(1.7, .35, 1.1, 0, .17, 0), GRIS], ...mover(figura(BRONCE, true, 2.3), 0, 0).map(([g, c]) => [g.translate(0, .35, 0), c]), [caja(1.3, 2.5, .08, 0, 1.6, -.42), 0x3a2f22], ...[[-.9, 2.95, .2], [.95, 3.0, .1], [.3, 3.2, .3], [-.5, 3.3, -.1]].flatMap(([x, y, z]) => [[bola(.09, x, y, z, .8), BRONCE], [new BoxGeometry(.42, .02, .12).rotateZ(.3).translate(x, y + .05, z), BRONCE]])], 1], // Diamant: la Colometa
  [478, -250, .66, trampilla, 1.1], [492, -254, .66, trampilla, 1.1], [680, -402, .5, trampilla, 1.1], // refugios antiaéreos de Diamant y Revolució
  [597.2, -146.4, .67, () => [[torno([[0, .1], [2.0, .1], [2.0, .5], [2.25, .52], [2.3, 0], [0, 0]], 40), PIEDRA], [cil(2.0, 2.0, .04, 0, .38, 0, 36), AGUA], [cil(.55, .7, 1.1, 0, .6, 0, 8), PIEDRA], [cil(.75, .55, .16, 0, 1.2, 0, 8), CLARA], ...figura(0x6f6a60, false, 1.9).map(([g, c]) => [g.translate(0, 1.28, 0), c])], 2.3], // Virreina: font amb la figura de Ruth
  [589.6, -130.1, .672, () => iglesia().map(([g, c]) => [g.scale(1.3, 1.06, 1), c]), 0],
  [707, 157, 2.3, () => [...banco().map(([g]) => [g, BRONCE]), [torno([[0, 0], [.2, 0], [.19, .3], [.22, .52], [.07, .6]], 16).translate(-.45, .48, -.02), BRONCE], [bola(.11, -.45, 1.2, 0, 1.2), BRONCE], [caja(.15, .15, .46, -.56, .5, .22), BRONCE], [caja(.15, .15, .46, -.34, .5, .22), BRONCE], [caja(.13, .46, .14, -.56, .23, .42), BRONCE], [caja(.13, .46, .14, -.34, .23, .42), BRONCE], [caja(2.4, .05, 1.7, 0, .03, 1.7), 0x5a4a30], ...Array.from({ length: 42 }, (_, i) => [caja(.24, .03, .2, -1 + (i % 7) * .33, .065, 1.0 + Math.floor(i / 7) * .28), 0x7d6840])], .9], // Rovira i Trias, sentado con su plano del Eixample a los pies
  [460, 80, .6, fuentePilar, .5], [446, 90, .6, () => parterre(9, 2.6), 0], [440, 80, .6, () => parterre(9, 2.6), 0], // Nord: sauló al mig, font i parterres
  [966, -378, .5, disco, 1], [975, -388, .5, columpios, 0], [960, -392, .5, fuentePilar, .5], // John Lennon
  [236, -761, .4, columpios, 0], [246, -752, .4, () => parterre(8, 2.4), 0], [319, -178, .6, () => parterre(10, 3), 0], [312, -168, .6, () => [...mover(banco(), -2, 0), ...mover(banco(), 2, 0)], 0], [872, -504, .8, columpios, 0], // Gal·la Placídia, Dones del 36, Poble Gitano
]
export function crearPlazas(plano) {
  const g = new Group(), m = new MeshStandardMaterial({ vertexColors: true, roughness: .72, metalness: .12 })
  m.onBeforeCompile = s => { // piedra y bronce gastados: manchas y grano de la misma textura de roca del resto
    s.uniforms.uRel = { value: RELIEVES.fractura }
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP, vN0;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position; vN0 = abs(normal);')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vP, vN0; uniform sampler2D uRel;').replace('#include <color_fragment>', '#include <color_fragment>\nvec2 uP = vN0.x > .6 ? vP.zy : vN0.y > .6 ? vP.xz : vP.xy; float g1 = texture2D(uRel, uP / 1.3).b, g2 = texture2D(uRel, uP / 6.5).b; diffuseColor.rgb *= (.62 + .36 * g1 + .42 * g2) * (1. - .22 * smoothstep(1.2, 0., vP.y) * g2);')
  }
  conLuz(m)
  const muros = []
  for (const [x, y, giro, hace, r] of PLAZAS) {
    const o = new Mesh(juntar(hace()), m), alto = plano.enMalla(x, y); o.position.set(x, alto - .05, -y); o.rotation.y = giro; o.castShadow = o.receiveShadow = true; o.updateMatrix(); o.matrixAutoUpdate = false; g.add(o)
    if (r) muros.push({ abierto: true, p: [[x - r, y], [x + r, y]] }, { abierto: true, p: [[x, y - r], [x, y + r]] })
  }
  plano.ponerSector('plazas', [0, 0], muros)
  return g
}
