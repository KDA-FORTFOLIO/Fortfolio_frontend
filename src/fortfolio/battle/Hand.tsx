import { useLayoutEffect, useRef } from 'react'
import type { GameCard } from '../../api'
import { cardLabel } from './art'
import { CardFace } from './CardFace'
import { RULES } from './rules'

export default function Hand({ hand, active, setActive, selection, toggle, clear, inspect }: {
  hand: GameCard[]
  active: number
  setActive: (index: number) => void
  selection: GameCard[]
  toggle: (card: GameCard) => void
  clear: () => void
  inspect: (card: GameCard, opener: HTMLButtonElement) => void
}) {
  const rail = useRef<HTMLDivElement>(null)
  const initialActive = useRef(active)
  const card = hand[active]
  const order = selection.indexOf(card)
  const full = selection.length === RULES.proposal.pickCount

  useLayoutEffect(() => {
    const track = rail.current
    const slide = track?.children[initialActive.current] as HTMLElement | undefined
    if (track && slide) track.scrollLeft = slide.offsetLeft - (track.clientWidth - slide.offsetWidth) / 2
  }, [])

  function move(index: number) {
    const track = rail.current
    const slide = track?.children[index] as HTMLElement | undefined
    if (!track || !slide) return
    track.scrollLeft = slide.offsetLeft - (track.clientWidth - slide.offsetWidth) / 2
    setActive(index)
  }

  return <>
    <div className="battle-deck">
      <div className="battle-carousel-nav">
        <button type="button" aria-label="이전 카드" aria-disabled={active === 0} onClick={() => move(active - 1)}>‹</button>
        <div className="battle-position" role="status" aria-atomic="true">
          <span aria-hidden="true">{active + 1} / {hand.length}</span>
          <span className="battle-sr">{hand.length}장 중 {active + 1}번째 · {cardLabel(card)}</span>
        </div>
        <button type="button" aria-label="다음 카드" aria-disabled={active === hand.length - 1} onClick={() => move(active + 1)}>›</button>
      </div>
      <div ref={rail} className="battle-carousel" role="region" aria-label="공격 손패" tabIndex={0}
        onKeyDown={event => {
          if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
            event.preventDefault()
            move(active + (event.key === 'ArrowLeft' ? -1 : 1))
          }
        }}
        onScroll={event => {
          const track = event.currentTarget
          const center = track.scrollLeft + track.clientWidth / 2
          const nearest = Array.from(track.children).findIndex(child => {
            const slide = child as HTMLElement
            return Math.abs(slide.offsetLeft + slide.offsetWidth / 2 - center) <= slide.offsetWidth / 2 + 6
          })
          if (nearest !== -1) setActive(nearest)
        }}>
        {hand.map((item, index) => <div key={item.code} className="battle-slide" data-current={active === index}
          data-selected={selection.includes(item)} aria-hidden={index !== active}>
          <CardFace card={item} />
        </div>)}
      </div>
      <div className="battle-card-actions">
        <button type="button" className="ff-btn ff-btn--flat" aria-label={`${cardLabel(card)} 자세히 보기`}
          onClick={event => inspect(card, event.currentTarget)}>자세히</button>
        <button type="button" className={`ff-btn ${order >= 0 ? 'ff-btn--flat' : 'ff-btn--pri'}`}
          aria-label={`${cardLabel(card)} ${order >= 0 ? '선택 취소' : '선택하기'}`}
          aria-disabled={order < 0 && full} onClick={() => toggle(card)}>
          {order >= 0 ? '선택 취소' : full ? '두 장 선택 완료' : '이 카드 선택'}
        </button>
      </div>
    </div>
    <section className="battle-tray" aria-label="선택한 카드">
      <div className="battle-tray-top">
        <h2>선택한 카드 <span>{selection.length} / {RULES.proposal.pickCount}</span></h2>
        <button type="button" className="battle-link" aria-disabled={!selection.length} onClick={clear}>모두 취소</button>
      </div>
      <ol className="battle-pair" aria-label="적용 순서">
        {Array.from({ length: RULES.proposal.pickCount }, (_, index) => {
          const picked = selection[index]
          return <li className="battle-slot" key={index}>
            <div className="battle-slot-head">
              <span>{index === 0 ? '첫째 장' : '둘째 장'}</span>
              {picked && <button type="button" aria-label={`${cardLabel(picked)} 선택 해제`}
                onClick={event => {
                  const tray = event.currentTarget.closest('.battle-tray')
                  toggle(picked)
                  tray?.querySelector<HTMLButtonElement>('.battle-tray-top button')?.focus()
                }}>×</button>}
            </div>
            {picked ? <CardFace card={picked} compact /> : <span className="battle-empty">카드 선택 전</span>}
          </li>
        })}
      </ol>
    </section>
  </>
}
