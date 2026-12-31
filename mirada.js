// Mirar alrededor: ratón (con captura si el visor deja, o arrastrando), dedo en la pantalla o palanca derecha del mando.
export function crearMirada(lienzo) {
  let dx = 0, dy = 0, tira = null, movido = 0, captura = false, activa = false, pega = false, apunta = false
  const suma = (x, y, k) => { dx += x * k; dy += y * k }
  document.addEventListener('pointerlockchange', () => { captura = document.pointerLockElement === lienzo })
  lienzo.addEventListener('contextmenu', e => e.preventDefault())
  lienzo.addEventListener('pointerdown', e => {
    if (!activa) return
    if (e.pointerType === 'mouse') { if (e.button === 2) { apunta = true; return } if (captura) { pega = true; return } if (activa === 'pie') try { lienzo.requestPointerLock()?.catch?.(() => {}) } catch {} }
    tira = { id: e.pointerId, x: e.clientX, y: e.clientY }; movido = 0
  })
  addEventListener('pointermove', e => { if (captura) return suma(e.movementX, e.movementY, .0026); if (tira?.id !== e.pointerId) return; const a = e.clientX - tira.x, b = e.clientY - tira.y; movido += Math.abs(a) + Math.abs(b); suma(a, b, e.pointerType === 'mouse' ? .005 : .0075); tira.x = e.clientX; tira.y = e.clientY })
  addEventListener('pointerup', e => { if (e.button === 2) apunta = false; if (tira?.id === e.pointerId) { if (e.pointerType === 'mouse' && movido < 5 && activa === 'pie') pega = true; tira = null } })
  addEventListener('pointercancel', () => { tira = null; apunta = false })
  return {
    modo(m) { if (activa === m) return; activa = m; if (!m || m === 'coche') { apunta = false; if (captura) document.exitPointerLock?.() } }, get apunta() { return apunta },
    leer(mando, dt) { const e = mando?.g?.axes; if (mando?.nombre === 'Mando' && e?.length > 3) suma(Math.abs(e[2]) > .15 ? e[2] : 0, Math.abs(e[3]) > .15 ? e[3] : 0, 2.8 * dt); const r = [dx, dy, pega]; dx = dy = 0; pega = false; return r },
  }
}
