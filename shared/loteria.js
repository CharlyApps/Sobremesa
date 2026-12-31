import { GameError, shuffle } from './common.js'
import { figures, speeds, boardSize } from './figures.js'

export function lottery(seconds = 5, verses = false) {
  return { seconds, verses, due: null, called: [], winner: null, hands: {}, pile: [] }
}

function mix() {
  return shuffle(figures.map((_, i) => i + 1))
}

export function deal(lot, player) {
  let board
  do {
    board = mix().slice(0, boardSize)
  } while (Object.values(lot.hands).some((hand) => hand.board.every((n) => board.includes(n))))
  let table = 1
  while (Object.values(lot.hands).some((hand) => hand.table === table)) table++
  lot.hands[player.id] = { board, marked: [], table }
}

function callCard(lot, now, running) {
  if (!lot.pile.length) throw new GameError('Ya salieron todas las cartas.')
  lot.called.push(lot.pile.pop())
  lot.revealAt = lot.verses && lot.seconds !== 3 ? now + 2900 : null
  lot.due = running && lot.seconds && lot.pile.length ? now + lot.seconds * 1000 : null
}

// Any screen can wake the clock. The conditional store write elects exactly one
// draw. After a lost connection reveal one card, never skip a series of calls.
export function tick(room, now) {
  if (room.phase !== 'playing' || !room.lot?.due || now < room.lot.due) return false
  callCard(room.lot, now, true)
  room.step++
  return true
}

export function playLottery(room, player, request, now) {
  const { action, target, step } = request
  const host = player?.id === room.host
  const playing = room.phase === 'playing'
  const lot = room.lot

  // A new card or someone else's mark must never invalidate a correct tap.
  if (playing && player && (action === 'mark' || action === 'claim')) {
    if (request.deal !== lot.deal) throw new GameError('La tabla cambió.', 409)
    const { board, marked } = lot.hands[player.id]
    if (action === 'mark') {
      const hidden = now < lot.revealAt && target === lot.called.at(-1)
      if (hidden || !board.includes(target) || !lot.called.includes(target)) {
        throw new GameError('Solo puedes marcar cartas de tu tabla que ya se cantaron.')
      }
      if (!marked.includes(target)) marked.push(target)
      return
    }
    if (!board.every((n) => marked.includes(n) && lot.called.includes(n))) {
      throw new GameError('Te faltan casillas para cantar lotería.')
    }
    lot.winner = { id: player.id, name: player.name }
    room.phase = 'ended'
    lot.due = null
    room.step++
    return
  }
  if (step !== room.step) throw new GameError('La partida cambió. Actualizando…', 409)
  if (host && action === 'start' && !playing) {
    if (room.players.length < 2) throw new GameError('Falta alguien más para empezar.')
    room.phase = 'playing'
    room.round++
    room.lot = lottery(lot.seconds, lot.verses)
    room.lot.deal = room.step + 1
    room.lot.pile = mix()
    for (const person of room.players) deal(room.lot, person)
    callCard(room.lot, now, true)
  } else if (host && playing && action === 'end') {
    room.phase = 'ended'
    lot.due = null
  } else if (host || (!player && room.controlToken && request.token === room.controlToken)) {
    if (action === 'verses' && host && !playing && typeof target === 'boolean') {
      lot.verses = target
    } else if (action === 'speed' && speeds.includes(target)) {
      lot.seconds = target
      lot.due = playing && target && lot.pile.length ? now + target * 1000 : null
    } else if (playing && action === 'next') {
      callCard(lot, now, !!lot.due)
    } else if (playing && action === 'pause' && lot.due) {
      lot.due = null
    } else if (playing && action === 'resume' && lot.seconds && !lot.due && lot.pile.length) {
      lot.due = now + lot.seconds * 1000
    } else throw new GameError('Esa acción no está disponible.')
  } else throw new GameError('Solo el anfitrión o la TV de la sala pueden pasar las cartas.')
  room.step++
}

export function lotteryView(room, me, token, now) {
  const { called, seconds, due, winner, hands, deal } = room.lot
  return {
    called,
    seconds,
    hasScreen: Boolean(room.screenToken),
    verses: room.lot.verses ?? false,
    revealIn: room.phase === 'playing' ? Math.max(0, (room.lot.revealAt ?? 0) - now) : 0,
    winner,
    deal,
    remaining: due ? Math.max(0, due - now) : null,
    controls: me === room.host || (!!room.controlToken && room.controlToken === token),
    ...(room.phase === 'playing' && me ? hands[me] : {}),
  }
}
