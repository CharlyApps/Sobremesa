import { useEffect, useRef, useState } from 'react'
import recording from './assets/loteria/canto.mp3'
import { figures } from '../shared/figures.js'

// The TV plays a single downloaded recording, with one isolated call every two seconds.
// Starting the context from the remote's click also works on browsers that block autoplay.
export default function useCaller(room) {
  const context = useRef(null)
  const [buffer, setBuffer] = useState(null)
  const [enabled, setEnabled] = useState(false)
  const [failed, setFailed] = useState(false)
  const lot = room?.lot
  const number = lot?.winner
    ? figures.length + 1
    : room?.phase === 'playing' && lot
      ? lot.called[lot.called.length - 1]
      : null

  function enable() {
    try {
      const Audio = window.AudioContext || window.webkitAudioContext
      if (!context.current) context.current = new Audio()
      const ctx = context.current
      ctx.onstatechange = () => {
        if (ctx.state !== 'running') setEnabled(false)
      }
      ctx
        .resume()
        .then(() => setEnabled(ctx.state === 'running'))
        .catch(() => setFailed(true))
      setFailed(false)
    } catch {
      setFailed(true)
    }
  }

  useEffect(() => {
    if (!enabled || !lot || buffer || failed) return
    let active = true
    fetch(recording)
      .then((r) => r.arrayBuffer())
      .then((bytes) => context.current.decodeAudioData(bytes))
      .then((data) => {
        if (active) setBuffer(data)
      })
      .catch(() => {
        if (active) setFailed(true)
      })
    return () => {
      active = false
    }
  }, [enabled, !!lot, buffer, failed])

  useEffect(() => {
    if (!number || !enabled || !buffer) return
    const ctx = context.current
    const source = ctx.createBufferSource()
    source.buffer = buffer
    source.connect(ctx.destination)
    source.start(0, (number - 1) * 2 + 0.32, 1.5)
    return () => {
      source.stop()
      source.disconnect()
    }
  }, [room?.code, lot?.deal, number, enabled, buffer])

  useEffect(
    () => () => {
      context.current?.close()
    },
    [],
  )
  return {
    enable,
    enabled: enabled && !failed,
    failed,
    toggle: () => (enabled && !failed ? setEnabled(false) : enable()),
  }
}
