// Medidor de rendimiento: imágenes por segundo, la peor, lo que tarda el procesador y lo que se dibuja
export function crearMedidor(renderer) {
  let caja = null, t0 = 0, t1 = 0, antes = 0, l = [], js = 0, gpu = 0, n = 0
  return {
    ver(si) { caja?.remove(); caja = null; renderer.info.autoReset = !si; if (!si) return; caja = document.createElement('div'); caja.id = 'caja-medidor'; caja.style.cssText = 'position:fixed;left:50%;bottom:8px;transform:translateX(-50%);z-index:50;font:600 13px/1.35 ui-monospace,monospace;color:#d8ffd0;background:#000b;padding:4px 10px;border-radius:4px;pointer-events:none;white-space:pre;text-align:center'; document.body.append(caja) },
    empieza(ms) { if (!caja) return; if (antes) l.push(ms - antes); antes = ms; t0 = performance.now(); renderer.info.reset() },
    dibuja() { if (caja) { t1 = performance.now(); js += t1 - t0 } },
    acaba() {
      if (!caja) return; gpu += performance.now() - t1; if (++n < 40) return
      const o = [...l].sort((a, b) => a - b), { triangles, calls } = renderer.info.render, m = o[o.length >> 1] || 1
      caja.textContent = `${Math.round(1000 / m)} fps · peor ${Math.round(o.at(-1) ?? 0)} ms · juego ${(js / n).toFixed(1)} ms · dibujo ${(gpu / n).toFixed(1)} ms\n${(triangles / 1e6).toFixed(1)} M triángulos · ${calls} llamadas · ${renderer.domElement.width}×${renderer.domElement.height}`; l = []; js = gpu = n = 0
    },
  }
}
