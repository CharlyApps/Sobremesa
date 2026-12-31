import { useCallback, useEffect, useRef, useState } from 'react'

export const tvMode = ['/tv', '/tv/'].includes(location.pathname)
export const invitedGame =
  new URLSearchParams(location.search).get('juego') === 'loteria' ? 'loteria' : 'sobremesa'
export const invite = (new URLSearchParams(location.search).get('sala') || '')
  .toUpperCase()
  .replace(/[^A-Z]/g, '')
  .slice(0, 4)
const storageKey = tvMode ? 'sobremesa.pantalla' : 'sobremesa.sesion'

function restore() {
  try {
    const data = JSON.parse(sessionStorage.getItem(storageKey))
    if (data?.code === invite && data.token) return data
  } catch {
    /* Private browsing may restrict storage. */
  }
  return null
}

function remember(session) {
  try {
    if (session) sessionStorage.setItem(storageKey, JSON.stringify(session))
    else sessionStorage.removeItem(storageKey)
  } catch {
    /* The current page still has the session in memory. */
  }
  history.replaceState(null, '', location.pathname + (session ? '?sala=' + session.code : ''))
}

async function request(data) {
  const sent = Date.now()
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 10000)
  let res, result
  try {
    res = await fetch('/api/room', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(data),
      signal: controller.signal,
    })
    result = await res.json()
  } catch {
    throw new Error('No se pudo conectar con la sala. Revisa tu conexión.')
  } finally {
    clearTimeout(timer)
  }
  if (!res.ok) throw Object.assign(new Error(result.error), { status: res.status })
  const lot = result.room?.lot
  if (lot) {
    // Use the server's remaining interval even when the devices' clocks differ.
    const now = Date.now()
    const serverTime = now - Math.min((now - sent) / 2, 250)
    if (lot.remaining != null) lot.deadline = serverTime + lot.remaining
    if (lot.revealIn) lot.revealAt = serverTime + lot.revealIn
  }
  return result
}

export function useRoom() {
  const [session, setSession] = useState(restore)
  const [room, setRoom] = useState(null)
  const [error, setError] = useState('')
  const [offline, setOffline] = useState(false)
  const [busy, setBusy] = useState(false)
  const pending = useRef(false)
  const activeSession = useRef(session)
  const refresh = useRef(null)
  const exit = useCallback((message = '') => {
    activeSession.current = null
    remember(null)
    setRoom(null)
    setSession(null)
    setOffline(false)
    setError(message)
  }, [])

  function accept(next) {
    setRoom((old) => (old && old.version > next.version ? old : next))
  }

  useEffect(() => {
    if (!session) return
    let active = true
    let syncing = false
    async function sync() {
      if (syncing || pending.current || document.hidden) return
      syncing = true
      try {
        const result = await request({ ...session, action: 'sync' })
        if (active && session === activeSession.current) {
          accept(result.room)
          setOffline(false)
        }
      } catch (e) {
        if (!active || session !== activeSession.current) return
        if (e.status === 403 || e.status === 404) exit(e.message)
        else setOffline(true)
      } finally {
        syncing = false
      }
    }
    refresh.current = sync
    sync()
    const timer = setInterval(sync, tvMode ? 1300 : 2100)
    document.addEventListener('visibilitychange', sync)
    window.addEventListener('online', sync)
    return () => {
      active = false
      refresh.current = null
      clearInterval(timer)
      document.removeEventListener('visibilitychange', sync)
      window.removeEventListener('online', sync)
    }
  }, [session, exit])

  const deadline = room?.lot?.deadline
  useEffect(() => {
    if (!deadline) return
    const clock = setTimeout(() => refresh.current?.(), Math.max(100, deadline - Date.now() + 50))
    return () => clearTimeout(clock)
  }, [deadline])

  const revealAt = room?.lot?.revealAt
  useEffect(() => {
    if (!revealAt) return
    const timer = setTimeout(
      () => {
        setRoom((old) =>
          old?.lot?.revealAt === revealAt ? { ...old, lot: { ...old.lot, revealAt: null } } : old,
        )
      },
      Math.max(0, revealAt - Date.now()),
    )
    return () => clearTimeout(timer)
  }, [revealAt])

  async function submit(input) {
    if (pending.current) return
    pending.current = true
    setBusy(true)
    setError('')
    try {
      const result = await request({ ...session, step: room?.step, deal: room?.lot?.deal, ...input })
      if (result.left) return exit()
      if (result.token) {
        const credentials = { code: result.room.code, token: result.token }
        activeSession.current = credentials
        remember(credentials)
        setSession(credentials)
        setRoom(result.room)
      } else accept(result.room)
      setOffline(false)
      return true
    } catch (e) {
      if (session && input.action !== 'connect-tv' && [403, 404].includes(e.status)) exit(e.message)
      else setError(e.message)
      return false
    } finally {
      pending.current = false
      setBusy(false)
    }
  }
  return { room, session, exit, error, offline, busy, submit, clearError: () => setError('') }
}
