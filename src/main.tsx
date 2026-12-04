import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import App, { type Frame } from './App'
import { startFortfolio } from './fortfolio/app.js'
import './fortfolio/styles/tokens.css'
import './fortfolio/styles/bundle.css'
import './fortfolio/app.css'

const root = createRoot(document.getElementById('root')!)

function render(frame?: Frame) {
  flushSync(() => root.render(<App frame={frame} />))
}

render()
startFortfolio(render)
