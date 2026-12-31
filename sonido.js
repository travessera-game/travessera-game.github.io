// Todo el sonido se genera aquí, sin archivos: motor, derrape, golpes, disparos, sirenas, pasos, claxon, murmullo de la calle y una radio sencilla.
// Empieza con el primer toque o tecla (los navegadores no dejan antes).
export const EMISORAS = ['Radio apagada', 'Rumba de Gràcia', 'Neón FM', 'Terraza Chill']
export function crearSonido() {
  let c = null, sal, ruido, motor, viento, calle, sirena, derrape, volumen = .7, emisora = 0, paso = 0, proximo = 0, nota = 0, pie = 0, llueve = 0, agua
  function abrir() {
    if (c) { if (c.state === 'suspended') c.resume(); return }
    const A = window.AudioContext ?? window.webkitAudioContext; if (!A) return
    c = new A(); const lim = c.createDynamicsCompressor(); sal = c.createGain(); sal.gain.value = volumen; sal.connect(lim).connect(c.destination)
    ruido = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = ruido.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    const bucle = (tipo, f, q = 1) => { const s = c.createBufferSource(), fi = c.createBiquadFilter(), g = c.createGain(); s.buffer = ruido; s.loop = true; fi.type = tipo; fi.frequency.value = f; fi.Q.value = q; g.gain.value = 0; s.connect(fi).connect(g).connect(sal); s.start(); return { fi, g } }
    viento = bucle('bandpass', 500, .6); agua = bucle('bandpass', 3400, .35); calle = bucle('bandpass', 420, .5); derrape = bucle('bandpass', 1500, 3.5)
    motor = { g: c.createGain(), fi: c.createBiquadFilter(), o: [1, .5, 1.5].map((k, i) => { const o = c.createOscillator(); o.type = i ? 'sawtooth' : 'square'; o.k = k; return o }) }; motor.g.gain.value = 0; motor.fi.type = 'lowpass'; motor.fi.frequency.value = 400; motor.o.forEach((o, i) => { const g = c.createGain(); g.gain.value = [.35, .5, .16][i]; o.connect(g).connect(motor.fi); o.start() }); motor.fi.connect(motor.g).connect(sal)
    sirena = { o: c.createOscillator(), g: c.createGain() }; sirena.o.type = 'triangle'; sirena.g.gain.value = 0; sirena.o.connect(sirena.g).connect(sal); sirena.o.start()
  }
  for (const e of ['pointerdown', 'keydown']) addEventListener(e, abrir)
  document.addEventListener('visibilitychange', () => { if (c) document.hidden ? c.suspend() : c.resume() })
  const tono = (f, t, dura, vol, tipo = 'sine', hasta) => { const o = c.createOscillator(), g = c.createGain(); o.type = tipo; o.frequency.setValueAtTime(f, t); if (hasta) o.frequency.exponentialRampToValueAtTime(hasta, t + dura); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + dura); o.connect(g).connect(sal); o.start(t); o.stop(t + dura + .02) }
  const soplo = (tipo, f, t, dura, vol, hasta) => { const s = c.createBufferSource(), fi = c.createBiquadFilter(), g = c.createGain(); s.buffer = ruido; fi.type = tipo; fi.frequency.setValueAtTime(f, t); if (hasta) fi.frequency.exponentialRampToValueAtTime(hasta, t + dura); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dura); s.connect(fi).connect(g).connect(sal); s.start(t, Math.random()); s.stop(t + dura + .02) }
  const S = {
    trueno: t => { soplo('lowpass', 420, t, 2.8, 1.1, 60); soplo('lowpass', 160, t + .35, 2.6, 1); tono(58, t, 1.8, .35, 'sine', 30) }, cohete: t => { soplo('lowpass', 900, t, .8, .32, 90); soplo('highpass', 4200, t + .22, .7, .05) },
    golpe: t => { soplo('lowpass', 900, t, .11, .7, 160); tono(140, t, .13, .5, 'sine', 55) }, tiro: t => { soplo('lowpass', 7000, t, .28, 1, 260); tono(170, t, .16, .7, 'square', 45) }, choque: t => { soplo('lowpass', 2600, t, .4, .9, 200); soplo('highpass', 3200, t + .03, .3, .25); tono(90, t, .25, .6, 'sine', 38) },
    turbo: t => { soplo('bandpass', 500, t, 1.5, .8, 3200); soplo('lowpass', 1400, t, 2.1, .5, 300); tono(90, t, 1.6, .25, 'sawtooth', 210) },
    recoge: t => { tono(880, t, .1, .2, 'triangle'); tono(1318, t + .08, .18, .2, 'triangle') }, paso: t => { tono(660, t, .12, .18, 'triangle'); tono(990, t + .1, .2, .18, 'triangle') }, mision: t => [523, 659, 784, 1047].forEach((f, i) => tono(f, t + i * .13, .5, .2, 'triangle')), mal: t => [392, 330, 262].forEach((f, i) => tono(f, t + i * .2, .5, .2, 'triangle')),
    diana: t => { tono(420, t, .3, .35, 'square', 180); soplo('bandpass', 2400, t, .2, .4) }, claxon: t => { tono(415, t, .38, .22, 'sawtooth'); tono(523, t, .38, .2, 'sawtooth') }, puerta: t => { soplo('lowpass', 700, t, .09, .6); tono(110, t, .1, .3, 'sine', 60) }, menu: t => tono(740, t, .06, .1, 'triangle'), pisada: t => soplo('lowpass', 520, t, .07, .16, 160), recarga: t => { soplo('highpass', 2600, t, .05, .3); soplo('highpass', 1900, t + .14, .05, .3) }, alarma: t => { for (let i = 0; i < 6; i++) tono(i % 2 ? 980 : 740, t + i * .22, .2, .12, 'square') },
  }
  // Radio: cuatro compases que se van repitiendo con variaciones
  const RADIO = [null,
    { bpm: 104, a: [57, 53, 55, 52], k: [1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0, 1, 0], palmas: true, tipo: 'triangle', esc: [0, 3, 7, 12, 10, 7, 3, 5] },
    { bpm: 92, a: [45, 41, 48, 43], k: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], tipo: 'sawtooth', esc: [0, 7, 12, 15, 12, 7, 19, 15], bajo: true },
    { bpm: 78, a: [50, 57, 53, 48], k: [1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0], tipo: 'sine', esc: [0, 4, 7, 11, 14, 11, 7, 4], bajo: true }]
  function radio(baja) {
    const r = RADIO[emisora]; if (!r) return; const dur = 60 / r.bpm / 4, v = baja ? .35 : 1; if (proximo < c.currentTime) proximo = c.currentTime + .05
    while (proximo < c.currentTime + .25) {
      const k = nota % 16, comp = Math.floor(nota / 16), raiz = r.a[comp % 4], hz = n => 440 * 2 ** ((n - 69) / 12), t = proximo
      if (r.k[k]) { tono(120, t, .16, .34 * v, 'sine', 42) } if (k % 8 === 4) soplo('highpass', 1700, t, .12, .15 * v); if (r.palmas && [3, 6, 10, 12, 14].includes(k)) soplo('bandpass', 1500, t, .06, .3 * v); if (k % 2 === 0) soplo('highpass', 7000, t, .035, .06 * v)
      if (r.bajo && k % 4 === 0) tono(hz(raiz - 12), t, dur * 3.4, .16 * v, 'triangle'); if ((k * 5 + comp * 3) % 8 < 5) tono(hz(raiz + 12 + r.esc[(k + comp) % 8]), t, dur * (r.palmas ? 1.2 : 2.6), .055 * v, r.tipo); if (k === 0) for (const q of [0, r.palmas ? 3 : 4, 7]) tono(hz(raiz + q), t, dur * 14, .035 * v, r.tipo)
      nota++; proximo += dur
    }
  }
  return {
    toca(n) { if (c?.state === 'running') S[n]?.(c.currentTime) }, lluvia(v) { llueve = v }, volumen(v) { volumen = v; if (sal) sal.gain.value = v },
    emisora(k) { emisora = (k ?? emisora + 1) % EMISORAS.length; nota = 0; return EMISORAS[emisora] },
    callar() { if (c) for (const p of [motor, viento, calle, derrape, agua, sirena]) p.g.gain.setTargetAtTime(0, c.currentTime, .05) },
    // e: { dentro, v, gas, patina (metros por segundo de lado), tierra, ciudad, sirena: 0..1 cercanía, pasos: ritmo, silencio, grave }
    mover(e, dt) {
      if (c?.state !== 'running') return
      const t = c.currentTime, v = Math.abs(e.v), pon = (p, x, k = .08) => p.setTargetAtTime(x, t, k), marcha = Math.min(5, Math.floor(v / 9)), rev0 = e.dentro ? .22 + (v - marcha * 9) / 9 * .55 + marcha * .05 + Math.max(0, e.gas) * .12 : 0, rev = e.dentro && e.rpm ? .1 + e.rpm / 6200 * .95 : rev0
      motor.o.forEach(o => pon(o.frequency, (38 + rev * 118) * o.k * (e.grave ? .62 : 1), .05)); pon(motor.fi.frequency, 240 + rev * 1500 + Math.max(0, e.gas) * 700); pon(motor.g.gain, e.dentro && !e.silencio ? .05 + .06 * rev + .035 * Math.max(0, e.gas) : 0)
      pon(agua.g.gain, e.silencio ? 0 : llueve * (e.dentro ? .05 : .085), .4); pon(viento.g.gain, e.silencio ? 0 : Math.min(.1, v * v * .00007) + (e.ciudad ? 0 : .022)); pon(calle.g.gain, e.ciudad && !e.silencio ? .032 : 0, .5); pon(derrape.fi.frequency, e.tierra ? 620 : 1500); derrape.fi.Q.value = e.tierra ? .8 : 3.5; pon(derrape.g.gain, e.dentro && !e.silencio ? Math.min(.16, Math.max(0, e.patina - 2) * .03) : 0)
      pon(sirena.o.frequency, 620 + 330 * (.5 + .5 * Math.sin(t * 4.2)), .03); pon(sirena.g.gain, e.silencio ? 0 : .11 * (e.sirena ?? 0) ** 1.5, .15)
      if (e.pasos > .2) { pie += dt * e.pasos * 1.35; if (pie > 1) { pie = 0; S.pisada(t) } }
      if (e.dentro && !e.silencio) radio(v > 25); else proximo = 0
    },
  }
}
