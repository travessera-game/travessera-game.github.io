// Encargos y retos de todos los mapas. Cada misión es una lista de pasos; el motor no sabe de mapas: recibe posiciones y avisa de lo que toca.
// Pasos: ir, coger, coche (conseguir un modelo), noquear, escapar, seguir, puntos (contrarreloj), saltar, correr (velocidad), bailar, dianas
const S = { vila: [627, -660], sol: [573, -498], revolucio: [686, -406], virreina: [628, -146], lesseps: [-20, 20], llibertat: [284, -706], sardenya: [977, 610], fuster: [-57, 130], asturies: [466, -231], gran: [311, -551], torrente: [583, -39], lennon: [968, -381] }
export const LUGARES = S
const ir = (a, txt, mas) => ({ que: 'ir', a: S[a] ?? a, txt, ...mas }), coger = (a, txt, mas) => ({ que: 'coger', a: S[a] ?? a, txt, ...mas })
export const MISIONES = {
  gracia: [
    { id: 'pan', n: 'Pan caliente', de: 'gran', quien: 'Ramon, panadero', di: 'Se me ha roto la furgoneta y tengo tres bares esperando. ¿Me los llevas tú?', paga: 180, pasos: [coger('gran', 'Recoge las cajas de pan'), ir('sol', 'Lleva pan a la plaça del Sol', { tiempo: 75 }), ir('virreina', 'Ahora, a la plaça de la Virreina', { tiempo: 80 }), ir('llibertat', 'Última parada: mercat de la Llibertat', { tiempo: 110 })] },
    { id: 'taxi', n: 'Una noche al volante', de: 'lesseps', quien: 'Fátima, taxista', di: 'Estoy con la espalda fatal. Coge un taxi y hazme tres carreras; vamos a medias.', paga: 320, pasos: [{ que: 'coche', modelo: 'taxi', txt: 'Consigue un taxi' }, ir('asturies', 'Recoge al cliente en Astúries', { para: true }), ir('sardenya', 'Llévalo al Nou Sardenya', { para: true, tiempo: 150 }), ir('lennon', 'Otro cliente en la plaça de John Lennon', { para: true }), ir('fuster', 'A la biblioteca Jaume Fuster', { para: true, tiempo: 170 })] },
    { id: 'tunel', n: 'Por debajo de Lesseps', de: 'fuster', quien: 'Quim, mecánico', di: 'Dicen que nadie cruza el túnel dos veces en menos de un minuto y medio. ¿Te atreves?', paga: 250, pasos: [{ que: 'puntos', tiempo: 100, txt: 'Cruza los puntos a tiempo', lista: [[-150, -24], [-60, 33], [60, 150], S.lesseps, [-150, -24]] }] },
    { id: 'plaza', n: 'La plaza es de todos', de: 'virreina', quien: 'Berta, librera', di: 'Unos tipos llevan días molestando en la plaza de la Revolució y nadie les dice nada. Ve tú a decírselo.', paga: 300, pasos: [ir('revolucio', 'Ve a la plaça de la Revolució'), { que: 'noquear', n: 3, a: S.revolucio, txt: 'Echa a los tres de la plaza' }] },
    { id: 'pies', n: 'Pies, para qué os quiero', de: 'sol', quien: 'Un desconocido', di: 'Te apuesto trescientos a que no despistas a la policía.', paga: 300, pasos: [{ que: 'escapar', calor: 60, txt: 'Despista a la policía' }] },
    { id: 'sigue', n: 'Que no se escape', de: 'revolucio', quien: 'Clara, detective', di: 'Ese coche blanco lleva algo que es mío. Síguelo sin perderlo y dime dónde para.', paga: 350, pasos: [{ que: 'seguir', dura: 70, txt: 'No pierdas de vista el coche' }, ir('gran', 'Cuéntaselo a Clara en Gran de Gràcia')] },
    { id: 'urgencias', n: 'Urgencias', de: 'llibertat', quien: 'Júlia, enfermera', di: 'No damos abasto. Busca una ambulancia y ayúdanos con tres avisos.', paga: 420, pasos: [{ que: 'coche', modelo: 'ambulancia', txt: 'Consigue una ambulancia' }, ir('vila', 'Aviso en la plaça de la Vila', { para: true, tiempo: 110 }), ir('torrente', 'Aviso en la plaça de Manuel Torrente', { para: true, tiempo: 120 }), ir('fuster', 'Llévalos al punto de encuentro', { para: true, tiempo: 130 })] },
    { id: 'carrera', n: 'Vuelta al barrio', de: 'asturies', quien: 'Iván, corredor', di: 'Todo Gràcia, de punta a punta. Dos minutos y medio. Sin excusas.', paga: 400, pasos: [{ que: 'puntos', tiempo: 170, txt: 'Pasa por todos los puntos', lista: [S.asturies, S.virreina, S.torrente, S.lennon, S.revolucio, S.sol, S.gran, S.lesseps] }] },
    { id: 'maletin', n: 'El maletín', de: 'vila', quien: 'El Notari', di: 'Hay un maletín en la plaça de John Lennon. Cógelo, quítate de encima a quien venga detrás y tráemelo.', paga: 700, pasos: [coger('lennon', 'Recoge el maletín a pie', { pie: true }), { que: 'escapar', calor: 90, txt: 'Quítate de encima a la policía' }, ir('vila', 'Entrega el maletín en la plaça de la Vila')] },
    { id: 'turista', n: 'Guía por un día', de: 'torrente', quien: 'Una familia de Girona', di: '¡No conocemos el barrio! ¿Nos enseñas cuatro sitios, paseando?', paga: 220, pasos: [ir('virreina', 'A pie: plaça de la Virreina', { pie: true }), ir('revolucio', 'A pie: plaça de la Revolució', { pie: true }), ir('sol', 'A pie: plaça del Sol', { pie: true }), ir('vila', 'A pie: plaça de la Vila', { pie: true })] },
    { id: 'bus', n: 'Línea de barrio', de: 'sardenya', quien: 'Montse, conductora', di: 'Hoy no ha salido el bus. Si consigues un autobús, haz tú la línea. Con cuidado, eh.', paga: 380, pasos: [{ que: 'coche', modelo: 'bus', txt: 'Consigue un autobús' }, ir('lennon', 'Primera parada', { para: true }), ir('gran', 'Segunda parada: Gran de Gràcia', { para: true }), ir('lesseps', 'Final de línea: Lesseps', { para: true })] },
    { id: 'baile', n: 'Alma de fiesta', de: 'lennon', quien: 'Aina, música', di: 'Esta plaza está muerta. ¡Animemos a la gente! Tú baila, que ya vendrán.', paga: 150, pasos: [ir('sol', 'Ve a la plaça del Sol'), { que: 'bailar', dura: 8, a: S.sol, txt: 'Baila en la plaza (tecla 2)' }] },
  ],
  desierto: campo(['Contra el sol', 'Agua para el campamento', 'Vuelo rasante', 'A todo gas', 'Bidones viejos'], ['Dakota, piloto', 'El viejo del pozo', 'Rita, acróbata', 'Dakota, piloto', 'Un guardabosques']),
  jungla: campo(['Carrera de lianas', 'Medicinas perdidas', 'Saltos de rana', 'Barro volador', 'Limpieza del sendero'], ['Tomás, guía', 'Doctora Nubia', 'Los gemelos', 'Tomás, guía', 'La guarda del río']),
  nieve: campo(['Antes de la ventisca', 'Provisiones', 'Trampolín', 'Hielo rápido', 'Señales caídas'], ['Greta, rescate', 'El refugio alto', 'Nil, esquiador', 'Greta, rescate', 'La estación']),
}
function campo(n, q) {
  return [
    { id: 'crono', n: n[0], quien: q[0], di: 'Ocho puertas y poco más de un minuto. A ver qué sabes hacer.', paga: 250, pasos: [{ que: 'puntos', tiempo: 75, txt: 'Pasa por las ocho puertas', delante: [130, 260, 400, 540, 680, 830, 980, 1130] }] },
    { id: 'cajas', n: n[1], quien: q[1], di: 'Se han caído cinco cajas por el camino. Tráemelas y te pago bien.', paga: 280, pasos: [90, 210, 330, 470, 600].map((s, i) => ({ que: 'coger', delante: [s, [8, -11, 14, -7, 10][i]], txt: `Recoge la caja ${i + 1} de 5` })) },
    { id: 'saltos', n: n[2], quien: q[2], di: 'Tres saltos. De los de verdad, con las cuatro ruedas en el aire.', paga: 300, pasos: [{ que: 'saltar', n: 3, txt: 'Da tres buenos saltos' }] },
    { id: 'punta', n: n[3], quien: q[3], di: 'Ponlo a 150. Y aguántalo cinco segundos.', paga: 260, pasos: [{ que: 'correr', v: 41, dura: 5, txt: 'Mantén 150 km/h durante 5 segundos' }] },
    { id: 'dianas', n: n[4], quien: q[4], di: 'Hay seis bidones viejos tirados. Túmbalos como quieras: a golpes, a tiros o con el coche.', paga: 320, pasos: [{ que: 'dianas', tiempo: 120, txt: 'Tumba los seis bidones', delante: [70, 120, 180, 230, 290, 350] }] },
  ]
}

/* m: { mapa, guardado, J, azar, alSuelo(x, y) -> [x, y] en la calle, enCampo(ds, d) -> [x, y], matones(n, x, y) -> [personas], cocheSeguir() -> coche, delito(c), avisar(titulo, texto), pagar(n), bien(que), dar } */
export function crearMisiones(m) {
  const lista = MISIONES[m.mapa] ?? [], hechas = m.guardado.hechas ??= {}, clave = q => m.mapa + '.' + q.id
  let activa = null, espera = 0, aire = 0, contada = false
  const sitios = lista.map((q, i) => ({ q, p: q.de ? m.alSuelo(...S[q.de]) : m.enCampo(60 + i * 45, i % 2 ? 9 : -9) }))
  const paso = () => activa?.q.pasos[activa.i]
  function entrar() {
    const s = paso(); if (!s) return acabar(true)
    Object.assign(activa, { t: s.tiempo ?? 0, k: 0, d: 0 }); activa.punto = null
    if (s.a) activa.punto = s.pie || s.que === 'bailar' || s.que === 'noquear' ? s.a : m.alSuelo(...s.a)
    if (s.que === 'coger' && s.delante) activa.punto = m.enCampo(...s.delante)
    if (s.que === 'puntos') { activa.puntos = s.lista ? s.lista.map(p => m.alSuelo(...p)) : s.delante.map((d, i) => m.enCampo(d, i % 2 ? 3 : -3)); activa.punto = activa.puntos[0] }
    if (s.que === 'noquear') activa.malos = null
    if (s.que === 'escapar') { m.delito(s.calor); activa.gracia = 4 }
    if (s.que === 'seguir') activa.presa = null
    if (s.que === 'dianas') activa.dianas = s.delante.map((d, i) => ({ p: m.enCampo(d, [6, -8, 10, -5, 9, -10][i]), viva: true }))
    m.bien('paso')
  }
  function acabar(bien, porque) {
    const q = activa.q; activa = null; espera = 3
    if (bien) { const nueva = !hechas[clave(q)]; hechas[clave(q)] = (hechas[clave(q)] ?? 0) + 1; const paga = Math.round(q.paga * (nueva ? 1 : .4)); m.pagar(paga); m.avisar('Misión cumplida', `${q.n}: +${paga} €`); m.bien('mision') } else { m.avisar('Misión fallida', porque); m.bien('mal') }
  }
  const cerca = (j, p, r) => Math.hypot(j.x - p[0], j.y - p[1]) < r
  return {
    lista, sitios, hechas, get activa() { return activa }, clave,
    empezar(q) { activa = { q, i: 0 }; m.avisar(q.n, q.di, q.quien); entrar() },
    dejar(porque = 'La has dejado a medias') { if (activa) acabar(false, porque) },
    // j: { x, y, v, pie, modelo, aire, baila }
    avanzar(j, dt) {
      espera = Math.max(0, espera - dt); aire = j.aire ? aire + dt : 0; const s = paso()
      if (!s) return
      if (s.tiempo && (activa.t -= dt) < 0) return acabar(false, 'Se ha acabado el tiempo')
      const A = activa, sigue = () => { A.i++; entrar() }
      if (s.que === 'ir') { if (cerca(j, A.punto, s.pie ? 5 : 9) && (!s.pie || j.pie) && (!s.para || Math.abs(j.v) < 1.5)) sigue() }
      else if (s.que === 'coger') { if (cerca(j, A.punto, s.pie ? 2 : 4.5) && (!s.pie || j.pie)) { m.bien('recoge'); sigue() } }
      else if (s.que === 'coche') { if (j.modelo === s.modelo) sigue() }
      else if (s.que === 'puntos') { if (cerca(j, A.punto, 10)) { A.k++; m.bien('paso'); A.punto = A.puntos[A.k]; if (!A.punto) sigue() } }
      else if (s.que === 'noquear') { if (!A.malos) { if (cerca(j, A.punto, 32)) A.malos = m.matones(s.n, ...A.punto) } else { A.k = A.malos.filter(p => p.ko || p.vida <= 0 || p.fuera || p.vencido).length; A.malos.forEach(p => { if (p.ko) p.vencido = true }); if (A.k >= s.n) sigue() } }
      else if (s.que === 'escapar') { A.gracia -= dt; if (A.gracia < 0 && !m.J.estrellas) sigue() }
      else if (s.que === 'seguir') { if (!A.presa) { A.presa = m.cocheSeguir(); A.perdido = 0; return } const l = Math.hypot(A.presa.x - j.x, A.presa.y - j.y); A.punto = [A.presa.x, A.presa.y]; A.d += dt; A.perdido = l > 75 ? A.perdido + dt : 0; if (A.perdido > 6 || !m.sigueVivo(A.presa)) return acabar(false, 'Lo has perdido de vista'); if (A.d > s.dura) { A.presa.prisa = 1; sigue() } }
      else if (s.que === 'saltar') { if (aire > .45 && !contada) { contada = true; A.k++; m.bien('paso'); if (A.k >= s.n) sigue() } if (!j.aire) contada = false }
      else if (s.que === 'correr') { A.d = Math.abs(j.v) >= s.v ? A.d + dt : Math.max(0, A.d - dt * .5); if (A.d >= s.dura) sigue() }
      else if (s.que === 'bailar') { if (j.baila && cerca(j, A.punto, 30)) A.d += dt; if (A.d >= s.dura) sigue() }
      else if (s.que === 'dianas') { for (const q of A.dianas) if (q.viva && (!j.pie && Math.abs(j.v) > 3 && cerca(j, q.p, 1.9) || m.tocada(q.p))) { q.viva = false; q.cae = 0; A.k++; m.bien('diana') } if (A.k >= A.dianas.length) sigue(); else A.punto = A.dianas.filter(q => q.viva).sort((a, b) => Math.hypot(a.p[0] - j.x, a.p[1] - j.y) - Math.hypot(b.p[0] - j.x, b.p[1] - j.y))[0].p }
    },
    // La misión que se puede aceptar aquí mismo
    ofrece(j) { return activa || espera ? null : sitios.find(s => cerca(j, s.p, 6))?.q ?? null },
    // Textos y marcas para la pantalla y el mapa
    estado() {
      const s = paso(); if (!s) return null; const A = activa, m1 = { saltar: `${A.k} de ${s.n}`, noquear: A.malos ? `${A.k} de ${s.n}` : '', puntos: `${A.k} de ${A.puntos?.length}`, dianas: `${A.k} de ${A.dianas?.length}`, seguir: `${Math.max(0, Math.ceil(s.dura - A.d))} s`, correr: `${A.d.toFixed(1)} s`, bailar: `${Math.max(0, Math.ceil(s.dura - A.d))} s` }[s.que]
      return { n: A.q.n, txt: s.txt, cuenta: m1 ?? '', tiempo: s.tiempo ? Math.max(0, A.t) : null, punto: A.punto, puntos: A.puntos?.slice(A.k + 1, A.k + 3), dianas: A.dianas, pie: s.pie }
    },
    marcas: () => activa ? [] : sitios.map(s => ({ x: s.p[0], y: s.p[1], n: s.q.n, hecha: Boolean(hechas[clave(s.q)]) })),
  }
}
