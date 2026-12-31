import { createRoot } from 'react-dom/client'
import '@fontsource/anton/latin-400.css'
import './styles.css'
import App from './App.jsx'
import TV from './TV.jsx'
import { tvMode } from './useRoom.js'

if (tvMode) {
  document.title = 'Sobremesa · Modo TV'
  document.documentElement.classList.add('tv-mode')
}
createRoot(document.getElementById('root')).render(tvMode ? <TV /> : <App />)
