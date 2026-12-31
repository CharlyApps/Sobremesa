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
  const index = number - 1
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

export function Fan() {
  return (
    <span className="fan" aria-hidden="true">
      {[46, 39, 1].map((n) => (
        <span className="fan-card" key={n}>
          <b>{n}</b>
          <Figure number={n} />
          <span>{figures[n - 1]}</span>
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
        <button className="choice bingo" onClick={() => choose('loteria')} disabled={busy}>
          <Star fill="currentColor" />
          <span className="poster-title">Lotería</span>
          <span className="poster-art">
            <Fan />
          </span>
          <span className="poster-foot">
            54 cartas mexicanas <ArrowRight />
          </span>
        </button>
      </div>
    </section>
  )
}
