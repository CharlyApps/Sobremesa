import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createRoom, update, snapshot, GameError } from '../shared/game.js'
import { deck } from '../shared/deck.js'

function table(...names) {
  const room = createRoom('Caro', 1)
  const join = (name) => update(room, { action: 'join', name }, 1)
  const players = [room.players[0], ...names.map(join)]
  function act(player, action, args = {}, now = 2) {
    return update(room, { action, token: player.token, step: room.step, ...args }, now)
  }
  return { room, players, join, act }
}

test('el mazo contiene las 100 preguntas completas y diferentes', () => {
  const questions = deck.flatMap((t) => t.questions)
  assert.deepEqual(
    deck.map((t) => t.questions.length),
    [25, 25, 25, 25],
  )
  assert.equal(new Set(questions).size, 100)
  for (const q of questions) assert.match(q, /^¿.+\?$/)
})

test('no hay puntos, fichas de sesión ajenas ni orden de las próximas tarjetas en el estado público', () => {
  const {
    room,
    players: [a, b],
    act,
  } = table('Caro')
  assert.equal(b.name, 'Caro 2')
  assert.match(room.code, /^[A-Z]{4}$/)
  act(a, 'start')
  act(a, 'draw')
  const view = snapshot(room, a.token, 3)
  assert.equal(view.me, a.id)
  assert.doesNotMatch(JSON.stringify(view), /token|score|bag|seen/)
  assert.throws(
    () => update(room, { action: 'sync', token: b.id }, 5),
    (e) => e.status === 403,
  )
})

test('solo quien está en turno puede sacar, cambiar o contestar, una sola vez por ronda', () => {
  const {
    room,
    players: [a, b],
    act,
  } = table('Leo')
  assert.throws(() => act(b, 'start'), GameError)
  act(a, 'start')
  assert.throws(() => act(a, 'done'), GameError)
  assert.throws(() => act(b, 'draw'), GameError)
  act(a, 'draw')
  assert.throws(() => act(a, 'draw'), GameError)
  assert.throws(() => act(b, 'skip'), GameError)
  assert.throws(() => act(b, 'done'), GameError)
  act(a, 'skip')
  const step = room.step
  act(a, 'done')
  assert.equal(room.card, null)
  assert.equal(room.order[room.turn], b.id)
  assert.throws(
    () => act(a, 'done', { step }),
    (e) => e.status === 409,
  )
  assert.throws(() => act(a, 'draw'), GameError)
  act(b, 'draw')
  act(b, 'done')
  assert.equal(room.round, 2)
  assert.equal(room.order[room.turn], a.id)
  assert.throws(() => act(b, 'end'), GameError)
  act(a, 'end')
  assert.equal(room.phase, 'ended')
  act(a, 'start')
  assert.equal(room.round, 1)
  assert.equal(room.bag.length, 97)
})

test('cambiar es ilimitado y no repite tarjetas hasta haber usado las 100', () => {
  const {
    room,
    players: [a],
    act,
  } = table('Luz')
  act(a, 'start')
  const drawn = new Set()
  for (let i = 0; i < 100; i++) {
    act(a, i === 0 ? 'draw' : 'skip')
    drawn.add(room.card.join('-'))
  }
  assert.equal(drawn.size, 100)
  const last = room.card
  act(a, 'skip')
  assert.notDeepEqual(last, room.card)
  assert.equal(room.round, 1)
  assert.equal(room.turn, 0)
})

test('quien llega durante la partida espera a la siguiente ronda', () => {
  const {
    room,
    players: [a, b],
    join,
    act,
  } = table('Luz')
  act(a, 'start')
  const c = join('Sol')
  assert.deepEqual(room.order, [a.id, b.id])
  for (const player of [a, b]) {
    act(player, 'draw')
    act(player, 'done')
  }
  assert.equal(room.round, 2)
  assert.deepEqual(room.order, [a.id, b.id, c.id])
})

test('la salida del anfitrión no quita la tarjeta a otra persona', () => {
  const {
    room,
    players: [a, b, c],
    act,
  } = table('Leo', 'Max')
  act(a, 'start')
  act(a, 'draw')
  act(a, 'done')
  act(b, 'draw')
  const card = room.card
  act(a, 'leave')
  assert.equal(room.host, b.id)
  assert.equal(room.order[room.turn], b.id)
  assert.deepEqual(room.card, card)
  act(b, 'done')
  assert.equal(room.order[room.turn], c.id)
  act(b, 'remove', { target: c.id })
  assert.equal(room.phase, 'lobby')
  assert.throws(() => act(b, 'start'), GameError)
})

test('al salir quien iba a responder, sigue la siguiente persona y la sala se conserva', () => {
  const {
    room,
    players: [a, b, c],
    act,
  } = table('Mar', 'Max')
  act(a, 'start')
  act(a, 'draw')
  act(a, 'leave')
  assert.equal(room.host, b.id)
  assert.equal(room.card, null)
  assert.equal(room.order[room.turn], b.id)
  act(b, 'draw')
  act(b, 'done')
  act(c, 'leave')
  assert.equal(room.phase, 'lobby')
})

test('un teléfono activo toma el control si el anfitrión desaparece', () => {
  const {
    room,
    players: [a, b, c],
    act,
  } = table('Mia', 'Max')
  act(a, 'start')
  act(c, 'sync', {}, 70_000)
  assert.equal(room.host, a.id)
  act(c, 'sync', {}, 91_000)
  assert.equal(room.host, c.id)
  act(c, 'remove', { target: a.id }, 92_000)
  assert.equal(room.order[room.turn], b.id)
  assert.throws(
    () => act(a, 'sync', {}, 93_000),
    (e) => e.status === 403,
  )
})

test('la pantalla espera a la primera persona y nunca ocupa un turno', () => {
  const room = createRoom(undefined, 1, true)
  const tv = { token: room.screenToken, action: 'sync' }
  assert.equal(room.players.length, 0)
  assert.equal(room.host, null)
  assert.equal(update(room, tv, 2), null)
  const first = update(room, { action: 'join', name: 'Mar' }, 3)
  const second = update(room, { action: 'join', name: 'Pepe' }, 4)
  assert.equal(room.host, first.id)
  update(room, { action: 'start', step: 0, token: first.token }, 5)
  assert.deepEqual(room.order, [first.id, second.id])
  for (const action of ['start', 'draw', 'skip', 'done', 'end', 'remove', 'leave']) {
    assert.throws(
      () => update(room, { ...tv, action, target: first.id, step: room.step }, 6),
      (e) => e.status === 403,
    )
  }
  update(room, { action: 'draw', step: room.step, token: first.token }, 7)
  const view = snapshot(room, tv.token, 8)
  assert.equal(view.me, undefined)
  assert.equal(view.card.length, 2)
  assert.doesNotMatch(JSON.stringify(view), /"(screenToken|token|bag|seen)":/)
  assert.equal(update(room, tv, 100000), null)
  assert.equal(room.host, first.id)
})

test('una pantalla se puede conectar a media partida y sigue la nueva ronda', () => {
  const {
    room,
    players: [a, b],
    act,
  } = table('Luz')
  act(a, 'start')
  act(a, 'draw')
  const screen = update(room, { action: 'connect-tv' }, 2)
  assert.notEqual(screen.token, a.token)
  assert.deepEqual(snapshot(room, screen.token, 3).card, room.card)
  const first = room.card
  act(a, 'skip')
  assert.notDeepEqual(snapshot(room, screen.token, 4).card, first)
  act(a, 'done')
  act(b, 'draw')
  act(b, 'done')
  const view = snapshot(room, screen.token, 5)
  assert.equal(view.round, 2)
  assert.equal(view.card, null)
  assert.equal(view.order[view.turn], a.id)
  assert.equal(view.players.length, 2)
})
