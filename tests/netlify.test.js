import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { BlobsServer } from '@netlify/blobs/server'
import { setEnvironmentContext, getStore } from '@netlify/blobs'
import roomFunction, { config, roomStore } from '../netlify/functions/room.mjs'
import { TTL } from '../shared/game.js'

test('la función de Netlify recupera la sala desde Blobs y controla el acceso', async (t) => {
  const directory = await mkdtemp(join(tmpdir(), 'sobremesa-'))
  const token = crypto.randomUUID()
  const server = new BlobsServer({ directory, token })
  const { port } = await server.start()
  t.after(async () => {
    await server.stop()
    await rm(directory, { recursive: true, force: true })
  })
  const endpoint = 'http://localhost:' + port
  setEnvironmentContext({
    edgeURL: endpoint,
    uncachedEdgeURL: endpoint,
    apiURL: endpoint,
    siteID: 'test-site',
    token,
  })

  async function send(body, status = 200) {
    const res = await roomFunction(
      new Request('http://localhost' + config.path, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }),
    )
    const result = await res.json()
    assert.equal(res.status, status, result.error)
    return result
  }
  await send({ action: 'create', name: '   ' }, 400)
  const first = await send({ action: 'create', name: 'Max' })
  const { code } = first.room
  await send({ action: 'sync', code, token: 'wrong' }, 403)
  const second = await send({ action: 'join', code, name: 'Leo' })
  const host = { code, token: first.token }
  const guest = { code, token: second.token }
  const { room } = await send({ ...host, action: 'start', step: 0 })
  assert.equal(room.players.length, 2)
  const drawn = await send({ ...host, action: 'draw', step: room.step })
  assert.equal(drawn.room.card.length, 2)
  const recovered = await send({ ...guest, action: 'sync' })
  assert.deepEqual(recovered.room.card, drawn.room.card)
  assert.equal(recovered.token, undefined)
  assert.equal(recovered.room.me, second.room.me)
  assert.equal(JSON.stringify(recovered).includes(first.token), false)
  await send({ ...host, action: 'done', step: room.step }, 409)
  await send({ ...host, action: 'leave' })
  assert.equal((await send({ ...guest, action: 'sync' })).room.host, second.room.me)
  const blobs = getStore({ name: 'sobremesa-rooms', consistency: 'strong' })
  const store = roomStore(blobs)
  const saved = await store.get(code)
  assert.equal(await store.create(saved.data), false)
  const newer = { ...saved.data, version: saved.data.version + 1 }
  assert.equal(await store.save(newer, saved.etag), true)
  assert.equal(await store.save(saved.data, saved.etag), false)
  const stored = await blobs.get(code, { type: 'json' })
  assert.equal(stored.version, newer.version)
  stored.updatedAt = Date.now() - TTL
  await blobs.setJSON(code, stored)
  await send({ ...guest, action: 'sync' }, 404)
  await send({ code, action: 'join', name: 'Paz' }, 404)

  await t.test('la sala de TV admite al primer celular y solo permite observar', async () => {
    const display = await send({ action: 'create-tv' })
    const tv = { code: display.room.code, token: display.token }
    const observe = () => send({ ...tv, action: 'sync' })
    assert.deepEqual((await observe()).room.players, [])
    const owner = await send({ action: 'join', code: tv.code, name: 'Laura' })
    assert.equal(owner.room.host, owner.room.me)
    assert.equal((await observe()).room.players.length, 1)
    await send({ ...tv, action: 'start', step: 0 }, 403)
    const screen2 = await send({ action: 'connect-tv', code: tv.code })
    assert.equal(screen2.room.me, undefined)
    assert.equal(screen2.room.players.length, 1)
    assert.notEqual(screen2.token, owner.token)
    await send({ action: 'leave', code: tv.code, token: owner.token })
    await send({ ...tv, action: 'sync' }, 404)
  })

  await t.test(
    'la pantalla de Lotería puede cantar y otra pantalla por código solo observa',
    async () => {
      const screen = await send({ action: 'create-tv', game: 'loteria' })
      const { code } = screen.room
      const tv = { code, token: screen.token }
      const host = await send({ code, action: 'join', name: 'Ana' })
      const player = await send({ code, action: 'join', name: 'Leo' })
      const other = await send({ code, action: 'connect-tv' })
      assert.notEqual(other.token, tv.token)
      assert.equal(other.room.lot.controls, false)
      const start = await send({ code, action: 'start', token: host.token, step: 0 })
      const { step } = start.room
      await send({ code, token: other.token, action: 'next', step }, 403)
      const next = await send({ ...tv, action: 'next', step })
      assert.equal(next.room.lot.called.length, 2)
      assert.equal(next.room.lot.board, undefined)
      const recovered = await send({ code, action: 'sync', token: player.token })
      assert.equal(recovered.room.lot.board.length, 16)
      assert.deepEqual(recovered.room.lot.called, next.room.lot.called)
      assert.notDeepEqual(recovered.room.lot.board, start.room.lot.board)
    },
  )
})
