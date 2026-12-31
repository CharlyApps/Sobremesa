import { randomInt, randomUUID } from 'node:crypto'
import { deck } from './deck.js'

export const TTL = 24 * 60 * 60 * 1000
const HEARTBEAT = 20_000
const ABSENCE = 90_000
const cards = deck.flatMap((topic, theme) => topic.questions.map((_, number) => [theme, number]))

export class GameError extends Error {
  constructor(message, status = 400) {
    super(message)
    this.status = status
  }
}

export function makeCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ'
  return Array.from({length: 4}, () => alphabet[randomInt(alphabet.length)]).join('')
}

function addPlayer(room, name, now) {
  if (room.players.length >= 25) throw new GameError('La sala está llena. Caben hasta 25 personas.')
  const base = typeof name === 'string' && name.replace(/\s+/g, ' ').trim().slice(0, 22)
  if (!base) throw new GameError('Escribe tu nombre para jugar.')
  let unique = base
  let suffix = 2
  while (room.players.some(p => p.name.toLowerCase() === unique.toLowerCase())) {
    unique = base + ' ' + suffix++
  }
  const player = { id: randomUUID(), token: randomUUID(), name: unique, seen: now }
  room.players.push(player)
  return player
}

export function createRoom(name, now, fromTV = false) {
  const room = {
    code: makeCode(), players: [], host: null, version: 1, updatedAt: now,
    phase: 'lobby', round: 0, order: [], turn: 0, step: 0, card: null, bag: [], last: null,
  }
  if (fromTV) {
    room.screenToken = randomUUID()
    room.waitingForHost = true
  } else {
    room.host = addPlayer(room, name, now).id
  }
  return room
}

function draw(room) {
  // A skipped card also counts as seen. Refill only after the entire deck.
  if (!room.bag.length) {
    room.bag = cards.map((_, i) => i)
    for (let i = room.bag.length - 1; i > 0; i--) {
      const j = randomInt(i + 1)
      ;[room.bag[i], room.bag[j]] = [room.bag[j], room.bag[i]]
    }
    if (room.bag.at(-1) === room.last) room.bag.reverse()
  }
  room.last = room.bag.pop()
  room.card = cards[room.last]
}

function beginRound(room) {
  room.round++
  room.turn = 0
  room.order = room.players.map(p => p.id)
  room.card = null
}

function removePlayer(room, id) {
  const index = room.players.findIndex(p => p.id === id)
  if (index < 0) throw new GameError('Esa persona ya salió.')
  room.players.splice(index, 1)
  if (room.host === id) room.host = room.players[0]?.id ?? null
  const place = room.order.indexOf(id)
  if (place < 0) return
  room.order.splice(place, 1)
  if (place < room.turn) room.turn--
  else if (place === room.turn) {
    room.card = null
    room.step++
  }
  if (room.players.length < 2) {
    room.phase = 'lobby'
    room.order = []
    room.card = null
    room.step++
  } else if (room.turn >= room.order.length) beginRound(room)
}

function play(room, player, request) {
  const { action, step, target } = request
  const isHost = player.id === room.host
  if (action === 'leave') return removePlayer(room, player.id)
  if (action === 'remove' && isHost && player.id !== target) return removePlayer(room, target)
  if (step !== room.step) throw new GameError('El turno cambió. Actualizando la sala…', 409)
  if (action === 'start' && isHost && room.phase !== 'playing') {
    if (room.players.length < 2) throw new GameError('Falta alguien más para empezar.')
    room.phase = 'playing'
    room.round = 0
    beginRound(room)
  } else if (action === 'end' && isHost && room.phase === 'playing') {
    room.phase = 'ended'
    room.order = []
    room.card = null
  } else {
    if (room.phase !== 'playing' || player.id !== room.order[room.turn]) {
      throw new GameError('Espera tu turno para sacar una tarjeta.')
    }
    if ((action === 'draw' && !room.card) || (action === 'skip' && room.card)) {
      draw(room)
    } else if (action === 'done' && room.card) {
      room.card = null
      room.turn++
      if (room.turn >= room.order.length) beginRound(room)
    } else throw new GameError('Esa acción no está disponible.')
  }
  room.step++
}

// Mutate a private copy. The store commits it only if the read version is still current.
export function update(room, request, now) {
  if (request.action === 'join') {
    const player = addPlayer(room, request.name, now)
    if (room.waitingForHost) {
      room.host = player.id
      delete room.waitingForHost
    }
    return player
  }
  // The screen has no seat, host privileges or heartbeat. Only players keep a room alive.
  if (request.action === 'connect-tv') {
    if (room.screenToken) return null
    room.screenToken = randomUUID()
    return {token: room.screenToken}
  }
  if (room.screenToken && request.token === room.screenToken) {
    if (request.action === 'sync') return null
    throw new GameError('La pantalla solo puede mostrar la partida.', 403)
  }
  const player = room.players.find(p => p.token === request.token)
  if (!player) throw new GameError('Ya no estás en esta sala.', 403)
  const host = room.players.find(p => p.id === room.host)
  // If the host closed the browser, transfer control to the next active device.
  const absent = (now - host.seen > ABSENCE && host !== player)
  if (request.action === 'sync' && !absent && now - player.seen < HEARTBEAT) return null
  player.seen = now
  if (absent) room.host = room.players.find(p => now - p.seen <= ABSENCE).id
  if (request.action !== 'sync') play(room, player, request)
  return player
}

export function snapshot(room, token, now) {
  const { code, phase, round, order, turn, step, card, host, version } = room
  const players = room.players.map(({id, name, seen}) => ({id, name, away: now - seen > ABSENCE}))
  return {
    code, phase, round, order, turn, step, card, host, version, players,
    me: room.players.find(p => p.token === token)?.id,
  }
}
