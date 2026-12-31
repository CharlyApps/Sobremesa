import { createRoom, update, snapshot, GameError, TTL } from './game.js'

const reply = (data, status = 200) => Response.json(data, {
  status, headers: { 'Cache-Control': 'no-store' },
})

export async function handle(request, store) {
  if (request.method !== 'POST') return reply({error: 'Método no permitido.'}, 405)
  if (!request.headers.get('content-type')?.includes('application/json')) {
    return reply({error: 'Formato no válido.'}, 415)
  }
  try {
    const input = await request.json().catch(() => null)
    if (!input || typeof input.action !== 'string') throw new GameError('Solicitud no válida.')
    const { action, code } = input
    const creating = action === 'create' || action === 'create-tv'
    if (!creating && (typeof code !== 'string' || !/^[A-Z]{4}$/.test(code))) {
      throw new GameError('El código debe tener 4 letras.')
    }

    for (let attempt = 0; attempt < 10; attempt++) {
      const now = Date.now()
      if (creating) {
        const room = createRoom(input.name, now, action === 'create-tv', input.game)
        if (!await store.create(room)) continue
        const token = room.controlToken ?? room.players[0].token
        return reply({ token, room: snapshot(room, token, now) })
      }

      const saved = await store.get(code)
      if (!saved || (!saved.data.players.length && !saved.data.waitingForHost) || now - saved.data.updatedAt >= TTL) {
        throw new GameError('No encontramos la sala. Revisa el código o pide otra invitación.', 404)
      }
      const room = saved.data
      const player = update(room, input, now)
      if (player) {
        room.version++
        room.updatedAt = now
        if (!await store.save(room, saved.etag)) continue
      }
      if (action === 'leave') return reply({left: true})
      if (action === 'connect-tv') {
        return reply({token: room.screenToken, room: snapshot(room, room.screenToken, now)})
      }
      const token = action === 'join' ? player.token : input.token
      return reply({room: snapshot(room, token, now), ...(action === 'join' && { token })})
    }
    throw new GameError('Hay mucho movimiento en la sala. Inténtalo de nuevo.', 409)
  } catch (error) {
    if (error instanceof GameError) return reply({error: error.message}, error.status)
    console.error('Error de sala', error)
    return reply({error: 'No pudimos actualizar la sala. Inténtalo de nuevo.'}, 500)
  }
}
