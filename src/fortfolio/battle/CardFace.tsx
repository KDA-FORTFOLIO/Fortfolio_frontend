import type { CSSProperties } from 'react'
import type { GameCard } from '../../api'
import { artSector, cardType, serverCardArt, serverCardKey } from './art'

// Server cards wear the learning art; its key picks the sector color.
export function CardFace({ card, compact = false }: { card?: GameCard; compact?: boolean }) {
  const key = card && serverCardKey(card.code)
  const art = card && serverCardArt(card.code)
  return <span className={`battle-card${compact ? ' battle-card--compact' : ''}`}
    style={{ '--card-accent': key ? `var(--sector-${artSector[key]})` : 'var(--ash)' } as CSSProperties}>
    <span className="battle-type">{cardType(card)}</span>
    {art ? <img className="battle-card-art" src={art} alt="" /> : <span className="battle-card-art" />}
    <strong className="battle-card-title">{card?.name ?? '카드 정보 없음'}</strong>
  </span>
}
