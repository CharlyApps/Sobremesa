import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { networkInterfaces } from 'node:os'
import { handle } from './shared/api.js'
import { TTL } from './shared/game.js'

const lan = Object.values(networkInterfaces()).flat().find(info =>
  info.family === 'IPv4' && /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(info.address)
)?.address

function attachRooms(server) {
  const rooms = new Map()
  const store = {
    get(code) {
      const room = rooms.get(code)
      return room && {data: structuredClone(room), etag: room.version}
    },
    create(room) {
      for (const [code, item] of rooms) {
        if (Date.now() - item.updatedAt >= TTL) rooms.delete(code)
      }
      if (rooms.has(room.code)) return false
      rooms.set(room.code, room)
      return true
    },
    save(room, etag) {
      if (rooms.get(room.code)?.version !== etag) return false
      rooms.set(room.code, room)
      return true
    },
  }

  server.middlewares.use('/api/room', async (req, res) => {
    const chunks = []
    for await (const chunk of req) chunks.push(chunk)
    const request = new Request('http://localhost/api/room', {
      method: req.method, headers: req.headers,
      body: chunks.length ? Buffer.concat(chunks) : undefined,
    })
    const response = await handle(request, store)
    res.writeHead(response.status, Object.fromEntries(response.headers))
    res.end(await response.text())
  })
}

export default defineConfig(({command}) => ({
  build: { target: 'chrome79' },
  plugins: [react(), {
    name: 'sobremesa-local',
    configureServer: attachRooms,
    configurePreviewServer: attachRooms,
  }],
  define: {
    __LOCAL_LAN__: JSON.stringify(command === 'serve' ? lan ?? '' : ''),
  },
}))
