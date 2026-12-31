// Reflexión planar: dibuja la escena desde debajo del agua, recortada en el plano, para el charco o río más cercano
import { HalfFloatType, Matrix4, PerspectiveCamera, Plane, Vector3, Vector4, WebGLRenderTarget } from 'three'
import { agua } from './agua.js'
export function crearEspejo(renderer, escena, camara) {
  const rt = new WebGLRenderTarget(1, 1, { type: HalfFloatType }), cam = new PerspectiveCamera(), N = new Vector3(0, 1, 0), P = new Vector3(), O = new Vector3(), M = new Vector3(), plano = new Plane(), corte = new Vector4(), q = new Vector4(), mat = new Matrix4()
  let lado = 0
  return {
    calidad({ efectos }) { lado = efectos > 1 ? 1024 : efectos ? 640 : 0; if (lado) rt.setSize(lado, Math.round(lado * .56)); else agua.espejo(null) },
    pintar(y, ocultas) {
      if (!lado || y === null) return agua.espejo(null)
      camara.updateMatrixWorld(); O.setFromMatrixPosition(camara.matrixWorld); if (O.y < y + .3) return agua.espejo(null)
      cam.position.set(O.x, 2 * y - O.y, O.z); M.set(0, 0, -1).applyMatrix4(mat.extractRotation(camara.matrixWorld)).add(O); M.y = 2 * y - M.y; cam.up.set(0, 1, 0).applyMatrix4(mat); cam.up.y *= -1; cam.lookAt(M); cam.near = camara.near; cam.far = camara.far; cam.updateMatrixWorld(); cam.projectionMatrix.copy(camara.projectionMatrix)
      mat.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse)
      // El plano cercano se inclina hasta el agua: lo que está por debajo no sale en el reflejo
      plano.setFromNormalAndCoplanarPoint(N, P.set(0, y - .02, 0)).applyMatrix4(cam.matrixWorldInverse); corte.set(plano.normal.x, plano.normal.y, plano.normal.z, plano.constant); const e = cam.projectionMatrix.elements
      q.set((Math.sign(corte.x) + e[8]) / e[0], (Math.sign(corte.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); corte.multiplyScalar(2 / corte.dot(q)); e[2] = corte.x; e[6] = corte.y; e[10] = corte.z + 1; e[14] = corte.w
      const antes = ocultas.map(o => o.visible), sombras = renderer.shadowMap.autoUpdate; ocultas.forEach(o => { o.visible = false }); renderer.shadowMap.autoUpdate = false
      renderer.setRenderTarget(rt); renderer.clear(); renderer.render(escena, cam); renderer.setRenderTarget(null)
      renderer.shadowMap.autoUpdate = sombras; ocultas.forEach((o, i) => { o.visible = antes[i] }); agua.espejo(rt.texture, mat)
    },
  }
}
