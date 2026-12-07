import type { MouseEvent } from 'react'

export function exitGame(event: MouseEvent<HTMLButtonElement>) {
  // In the tutorial, a click on the game can advance the current step.
  event.stopPropagation()
  const destination = new URL(location.href)
  destination.searchParams.set('closed', '1')
  location.replace(destination)
}

export default function GameExit({ dock = false }: { dock?: boolean }) {
  return (
    <div className={dock ? 'game-exit game-exit--dock' : 'game-exit'}>
      <button type="button" className="game-exit-button" onClick={exitGame}>종료</button>
    </div>
  )
}

export function GameEnded() {
  const destination = new URL(location.href)
  destination.searchParams.delete('closed')
  return (
    <div className="ff">
      <main className="ff-phone game-ended">
        <h1>게임을 종료했어요</h1>
        <a className="ff-btn ff-btn--flat" href={destination.href}>게임 다시 열기</a>
      </main>
    </div>
  )
}
