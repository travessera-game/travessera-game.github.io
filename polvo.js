// Polvo, nieve en polvo y salpicaduras: nubes blandas que crecen, giran y se deshacen con el viento
import { Color, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, ShaderMaterial, UniformsLib, UniformsUtils } from 'three'
const MAX = 760

export function crearPolvo(escena) {
  const plano = new PlaneGeometry(2, 2), g = new InstancedBufferGeometry().copy(plano); g.instanceCount = 0
  const sitio = new InstancedBufferAttribute(new Float32Array(MAX * 4), 4).setUsage(DynamicDrawUsage), dato = new InstancedBufferAttribute(new Float32Array(MAX * 4), 4).setUsage(DynamicDrawUsage), tono = new InstancedBufferAttribute(new Float32Array(MAX * 3), 3).setUsage(DynamicDrawUsage)
  g.setAttribute('aSitio', sitio).setAttribute('aDato', dato).setAttribute('aTono', tono)
  const m = new ShaderMaterial({ transparent: true, depthWrite: false, fog: true, uniforms: UniformsUtils.clone(UniformsLib.fog),
    vertexShader: /* glsl */`attribute vec4 aSitio, aDato; attribute vec3 aTono; varying vec2 vU; varying vec4 vD; varying vec3 vT; #include <fog_pars_vertex>
      void main() { vU = position.xy; vD = aDato; vT = aTono; vec4 mvPosition = viewMatrix * vec4(aSitio.xyz, 1.); float c = cos(aDato.y), s = sin(aDato.y); mvPosition.xy += mat2(c, s, -s, c) * position.xy * aSitio.w; gl_Position = projectionMatrix * mvPosition; #include <fog_vertex>
      }`.replace(/ #include/g, '\n#include'),
    fragmentShader: /* glsl */`varying vec2 vU; varying vec4 vD; varying vec3 vT; #include <fog_pars_fragment>
      float h(vec2 p) { p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); } float n(vec2 p) { vec2 i = floor(p), f = p - i; f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.), f.x), f.y); }
      void main() { float r = length(vU), k = n(vU * 2.2 + vD.z) * .6 + n(vU * 5.1 + vD.z * 1.7) * .4, a = vD.w > .5 ? smoothstep(1., .35, r) * smoothstep(.50, .66, n(vU * vec2(9., 5.) + vD.z * 3.) * .55 + n(vU * vec2(21., 11.) + vD.z * 5.) * .45 + .20 * (1. - r)) : smoothstep(1., .15, r + (k - .5) * .9); a *= vD.x; if (a < .01) discard;
        gl_FragColor = vec4(vT * (.72 + .42 * smoothstep(-.8, .8, vU.y * .6 + k - .3)), a); #include <fog_fragment> #include <tonemapping_fragment> #include <colorspace_fragment>
      }`.replace(/ #include/g, '\n#include') })
  const malla = new Mesh(g, m); malla.frustumCulled = false; malla.renderOrder = 5; escena.add(malla)
  const motas = Array.from({ length: MAX }, () => ({ s: 0, x: 0, y: 0, vx: 0, vy: 0, vs: 0, vida: 0, dura: 1, r: 0, ang: 0, sem: 0, agua: 0, c: new Color() }))
  let sig = 0, parte = 1
  return {
    cantidad(f) { parte = f }, vaciar() { motas.forEach(p => { p.vida = 0 }) },
    // densa: nieve en polvo que se levanta a los lados y tapa medio coche
    soltar(c, colores, dt, densa = 1) {
      const v = Math.abs(c.v), r = Math.random; if (v < 5 || c.aire || c.limpio) return
      const fango = !c.zona && c.humedad > .5, a = c.zona || fango ? 1 : 0, k = Math.min(1, v / 26)
      for (let n = Math.floor(parte * dt * (c.zona ? 90 + 230 * k : fango ? 60 + 70 * k : 46 * densa) + r()); n > 0; n--) {
        const lado = r() < .5 ? -.8 : .8, p = motas[sig++ % MAX], eje = c.zona && r() < .6 ? 1.3 : -1.5, cos = Math.cos(c.ang), sen = Math.sin(c.ang)
        Object.assign(p, { s: c.s + eje * cos - lado * sen, x: c.x + eje * sen + lado * cos, y: c.y + .2, vx: (r() - .5) * 1.6 + lado * (a ? 3.5 : .7), vs: c.v * (a ? .35 : .18), vy: a ? 3 + r() * 2.5 : .7 + r() * .9, r: a ? .14 + r() * .25 : .35 + r() * .4, dura: a ? .6 + r() * .3 : 1.3 + r() * 1.3, ang: r() * 6.3, sem: r() * 90, agua: a, llevado: 0 })
        // Agua: dos cortinas que se abren a los lados, con gotas que saltan más alto
        if (c.zona) { const gota = r() < .35, abre = lado * (3 + 7.5 * k * r()); p.vx = abre * cos + c.v * .25 * sen; p.vs = -abre * sen + c.v * .25 * cos; p.vy = (gota ? 3.5 : 1.8) + (gota ? 4.5 : 3) * k * r(); p.r = gota ? .04 + r() * .07 : .3 + r() * .45; p.dura = .7 + r() * .6 }
        if (densa > 1 && !a) { const abre = lado * (1 + 2.4 * k); p.r *= 1 + .5 * k; p.vy *= 1.2 + .5 * k; p.vx += abre * cos; p.vs += -abre * sen + c.v * .1; p.dura *= .8 }
        p.vida = p.dura; p.fuerza = a ? .75 : Math.min(.42, .1 + v * .011); p.c.set(a ? colores.charco : colores.polvo); if (fango) p.c.set(0x3a2413); else if (a) p.c.lerp(BLANCO, r() < .5 ? .25 : .6)
      }
    },
    // Arena que el viento levanta de las crestas y del camino, alrededor de quien juega
    viento(foco, suelo, centro, color, dt) {
      if (Math.random() > parte * dt * 26) return; const r = Math.random, s = foco.s + r() * 110 - 12, x = foco.x + (r() - .5) * 90, d = x - centro(s), y = suelo.enMalla(d, s), cresta = y - suelo.enMalla(d + 7, s); if (cresta < .25 && r() > .3) return
      const p = motas[sig++ % MAX]; Object.assign(p, { s, x, y: y + .15, vx: 5 + r() * 4, vs: (r() - .5) * 2, vy: .15 + r() * .5, r: .7 + r() * 1.4, dura: 1.6 + r() * 1.6, ang: r() * 6.3, sem: r() * 90, agua: 0, llevado: 1 }); p.vida = p.dura; p.fuerza = .13 + .1 * r(); p.c.set(color)
    },
    mover(base, dt) {
      let n = 0
      for (const p of motas) {
        if (p.vida <= 0) continue
        p.vida -= dt; const roce = Math.exp(-dt * (p.agua ? .8 : p.llevado ? .25 : 2.2)); p.vx = p.vx * roce + (p.agua ? 0 : .5 * dt); p.vs *= roce; p.vy = p.agua ? p.vy - 9 * dt : p.vy * roce + .1 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.s += p.vs * dt; p.ang += dt * .4 * (p.sem > 45 ? 1 : -1)
        const t = 1 - Math.max(0, p.vida) / p.dura; sitio.setXYZW(n, p.x, p.y + p.r * .3, base - p.s, p.r * (1 + t * (p.agua ? .9 : 3.6))); dato.setXYZW(n, p.fuerza * Math.min(1, t * 8) * (1 - t) ** 1.3, p.ang, p.sem, p.agua); tono.setXYZ(n, p.c.r, p.c.g, p.c.b); n++
      }
      g.instanceCount = n; malla.visible = n > 0; sitio.needsUpdate = dato.needsUpdate = tono.needsUpdate = true
    },
  }
}
const BLANCO = new Color(1, 1, 1)
