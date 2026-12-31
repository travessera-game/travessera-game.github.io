// Nieve profunda. Un lienzo (render target) sigue al jugador visto desde arriba: ruedas, bajos del coche y botas pintan en él,
// y una malla fina de nieve se hunde donde está pintado. R = cuánto se ha hundido (0 a 1), G = el reborde que se levanta al lado.
// El resto del monte se dibuja ya con la misma altura de nieve encima (relieve.js: capa), así que no hay escalón entre una cosa y otra.
import { BufferAttribute, BufferGeometry, CustomBlending, DataTexture, FloatType, HalfFloatType, LinearFilter, MaxEquation, Mesh, NearestFilter, NoBlending, OneFactor, OrthographicCamera, PlaneGeometry, RGFormat, RGBAFormat, Scene, ShaderMaterial, Vector2, Vector4, WebGLRenderTarget, Sphere } from 'three'
import { centro } from './trazado.js'
import { LADO, CELDA, N, mod, crearTabla } from './nieve_tabla.js'
import { manto as material, HUECO_NIEVE as hueco } from './terreno.js'

const MARCAS = 220
const reja = v => Math.round(v / .25) * .25 // todo salta de 25 en 25 cm: el lienzo se desplaza píxeles enteros y no se emborrona

export function crearManto(escena, renderer) {
  const tabla = crearTabla(), alturas = new DataTexture(tabla.datos, N, N, RGBAFormat, FloatType); alturas.minFilter = alturas.magFilter = NearestFilter
  const U = material.manto; U.uAlturas.value = alturas
  const camara = new OrthographicCamera(-1, 1, 1, -1, 0, 1), escenaCopia = new Scene(), escenaMarcas = new Scene()
  let A, B, px = 0, cx = null, cs = null, malla, medio = 0, activo = false, nevada = 0, previas = [], pisada = { x: 1e9, s: 0, lado: 1 }
  // 1. Desplaza lo pintado al moverse el jugador; la nevada lo va tapando
  const copia = new ShaderMaterial({ blending: NoBlending, depthTest: false, depthWrite: false, uniforms: { uAntes: { value: null }, uPaso: { value: new Vector2() }, uTapa: { value: 0 } },
    vertexShader: 'void main() { gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: 'uniform sampler2D uAntes; uniform vec2 uPaso; uniform float uTapa; void main() { ivec2 p = ivec2(gl_FragCoord.xy) + ivec2(uPaso), n = textureSize(uAntes, 0); gl_FragColor = any(lessThan(p, ivec2(0))) || any(greaterThanEqual(p, n)) ? vec4(0.) : max(texelFetch(uAntes, p, 0) - uTapa, 0.); }' })
  const lamina = new Mesh(new PlaneGeometry(2, 2), copia); lamina.frustumCulled = false; escenaCopia.add(lamina)
  // 2. Marcas nuevas: cada una es un tramo a-b con su ancho, su hondura y su dibujo (0 rueda, 1 bajos, 2 bota)
  const pos = new BufferAttribute(new Float32Array(MARCAS * 4 * 2), 2), tramo = new BufferAttribute(new Float32Array(MARCAS * 4 * 4), 4), forma = new BufferAttribute(new Float32Array(MARCAS * 4 * 4), 4), caras = []
  for (let i = 0; i < MARCAS; i++) caras.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3)
  const geo = new BufferGeometry().setAttribute('position', pos).setAttribute('aTramo', tramo).setAttribute('aForma', forma).setIndex(caras)
  const sello = new ShaderMaterial({ transparent: true, blending: CustomBlending, blendEquation: MaxEquation, blendSrc: OneFactor, blendDst: OneFactor, depthTest: false, depthWrite: false, side: 2,
    vertexShader: `attribute vec4 aTramo, aForma; varying vec2 vP; varying vec4 vT, vF; void main() { vP = position.xy; vT = aTramo; vF = aForma; gl_Position = vec4(position.xy / ${(LADO / 2).toFixed(1)}, 0., 1.); }`,
    fragmentShader: `varying vec2 vP; varying vec4 vT, vF; void main() {
      vec2 e = vT.zw - vT.xy; float L = max(length(e), 1e-4); vec2 u = e / L, q = vP - vT.xy; float a = dot(q, u), d; float hondo = vF.y;
      if (vF.z > 1.5) { vec2 k = vec2(dot(q, vec2(u.y, -u.x)), a - L * .5); d = length(k * vec2(1., .5 + .12 * step(0., k.y))) / vF.x; hondo *= mix(1., .82, smoothstep(.02, .0, abs(k.y + .035))); } // bota: suela alargada con el puente algo más alto
      else { d = length(q - u * clamp(a, 0., L)) / vF.x; if (vF.z < .5) hondo *= .93 + .07 * sin((vF.w + a) * 52. + abs(dot(q, vec2(u.y, -u.x))) * 34.); } // rueda: dibujo del taco
      float borde = vF.z > .5 && vF.z < 1.5 ? .45 : .22; gl_FragColor = vec4(hondo * (1. - smoothstep(1. - borde, 1. + borde * .35, d)), (vF.z > .5 && vF.z < 1.5 ? .55 : vF.z > 1.5 ? .35 : 1.) * exp(-pow((d - 1.42) / .3, 2.)), 0., 1.); }` })
  const sellos = new Mesh(geo, sello); sellos.frustumCulled = false; geo.boundingSphere = new Sphere(); escenaMarcas.add(sellos)
  let n = 0
  function marca(ax, as, bx, bs, ancho, hondo, tipo, dist = 0) {
    if (n >= MARCAS) return; const m = ancho * 2.4 + (tipo > 1 ? ancho * 2 : 0), dx = bx - ax, ds = bs - as, l = Math.hypot(dx, ds) || 1, ux = dx / l * m, us = ds / l * m, k = n++ * 4
    ;[[ax - ux - us, as - us + ux], [ax - ux + us, as - us - ux], [bx + ux + us, bs + us - ux], [bx + ux - us, bs + us + ux]].forEach(([x, s], i) => { pos.setXY(k + i, x, s); tramo.setXYZW(k + i, ax, as, bx, bs); forma.setXYZW(k + i, ancho, hondo, tipo, dist) })
  }

  function rehacer(calidad) {
    const lado = calidad.nieve?.[0] ?? 40, paso = calidad.nieve?.[1] ?? .25, k = calidad.nieve?.[2] ?? 1024
    if (malla && malla.userData.clave === lado + '/' + paso && px === k) return
    if (px !== k) { A?.dispose(); B?.dispose(); px = k; [A, B] = [0, 1].map(() => { const t = new WebGLRenderTarget(k, k, { format: RGFormat, type: HalfFloatType, depthBuffer: false, minFilter: LinearFilter, magFilter: LinearFilter }); return t }); cx = null }
    if (malla) { escena.remove(malla); malla.geometry.dispose() }
    const c = lado / paso + 1, p = new Float32Array(c * c * 3), nor = new Float32Array(c * c * 3), idx = new Uint32Array((c - 1) * (c - 1) * 6); let q = 0
    for (let i = 0; i < c; i++) for (let j = 0; j < c; j++) { const v = (i * c + j) * 3; p[v] = j * paso - lado / 2; p[v + 2] = lado / 2 - i * paso; nor[v + 1] = 1; if (i < c - 1 && j < c - 1) { const a = i * c + j; idx.set([a, a + 1, a + c, a + 1, a + c + 1, a + c], q); q += 6 } }
    malla = new Mesh(new BufferGeometry().setAttribute('position', new BufferAttribute(p, 3)).setAttribute('normal', new BufferAttribute(nor, 3)).setIndex(new BufferAttribute(idx, 1)), material)
    malla.frustumCulled = false; malla.receiveShadow = true; malla.visible = activo; malla.userData.clave = lado + '/' + paso; medio = lado / 2; escena.add(malla)
  }

  return {
    calidad: rehacer,
    cambiar(si) { activo = Boolean(si); cx = null; previas = []; pisada.x = 1e9; tabla.vaciar(); hueco.value.set(0, 0, 0, 0); if (malla) malla.visible = activo },
    // foco: a quien sigue la cámara cenital. coches: vistas (trocha, eje, radio); pie: el jugador si va andando
    mover(foco, coches, carrera, pie, base, dt) {
      if (!activo || !malla) return
      const { suelo } = carrera , ancha = carrera.mapa.hielo === false ? .19 : .155, x = reja(foco.x), s = reja(foco.s), t = px / LADO
      if (tabla.poner(suelo, x, s)) alturas.needsUpdate = true
      n = 0; nevada += dt; const salto = cx === null || Math.abs(x - cx) > LADO || Math.abs(s - cs) > LADO, L = (a, b) => [a - x, b - s]
      carrera.coches.forEach((c, i) => {
        const v = coches[i], cerca = Math.abs(c.x - x) < 31 && Math.abs(c.s - s) < 31
        if (!cerca || c.aire || !v) { previas[i] = null; return }
        const sen = Math.sin(c.ang), cos = Math.cos(c.ang), en = (l, d) => [c.x + sen * l + cos * d, c.s + cos * l - sen * d], antes = previas[i], capa = suelo.capa(c.x - centro(c.s), c.s)
        const puntos = [[-v.eje, -v.trocha], [-v.eje, v.trocha], [v.eje, -v.trocha], [v.eje, v.trocha], [-1.9, 0], [1.9, 0]].map(q => en(...q)), avance = antes ? Math.hypot(c.x - antes.x, c.s - antes.s) : 0
        if (antes && avance < .04) return
        const dist = (antes?.dist ?? 0) + avance
        puntos.forEach((p, k) => {
          const a = antes && avance < 9 ? antes.puntos[k] : p
          if (k < 4) marca(...L(...a), ...L(...p), ancha, 1 - suelo.flota(p[0] - centro(p[1]), p[1]), 0, dist)
          else if (capa > .3) marca(...L(...a), ...L(...p), .72, Math.max(0, 1 - .3 / capa), 1) // los bajos aplanan lo que pasa de 30 cm
        })
        previas[i] = { x: c.x, s: c.s, puntos, dist }
      })
      if (pie) {
        const d = Math.hypot(pie.x - pisada.x, pie.s - pisada.s), largo = Math.abs(pie.v) > 3 ? 1.05 : .62
        if (d > largo) { const sen = Math.sin(pie.dir), cos = Math.cos(pie.dir), l = pisada.lado = -pisada.lado, X = pie.x + cos * l * .11, S = pie.s - sen * l * .11; if (d < 5) marca(...L(pisada.x, pisada.s), ...L(pie.x, pie.s), .2, .16, 1); marca(...L(X - sen * .02, S - cos * .02), ...L(X + sen * .02, S + cos * .02), .085, .72, 2); pisada.x = pie.x; pisada.s = pie.s }
      } else pisada.x = 1e9
      const movido = salto || x !== cx || s !== cs, tapa = nevada > (carrera.mapa.tapa ?? 2.5)
      if (movido || n || tapa) {
        const antes = renderer.getRenderTarget(), limpia = renderer.autoClear; renderer.autoClear = false
        copia.uniforms.uAntes.value = A.texture; copia.uniforms.uPaso.value.set(salto ? 1e5 : Math.round((x - cx) * t), salto ? 1e5 : Math.round((s - cs) * t)); copia.uniforms.uTapa.value = tapa ? .004 : 0; if (tapa) nevada = 0
        renderer.setRenderTarget(B); renderer.render(escenaCopia, camara)
        if (n) { geo.setDrawRange(0, n * 6); pos.needsUpdate = tramo.needsUpdate = forma.needsUpdate = true; renderer.render(escenaMarcas, camara) }
        renderer.setRenderTarget(antes); renderer.autoClear = limpia; [A, B] = [B, A]; cx = x; cs = s
      }
      // La malla va algo por delante, hacia donde se mira
      const px_ = reja(foco.x + Math.sin(foco.ang) * (medio - 12)), ps = reja(foco.s + Math.cos(foco.ang) * (medio - 12)), mx = Math.max(x - 31 + medio, Math.min(x + 31 - medio, px_)), ms = Math.max(s - 31 + medio, Math.min(s + 31 - medio, ps)), [ix, is] = tabla.origen
      malla.position.set(mx, 0, base - ms); U.uLienzo.value = A.texture; U.uLugar.value.set(x, s - base, mx, ms - base); U.uTabla.value.set(ix * CELDA, is * CELDA - base, mod(ix, N), mod(is, N)); hueco.value.set(mx, ms - base, medio - .2, 1)
    },
    get lienzo() { return A },
  }
}
