import { useEffect } from 'react'
import { ArrowRight, Heart, Star } from 'lucide-react'
import { figures } from '../shared/figures.js'
import './picker.css'

const sheets = import.meta.glob('./assets/loteria/*.webp', {
  eager: true,
  query: '?url',
  import: 'default',
})

export function usePreloadFigures(game) {
  useEffect(() => {
    if (game !== 'loteria') return
    for (const path of Object.values(sheets)) {
      const image = new Image()
      image.src = path
    }
  }, [game])
}

export function Figure({ number }) {
  const alternate = [12, 27, 37, 42, 22, 35, 3, 23, 24].indexOf(number)
  const index = alternate < 0 ? number - 1 : 54 + alternate
  const sheet = 1 + Math.floor(index / 9)
  return (
    <span
      aria-hidden="true"
      className="figure"
      style={{
        backgroundImage: 'url(' + sheets['./assets/loteria/' + sheet + '.webp'] + ')',
        backgroundPosition: (index % 3) * 50 + '% ' + (Math.floor(index / 3) % 3) * 50 + '%',
      }}
    />
  )
}

// A number has the same ink, background and illustration everywhere it appears.
const inks = ['#80d4ec', '#f9a48d', '#ffdb76', '#9cdba8', '#f5b2be', '#96ddd1']
const colors = [
  0, 2, 5, 4, 1, 0, 3, 2, 4, 0, 4, 2, 5, 1, 0, 2, 4, 3, 1, 2, 5, 4, 0, 2, 3, 1, 0, 2, 5, 0, 4, 2, 3, 1,
  0, 5, 2, 4, 0, 1, 5, 2, 3, 0, 4, 1, 5, 0, 2, 4, 1, 5, 3, 2,
]

export function LoteriaCard({ number }) {
  return (
    <span className="printed" style={{ '--tint': inks[colors[number - 1]] }}>
      <span className="print-art">
        <b>{number}</b>
        <Figure number={number} />
      </span>
      <span className="print-name">{figures[number - 1]}</span>
    </span>
  )
}

export function Fan() {
  return (
    <span className="fan" aria-hidden="true">
      {[46, 39, 1].map((n) => (
        <span className="fan-card" key={n}>
          <LoteriaCard number={n} />
        </span>
      ))}
    </span>
  )
}

export function LotteryCover() {
  return (
    <section className="cover lottery-cover">
      <div className="edition">Tradición mexicana</div>
      <h1 className="wordmark">Lotería</h1>
      <Fan />
      <div className="details">
        54 cartas <i /> Tabla llena
      </div>
    </section>
  )
}

export default function GamePicker({ choose, busy }) {
  return (
    <section className="picker">
      <h1>
        <i />
        ¿Qué jugamos hoy?
        <i />
      </h1>
      <div className="choices">
        <button className="choice conversation" onClick={() => choose('sobremesa')} disabled={busy}>
          <Heart fill="currentColor" />
          <span className="poster-title">Sobremesa</span>
          <span className="poster-art">
            <span className="family" />
          </span>
          <span className="poster-foot">
            100 preguntas en familia <ArrowRight />
          </span>
        </button>
        <button className="choice loteria" onClick={() => choose('loteria')} disabled={busy}>
          <Star fill="currentColor" />
          <span className="poster-title">Lotería</span>
          <span className="poster-art">
            <Fan />
          </span>
          <span className="poster-foot">
            54 cartas tradicionales <ArrowRight />
          </span>
        </button>
      </div>
    </section>
  )
}
