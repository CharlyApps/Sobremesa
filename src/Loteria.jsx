import { useState, useEffect } from 'react'
import { Check, Clock3, Pause, Play, SkipForward, Trophy } from 'lucide-react'
import { figures, speeds, boardSize } from '../shared/figures.js'
import { Figure } from './GamePicker.jsx'
import './loteria.css'

export function Speed({ lot, act, busy }) {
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
  const pending = board.filter((n) => called.includes(n) && !marked.includes(n)).length
  return (
    <section className="lottery-table">
      <div className="current-call">
        <Figure number={number} />
        <div aria-live="polite">
          <small>
            Carta {called.length} de {figures.length}
          </small>
          <h2>{figures[number - 1]}</h2>
        </div>
        <Countdown lot={lot} />
      </div>
      <div className="board-head">
        <h3>Tu tabla</h3>
        <b>
          {marked.length} de {boardSize}
        </b>
      </div>
      <div className="board">
        {board.map((n) => {
          const done = marked.includes(n)
          const ready = called.includes(n) && !done
          return (
            <button
              key={n}
              className={done ? 'marked' : ready ? 'available' : ''}
              disabled={busy || !ready}
              onClick={() => act('mark', n)}
              aria-label={figures[n - 1] + (done ? ', marcada' : ready ? ', marcar' : ', aún no sale')}
            >
              <Figure number={n} />
              <span>{figures[n - 1]}</span>
              {done && (
                <i className="bean">
                  <Check />
                </i>
              )}
            </button>
          )
        })}
      </div>
      {full ? (
        <button className="btn claim" disabled={busy} onClick={() => act('claim')}>
          <Trophy /> ¡Lotería!
        </button>
      ) : (
        <p className="mark-tip" role="status">
          {pending === 0
            ? 'Toca las figuras cuando salgan.'
            : pending === 1
              ? '¡Toca la figura resaltada!'
              : 'Tienes ' + pending + ' figuras por marcar.'}
        </p>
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
        <article key={number} className="giant-card paper" aria-live="polite">
          <div>
            <strong>{number}</strong>
            <Figure number={number} />
          </div>
          <h2>{figures[number - 1]}</h2>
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
                  <Figure number={n} />
                  <span>{figures[n - 1]}</span>
                </div>
              ))}
            {called.length === 1 && <p>Marca en tu celular las figuras que salgan.</p>}
          </div>
        </div>
        {called.length === figures.length ? (
          <h3>¡Revisa tu tabla y canta lotería!</h3>
        ) : (
          <>
            <Speed {...{ lot, act }} />
            <Controls {...{ lot, act }} />
          </>
        )}
      </div>
    </section>
  )
}
