import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import App, { type Frame } from './App'
import { GameEnded } from './GameExit'
import { startFortfolio } from './fortfolio/app.js'
import { attackCardPreview } from './fortfolio/battle/card-preview.js'
import { syncPush } from './push'
import './fortfolio/styles/tokens.css'
import './fortfolio/styles/bundle.css'
import './fortfolio/app.css'
import './fortfolio/kiuma.css'

const root = createRoot(document.getElementById('root')!)

let started = false

// 시제품은 전역 이벤트를 등록하므로 입장한 뒤에 한 번만 시작해요.
function start(nickname: string) {
  if (started) return
  started = true
  if (!attackCardPreview) syncPush()
  startFortfolio(render, nickname)
}

function render(frame?: Frame) {
  flushSync(() => root.render(<App frame={frame} onReady={start} />))
}

if (new URLSearchParams(location.search).get('closed') === '1') {
  root.render(<div id="wrap"><div id="app"><GameEnded /></div></div>)
} else {
  render()
}
