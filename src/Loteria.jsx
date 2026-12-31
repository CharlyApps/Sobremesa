import { useState, useEffect } from 'react'
import { Clock3, Pause, Play, SkipForward, Trophy } from 'lucide-react'
import { figures, speeds, boardSize } from '../shared/figures.js'
import { pregones } from '../shared/pregones.js'
import { LoteriaCard } from './GamePicker.jsx'
import './loteria.css'

export function Speed({ lot, act, busy, lobby }) {
  return (
    <div className="tempo">
      <div className="tempo-caption">
        <Clock3 /> Ritmo de las cartas
      </div>
      {lot.controls ? (
        <div className="speed" role="group" aria-label="Ritmo de las cartas">
          {speeds.map((s) => (
            <button
              key={s}
              disabled={busy}
              aria-pressed={lot.seconds === s}
              onClick={() => act('speed', s)}
            >
              {s ? s + ' s' : 'Manual'}
            </button>
          ))}
        </div>
      ) : (
        <strong>{lot.seconds ? 'Una cada ' + lot.seconds + ' segundos' : 'Manual'}</strong>
      )}
      {lobby && lot.controls && lot.seconds !== 3 && (
        <label className="verse-mode">
          <input
            type="checkbox"
            checked={lot.verses}
            disabled={busy}
            onChange={(e) => act('verses', e.target.checked)}
          />
          Cantar un pregón antes del nombre
        </label>
      )}
    </div>
  )
}

function Countdown({ lot }) {
  const [now, setNow] = useState(Date.now)
  const { deadline, seconds, called } = lot
  useEffect(() => {
    if (!deadline) return
    const interval = setInterval(() => setNow(Date.now()), 200)
    return () => clearInterval(interval)
  }, [!!deadline])
  const left = Math.max(0, Math.min(seconds, (deadline - now) / 1000))
  const last = called.length === figures.length
  return (
    <div className="countdown">
      {last ? (
        'Ya salieron todas'
      ) : !seconds ? (
        'Manual'
      ) : !deadline ? (
        'En pausa'
      ) : (
        <>Siguiente en {Math.ceil(left)} s</>
      )}
      {!last && deadline && (
        <span>
          <i style={{ transform: 'scaleX(' + left / seconds + ')' }} />
        </span>
      )}
    </div>
  )
}

function Controls({ lot, act, busy }) {
  if (!lot.controls || lot.called.length === figures.length) return null
  return (
    <div className="call-controls">
      <button className="btn primary" disabled={busy} onClick={() => act('next')}>
        <SkipForward /> Siguiente carta
      </button>
      {lot.seconds > 0 && (
        <button
          className="btn outline"
          disabled={busy}
          onClick={() => act(lot.deadline ? 'pause' : 'resume')}
        >
          {lot.deadline ? (
            <>
              <Pause /> Pausar
            </>
          ) : (
            <>
              <Play /> Reanudar
            </>
          )}
        </button>
      )}
    </div>
  )
}

export function Winner({ winner, me }) {
  return (
    <div className="winner" role="status">
      <Trophy />
      <h2>¡Lotería!</h2>
      <p>{winner.id === me ? '¡Ganaste con tabla llena!' : winner.name + ' ganó con tabla llena'}</p>
    </div>
  )
}

export function Board({ room, act, busy }) {
  const { lot } = room
  const { marked, called, board } = lot
  const number = called[called.length - 1]
  const full = marked.length === boardSize
  const [notice, setNotice] = useState('')
  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(''), 1700)
    return () => clearTimeout(timer)
  }, [notice])
  const table = lot.table ?? room.players.findIndex((p) => p.id === room.me) + 1
  const [hints, setHints] = useState(false)
  return (
    <section className="lottery-table">
      <div className="current-call">
        {!lot.revealAt && <LoteriaCard number={number} />}
        <div aria-live="polite">
          <small>
            Carta {called.length} de {figures.length}
          </small>
          {lot.revealAt ? <p>{pregones[number - 1]}</p> : <h2>{figures[number - 1]}</h2>}
        </div>
        <Countdown lot={lot} />
      </div>
      <div className="carton">
        <div className="board-head">
          <b>Tabla Nº {String(table).padStart(2, '0')}</b>
          <h3>Lotería mexicana</h3>
          <b>
            {marked.length} de {boardSize}
          </b>
        </div>
        <div className="board">
          {board.map((n) => {
            const done = marked.includes(n)
            const ready = called.includes(n) && !(lot.revealAt && n === number)
            return (
              <button
                key={n}
                className={done ? 'marked' : hints && ready ? 'hint' : ''}
                disabled={busy || done}
                onClick={() => {
                  setNotice(ready ? '' : figures[n - 1] + ' todavía no ha salido.')
                  if (ready) act('mark', n)
                }}
                aria-label={
                  n + '. ' + figures[n - 1] + (done ? ', marcada' : ready ? ', marcar' : ', aún no sale')
                }
              >
                <LoteriaCard number={n} />
                {done && <i className="bean" aria-hidden="true" />}
              </button>
            )
          })}
        </div>
      </div>
      {full ? (
        <button className="btn claim" disabled={busy} onClick={() => act('claim')}>
          <Trophy /> ¡Lotería!
        </button>
      ) : (
        <div className="mark-tip">
          <p role="status">
            {notice || (hints ? 'Marca las figuras resaltadas.' : 'Toca la figura para marcarla.')}
          </p>
          <button type="button" aria-pressed={hints} onClick={() => setHints(!hints)}>
            {hints ? 'Ocultar pistas' : 'Ver pistas'}
          </button>
        </div>
      )}
      <Controls {...{ lot, act, busy }} />
      {lot.controls && called.length < figures.length && <Speed {...{ lot, act, busy }} />}
    </section>
  )
}

// Keep the focused remote button enabled while useRoom serializes requests.
export function LotteryTV({ room, act }) {
  const { lot } = room
  const { called } = lot
  const number = called[called.length - 1]
  return (
    <section className="lot-tv">
      <div className="stack giant-stack">
        <article
          key={number + (lot.revealAt ? '-back' : '-front')}
          className="giant-card"
          aria-live="polite"
        >
          {lot.revealAt ? (
            <div className="card-back">
              <span>Lotería mexicana</span>
              <p>{pregones[number - 1]}</p>
              <span>¿Qué será?</span>
            </div>
          ) : (
            <LoteriaCard number={number} />
          )}
        </article>
      </div>
      <div className="lot-tv-side">
        <div className="lot-tv-info">
          <h3>
            Carta {called.length} de {figures.length}
          </h3>
          <Countdown lot={lot} />
        </div>
        <div className="recent">
          <h3>Cartas anteriores</h3>
          <div>
            {called
              .slice(-5, -1)
              .reverse()
              .map((n) => (
                <div className="small-card" key={n}>
                  <LoteriaCard number={n} />
                </div>
              ))}
            {called.length === 1 && <p>Marca en tu celular las figuras que salgan.</p>}
          </div>
        </div>
        {called.length === figures.length ? (
          <h3>¡Revisa tu tabla y canta lotería!</h3>
        ) : lot.controls ? (
          <>
            <Speed {...{ lot, act }} />
            <Controls {...{ lot, act }} />
          </>
        ) : (
          <p>
            Completa tu tabla y canta <strong>¡Lotería!</strong>
          </p>
        )}
      </div>
    </section>
  )
}
