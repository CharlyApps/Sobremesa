import { Heart } from 'lucide-react'

export function Motif({ theme = 0 }) {
  return <span className={`motif motif-${theme}`} aria-hidden="true" />
}

export function Corners() {
  return (
    <>
      <Heart className="pip first" fill="currentColor" aria-hidden="true" />
      <Heart className="pip last" fill="currentColor" aria-hidden="true" />
    </>
  )
}

function Rays({ flip }) {
  return (
    <svg
      aria-hidden="true"
      className={flip ? 'flip' : ''}
      width="31"
      height="24"
      viewBox="0 0 31 24"
      fill="currentColor"
    >
      <path d="M29 8Q20 6 13 1Q12 0 11 2Q10 4 13 5L28 10ZM26 12Q17 10 4 11Q1 11 2 14Q2 16 6 15L26 14ZM29 17Q21 18 13 21Q11 24 15 24L30 19Z" />
    </svg>
  )
}

export function Cover() {
  return (
    <section className="cover">
      <div className="edition">
        <Rays />
        Edición Familia
        <Rays flip />
      </div>
      <h1 className="wordmark">Sobremesa</h1>
      <div
        className="family"
        role="img"
        aria-label="Una familia reunida alrededor de la mesa con su perro dormido debajo"
      />
      <div className="details">
        <span>100 preguntas</span>
        <i /> <span>4 temas</span>
        <i />
        <span>Sin puntos</span>
      </div>
    </section>
  )
}
