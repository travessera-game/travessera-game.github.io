// Sol con sombras que siguen al jugador, luz del cielo y bruma
import { HemisphereLight, DirectionalLight, Color, Fog, PCFShadowMap, PCFSoftShadowMap, Vector3 } from 'three'
import './sombras.js'
import { crearCielo } from './cielo.js'

// Hacia dónde está el sol. alto y giro en grados; giro 0 = detrás de la cámara al salir
export const dirSol = ({ sol: { alto, giro } }) => { const a = alto * Math.PI / 180, g = giro * Math.PI / 180; return new Vector3(Math.cos(a) * Math.sin(g), Math.sin(a), Math.cos(a) * Math.cos(g)) }

export function crearLuces(escena) {
  const ambiente = new HemisphereLight(0xcfe0ff, 0xc9b79c, 1.5), sol = new DirectionalLight(0xfff0d8, 3.6), hacia = new Vector3(-.6, 1, .5).normalize()
  sol.position.copy(hacia); sol.shadow.bias = -.00025; sol.shadow.normalBias = .045
  let conSombra = false, enCalle = true, ux = 0, uz = 0, par = false
  escena.background = new Color()
  escena.fog = new Fog(0)
  const cielo = crearCielo(escena)
  escena.add(ambiente, sol, sol.target)
  return { ambiente, sol, hacia, cielo,
    calidad({ sombra, sombraCiudad = true, radio, efectos }, tope = 4096, renderer) {
      const tipo = efectos ? PCFSoftShadowMap : PCFShadowMap; if (renderer && renderer.shadowMap.type !== tipo) { renderer.shadowMap.type = tipo; escena.traverse(o => { for (const m of [o.material].flat()) if (m) m.needsUpdate = true }) }
      sombra = Math.min(sombra, tope)
      conSombra = sombra > 0; enCalle = sombraCiudad; sol.castShadow = conSombra
      if (!sombra) return
      const c = sol.shadow.camera, r = radio > 400 ? 95 : radio > 300 ? 85 : 50
      Object.assign(c, { left: -r, right: r, top: r, bottom: -r, near: 1, far: 420 }); c.updateProjectionMatrix(); sol.shadow.radius = efectos ? 419 * .022 / (2 * r) : 1 // en Alta y Ultra, cuánto se abre la penumbra por cada metro de distancia
      sol.shadow.mapSize.set(sombra, sombra); sol.shadow.map?.dispose(); sol.shadow.map = null
    },
    // Parado o despacio, las sombras se rehacen una imagen sí y otra no; en marcha, todas, para que la del coche no tiemble.
    // El mapa de sombras acompaña al coche, a saltos de un texel para que los bordes no tiemblen
    seguir(x, y, z, sen, cos) {
      const s = sol.shadow, corre = Math.hypot(x - ux, z - uz) > .05; ux = x; uz = z; par = !par; s.autoUpdate = false; s.needsUpdate = corre || par
      const c = sol.shadow.camera, r = c.right, paso = 2 * r / sol.shadow.mapSize.x * 8, f = v => Math.round(v / paso) * paso
      sol.target.position.set(f(x + sen * r * .6), f(y), f(z - cos * r * .6)); sol.position.copy(sol.target.position).addScaledVector(hacia, 200)
    },
    pintarMapa(mapa) {
    const { bruma, sol: l } = mapa; sol.castShadow = conSombra && (enCalle || !mapa.ciudad); hacia.copy(dirSol(mapa)); sol.color.set(l.color); sol.intensity = l.fuerza; cielo.pintarMapa(mapa, hacia)
    ambiente.color.set(l.cielo); ambiente.groundColor.set(l.suelo); ambiente.intensity = l.ambiente
    const aire = new Color(bruma.color)
    escena.background.copy(aire); escena.fog.color.copy(aire); escena.fog.near = bruma.cerca; escena.fog.far = bruma.lejos
  } }
}
