// La hora del día: cambia sol, cielo y bruma de cualquier mapa. NOCHE lo leen las ventanas, los escaparates y los rótulos.
export const HORAS = ['Día', 'Atardecer', 'Noche'], NOCHE = { value: 0 }, MOJADO = { value: 0 }, RELOJ = { value: 0 } // MOJADO y RELOJ: lluvia (temas.js)
const hechos = new Map()
export function conHora(mapa, hora) {
  NOCHE.value = hora === 'Noche' ? 1 : hora === 'Atardecer' ? .35 : 0
  if (hora !== 'Atardecer' && hora !== 'Noche') return mapa
  const clave = mapa.titulo + hora; if (hechos.has(clave)) return hechos.get(clave)
  const { sol, bruma, colores, sierra, grado } = mapa, r = hora === 'Atardecer'
    ? { ...mapa, foto: 'ocaso', nubes: (mapa.nubes ?? .5) * .9, bruma: { ...bruma, color: 0xf0bd8e }, colores: { ...colores, cielo: 0x5b7db8 }, sierra: { ...sierra, colores: [0x6a5560, 0x8a6f72] }, grado: [grado[0] * 1.06, grado[1], grado[2], 0xf4e6e0],
      sol: { alto: 11, giro: sol.giro + 38, color: 0xffa65c, fuerza: 4.2, cielo: 0xb9bfe0, suelo: 0x9c7a5c, ambiente: sol.ambiente * .62 } }
    : { ...mapa, foto: 'luna', nubes: .25, bruma: { ...bruma, color: 0x141a2a }, colores: { ...colores, cielo: 0x070c1c }, sierra: { ...sierra, colores: [0x0d1220, 0x131a2b] }, grado: [grado[0], grado[1] * .96, grado[2], 0xdfe6ff],
      sol: { alto: 34, giro: sol.giro, color: 0x8ea6d8, fuerza: .42, cielo: 0x3a4a78, suelo: 0x2c2620, ambiente: sol.ambiente * .44 } }
  hechos.set(clave, r); return r
}
