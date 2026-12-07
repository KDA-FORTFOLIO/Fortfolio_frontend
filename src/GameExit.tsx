import type { MouseEvent } from 'react'

export function exitGame(event: MouseEvent<HTMLButtonElement>) {
  event.stopPropagation()
  const destination = new URL(location.href)
  destination.searchParams.set('closed', '1')
  location.replace(destination)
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
