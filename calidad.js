// Niveles gráficos. px = resolución interna; sombra = lado del mapa de sombras; radio = metros de barrio cargados;
// plantas = qué parte se dibuja de las que no estorban; sombraCiudad = en Gràcia se quitan las sombras; rocas = multiplica las distancias de detalle de las rocas; lod = hasta dónde llegan las piezas completas y las medias; nieve = [lado de la malla que se hunde, metros entre vértices, píxeles del lienzo de huellas]; molduras = hasta dónde se ven cornisas y zócalos
export const CALIDADES = {
  Mínima: { px: .8, sombra: 0, radio: 140, lod: [12, 34], molduras: 24, efectos: 0, rocas: 0.28, plantas: .4, nieve: [24, .25, 1024] },
  Baja: { px: 1, sombra: 1024, sombraCiudad: false, radio: 190, lod: [22, 60], molduras: 50, efectos: 0, rocas: 0.4, plantas: .7, nieve: [28, .2, 1024] },
  Media: { px: 1, sombra: 2048, radio: 260, lod: [40, 110], molduras: 110, efectos: 0, rocas: 0.7, plantas: 1, nieve: [36, .2, 2048] },
  Alta: { px: 1, sombra: 4096, radio: 360, lod: [70, 180], molduras: 200, efectos: 1, rocas: 1, plantas: 1, nieve: [44, .125, 2048] },
  Ultra: { px: 1.2, sombra: 4096, radio: 520, lod: [130, 320], molduras: 380, efectos: 2, rocas: 1.8, plantas: 1, nieve: [44, .0625, 2048] },
}
export const recomendada = () => (matchMedia('(pointer:coarse)').matches ? 'Baja' : 'Media') // lo primero es que vaya fluido; quien tenga gráfica de sobra sube a Alta en Ajustes
