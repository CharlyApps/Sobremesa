import { useCallback, useEffect, useRef, useState } from 'react'
import Dialog from './Dialog.jsx'
import Home from './Home.jsx'
import Room from './Room.jsx'
import { Motif } from './Art.jsx'
import './room.css'

const invite = (new URLSearchParams(location.search).get('sala') || '')
  .toUpperCase()
  .replace(/[^A-Z]/g, '')
  .slice(0, 4)
const storageKey = 'sobremesa.sesion'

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
  let res, result
  try {
    res = await fetch('/api/room', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(data),
      signal: AbortSignal.timeout(10000),
    })
    result = await res.json()
  } catch {
    throw new Error('No se pudo conectar con la sala. Revisa tu conexión.')
  }
  if (!res.ok) throw Object.assign(new Error(result.error), { status: res.status })
  return result
}

function useRoom() {
  const [session, setSession] = useState(restore)
  const [room, setRoom] = useState(null)
  const [error, setError] = useState('')
  const [offline, setOffline] = useState(false)
  const [busy, setBusy] = useState(false)
  const pending = useRef(false)
  const exit = useCallback((message = '') => {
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
        if (active) {
          accept(result.room)
          setOffline(false)
        }
      } catch (e) {
        if (!active) return
        if (e.status === 403 || e.status === 404) exit(e.message)
        else setOffline(true)
      } finally {
        syncing = false
      }
    }
    sync()
    const timer = setInterval(sync, 2100)
    document.addEventListener('visibilitychange', sync)
    window.addEventListener('online', sync)
    return () => {
      active = false
      clearInterval(timer)
      document.removeEventListener('visibilitychange', sync)
      window.removeEventListener('online', sync)
    }
  }, [session, exit])

  async function submit(input) {
    if (pending.current) return
    pending.current = true
    setBusy(true)
    setError('')
    try {
      const result = await request({ ...session, step: room?.step, ...input })
      if (result.left) return exit()
      if (result.token) {
        const credentials = { code: result.room.code, token: result.token }
        remember(credentials)
        setSession(credentials)
      }
      accept(result.room)
      setOffline(false)
    } catch (e) {
      if (session && [403, 404].includes(e.status)) exit(e.message)
      else setError(e.message)
    } finally {
      pending.current = false
      setBusy(false)
    }
  }
  return { room, session, exit, error, offline, busy, submit, clearError: () => setError('') }
}

export default function App() {
  const { room, session, exit, error, offline, busy, submit, clearError } = useRoom()
  const [rules, setRules] = useState(false)
  const close = () => setRules(false)
  const showRules = () => setRules(true)
  function act(action, target) {
    submit({ action, target })
  }
  return (
    <>
      {room ? (
        <Room {...{ room, error, busy, act, showRules, offline }} />
      ) : session ? (
        <main className="recover">
          <Motif />
          <h2>{offline ? 'Sin conexión' : 'Volviendo a la sala…'}</h2>
          {offline && (
            <>
              <p>Volveremos a intentar en unos segundos.</p>
              <button className="back" onClick={() => exit()}>
                Volver al inicio
              </button>
            </>
          )}
        </main>
      ) : (
        <Home
          invite={location.search ? invite : ''}
          error={error}
          clearError={clearError}
          loading={busy}
          enter={(name, code) => submit({ name, code, action: code ? 'join' : 'create' })}
          showRules={showRules}
        />
      )}
      {rules && (
        <Dialog title="Cómo jugar" close={close}>
          <Motif />
          <ol className="rules-list">
            <li>
              <b>Reúne a la mesa.</b> Crea una sala. Los demás entran con el código, el enlace o el QR
              desde su celular.
            </li>
            <li>
              <b>Saca una tarjeta.</b> Cuando te toque, lee la pregunta en voz alta. Puedes cambiarla las
              veces que quieras.
            </li>
            <li>
              <b>Responde una vez por ronda.</b> Cuando termines, toca «Ya respondí» para darle el turno a
              la siguiente persona.
            </li>
            <li>
              <b>Jueguen a su ritmo.</b> Hay 100 preguntas mezcladas, sin puntos ni límite de rondas.
              Quien organiza puede terminar la partida cuando quieran.
            </li>
          </ol>
          <button className="btn primary" onClick={close}>
            Entendido
          </button>
        </Dialog>
      )}
    </>
  )
}
