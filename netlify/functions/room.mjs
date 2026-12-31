import { getStore } from '@netlify/blobs'
import { handle } from '../../shared/api.js'
import { TTL } from '../../shared/game.js'

export function roomStore(blobs) {
  return {
    get: (code) => blobs.getWithMetadata(code, { type: 'json' }),
    async create(room) {
      const result = await blobs.setJSON(room.code, room, { onlyIfNew: true })
      if (result.modified) return true
      const previous = await this.get(room.code)
      if (!previous || Date.now() - previous.data.updatedAt < TTL) return false
      return this.save(room, previous.etag)
    },
    async save(room, etag) {
      const result = await blobs.setJSON(room.code, room, { onlyIfMatch: etag })
      return result.modified
    },
  }
}

export default (request) =>
  handle(request, roomStore(getStore({ name: 'sobremesa-rooms', consistency: 'strong' })))

export const config = { path: '/api/room' }
