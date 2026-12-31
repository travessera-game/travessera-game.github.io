// Marcador del modo libre: vida, dinero, estrellas, arma, misión, avisos, bocadillos de la gente y mirilla. Solo escribe cuando algo cambia.
import { Vector3 } from 'three'
const $ = id => document.getElementById(id), texto = (e, v) => { if (e.textContent !== v) e.textContent = v }, ver = (e, si) => { if (e.hidden === si) e.hidden = !si }
export function crearHud() {
  const tactil = matchMedia('(pointer:coarse)').matches, v = new Vector3(), globos = Array.from({ length: 7 }, () => { const d = document.createElement('div'); d.className = 'globo'; d.hidden = true; $('globos').append(d); return d }); let cola = 0, antes = {}
  const cambia = (k, x) => antes[k] !== x && (antes[k] = x, true)
  function titular(n, t, quien) { const e = $('titular'), mal = /fallida|detenido|combate/i.test(n), bien = /cumplida/i.test(n); e.className = mal ? 'mal' : bien ? 'bien' : ''; texto(e.children[0], n); texto(e.children[1], (quien ? quien + ': ' : '') + (t ?? '')); e.hidden = false; e.style.opacity = 1; clearTimeout(cola); cola = setTimeout(() => { e.style.opacity = 0; cola = setTimeout(() => { e.hidden = true }, 450) }, quien ? 5200 : 3200) }
  return {
    titular,
    empezar(libre, gta) { antes = {}; $('hud').hidden = !libre; document.body.classList.toggle('sin-gta', !gta); $('titular').hidden = true; $('avisos').replaceChildren(); $('dolor').style.opacity = $('telon').style.opacity = 0; for (const g of globos) g.hidden = true },
    aviso(t) { if (!t) return; const d = document.createElement('div'); d.textContent = t; const a = $('avisos'); a.append(d); while (a.children.length > 4) a.firstChild.remove(); setTimeout(() => d.remove(), 3800) },
    pintar(e) {
      const { J } = e
      if (cambia('vida', Math.round(J.vida))) { $('vida').style.transform = `scaleX(${J.vida / 100})`; $('vida').style.background = J.vida < 30 ? '#e5322d' : '#5bd06a' }
      if (cambia('chapa', e.pie ? -1 : Math.round(e.dano))) { $('chapa').parentElement.style.visibility = e.pie ? 'hidden' : ''; $('chapa').style.transform = `scaleX(${Math.max(0, 1 - e.dano / 100)})` }
      texto($('euros'), J.dinero.toLocaleString('es-ES') + ' €')
      if (cambia('est', J.estrellas)) $('estrellas').innerHTML = '<b>' + '★'.repeat(J.estrellas) + '</b>' + '★'.repeat(5 - J.estrellas)
      if (cambia('late', J.sinVer > 6 && J.estrellas > 0)) $('estrellas').classList.toggle('parpadea', antes.late)
      texto($('arma'), e.pie ? e.arma.nombre + (e.arma.fuego ? ` · ${J.balas[J.arma]}` : '') : '')
      const m = e.mision; ver($('mision'), Boolean(m)); if (m) { texto($('mision-n'), m.n); texto($('mision-t'), m.txt); const d = m.punto && Math.hypot(m.punto[0] - e.foco.x, m.punto[1] - e.foco.s); texto($('mision-c'), [m.cuenta, m.tiempo !== null && `${Math.floor(m.tiempo / 60)}:${String(Math.floor(m.tiempo % 60)).padStart(2, '0')}`, d > 25 && d < 1e6 && `${Math.round(d / 10) * 10} m`].filter(Boolean).join('  ·  ')) }
      const q = e.ofrece; ver($('oferta'), Boolean(q)); if (q && cambia('oferta', q.id)) { texto($('oferta-q'), q.quien); texto($('oferta-n'), q.n); texto($('oferta-t'), q.di); $('aceptar').innerHTML = `<kbd>G</kbd>Aceptar por ${q.paga} €` } if (!q) antes.oferta = null
      ver($('hacer'), Boolean(e.opcion)); if (e.opcion && cambia('hacer', e.opcion.txt)) $('hacer').innerHTML = '<kbd>E</kbd>' + e.opcion.txt; if (!e.opcion) antes.hacer = null
      const dolor = Math.max(J.golpeado * .8, J.vida < 30 ? .35 : 0); if (cambia('dolor', Math.round(dolor * 20))) $('dolor').style.opacity = dolor
      if (cambia('ko', e.ko) && e.ko) titular(e.ko === 'detenido' ? 'Detenido' : 'Fuera de combate')
      const telon = e.ko ? Math.min(1, Math.max(0, (1.2 - J.ko) / 1)) : e.fundido; if (cambia('telon', Math.round(telon * 30))) $('telon').style.opacity = telon
      // Bocadillos: los siete más cercanos que estén diciendo algo
      const W = innerWidth, H = innerHeight, hablan = e.gente.filter(p => p.dice).map(p => [p, Math.hypot(p.x - e.foco.x, p.y - e.foco.s)]).filter(a => a[1] < 24).sort((a, b) => a[1] - b[1])
      globos.forEach((g, i) => { const a = hablan[i]; if (!a) return ver(g, false); const s = e.sitioDe(a[0]); v.set(s.x, s.y + (a[0].ko ? .7 : 2.02) * a[0].escala, s.z).project(e.camara); if (v.z > 1 || Math.abs(v.x) > 1.05 || Math.abs(v.y) > 1.05) return ver(g, false); texto(g, a[0].dice.txt); ver(g, true); g.style.transform = `translate(${(v.x * .5 + .5) * W}px,${(-v.y * .5 + .5) * H}px) translate(-50%,-100%) scale(${Math.max(.72, 1.12 - a[1] / 45)})` })
      ver($('mirilla'), Boolean(e.apunta)); if (e.apunta) { let x = W / 2, y = H * .46; if (e.blanco) { const s = e.sitioDe(e.blanco); v.set(s.x, s.y + 1.25, s.z).project(e.camara); if (v.z < 1) { x = (v.x * .5 + .5) * W; y = (-v.y * .5 + .5) * H } } $('mirilla').style.transform = `translate(${x}px,${y}px)`; $('mirilla').classList.toggle('fija', Boolean(e.blanco)) }
      if (cambia('pie', e.pie)) document.body.classList.toggle('apie', e.pie)
    }, tactil,
  }
}
