// Contrarreloj: mis mejores marcas (en este navegador), la tabla del día (compartida, capacidad db) y el fantasma de la vuelta que hay que batir.
const CLAVE = 'carrera-marcas2' // 2: desde que hay que frenar en las curvas; las marcas de antes no valen
const CADA = 1 / 8, num = (v, a, b) => Number.isFinite(v) && v >= a && v <= b
export const tiempo = t => { const c = Math.round(t * 100); return `${Math.floor(c / 6000)}:${String(Math.floor(c / 100) % 60).padStart(2, '0')},${String(c % 100).padStart(2, '0')}` }
const minimo = largo => largo / 88 // nadie va más rápido: una marca menor es falsa

export function crearMarcas(almacen, quien, pedir = n => globalThis.claude?.use(n)) {
  let mias = {}; try { mias = JSON.parse(almacen.getItem(CLAVE)) ?? {} } catch {}
  const mia = id => { const m = mias[id]; return m && num(m.t, 1, 36000) && Array.isArray(m.f) ? m : null }
  let bases, yo; const base = () => bases ??= Promise.resolve(pedir('db')).catch(() => null)
  const soy = async () => yo ??= (await (await pedir('user'))?.id?.().catch(() => null)) ?? (() => { let i = almacen.getItem('carrera-yo'); if (!i) { i = 'x' + Math.random().toString(36).slice(2, 12); try { almacen.setItem('carrera-yo', i) } catch {} } return i })()
  const sitio = async id => (await base())?.collection(`diario/${id}/marcas`)
  // Lo que escriben otros no es de fiar: fuera lo que no cuadre
  const vale = (d, largo) => d && num(d.t, minimo(largo), 36000) ? { n: String(d.n ?? '').replace(/[^\p{L}\p{N} ._-]/gu, '').trim().slice(0, 16) || 'Jugador', t: d.t, f: Array.isArray(d.f) && d.f.length < 30000 && d.f.length % 3 === 0 && d.f.every(Number.isFinite) ? d.f : [] } : null
  return {
    mia,
    // { filas: [{ n, t, f, yo }], error }: error 'sin-red' = aquí no hay tabla compartida
    async tabla(id, largo) {
      try {
        const c = await sitio(id); if (!c) return { filas: [], error: 'sin-red' }
        const [s, u] = await Promise.all([Promise.race([c.orderBy('t').limit(10).get(), new Promise((_, no) => setTimeout(() => no({ code: 'lento' }), 10000))]), soy()])
        return { filas: s.docs.map(d => { const v = vale(d.data(), largo); return v && { ...v, yo: d.id === u } }).filter(Boolean).sort((a, b) => a.t - b.t) }
      } catch (e) { return { filas: [], error: e?.code ?? 'fallo' } }
    },
    // Devuelve { mejor: si bate mi marca, subida: true | false | null (no toca) }
    async guardar(circuito, t, f) {
      const antes = mia(circuito.id), mejor = !antes || t < antes.t
      if (mejor) {
        mias[circuito.id] = { t, f }; const viejas = Object.keys(mias).filter(k => /^\d{4}-/.test(k)).sort().slice(0, -6); for (const k of viejas) delete mias[k] // de los días pasados solo se guardan los últimos
        try { almacen.setItem(CLAVE, JSON.stringify(mias)) } catch {}
      }
      if (!circuito.diario) return { mejor, subida: null }
      try {
        const c = await sitio(circuito.id); if (!c) return { mejor, subida: false }
        const d = c.doc(await soy()), a = await d.get(); if (a.exists && a.data().t <= t) return { mejor, subida: null }
        await d.set({ n: quien(), t: Math.round(t * 1000) / 1000, f }); return { mejor, subida: true }
      } catch { return { mejor, subida: false } }
    },
  }
}

// Apunta por dónde voy (x, s en decímetros y rumbo en centésimas, ocho veces por segundo)
export function grabadora() {
  const f = []; return { f, mover(carrera) { const c = carrera.coches[0]; if (carrera.espera > 0 || c.fin) return; while (f.length / 3 <= carrera.reloj / CADA) f.push(Math.round(c.x * 10), Math.round(c.s * 10), Math.round(c.ang * 100)) } }
}
// Coloca el fantasma donde iba en ese instante
export function moverFantasma(c, f, reloj) {
  const n = f.length / 3, k = Math.min(n - 1.001, Math.max(0, reloj / CADA)), i = Math.floor(k) * 3, t = k % 1; if (n < 2) return
  const da = (f[i + 5] - f[i + 2]) / 100, x = (f[i] + (f[i + 3] - f[i]) * t) / 10, s = (f[i + 1] + (f[i + 4] - f[i + 1]) * t) / 10
  c.v = Math.hypot(f[i + 3] - f[i], f[i + 4] - f[i + 1]) / 10 / CADA * (reloj / CADA < n - 1); c.x = x; c.s = s; c.ang = c.dir = f[i + 2] / 100 + (da - 6.283185 * Math.round(da / 6.283185)) * t
}
