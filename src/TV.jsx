import { useEffect, useRef, useState } from 'react'
import {
  ArrowRight,
  ArrowRightLeft,
  Crown,
  Maximize,
  Minimize,
  Plus,
  QrCode,
  Volume2,
  VolumeX,
  Tv,
  WifiOff,
} from 'lucide-react'
import QRCode from 'qrcode'
import { deck } from '../shared/deck.js'
import { Corners, Cover, Motif } from './Art.jsx'
import Dialog from './Dialog.jsx'
import { inviteUrl } from './invite.js'
import { invite, useRoom } from './useRoom.js'
import GamePicker, { LotteryCover, usePreloadFigures } from './GamePicker.jsx'
import { LotteryTV, Winner } from './Loteria.jsx'
import useCaller from './useCaller.js'
import './tv.css'

function Ticket({ code, game }) {
  const [qr, setQr] = useState(null)
  const url = inviteUrl(code, game)
  useEffect(() => {
    let live = true
    QRCode.toDataURL(url, { width: 768, margin: 4, color: { dark: '#113e2e', light: '#fffdf6' } })
      .then((image) => {
        if (live) setQr(image)
      })
      .catch(() => {
        if (live) setQr(false)
      })
    return () => {
      live = false
    }
  }, [url])

  return (
    <div className="stack tv-stack">
      <section className="paper tv-ticket">
        <Corners />
        <h2>Únete a la mesa</h2>
        <p>{qr === false ? 'Entra con el código desde tu celular' : 'Escanea el QR con tu celular'}</p>
        <div className="tv-qr">
          {qr ? (
            <img alt={'Escanea para entrar a la sala ' + code} src={qr} />
          ) : qr === false ? (
            <span>{new URL(url).host}</span>
          ) : null}
        </div>
        <div className="tv-label">Código de sala</div>
        <strong className="tv-code">{code}</strong>
      </section>
    </div>
  )
}

function Lobby({ room }) {
  const { players, host, phase } = room
  const ended = phase === 'ended'
  const organizer = players.find((player) => player.id === host)
  const hasPlayers = players.length > 0
  return (
    <section className={'tv-lobby' + (hasPlayers ? ' populated' : '')}>
      <div className="tv-poster">
        {room.lot?.winner ? (
          <Winner winner={room.lot.winner} />
        ) : room.lot ? (
          <LotteryCover />
        ) : (
          <Cover />
        )}
        {hasPlayers ? (
          <div className="tv-people" aria-live="polite">
            <h2>
              {ended && !room.lot?.winner ? (
                '¡Gracias por jugar!'
              ) : (
                <>
                  En la mesa <span>{players.length}</span>
                </>
              )}
            </h2>
            <ul>
              {players.slice(0, 6).map((p, i) => (
                <li key={p.id} className={p.away ? 'absent' : ''}>
                  <b className={'seat seat-' + (i % 4)}>{Array.from(p.name)[0].toUpperCase()}</b>
                  <span>{p.name}</span>
                  {p.id === host && <Crown aria-label="Anfitrión" className="crown" />}
                </li>
              ))}
            </ul>
            {players.length > 6 && <p>y {players.length - 6} más</p>}
            <p className="tv-hint">
              {players.length < 2 ? (
                'Falta una persona para empezar.'
              ) : (
                <>
                  <strong>{organizer?.name}</strong>,{' '}
                  {ended ? 'puedes volver a jugar' : 'inicia la partida'} desde tu celular.
                </>
              )}
            </p>
          </div>
        ) : (
          <p className="tv-wait" role="status">
            <i />
            Esperando jugadores
          </p>
        )}
      </div>
      <Ticket code={room.code} game={room.game} key={room.code} />
    </section>
  )
}

function Playing({ room }) {
  const { players, turn, order, card, round, step } = room
  const current = players.find((p) => p.id === order[turn])
  const next = players.find((p) => p.id === (order[turn + 1] || players[0].id))
  const [theme, number] = card || []
  const topic = deck[theme]
  return (
    <section className="tv-play">
      <header className="tv-turn">
        <span>
          Ronda {round} <i /> Turno {turn + 1} de {order.length}
        </span>
        <h2 aria-live="polite">
          Turno de <em>{current.name}</em>
        </h2>
      </header>
      <div className="tv-hand stack">
        <article
          className={'tv-card paper ' + (topic ? 'theme-' + theme : 'face-down')}
          key={step}
          aria-live="polite"
        >
          {topic ? (
            <>
              <div className="tv-topic">{topic.name}</div>
              <p>{topic.questions[number]}</p>
              <div className="tv-sign">
                <span className="wordmark">Sobremesa</span>
                <Motif theme={theme} />
              </div>
            </>
          ) : (
            <>
              <Corners />
              <Motif />
              <div className="wordmark">Sobremesa</div>
              <p>
                {current.away
                  ? 'Esperando que vuelva a conectarse…'
                  : 'Saca una tarjeta desde tu celular'}
              </p>
            </>
          )}
        </article>
      </div>
      <footer className="tv-next">
        <ArrowRight /> Sigue <strong>{next.name}</strong>
      </footer>
    </section>
  )
}

function ChangeRoom({ connect, create, error, busy, clearError }) {
  const [code, setCode] = useState('')
  return (
    <form
      className="change-room"
      onSubmit={(e) => {
        e.preventDefault()
        if (code.length === 4) connect(code)
      }}
    >
      <label>
        Código de la sala
        <input
          value={code}
          autoCapitalize="characters"
          placeholder="ABCD"
          autoComplete="off"
          spellCheck={false}
          onChange={(e) => {
            clearError()
            setCode(
              e.target.value
                .toUpperCase()
                .replace(/[^A-Z]/g, '')
                .slice(0, 4),
            )
          }}
        />
      </label>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <button className="btn primary" disabled={busy || code.length !== 4}>
        Mostrar sala <ArrowRight />
      </button>
      <button className="btn outline" type="button" disabled={busy} onClick={create}>
        <Plus />
        Crear otra sala
      </button>
    </form>
  )
}

export default function TV() {
  const { session, room, offline, busy, error, submit, clearError, exit } = useRoom()
  const caller = useCaller(room)
  usePreloadFigures(room?.game)
  const [panel, setPanel] = useState(null)
  const [full, setFull] = useState(!!document.fullscreenElement)
  const [fullError, setFullError] = useState(false)
  const booted = useRef(false)
  const playing = room?.phase === 'playing'

  function close() {
    setPanel(null)
    if (room) clearError()
  }
  async function display(code, game) {
    if (game || code) caller.enable()
    const ok = await submit(code ? { action: 'connect-tv', code } : { action: 'create-tv', game })
    if (ok) close()
  }
  function chooseAgain() {
    close()
    exit()
  }
  function act(action, target) {
    submit({ action, target })
  }
  useEffect(() => {
    if (booted.current || session || !invite) return
    booted.current = true
    display(invite)
  }, [])
  useEffect(() => {
    if (!playing) setPanel((old) => (old === 'qr' ? null : old))
  }, [playing])

  useEffect(() => {
    function onKey(event) {
      const key = event.key
      const dialog = document.querySelector('dialog[open]')
      if (dialog && (event.keyCode === 461 || key === 'GoBack' || key === 'BrowserBack')) {
        event.preventDefault()
        dialog.close()
        setPanel(null)
        return
      }
      if (!['ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown'].includes(key)) return
      if (event.target.tagName === 'INPUT' && (key === 'ArrowLeft' || key === 'ArrowRight')) return
      const scope = dialog || document.querySelector('.tv-page')
      const controls = Array.from(scope.querySelectorAll('button:enabled,input'))
      if (!controls.length) return
      event.preventDefault()
      const direction = key === 'ArrowRight' || key === 'ArrowDown' ? 1 : -1
      const index = controls.indexOf(document.activeElement)
      const first = scope.querySelector('.choice:enabled, .call-controls button:enabled') || controls[0]
      ;(index < 0 ? first : controls[(index + direction + controls.length) % controls.length]).focus()
    }
    function onFull() {
      setFull(!!document.fullscreenElement)
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('fullscreenchange', onFull)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('fullscreenchange', onFull)
    }
  }, [])
  async function toggleFull() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch {
      setFullError(true)
      setTimeout(() => setFullError(false), 4000)
    }
  }

  return (
    <main className={'tv-page' + (playing ? ' in-play' : '')}>
      <header className="tv-bar">
        <div className="tv-word">
          <Tv /> {playing && room.lot ? 'Lotería' : 'Modo TV'}
        </div>
        <nav aria-label="Opciones de la pantalla">
          {room?.lot && (
            <button onClick={caller.toggle} aria-pressed={caller.enabled}>
              {caller.enabled ? <Volume2 /> : <VolumeX />}
              {caller.failed ? 'Reintentar voz' : caller.enabled ? 'Silenciar' : 'Activar voz'}
            </button>
          )}
          {playing && (
            <button onClick={() => setPanel('qr')}>
              <QrCode />
              Sala {room.code}
            </button>
          )}
          <button onClick={() => setPanel('change')}>
            <ArrowRightLeft />
            {room ? 'Cambiar sala' : 'Tengo un código'}
          </button>
          {document.fullscreenEnabled && (
            <button
              aria-label={full ? 'Salir de pantalla completa' : 'Pantalla completa'}
              onClick={toggleFull}
            >
              {full ? <Minimize /> : <Maximize />}
            </button>
          )}
        </nav>
      </header>
      {room ? (
        playing ? (
          room.lot ? (
            <LotteryTV {...{ room, act }} />
          ) : (
            <Playing room={room} />
          )
        ) : (
          <Lobby room={room} />
        )
      ) : !session && !busy && !error ? (
        <div className="picker-wrap">
          <GamePicker choose={(game) => display(null, game)} busy={busy} />
        </div>
      ) : (
        <section className="tv-recover">
          <Motif />
          <h2>
            {offline
              ? 'Recuperando la conexión…'
              : busy || session
                ? 'Preparando la mesa…'
                : 'Sala no disponible'}
          </h2>
          {error && !panel && <p>{error}</p>}
          {((!busy && !session) || offline) && (
            <button className="btn primary" disabled={busy} onClick={chooseAgain}>
              Elegir juego
            </button>
          )}
        </section>
      )}
      {offline && room && (
        <div role="alert" className="tv-alert">
          <WifiOff />
          Sin conexión. Intentando volver a la sala…
        </div>
      )}
      {room && error && !panel && !offline && (
        <button className="tv-alert" role="alert" onClick={clearError}>
          {error} ×
        </button>
      )}
      {fullError && (
        <div className="tv-alert" role="status">
          Activa la pantalla completa en el menú del navegador.
        </div>
      )}
      {panel === 'change' && (
        <Dialog title="Cambiar sala" close={close}>
          <ChangeRoom connect={display} create={chooseAgain} {...{ busy, error, clearError }} />
        </Dialog>
      )}
      {panel === 'qr' && room && (
        <Dialog title="Invitar a la sala" close={close}>
          <Ticket code={room.code} game={room.game} />
        </Dialog>
      )}
    </main>
  )
}
