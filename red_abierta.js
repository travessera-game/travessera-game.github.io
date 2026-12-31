// Salas fuera de Claude: los jugadores se conectan entre ellos por WebRTC (Trystero, MIT). Da lo mismo que claude.use('room') a amigos.js: join → { peers, onPeers, presence, leave }
import { joinRoom } from './trystero.js'
const CADA = 50 // ms entre envíos de la posición: 20 por segundo
export const redAbierta = (cfg = {}) => ({
  async join(nombre) {
    const sala = joinRoom({ appId: 'travessera-juego', identity: 'none', ...cfg }, nombre), yo = (await sala.getSelf()).peerId, gente = new Map([[yo, {}]]), oyen = new Set(), canal = sala.makeAction('p')
    const avisa = () => oyen.forEach(f => f())
    let falta = null, reloj = 0; const manda = () => { reloj = 0; const p = falta; falta = null; canal.send(p).catch(() => {}) }
    canal.onMessage((d, { peerId }) => { if (d && typeof d === 'object' && !Array.isArray(d)) { gente.set(peerId, { ...gente.get(peerId), ...d }); avisa() } })
    sala.onPeerJoin(({ peerId }) => { if (!gente.has(peerId)) gente.set(peerId, {}); canal.send(gente.get(yo), { target: peerId }).catch(() => {}); avisa() })
    sala.onPeerLeave(({ peerId }) => { gente.delete(peerId); avisa() })
    await new Promise(r => setTimeout(r, 2500)) // tiempo para encontrar a los que ya están
    return {
      peers: () => [...gente].map(([peer, presence]) => ({ peer, presence, kind: 'viewer', sameTab: peer === yo })),
      onPeers(f) { oyen.add(f); return () => oyen.delete(f) },
      async presence(p) { gente.set(yo, { ...gente.get(yo), ...p }); falta = { ...falta, ...p }; if (!('e' in p) || Object.keys(p).length > 1) { clearTimeout(reloj); manda() } else reloj ||= setTimeout(manda, CADA) },
      leave: () => sala.leave(),
    }
  },
})
