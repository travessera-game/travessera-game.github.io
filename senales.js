// Carteles de las curvas de frenada: 150, 100 y 50 metros antes, y flechas por fuera de la curva
import { BoxGeometry, CanvasTexture, CylinderGeometry, Group, InstancedMesh, MeshStandardMaterial, Object3D, SRGBColorSpace } from 'three'
import { casilla, centro, mapaActual } from './trazado.js'
import { carteles } from './reparto.js'
export { carteles }
const POR = 24
function cara(que) {
  const l = document.createElement('canvas'), c = l.getContext('2d'); l.width = 256; l.height = 160; const n = +que
  c.fillStyle = n ? '#f4f1e8' : '#d3201b'; c.fillRect(0, 0, 256, 160); c.strokeStyle = n ? '#d3201b' : '#f4f1e8'; c.lineWidth = 12; c.strokeRect(6, 6, 244, 148)
  if (n) { c.fillStyle = '#15171b'; c.font = 'italic 800 118px Kanit, Barlow, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(que, 124, 88) }
  else { c.lineWidth = 26; c.lineJoin = 'miter'; for (const x of [62, 128, 194]) { const o = que === 'der' ? 24 : -24; c.beginPath(); c.moveTo(x - o, 32); c.lineTo(x + o, 80); c.lineTo(x - o, 128); c.stroke() } }
  const t = new CanvasTexture(l); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t
}
export function crearSenales(escena) {
  const g = new Group(), gris = new MeshStandardMaterial({ color: 0x3a3f46, roughness: .6, metalness: .5 }), aux = new Object3D(); escena.add(g); g.visible = false
  const chapa = new BoxGeometry(2.1, 1.3, .06).translate(0, 1.95, 0), pata = new CylinderGeometry(.05, .05, 3, 8).translate(0, .6, -.07)
  const nueva = (geo, mat, n) => { const i = new InstancedMesh(geo, mat, n); i.frustumCulled = false; i.castShadow = true; i.count = 0; g.add(i); return i }
  const M = Object.fromEntries(['150', '100', '50', 'der', 'izq'].map(q => { const map = cara(q), frente = new MeshStandardMaterial({ map, roughness: .55, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: .12 }); return [q, nueva(chapa, [gris, gris, gris, gris, frente, gris], POR)] })), patas = nueva(pata, gris, POR * 8)
  let puesta = null, ancla = 0
  return { mover(carrera, foco, base) {
    const mapa = mapaActual(); g.visible = !carrera.plano && Boolean(mapa.quiebro); if (!g.visible) return
    const k0 = casilla(foco.s), clave = carrera.suelo; if (puesta?.k !== k0 || puesta.de !== clave) {
      puesta = { k: k0, de: clave }; ancla = foco.s; for (const i of g.children) i.count = 0
      for (let k = k0 - 1; k <= k0 + 1; k++) for (const p of carteles(k, mapa)) {
        aux.position.set(centro(p.s) + p.d, carrera.suelo.enMalla(p.d, p.s) + (carrera.suelo.capa?.(p.d, p.s) ?? 0), ancla - p.s); aux.rotation.set(0, -p.ang, 0); aux.scale.setScalar(+p.que ? 1 : 1.5); aux.updateMatrix(); const m = M[p.que]; m.setMatrixAt(m.count++, aux.matrix)
        for (const x of [-.75, .75]) { const mp = aux.matrix.clone(), e = mp.elements; e[12] += e[0] * x; e[14] += e[2] * x; patas.setMatrixAt(patas.count++, mp) }
      }
      for (const i of g.children) i.instanceMatrix.needsUpdate = true
    }
    g.position.z = base - ancla
  } }
}
