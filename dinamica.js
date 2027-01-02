// Conducción realista (modo libre y carreras de campo): modelo de bicicleta con peso que se traslada, neumáticos que se saturan, motor con marchas y freno de mano.
// Usa los campos de siempre (v = velocidad a lo largo de dir) y añade r (giro del coche, rad/s), marcha, rpm, ax y ay (aceleraciones, m/s²), patinan (0..1) y volante (rad de las ruedas delanteras).
import { MOJADO } from './hora.js'
const G = 9.81, limitar = (n, a, b) => Math.min(b, Math.max(a, n)), corto = a => a - 6.283185 * Math.round(a / 6.283185)
// masa kg, potencia kW, par Nm, batalla m, reparto = parte del peso delante, alto = centro de gravedad m, tira = eje motriz (0 delante .. 1 detrás), aire = Cx·S
export const FICHA = {
  urbano: { masa: 1180, kW: 81, par: 175, L: 2.46, reparto: .61, alto: .54, tira: 0, aire: .66 }, hatchback: { masa: 1230, kW: 85, par: 190, L: 2.5, reparto: .61, alto: .54, tira: 0, aire: .67 }, taxi: { masa: 1390, kW: 90, par: 200, L: 2.6, reparto: .6, alto: .56, tira: 0, aire: .68 },
  suv: { masa: 1690, kW: 118, par: 310, L: 2.67, reparto: .57, alto: .68, tira: .45, aire: .86 }, jeep: { masa: 1750, kW: 125, par: 320, L: 2.48, reparto: .53, alto: .74, tira: .5, aire: 1.05 }, furgoneta: { masa: 1650, kW: 84, par: 260, L: 2.76, reparto: .58, alto: .74, tira: 0, aire: 1.02 },
  todoterreno: { masa: 1950, kW: 140, par: 420, L: 2.56, reparto: .52, alto: .78, tira: .5, aire: 1.15 },
  buggy: { masa: 780, kW: 90, par: 180, L: 2.65, reparto: .42, alto: .5, tira: 1, aire: .8 }, policia: { masa: 1420, kW: 110, par: 250, L: 2.6, reparto: .6, alto: .56, tira: 0, aire: .7 }, ambulancia: { masa: 3300, kW: 125, par: 380, L: 3.9, reparto: .5, alto: .95, tira: 1, aire: 2 }, scooter: { masa: 235, kW: 15, par: 23, L: 1.32, reparto: .45, alto: .5, tira: 1, aire: .42 }, maxi: { masa: 265, kW: 25, par: 34, L: 1.32, reparto: .46, alto: .5, tira: 1, aire: .44 }, moto: { masa: 190, kW: 12, par: 18, L: 1.3, reparto: .46, alto: .5, tira: 1, aire: .4 }, // con quien la lleva
  bici: { masa: 104, kW: .8, par: 6.5, L: 1.12, reparto: .42, alto: .6, tira: 1, aire: 1.3 }, monovolumen: { masa: 2100, kW: 130, par: 360, L: 3, reparto: .55, alto: .72, tira: 0, aire: 1 }, bus: { masa: 13500, kW: 210, par: 1150, L: 6, reparto: .38, alto: 1.15, tira: 1, aire: 4.2 },
}
// Coche de las carreras de campo: motor de sobra y tracción a las cuatro
export const RALI = { masa: 1450, kW: 430, par: 980, L: 2.5, reparto: .52, alto: .56, tira: .58, aire: .2 }
const SUELOS = { asfalto: { mu: 1.02, roce: .013, sucio: .0006 }, adoquin: { mu: .8, roce: .02, sucio: .002 }, acera: { mu: .86, roce: .05, sucio: .012 } }
const CAMBIO = [3.6, 2.05, 1.38, 1.03, .82], FINAL = 4.05, RADIO = .31, PASO = 1 / 240
// Fuerza lateral de un eje: crece con el ángulo de deriva, llega al máximo hacia los 7° y luego cae un poco
// En tierra, arena o nieve el máximo llega mucho más tarde (rig bajo): el coche avisa y se puede llevar cruzado
const goma = (alfa, carga, mu, rig = 10.5) => -mu * carga * Math.sin(1.42 * Math.atan(rig * alfa))

// plano: { superficie(x, s) → nombre o { mu, roce, sucio, rig }, ficha, empuje y punta (tope de aceleración, m/s² y m/s), sinAtras }
export function conducirReal(c, mando, plano, dt, avanzar) {
  const f = plano.ficha ?? FICHA[c.modelo ?? c.tipo] ?? FICHA.urbano, t = c.tune ?? {}, pisa = plano.superficie(c.x, c.s), s = pisa?.mu ? pisa : SUELOS[pisa] ?? SUELOS.asfalto, rig = s.rig, tc = (t.deriva ?? 1) > 1.5 ? 0 : .26, agarre = limitar(t.agarre ?? 1, .55, 1.25)
  const mu = s.mu * agarre * (plano.ficha ? 1 : 1 - .3 * MOJADO.value), W = f.masa * G, b = f.L * f.reparto, a = f.L - b, Iz = f.masa * a * b * 1.08, par = f.par * limitar(t.acelera ?? 1, .7, 1.4) * (c.averia ? .25 : 1), kW = f.kW * limitar(t.acelera ?? 1, .7, 1.4)
  c.r ??= 0; c.ax ??= 0; c.ay ??= 0; c.marcha ??= 1; c.rpm ??= 900; c.corte ??= 0; c.volante ??= 0; c.patinan = 0; c.clavadas = Boolean(mando.mano) && !c.aire; c.sucio = limitar(c.sucio + s.sucio * Math.abs(c.v) * dt / 5, 0, 1)
  const pedalG = Math.max(0, mando.gas), pedalF = Math.max(0, -mando.gas), teclado = !mando.fino
  // El pedal del teclado no es todo o nada: sube deprisa, no de golpe
  c.pisaG = teclado ? limitar(c.pisaG + limitar(pedalG - (c.pisaG ?? 0), -6 * dt, 2.6 * dt) || 0, 0, 1) : pedalG; c.pisaF = teclado ? limitar((c.pisaF ?? 0) + limitar(pedalF - (c.pisaF ?? 0), -8 * dt, 3.6 * dt), 0, 1) : pedalF
  if (!c.aire) {
    // Atrás: con el coche parado, el freno mete la marcha atrás
    const v0 = c.v * Math.cos(corto(c.dir - c.ang)); if (v0 > .6 || pedalG) c.atrasMetida = false; else if (pedalF && Math.abs(v0) < .5 && !plano.sinAtras) c.atrasMetida = true
    const gas = c.atrasMetida ? c.pisaF : c.pisaG, freno = c.atrasMetida ? c.pisaG : c.pisaF, sentido = c.atrasMetida ? -1 : 1
    // Volante: el tope baja con la velocidad hasta lo que la goma aguanta, con un poco de más para poder pasarse
    const v = Math.abs(v0), tope = Math.min(plano.sinAtras ? .4 : .61, f.L * mu * G * 1.15 / Math.max(4, v * v) + (mando.fino ? .13 : .085)), quiere = mando.giro * tope, manos = teclado ? (Math.abs(quiere) < Math.abs(c.volante) || quiere * c.volante < 0 ? 2.6 : 1.55) / (1 + v / 45) : 5
    let vx = c.v * Math.cos(corto(c.dir - c.ang)), vy = c.v * Math.sin(corto(c.dir - c.ang)), resto = dt, peor = 0, tiraMax = 0, axM = 0, ayM = 0, n = 0
    while (resto > 1e-6) {
      const h = Math.min(PASO, resto); resto -= h; n++; c.volante += limitar(quiere - c.volante, -manos * h, manos * h)
      const d = c.volante, ux = Math.abs(vx), sg = vx < 0 ? -1 : 1, pasa = c.ax * f.masa * f.alto / f.L, Ff = Math.max(.12 * W, W * f.reparto - pasa), Fr = Math.max(.12 * W, W * (1 - f.reparto) + pasa)
      // Motor
      c.corte = Math.max(0, c.corte - h); const rel = CAMBIO[c.marcha - 1] * FINAL, giro = ux / RADIO * rel * 9.549, patinaEmb = c.marcha === 1 || c.atrasMetida ? 1000 + 1500 * gas : 850; c.rpm += (Math.max(patinaEmb, giro) - c.rpm) * Math.min(1, 14 * h)
      if (!c.atrasMetida && !c.corte) { if (giro > 2300 + 3700 * gas && c.marcha < 5) { c.marcha++; c.corte = .22 } else if (c.marcha > 1 && giro < 1250 + 1500 * gas * gas) { c.marcha--; c.corte = .12 } } else if (c.atrasMetida) c.marcha = 1
      const x = (c.rpm - 3900) / 5200, motor = Math.min(par * Math.max(0, 1 - x * x), kW * 9549 / Math.max(900, c.rpm)), tira = c.corte ? 0 : motor * rel * .9 / RADIO, empuje = gas * (plano.empuje ? Math.min(tira, f.masa * plano.empuje * (t.acelera ?? 1) * Math.max(0, 1 - ux / plano.punta)) : tira) * (c.atrasMetida ? .8 * Math.max(0, 1 - ux / 9) : 1) * sentido, retiene = gas < .05 && ux > 1.2 ? -sg * f.masa * (.35 + .16 * CAMBIO[c.marcha - 1]) : 0
      // Frenos: 66 % delante y ABS, que deja algo de agarre para girar
      const pide = freno * mu * W * 1.12, bf = Math.min(pide * .66, mu * Ff * .93), br = Math.min(pide * (rig ? .2 : .34), mu * Fr * (rig ? .6 : .88)), mano = mando.mano ? mu * Fr * .82 : 0, roza = Math.min(1, ux / .5) * sg
      let xf = (empuje + retiene) * (1 - f.tira) - bf * roza, xr = (empuje + retiene) * f.tira - Math.max(br, mano) * roza; const pf = Math.abs(xf) / (mu * Ff), pr = Math.abs(xr) / (mu * Fr); tiraMax = Math.max(tiraMax, pf, pr); { const k = plano.ficha ? .94 - tc * Math.min(1, Math.abs(d) / tope) : .94; xf = limitar(xf, -mu * Ff, mu * Ff * k); xr = limitar(xr, -mu * Fr, mu * Fr * k) } // en tierra, el control de tracción guarda agarre para girar
      const queda = p => Math.sqrt(Math.max(.06, 1 - Math.min(1, p) ** 2)), base = Math.max(ux, 2.2), af = Math.atan2(vy + a * c.r, base) - d * sg, ar = Math.atan2(vy - b * c.r, base)
      const yf = goma(af, Ff, mu, rig) * queda(pf), yr = goma(ar, Fr, mu * (mando.mano ? .5 : rig && tc ? 1.14 : 1.03), rig) * queda(mando.mano ? .4 : pr); peor = Math.max(peor, Math.abs(ar) * Math.min(1, ux / 4), Math.abs(af) * Math.min(1, ux / 6) * .8)
      const cd = Math.cos(d), sd = Math.sin(d), cuesta = -W * Math.sin(c.cabeceo ?? 0), ladea = -W * Math.sin(c.balanceo ?? 0) * Math.min(1, ux / 3), aire = .6 * f.aire * vx * ux + s.roce * W * roza
      const fx = xf * cd - yf * sd + xr - aire + cuesta, fy = yf * cd + xf * sd + yr + ladea; let ax = fx / f.masa, ay = fy / f.masa, gira = (a * (yf * cd + xf * sd) - b * yr) / Iz
      if (!mando.mano && Math.abs(ar) > (rig ? .2 : .12)) gira -= c.r * (rig ? 2.6 : 1.6) // control de estabilidad, suave
      // Parado: el rozamiento sujeta el coche, también en cuesta
      if (ux < .25 && !gas && Math.abs(fx) < mu * W * .9) { vx = vy = c.r = 0; ax = ay = 0; c.ax *= .9; break }
      const antes = vx; vx += (ax + vy * c.r) * h; if (rig) vx -= vx * Math.max(0, Math.abs(af) - .11) * 4.6 * Math.min(1, ux / 15) * h; /* pasarse de curva en tierra es arar: las ruedas de delante empujan suelo */ vy += (ay - vx * c.r) * h; c.r += gira * h; if (rig && !c.atrasMetida) { const m = (mando.mano ? 2.2 : 1.25) * mu * G / Math.max(6, ux) + .12, cruza = Math.atan2(vy, Math.max(3, ux)); c.r = limitar(c.r, -m, m); if (Math.abs(cruza) > .2 && !mando.mano && tc) c.r += (cruza - Math.sign(cruza) * .2) * 11 * h } /* en tierra se va cruzado sin acabar en trompo; en Simulación, nadie ayuda */ if (freno && antes * vx < 0) vx = 0
      // Muy despacio la goma no desliza: manda la geometría
      const k = limitar((3.2 - ux) / 2.2, 0, 1); if (k) { const rk = vx * Math.tan(d) / f.L; c.r += (rk - c.r) * k * Math.min(1, 30 * h); vy += (b * c.r - vy) * k * Math.min(1, 30 * h) }
      c.ang = corto(c.ang + c.r * h)
      c.ax += (ax - c.ax) * Math.min(1, 14 * h); axM += ax; ayM += vx * c.r
    }
    n ||= 1; c.ay += (ayM / n - c.ay) * Math.min(1, 12 * dt); c.patinan = limitar((peor - .11) / .2, 0, 1) || (tiraMax > 1.02 && Math.abs(vx) < 9 ? .4 : 0)
    const signo = vx < 0 ? -1 : 1; c.v = signo * Math.hypot(vx, vy); c.dir = corto(c.ang + Math.atan2(vy * signo, vx * signo)); c.giro = c.volante / .45; c.limpio = c.patinan < .12
  } else { c.r *= Math.exp(-.3 * dt); c.ang = corto(c.ang + c.r * dt); c.ax *= .95 }
  const v = c.v; avanzar(c, plano, dt); if (Math.abs(c.v - v) > .4) c.r *= .5 // un golpe frena también el giro
}

// Balanceo de la carrocería sobre los muelles. ax y ay = aceleraciones (m/s²: adelante y a la derecha). Devuelve { p, r }: morro arriba y tumbada a la izquierda, en radianes
export function mecer(c, ax, ay, dt, blando = 1) {
  const m = c.mece ??= { p: 0, r: 0, vp: 0, vr: 0 }; let q = Math.min(dt, .1)
  while (q > 1e-6) { const h = Math.min(.008, q); q -= h; m.vp += (81 * (limitar(ax / G, -1.2, 1.2) * .052 * blando - m.p) - 7 * m.vp) * h; m.p += m.vp * h; m.vr += (90 * (limitar(ay / G, -1.2, 1.2) * .075 * blando - m.r) - 7.5 * m.vr) * h; m.r += m.vr * h }
  return m
}
