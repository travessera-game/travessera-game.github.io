// Luz de calle de noche: halo y charco de luz en todas las farolas cercanas, ocho luces de verdad en las más próximas, faros del coche y del tráfico.
import { AdditiveBlending, BufferAttribute, BufferGeometry, CanvasTexture, Color, DynamicDrawUsage, Group, InstancedMesh, Matrix4, MeshBasicMaterial, PlaneGeometry, PointLight, Points, PointsMaterial, SpotLight } from 'three'
const REALES = 8, CERCA = 260, MAX = 420, CALIDA = new Color(1, .72, .42), FAROS = 260
const mancha = () => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), d = g.createRadialGradient(32, 32, 0, 32, 32, 32); d.addColorStop(0, '#fff'); d.addColorStop(.18, '#aaa'); d.addColorStop(.5, '#333'); d.addColorStop(1, '#000'); g.fillStyle = d; g.fillRect(0, 0, 64, 64); return new CanvasTexture(c) }
export function crearFaroles(escena) {
  const grupo = new Group(), tex = mancha(), puntos = (n, tam) => { const g = new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(n * 3), 3).setUsage(DynamicDrawUsage)).setAttribute('color', new BufferAttribute(new Float32Array(n * 3), 3).setUsage(DynamicDrawUsage)), o = new Points(g, new PointsMaterial({ size: tam, map: tex, vertexColors: true, blending: AdditiveBlending, transparent: true, depthWrite: false })); o.frustumCulled = false; grupo.add(o); return o }
  const halos = puntos(MAX, 2.6), faros = puntos(FAROS, 1.5), charcos = new InstancedMesh(new PlaneGeometry(15, 15).rotateX(-Math.PI / 2), new MeshBasicMaterial({ map: tex, color: new Color(.30, .20, .105), blending: AdditiveBlending, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }), MAX)
  charcos.frustumCulled = false; grupo.add(charcos); grupo.visible = false; escena.add(grupo)
  const reales = Array.from({ length: REALES }, () => { const l = new PointLight(CALIDA, 0, 26, 1.7); grupo.add(l); return l }), cruce = new SpotLight(0xfff1d8, 0, 60, .52, .7, 1.2); grupo.add(cruce, cruce.target)
  let todas = [], cerca = [], ux = 1e9, uy = 1e9; const m = new Matrix4()
  return {
    encender(si) { grupo.visible = si; ux = 1e9 },
    // lista: [x, y, alto, suelo]
    poner(lista) { todas = lista; ux = 1e9 },
    mover(yo, foco, base, trafico, plano, coches) {
      if (!grupo.visible) return
      if (Math.hypot(foco.x - ux, foco.s - uy) > 6) { // solo al avanzar unos metros
        ux = foco.x; uy = foco.s; cerca = todas.map(f => [f, Math.hypot(f[0] - ux, f[1] - uy)]).filter(q => q[1] < CERCA).sort((a, b) => a[1] - b[1]).slice(0, MAX)
        cerca.forEach(([f], i) => { halos.geometry.attributes.position.setXYZ(i, f[0], f[2], -f[1]); halos.geometry.attributes.color.setXYZ(i, CALIDA.r * .9, CALIDA.g * .9, CALIDA.b * .9); const p = plano, e = 3, nx = (p.altura(f[0] - e, f[1]) - p.altura(f[0] + e, f[1])) / (2 * e), nz = (p.altura(f[0], f[1] + e) - p.altura(f[0], f[1] - e)) / (2 * e); m.set(1, nx, 0, f[0], -nx, 1, -nz, f[3] + .2, 0, nz, 1, -f[1], 0, 0, 0, 1); charcos.setMatrixAt(i, m) })
        halos.geometry.setDrawRange(0, cerca.length); halos.geometry.attributes.position.needsUpdate = halos.geometry.attributes.color.needsUpdate = true; charcos.count = cerca.length; charcos.instanceMatrix.needsUpdate = true
      }
      // Las luces reales se apagan poco a poco antes de pasar a otra farola
      const L = foco.tunel ? foco.tunel.p.filter((q, i) => q[5] && i % 4 === 0).map(q => [[q[0], q[1], q[3] - .4], Math.hypot(q[0] - foco.x, q[1] - foco.s)]).sort((a, b) => a[1] - b[1]) : cerca, corte = Math.min(L[REALES]?.[1] ?? 60, 70)
      reales.forEach((l, i) => { const q = L[i]; if (!q) { l.intensity = 0; return } const d = Math.hypot(q[0][0] - foco.x, q[0][1] - foco.s); l.position.set(q[0][0], q[0][2] - .3, -q[0][1]); l.intensity = 70 * Math.min(1, Math.max(0, (corte - d) / 9)) })
      const sen = Math.sin(yo.ang), cos = Math.cos(yo.ang); cruce.position.set(yo.x + sen * 1.9, yo.y + .75, base - yo.s - cos * 1.9); cruce.target.position.set(yo.x + sen * 16, yo.y - .2, base - yo.s - cos * 16); cruce.intensity = 95
      // Faros blancos delante y rojos detrás
      let n = 0; const P = faros.geometry.attributes.position, C = faros.geometry.attributes.color, luz = (x, y, z, r, g, b) => { if (n < FAROS) { P.setXYZ(n, x, y, z); C.setXYZ(n++, r, g, b) } }
      for (const c of trafico) { const s = Math.sin(c.ang), k = Math.cos(c.ang), h = plano.altura(c.x, c.y) + (c.modelo === 'bus' ? .95 : .75), a = c.largo / 2 + .05, w = c.ancho * .36, f = c.freno ? 1.1 : .4; for (const e of [w, -w]) { luz(c.x + s * a + k * e, h, -(c.y + k * a - s * e), .9, .85, .7); luz(c.x - s * a + k * e, h, -(c.y - k * a - s * e), f, .02, .01) } }
      for (const c of coches) if (c !== yo) { const s = Math.sin(c.ang), k = Math.cos(c.ang); for (const e of [.62, -.62]) { luz(c.x + s * 2.1 + k * e, c.y + .7, base - (c.s + k * 2.1 - s * e), .9, .85, .7); luz(c.x - s * 2.1 + k * e, c.y + .8, base - (c.s - k * 2.1 - s * e), .5, .02, .01) } }
      faros.geometry.setDrawRange(0, n); P.needsUpdate = C.needsUpdate = true
    },
  }
}
