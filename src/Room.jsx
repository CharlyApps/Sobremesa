import { useEffect, useState } from 'react'
import {
  ArrowRight,
  Check,
  CircleHelp,
  Crown,
  LogOut,
  Play,
  QrCode,
  RefreshCw,
  Users,
  X,
} from 'lucide-react'
import { deck } from '../shared/deck.js'
import { Corners, Motif } from './Art.jsx'
import Share from './Share.jsx'
import Dialog from './Dialog.jsx'
import { Board, Speed, Winner } from './Loteria.jsx'
import { usePreloadFigures } from './GamePicker.jsx'
import useCaller from './useCaller.js'

function Players({ room, remove }) {
  return (
    <div className="roster">
      <h3>
        En la mesa <span>{room.players.length}</span>
      </h3>
      <ul>
        {room.players.map(({ id, name, away }, i) => {
          const current = room.order[room.turn] === id
          const later = !room.lot && room.phase === 'playing' && !room.order.includes(id)
          return (
            <li key={id} className={current ? 'current' : ''}>
              <span className={'avatar color-' + (i % 4)}>{Array.from(name)[0].toUpperCase()}</span>
              <div>
                <b>
                  {name}
                  {id === room.me && ' (tú)'}
                </b>
                {away ? (
                  <small>Sin conexión</small>
                ) : later ? (
                  <small>Entra la próxima ronda</small>
                ) : current ? (
                  <small>En turno</small>
                ) : null}
              </div>
              {id === room.host && <Crown size={20} className="crown" aria-label="Anfitrión" />}
              {room.host === room.me && id !== room.me && (
                <button
                  aria-label={'Quitar a ' + name}
                  className="remove"
                  onClick={() => remove(id, name)}
                >
                  <X size={17} />
                </button>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}

function Table({ room, act, busy, remove }) {
  const current = room.order[room.turn]
  const player = room.players.find((p) => p.id === current)
  const mine = current === room.me
  const later = !room.order.includes(room.me)
  const [theme, index] = room.card || []
  const topic = deck[theme]
  const next = room.order[room.turn + 1] || room.players[0].id
  const nextName = room.players.find((p) => p.id === next).name
  return (
    <section className="table-view">
      <div className="kicker">
        Ronda {room.round}
        <i />
        Turno {room.turn + 1} de {room.order.length}
      </div>
      <h2 aria-live="polite">{mine ? '¡Es tu turno!' : 'Turno de ' + player.name}</h2>
      <div className="stack deck">
        {room.card ? (
          <article className={'paper question theme-' + theme} key={room.step} aria-live="polite">
            <span className="topic">{topic.name}</span>
            <p>{topic.questions[index]}</p>
            <div className="signature">
              <span className="wordmark">Sobremesa</span>
              <Motif theme={theme} />
            </div>
          </article>
        ) : (
          <button
            type="button"
            className="paper facedown"
            disabled={!mine || busy}
            onClick={() => act('draw')}
          >
            <Corners />
            <Motif />
            <span className="wordmark">Sobremesa</span>
            <span className="edition">Edición Familia</span>
            <span className="prompt">
              {mine ? 'Toca para sacar una tarjeta' : player.name + ' va a sacar una tarjeta'}
            </span>
          </button>
        )}
      </div>
      {mine ? (
        room.card ? (
          <div className="turn-controls">
            <button className="btn primary" disabled={busy} onClick={() => act('done')}>
              <Check />
              Ya respondí
            </button>
            <button className="back" disabled={busy} onClick={() => act('skip')}>
              <RefreshCw size={18} />
              Cambiar tarjeta
            </button>
          </div>
        ) : (
          <button className="btn primary" disabled={busy} onClick={() => act('draw')}>
            Sacar tarjeta <ArrowRight />
          </button>
        )
      ) : player.away ? (
        <div className="waiting" role="status">
          <p>{player.name} perdió la conexión.</p>
          {room.me === room.host && (
            <button className="back" onClick={() => remove(player.id, player.name)}>
              Quitar de la sala
            </button>
          )}
        </div>
      ) : (
        <p className="waiting" role="status">
          {later
            ? 'Te unes en la próxima ronda.'
            : next === room.me
              ? '¡Después te toca a ti!'
              : 'Sigue ' + nextName}
        </p>
      )}
    </section>
  )
}

export default function Room({ room, act, busy, showRules, error, offline }) {
  usePreloadFigures(room.game)
  const [modal, setModal] = useState(null)
  const close = () => setModal(null)
  useEffect(() => setModal(null), [room.phase])
  const host = room.me === room.host
  const singOnPhone = host && !room.lot?.hasScreen
  const caller = useCaller(room, singOnPhone)
  const playing = room.phase === 'playing'
  const ended = room.phase === 'ended'
  const canStart = room.players.length > 1
  const hostName = room.players.find((p) => p.id === room.host).name
  function confirm(title, body, label, action, target) {
    setModal({ title, body, label, action, target })
  }
  function leave() {
    const note =
      host && canStart
        ? 'Otra persona quedará a cargo de la sala.'
        : canStart
          ? 'Los demás podrán seguir jugando.'
          : 'La sala quedará cerrada.'
    confirm('¿Salir de la sala?', note, 'Salir de la sala', 'leave')
  }
  function remove(id, name) {
    confirm(
      '¿Quitar a ' + name + '?',
      'Esta persona saldrá de la sala.',
      'Quitar de la sala',
      'remove',
      id,
    )
  }
  const share = <Share code={room.code} game={room.game} />
  const players = <Players room={room} remove={remove} />
  const endButton = playing && host && (
    <button
      type="button"
      className="finish"
      onClick={() =>
        confirm(
          '¿Terminar la partida?',
          'Podrán volver a jugar en esta misma sala.',
          'Terminar partida',
          'end',
        )
      }
    >
      Terminar partida
    </button>
  )
  return (
    <main className={'room' + (room.lot ? ' lot-room' : '')}>
      <header className="bar">
        <h1 className="wordmark">{room.lot ? 'Lotería' : 'Sobremesa'}</h1>
        <nav>
          {playing && (
            <button onClick={() => setModal({ title: 'Invita a la mesa', view: 'invite' })}>
              <QrCode size={20} />
              {room.code}
            </button>
          )}
          <button onClick={showRules} aria-label="Cómo jugar">
            <CircleHelp size={22} />
          </button>
          <button onClick={leave} aria-label="Salir de la sala">
            <LogOut size={20} />
            <span>Salir</span>
          </button>
        </nav>
      </header>
      {(offline || error) && (
        <p className="error banner" role="alert">
          {offline ? 'Sin conexión. Intentando volver a la sala…' : error}
        </p>
      )}
      {playing ? (
        <div className="playing">
          {room.lot ? (
            <Board {...{ room, act, busy, caller }} />
          ) : (
            <Table {...{ room, act, busy, remove }} />
          )}
          <aside className="paper">
            {players}
            {endButton}
          </aside>
          <div className="compact-controls">
            <button onClick={() => setModal({ title: 'La mesa', view: 'players' })}>
              <Users size={19} />
              {room.players.length} personas
            </button>
            {endButton}
          </div>
        </div>
      ) : (
        <section className="lobby">
          {room.lot?.winner ? (
            <Winner winner={room.lot.winner} me={room.me} />
          ) : (
            <h2>{ended ? '¡Gracias por jugar!' : 'Sala de espera'}</h2>
          )}
          <div className="paper lobby-paper">
            <div className="invite">{share}</div>
            <div className="group">
              {players}
              {room.lot && <Speed lot={room.lot} act={act} busy={busy} lobby />}
              {host ? (
                <>
                  {!canStart && <p role="status">Invita al menos a una persona para empezar.</p>}
                  <button
                    className="btn primary"
                    disabled={busy || !canStart}
                    onClick={() => {
                      if (room.lot && singOnPhone) caller.enable()
                      act('start')
                    }}
                  >
                    <Play size={20} fill="currentColor" />
                    {ended ? 'Volver a jugar' : 'Empezar partida'}
                  </button>
                  <button
                    className="back change-game"
                    disabled={busy}
                    onClick={() =>
                      confirm(
                        '¿Cambiar de juego?',
                        'La sala y los jugadores se conservan.',
                        room.lot ? 'Jugar Sobremesa' : 'Jugar Lotería',
                        'select',
                        room.lot ? 'sobremesa' : 'loteria',
                      )
                    }
                  >
                    Cambiar a {room.lot ? 'Sobremesa' : 'Lotería'}
                  </button>
                </>
              ) : (
                <p role="status">En cuanto {hostName} inicie la partida, comenzamos.</p>
              )}
            </div>
          </div>
        </section>
      )}
      {modal && (
        <Dialog title={modal.title} close={close}>
          {modal.view === 'players' ? (
            players
          ) : modal.view === 'invite' ? (
            share
          ) : (
            <>
              <p>{modal.body}</p>
              <button
                className="btn primary"
                disabled={busy}
                onClick={() => {
                  close()
                  act(modal.action, modal.target)
                }}
              >
                {modal.label}
              </button>
              <button className="back" onClick={close}>
                Cancelar
              </button>
            </>
          )}
        </Dialog>
      )}
    </main>
  )
}
