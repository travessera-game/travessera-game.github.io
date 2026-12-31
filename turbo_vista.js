// Botellas de turbo que flotan sobre la pista, con su anillo y su haz de luz, y los arcos de salida y meta
import { AdditiveBlending, BoxGeometry, CanvasTexture, CylinderGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace, TorusGeometry  , Float32BufferAttribute } from 'three'
import { centro, rumbo } from './trazado.js'
import { sitiosTurbo, hayTurbo } from './turbo.js'
import { conCoches } from './materiales.js'
const MAX = 4

function tela(texto) {
  const l = document.createElement('canvas'), c = l.getContext('2d'); l.width = 2048; l.height = 256
  for (let i = 0; i < 64; i++) for (let j = 0; j < 8; j++) { c.fillStyle = (i + j) % 2 ? '#f2f0ea' : '#111318'; c.fillRect(i * 32, j * 32, 32, 32) }
  c.fillStyle = '#c8231c'; c.fillRect(560, 0, 928, 256); c.fillStyle = '#fff'; c.font = 'italic 800 230px Kanit, Barlow, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(texto, 1024, 140)
  const t = new CanvasTexture(l); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t
}
export function crearVistaTurbo(escena) {
  const g = new Group(); escena.add(g)
  const roja = new MeshStandardMaterial({ color: 0xc81e14, roughness: .22, metalness: .55, emissive: 0x4a0600 }), cromo = new MeshStandardMaterial({ color: 0xe8ecef, roughness: .14, metalness: 1 }), luz = new MeshBasicMaterial({ color: 0xffa21f, transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide })
  conCoches.add(roja); conCoches.add(cromo)
  const haz = new CylinderGeometry(.55, .9, 5, 20, 1, true).translate(0, 2.5, 0), n = haz.attributes.position.count, tono = []; for (let i = 0; i < n; i++) { const k = (1 - haz.attributes.position.getY(i) / 5) * .4; tono.push(k, k, k) } haz.setAttribute('color', new Float32BufferAttribute(tono, 3))
  const luzHaz = luz.clone(); luzHaz.vertexColors = true
  const piezas = Array.from({ length: MAX }, () => {
    const o = new Group(), gira = new Group(), dos = new Group(), pon = (geo, m, x, y) => { const q = new Mesh(geo, m); q.position.set(x, y, 0); q.castShadow = m !== luz; return q }
    for (const x of [-.2, .2]) dos.add(pon(new CylinderGeometry(.16, .16, .72, 20), roja, x, 0), pon(new CylinderGeometry(.07, .16, .12, 20), cromo, x, .42), pon(new CylinderGeometry(.05, .05, .1, 12), cromo, x, .53), pon(new CylinderGeometry(.165, .165, .06, 20), cromo, x, -.2))
    dos.rotation.z = .3; gira.add(dos); const aro = new Mesh(new TorusGeometry(.95, .045, 10, 48), luz); aro.rotation.x = Math.PI / 2; aro.position.y = .12; o.add(gira, aro, new Mesh(haz, luzHaz)); o.userData = { gira, aro }; g.add(o); return o
  })
  // Arcos: dos torres y la lona
  const poste = new MeshStandardMaterial({ color: 0x23272e, roughness: .5, metalness: .6 }), arcos = ['SALIDA', 'META'].map(txt => {
    const a = new Group(), m = new MeshStandardMaterial({ map: tela(txt), roughness: .8, side: DoubleSide }), torres = [-1, 1].map(() => { const t = new Mesh(new BoxGeometry(.5, 9, .5).translate(0, 3.2, 0), poste); t.castShadow = true; return t }), lona = new Mesh(new PlaneGeometry(1, 1), m), detras = new Mesh(new PlaneGeometry(1, 1).rotateY(Math.PI), m)
    lona.castShadow = true; detras.position.z = -.02; a.add(...torres, lona, detras); a.userData = { torres, lona, detras }; a.visible = false; g.add(a); return a
  })
  let puesta = null
  return {
    mover(carrera, foco, base, t) {
      const L = sitiosTurbo(carrera, foco, 330, 12).filter(p => hayTurbo(carrera, p.id)).slice(0, MAX), suelo = carrera.suelo
      piezas.forEach((o, i) => { const p = L[i]; o.visible = Boolean(p); if (!p) return; const d = p.x - centro(p.s); o.position.set(p.x, suelo.enMalla(d, p.s) + (suelo.capa?.(d, p.s) ?? 0) + .1, base - p.s); o.userData.gira.position.y = .95 + Math.sin(t * 2.2 + i) * .1; o.userData.gira.rotation.y = t * 1.6; o.userData.aro.scale.setScalar(1 + .07 * Math.sin(t * 4)) })
      const hay = carrera.meta && !carrera.plano
      arcos.forEach((a, i) => {
        a.visible = Boolean(hay); if (!hay) return
        const s = i ? carrera.meta : carrera.salida, ancho = carrera.mapa.mediaPista + 2.5, y = suelo.enMalla(0, s)
        if (puesta !== carrera || !i) { const { torres, lona, detras } = a.userData; torres.forEach((o, k) => { const d = (k * 2 - 1) * ancho; o.position.set(d, suelo.enMalla(d, s) - y, 0) }); for (const q of [lona, detras]) { q.scale.set(ancho * 2, ancho * .25, 1); q.position.y = 6.4 } }
        a.position.set(centro(s), y, base - s); a.rotation.y = -rumbo(s)
      }); puesta = carrera
    },
  }
}
