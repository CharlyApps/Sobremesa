import { useState } from 'react'
import Dialog from './Dialog.jsx'
import Home from './Home.jsx'
import Room from './Room.jsx'
import { Motif } from './Art.jsx'
import './room.css'

import { invite, useRoom } from './useRoom.js'

export default function App() {
  const { room, session, exit, error, offline, busy, submit, clearError } = useRoom()
  const [rules, setRules] = useState(false)
  const close = () => setRules(false)
  const showRules = () => setRules(room?.game || 'sobremesa')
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
          enter={(name, code, game) => submit({ name, code, game, action: code ? 'join' : 'create' })}
          showRules={setRules}
        />
      )}
      {rules && (
        <Dialog title="Cómo jugar" close={close}>
          {rules === 'loteria' ? (
            <ol className="rules-list">
              <li>
                <b>Prepara tu tabla.</b> Tienes 16 figuras diferentes. Cada quien recibe una tabla al
                azar.
              </li>
              <li>
                <b>Escucha las cartas.</b> Se cantan una a una, sin repetir. El anfitrión o la TV que
                creó la sala pueden pausar o ajustar el ritmo.
              </li>
              <li>
                <b>Pon tus frijolitos.</b> Toca las figuras que escuches. El contador te dice cuántas
                de tu tabla ya se cantaron y te faltan por marcar.
              </li>
              <li>
                <b>¡Lotería!</b> Llena las 16 casillas y toca el botón. Gana quien cante lotería primero
                con la tabla completa.
              </li>
            </ol>
          ) : (
            <>
              <Motif />
              <ol className="rules-list">
                <li>
                  <b>Reúne a la mesa.</b> Crea una sala. Los demás entran con el código, el enlace o el
                  QR desde su celular.
                </li>
                <li>
                  <b>Saca una tarjeta.</b> Cuando te toque, lee la pregunta en voz alta. Puedes cambiarla
                  las veces que quieras.
                </li>
                <li>
                  <b>Responde una vez por ronda.</b> Cuando termines, toca «Ya respondí» para darle el
                  turno a la siguiente persona.
                </li>
                <li>
                  <b>Jueguen a su ritmo.</b> Hay 100 preguntas mezcladas, sin puntos ni límite de rondas.
                  Quien organiza puede terminar la partida cuando quieran.
                </li>
              </ol>
            </>
          )}
          <button className="btn primary" onClick={close}>
            Entendido
          </button>
        </Dialog>
      )}
    </>
  )
}
