import { useEffect, useRef, useState } from 'react'
import recording from './assets/loteria/canto.mp3'
import verses from './assets/loteria/pregones.mp3'
import { figures } from '../shared/figures.js'

async function loadTrack(ctx, url) {
  const response = await fetch(url)
  if (!response.ok) throw new Error('No se pudo cargar el canto.')
  return ctx.decodeAudioData(await response.arrayBuffer())
}

// Start the context from a click for browsers that block autoplay.
export default function useCaller(room, automatic = true) {
  const context = useRef(null)
  const [names, setNames] = useState(null)
  const clues = useRef(null)
  const [running, setRunning] = useState(false)
  const [preference, setPreference] = useState(null)
  const enabled = running && (preference ?? automatic)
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
        if (ctx.state !== 'running') setRunning(false)
      }
      ctx
        .resume()
        .then(() => setRunning(ctx.state === 'running'))
        .catch(() => setFailed(true))
      setFailed(false)
    } catch {
      setFailed(true)
    }
  }

  useEffect(() => {
    if (!enabled || !lot || names || failed) return
    let active = true
    loadTrack(context.current, recording)
      .then((data) => {
        if (active) setNames(data)
      })
      .catch(() => {
        if (active) setFailed(true)
      })
    return () => {
      active = false
    }
  }, [enabled, !!lot, names, failed])

  const needsClues = enabled && lot?.verses && lot.seconds !== 3
  useEffect(() => {
    if (!needsClues || clues.current) return
    let active = true
    loadTrack(context.current, verses)
      .then((data) => {
        if (active) clues.current = data
      })
      .catch(() => {
        /* The name still plays when the face is revealed. */
      })
    return () => {
      active = false
    }
  }, [needsClues])

  useEffect(() => {
    if (!number || !enabled || !names) return
    const ctx = context.current
    const sources = []
    function play(buffer, at, offset, length) {
      const source = ctx.createBufferSource()
      source.buffer = buffer
      source.connect(ctx.destination)
      source.start(ctx.currentTime + at, offset, length)
      sources.push(source)
    }
    // One cue per draw. Re-syncing the countdown must never restart the recording.
    let delay = Math.max(0, (lot.revealAt - Date.now()) / 1000 || 0)
    if (delay >= 1.45 && clues.current) {
      play(clues.current, 0, (number - 1) * 3.5, 2.82)
      delay = Math.max(delay, 2.78)
    }
    play(names, delay, (number - 1) * 2 + 0.32, 1.5)
    return () => {
      for (const source of sources) {
        source.stop()
        source.disconnect()
      }
    }
  }, [room?.code, lot?.deal, number, enabled, names])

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
    toggle() {
      const turnOn = !enabled || failed
      setPreference(turnOn)
      if (turnOn) enable()
    },
  }
}
