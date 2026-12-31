// Dónde se aparca: via.ap = [[lado (0 izquierda, 1 derecha), qué (c coches, m motos, x mezcla, d en batería), fondo de la franja, desde, hasta]], de scripts/aparcamiento.py
export const azar = (x, y, k) => { const s = Math.sin(x * 12.9898 + y * 78.233 + k * 37.719) * 43758.5453; return s - Math.floor(s) }
// Lo que dejan libre los aparcados: centro (positivo = a la derecha del eje) y ancho
export function paso(via) { const [q0, q1] = [0, 1].map(l => Math.max(0, ...(via.ap ?? []).filter(a => a[0] === l).map(a => a[2]))), i = via.ancho[0] - q0, d = via.ancho[1] - q1; return { centro: (d - i) / 2, ancho: d + i } }
