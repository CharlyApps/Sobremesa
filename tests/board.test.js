import test from 'node:test'
import assert from 'node:assert/strict'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'

test('el canto cambia solo el contador y el cartón espera a que lo marques', async (t) => {
  const server = await createServer({
    cacheDir: 'node_modules/.vite-tests',
    server: { middlewareMode: true, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true },
  })
  t.after(() => server.close())
  const { Board } = await server.ssrLoadModule('/src/Loteria.jsx')
  const board = Array.from({ length: 16 }, (_, i) => i + 1)
  function render(called, marked = [], revealAt = null) {
    const lot = { table: 1, board, marked, called, revealAt, seconds: 0 }
    return renderToStaticMarkup(createElement(Board, { room: { lot }, caller: { enabled: false } }))
  }

  const outside = render([54])
  assert.match(outside, />0 pendientes</)
  assert.doesNotMatch(outside, /pistas|class="bean"/)
  // Compare the entire markup, including accessible names and button states.
  for (const n of board) {
    assert.equal(render([n], [], Date.now() + 2900), outside)
    assert.equal(render([n]), outside.replace('0 pendientes', '1 pendiente'))
  }
  assert.match(render([2, 54, 7]), />2 pendientes</)
  const marked = render([2, 54, 7], [2])
  assert.match(marked, />1 pendiente</)
  assert.equal(marked.match(/class="bean"/g).length, 1)
  assert.match(render([2, 54, 7], [2, 7]), />0 pendientes</)
})
