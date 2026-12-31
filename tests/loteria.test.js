import test from 'node:test'
import assert from 'node:assert/strict'
import { createRoom, update, snapshot, GameError } from '../shared/game.js'
import { figures, speeds } from '../shared/figures.js'
import { pregones } from '../shared/pregones.js'
import { handle } from '../shared/api.js'

function setup() {
  const room = createRoom(null, 0, true, 'loteria')
  const join = (name) => update(room, { action: 'join', name }, 0).token
  const host = join('Caro')
  const guest = join('Manuel')
  const view = (token, now = 0) => snapshot(room, token, now).lot
  function act(token, action, target, now = 0, extras) {
    return update(room, { token, action, target, step: room.step, deal: room.lot?.deal, ...extras }, now)
  }
  return { room, join, host, guest, view, act, tv: room.controlToken, observer: room.screenToken }
}

test('se reparten 25 tablas privadas de 16 figuras distintas, también a quien llega tarde', () => {
  const { room, host, join, act, tv, view } = setup()
  assert.equal(figures.length, 54)
  assert.equal(new Set(figures).size, 54)
  for (let i = 0; i < 22; i++) join('Invitado ' + i)
  act(host, 'start')
  join('Último')
  const sets = new Set()
  const tables = new Set()
  for (const p of room.players) {
    const { board, marked } = view(p.token)
    assert.equal(board.length, 16)
    assert.equal(new Set(board).size, 16)
    assert.ok(board.every((n) => figures[n - 1]))
    sets.add([...board].sort().join(','))
    tables.add(view(p.token).table)
    assert.deepEqual(marked, [])
    assert.doesNotMatch(JSON.stringify(view(p.token)), /hands|pile|token/i)
  }
  assert.equal(sets.size, 25)
  assert.equal(tables.size, 25)
  assert.doesNotMatch(JSON.stringify(snapshot(room, tv, 0)), /board|marked|hands|pile|token/i)
  assert.throws(() => join('Extra'), GameError)
})

test('el número de cartón se conserva aunque salga otra persona y se reutiliza el libre', () => {
  const { host, guest, act, join, view } = setup()
  const third = join('Sandra')
  act(host, 'start')
  assert.equal(view(guest).table, 2)
  assert.equal(view(third).table, 3)
  act(guest, 'leave')
  assert.equal(view(third).table, 3)
  assert.equal(view(join('Juan')).table, 2)
})

test('hay 54 pregones opcionales, una carta boca abajo no se marca y el modo rápido solo canta el nombre', () => {
  const { room, host, guest, act, view } = setup()
  assert.equal(pregones.length, figures.length)
  assert.equal(new Set(pregones).size, figures.length)
  assert.equal(view(host).verses, false)
  assert.throws(() => act(guest, 'verses', true), GameError)
  act(host, 'verses', true)
  act(host, 'start')
  assert.equal(view(guest, 900).revealIn, 2000)
  // Place the first called card on the test board if it wasn't already there.
  const n = room.lot.called[0]
  const board = room.lot.hands[room.host].board
  if (!board.includes(n)) board[0] = n
  assert.throws(() => act(host, 'mark', n, 2800), GameError)
  act(host, 'mark', n, 2900)
  assert.deepEqual(view(host).marked, [n])
  act(host, 'speed', 3, 3500)
  act(host, 'next', null, 3700)
  assert.equal(view(guest, 3700).revealIn, 0)
})

test('el celular sabe si hay una TV vinculada sin recibir su clave', () => {
  const room = createRoom('Ana', 0, false, 'loteria')
  const host = room.players[0].token
  assert.equal(snapshot(room, host, 0).lot.hasScreen, false)
  update(room, { action: 'connect-tv' }, 1)
  const view = snapshot(room, host, 1)
  assert.equal(view.lot.hasScreen, true)
  assert.ok(!JSON.stringify(view).includes(room.screenToken))
})

test('solo el anfitrión y la pantalla de origen pasan cartas, la TV nunca ocupa un asiento', () => {
  const { room, host, guest, tv, observer, view, act } = setup()
  assert.equal(room.players.length, 2)
  assert.equal(view(host).hasScreen, true)
  assert.equal(view(tv).controls, true)
  assert.equal(view(observer).controls, false)
  assert.equal(view(guest).controls, false)
  for (const who of [guest, tv, observer]) assert.throws(() => act(who, 'start'), GameError)
  act(host, 'speed', 0)
  act(host, 'start')
  for (const who of [guest, observer]) {
    assert.throws(() => act(who, 'next'), GameError)
    assert.throws(() => act(who, 'speed', 3), GameError)
  }
  assert.throws(() => act(tv, 'end'), GameError)
  assert.throws(() => act(tv, 'mark', 3), GameError)
  act(tv, 'sync', null, 30000)
  assert.equal(view(tv).called.length, 1)
  const step = room.step
  act(tv, 'next')
  assert.throws(() => act(host, 'next', null, 0, { step }), { status: 409 })
  act(host, 'next')
  assert.equal(view(guest).called.length, 3)
  assert.deepEqual(view(guest).called, view(tv).called)
})

test('reloj compartido, pausa, cambio de velocidad y reconexión sin cartas omitidas', () => {
  const { host, guest, tv, act, view } = setup()
  for (const seconds of speeds) act(host, 'speed', seconds)
  for (const seconds of [1, -2, 99, '3', null])
    assert.throws(() => act(host, 'speed', seconds), GameError)
  act(host, 'start')
  act(guest, 'sync', null, 11999)
  assert.equal(view(tv, 11999).remaining, 1)
  act(guest, 'sync', null, 12000)
  act(tv, 'sync', null, 12000)
  assert.equal(view(host).called.length, 2)
  act(tv, 'pause', null, 13000)
  act(host, 'sync', null, 29000)
  assert.equal(view(tv).remaining, null)
  act(host, 'next', null, 30000)
  assert.equal(view(tv).remaining, null)
  act(host, 'resume', null, 31000)
  assert.equal(view(tv, 31000).remaining, 12000)
  act(tv, 'speed', 3, 32000)
  assert.equal(view(host, 32000).remaining, 3000)
  act(tv, 'sync', null, 75000)
  assert.equal(view(tv).called.length, 4)
  assert.equal(view(tv, 75000).remaining, 3000)
})

test('se valida la tabla completa, se protege la primera victoria y se reemplaza la tabla en la revancha', () => {
  const { room, host, guest, tv, view, act } = setup()
  act(host, 'start')
  const { board, called, deal } = view(guest)
  assert.throws(() => act(guest, 'claim'), GameError)
  assert.throws(
    () =>
      act(
        guest,
        'mark',
        board.find((n) => !called.includes(n)),
      ),
    GameError,
  )
  const step = room.step
  for (let i = 1; i < 54; i++) act(tv, 'next')
  assert.equal(new Set(view(tv).called).size, 54)
  assert.equal(view(tv).remaining, null)
  assert.throws(() => act(host, 'next'), GameError)
  assert.throws(
    () =>
      act(
        guest,
        'mark',
        called.find((n) => !board.includes(n)),
      ),
    GameError,
  )
  for (const n of board.slice(0, 15)) act(guest, 'mark', n, 0, { step })
  act(guest, 'mark', board[0])
  assert.equal(view(guest).marked.length, 15)
  assert.deepEqual(view(host).marked, [])
  assert.throws(() => act(guest, 'claim'), GameError)
  act(guest, 'mark', board[15])
  assert.equal(room.phase, 'playing')
  act(guest, 'claim')
  assert.equal(room.phase, 'ended')
  assert.equal(view(tv).winner.name, 'Manuel')
  assert.throws(() => act(host, 'claim'), GameError)
  act(host, 'start')
  assert.equal(view(tv).winner, null)
  assert.equal(view(host).called.length, 1)
  assert.deepEqual(view(guest).marked, [])
  assert.throws(() => act(guest, 'mark', board[0], 0, { deal }), { status: 409 })
})

test('se conserva la sala al cambiar de juego y se detiene el reloj si solo queda una persona', () => {
  const { room, host, guest, act, view } = setup()
  assert.throws(() => act(guest, 'select', 'sobremesa'), GameError)
  assert.throws(() => act(host, 'select', 'otro'), GameError)
  act(host, 'select', 'sobremesa')
  assert.equal(view(host), undefined)
  act(host, 'start')
  assert.throws(() => act(host, 'select', 'loteria'), GameError)
  act(host, 'draw')
  assert.equal(room.card.length, 2)
  act(host, 'end')
  act(host, 'select', 'loteria')
  act(host, 'start')
  assert.throws(() => act(host, 'select', 'sobremesa'), GameError)
  act(host, 'leave')
  assert.equal(room.phase, 'lobby')
  assert.equal(view(guest).controls, true)
  assert.equal(view(guest).remaining, null)
  assert.equal(view(guest).board, undefined)
})

test('dos peticiones simultáneas al vencer el plazo revelan una sola carta', async () => {
  const { room, host, tv, act } = setup()
  room.updatedAt = Date.now() - 5400
  act(host, 'start', null, room.updatedAt)
  let saved = room
  const store = {
    get() {
      return { data: structuredClone(saved), etag: saved.version }
    },
    save(next, version) {
      if (version !== saved.version) return false
      saved = next
      return true
    },
  }
  const send = (token) =>
    handle(
      new Request('https://local/api/room', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action: 'sync', token, code: room.code }),
      }),
      store,
    ).then((res) => res.json())
  const [screen, phone] = await Promise.all([send(tv), send(host)])
  assert.ok(screen.room, screen.error)
  assert.ok(phone.room, phone.error)
  assert.equal(saved.lot.called.length, 2)
  assert.deepEqual(screen.room.lot.called, phone.room.lot.called)
  assert.equal(screen.room.lot.board, undefined)
  assert.equal(phone.room.lot.board.length, 16)
})
