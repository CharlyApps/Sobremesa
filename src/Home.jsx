import { useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  CircleHelp,
  KeyRound,
  LoaderCircle,
  Plus,
  Ticket,
  Tv,
  UserRound,
} from 'lucide-react'
import { Corners, Cover, Motif } from './Art.jsx'

export default function Home({ invite, error, clearError, enter, loading, showRules }) {
  const [join, setJoin] = useState(!!invite)
  const [code, setCode] = useState(invite)
  const [name, setName] = useState('')
  const [validation, setValidation] = useState('')

  function resetError() {
    setValidation('')
    clearError()
  }

  function switchMode() {
    resetError()
    if (join) {
      window.history.replaceState(null, '', location.pathname)
      setCode('')
    }
    setJoin(!join)
  }

  function submit(e) {
    e.preventDefault()
    const form = e.currentTarget
    if (!name.trim()) {
      setValidation('Escribe tu nombre para jugar.')
      form.elements.name.focus()
    } else if (join && code.length !== 4) {
      setValidation('El código debe tener 4 letras.')
      form.elements.code.focus()
    } else {
      resetError()
      enter(name.trim(), join ? code : '')
    }
  }

  return (
    <main className={join ? 'home joining' : 'home'}>
      {!join && (
        <a className="rules-link tv-link" href="/tv" aria-label="Modo TV">
          <Tv size={20} />
          <span>Modo TV</span>
        </a>
      )}
      <button className="rules-link" onClick={showRules} aria-label="Cómo jugar">
        <CircleHelp size={20} />
        <span>Cómo jugar</span>
      </button>
      <Cover />
      <div className="stack home-stack">
        <section className="paper entry">
          <Corners />
          <Motif />
          <h2>{join ? 'Unirme a la sala' : '¡A la mesa!'}</h2>
          <form onSubmit={submit} noValidate>
            <fieldset disabled={loading}>
              <label>
                Tu nombre
                <span className="input">
                  <UserRound />
                  <input
                    name="name"
                    placeholder="Escribe tu nombre"
                    maxLength={22}
                    value={name}
                    autoComplete="nickname"
                    autoCapitalize="words"
                    onChange={(e) => {
                      setName(e.target.value)
                      resetError()
                    }}
                  />
                </span>
              </label>
              {join && (
                <label>
                  Código de sala
                  <span className="input">
                    <KeyRound />
                    <input
                      name="code"
                      placeholder="ABCD"
                      value={code}
                      autoCapitalize="characters"
                      autoComplete="off"
                      autoCorrect="off"
                      spellCheck={false}
                      onChange={(e) => {
                        setCode(
                          e.target.value
                            .toUpperCase()
                            .replace(/[^A-Z]/g, '')
                            .slice(0, 4),
                        )
                        resetError()
                      }}
                    />
                  </span>
                </label>
              )}
              {(validation || error) && (
                <p className="error" role="alert">
                  {validation || error}
                </p>
              )}
              <button className="btn primary" type="submit">
                {loading ? (
                  <>
                    <LoaderCircle className="spin" />
                    Conectando…
                  </>
                ) : join ? (
                  <>
                    Entrar a la sala <ArrowRight />
                  </>
                ) : (
                  <>
                    <Plus />
                    Crear sala
                  </>
                )}
              </button>
              {join ? (
                <button className="back" type="button" onClick={switchMode}>
                  <ArrowLeft size={18} /> Volver
                </button>
              ) : (
                <>
                  <div className="or">o</div>
                  <button type="button" className="btn outline" onClick={switchMode}>
                    <Ticket />
                    Unirme con código
                  </button>
                </>
              )}
            </fieldset>
          </form>
        </section>
      </div>
    </main>
  )
}
