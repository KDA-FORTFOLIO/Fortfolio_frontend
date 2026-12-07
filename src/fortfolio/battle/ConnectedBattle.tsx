import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import {
  getGameCards, getVillage, getVillages, submitAttack,
  type AttackDetails, type AttackResult, type GameCard, type Portfolio,
} from '../../api'
import { sg, won } from '../display.ts'
import DistrictPreview from '../street/DistrictPreview'
import { serverCardArt, serverCardKey } from './art'
import { playBattleCards } from './attackFx'

const sectors: Record<string, string> = {
  '10': 'energy', '20': 'materials', '30': 'industrial', '40': 'mobility', '50': 'it',
  '60': 'finance', '70': 'consumer', '80': 'health', '90': 'media',
}

function sectorWeights(village: Portfolio) {
  const weights = new Map<string, number>()
  for (const row of village.holdings) {
    const sector = row.sector_name ?? '업종 미분류'
    weights.set(sector, (weights.get(sector) ?? 0) + Number(row.weight))
  }
  return [...weights].sort((a, b) => b[1] - a[1])
}

function ScoutStreet({ village, details }: { village: Portfolio; details?: AttackDetails }) {
  const impact = new Map(details?.impact_details.map(row => [row.symbol, row.impact_pct * 100]))
  const holdings = village.holdings.map(row => ({
    id: row.symbol, name: row.name, sector: sectors[row.sector_code ?? ''] ?? 'industrial',
    value: Number(row.current_value ?? row.market_value), change: impact.get(row.symbol),
  }))
  return <DistrictPreview holdings={holdings} className="server-scout-street" />
}

function ServerCardPicker({ cards, selected, select }: { cards: GameCard[]; selected: string; select: (code: string) => void }) {
  const current = useRef<HTMLButtonElement>(null)
  useLayoutEffect(() => {
    current.current?.scrollIntoView({
      block: 'nearest', inline: 'center',
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    })
  }, [selected])
  if (!cards.length) return <p role="status">사용할 수 있는 카드가 없어요</p>
  const active = cards.find(card => card.code === selected)
  return <section className="server-hand">
    <div className={`ff-hand battle-hand-row${active ? ' has-selection' : ''}`} role="group" aria-label="서버 공격 카드">
      {cards.map(card => {
        const chosen = card === active
        const art = serverCardArt(card.code)
        return <div className={`battle-card-slot${chosen ? ' is-selected' : ''}`} key={card.code}>
          <button ref={chosen ? current : null} type="button" className={`ff-card${chosen ? ' ff-card--sel' : ''}`}
            aria-pressed={chosen} aria-describedby={chosen ? 'server-card-summary' : undefined} onClick={() => select(card.code)}>
            <b className="battle-card-title">{card.name}</b>
            <span className="battle-card-symbol">
              {art ? <img src={art} alt="" /> : card.event_type === 'acute' ? '급성 위기' : '장기 위기'}
              {chosen && <span className="battle-card-check" aria-hidden="true" />}
            </span>
          </button>
        </div>
      })}
    </div>
    {active && <p className="battle-muted" id="server-card-summary">{active.summary}</p>}
  </section>
}

function ServerResult({ wonFight, reward, change, details }: {
  wonFight: boolean; reward: string; change: string; details?: AttackDetails
}) {
  return <section className="battle-panel" aria-label="서버 전투 결과">
    <h2>{wonFight ? '공격 성공' : '마을이 버텼어요'}</h2>
    <p>마을 변화 {sg(Number(change) * 100)} · 보상 {won(Number(reward))}</p>
    {details && <details><summary>종목별 영향</summary>
      <ul className="battle-list">{details.impact_details.map(row =>
        <li key={row.symbol}><span>{row.name}<br /><small>{row.reason}</small></span><b>{sg(row.impact_pct * 100)}</b></li>
      )}</ul>
    </details>}
  </section>
}

export default function ConnectedBattle({ onSettled }: { onSettled: () => Promise<void> }) {
  const [opponents, setOpponents] = useState<Awaited<ReturnType<typeof getVillages>>>()
  const [cards, setCards] = useState<GameCard[]>([])
  const [target, setTarget] = useState<Portfolio>()
  const [choosing, setChoosing] = useState(false)
  const [selected, setSelected] = useState('')
  const [result, setResult] = useState<AttackResult>()
  const [error, setError] = useState('')
  const busy = useRef(false)
  const fx = useRef<ReturnType<typeof playBattleCards>>(undefined)
  const stopFx = () => { fx.current?.stop(); fx.current = undefined }
  useEffect(() => stopFx, [])
  const [pending, setPending] = useState(true)

  async function run(work: () => Promise<void>, failure: string) {
    if (busy.current) return
    busy.current = true
    setPending(true)
    setError('')
    try { await work() } catch { setError(failure) }
    finally { busy.current = false; setPending(false) }
  }
  function list() {
    void run(async () => {
      const [villages, hand] = await Promise.all([getVillages(), getGameCards()])
      setOpponents(villages)
      setCards(hand)
    }, '상대 마을과 카드를 불러오지 못했어요.')
  }
  useEffect(() => {
    let current = true
    Promise.all([getVillages(), getGameCards()]).then(([villages, hand]) => {
      if (!current) return
      setOpponents(villages)
      setCards(hand)
    }, () => {
      if (current) setError('상대 마을과 카드를 불러오지 못했어요.')
    }).finally(() => {
      if (current) setPending(false)
    })
    return () => { current = false }
  }, [])

  return <>
    <div className="ff-host battle-host">
      <button type="button" className="bk" data-a="go:home" aria-label="내 마을로">‹</button>
      <h2>전투</h2>
      <div className="battle-header-links"><button type="button" className="battle-link" disabled={pending} data-a="go:practice">카드 도감·모의 연습</button></div>
    </div>
    <div className="pg battle-page" aria-busy={pending}>
      {error && <p role="alert">{error}</p>}
      {target ? <>
        <ScoutStreet village={target} details={result?.card_results[0]} />
        <section className="battle-panel">
          <h2>{target.owner_id} 마을</h2>
          <p>건물 {target.holdings.length}채</p>
          <ul className="battle-list">{sectorWeights(target).map(([sector, weight]) =>
            <li key={sector}><span>{sector}</span><b>{(weight * 100).toFixed(1)}%</b></li>
          )}</ul>
          {!result && !choosing && <button type="button" className="ff-btn ff-btn--pri" onClick={() => setChoosing(true)}>카드 고르기</button>}
          {choosing && <p>서버 전투에서는 카드 한 장을 사용해요.</p>}
        </section>
        {result ? <ServerResult wonFight={result.won} reward={result.reward} change={result.weighted_return_pct} details={result.card_results[0]} />
          : choosing && <ServerCardPicker cards={cards} selected={selected} select={setSelected} />}
        {choosing && !result && <button type="button" className="ff-btn ff-btn--pri" disabled={!selected || pending} onClick={() => {
          void run(async () => {
            const outcome = await submitAttack(target.owner_id, selected)
            // 공격 연출이 끝난 뒤 결과(건물 피해·보상)를 보여 줘요
            const card = cards.find(item => item.code === selected)
            const stage = () => document.querySelector<HTMLElement>('.server-scout-street')
            stage()?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
            stopFx()
            fx.current = playBattleCards(stage, [{
              card: serverCardKey(selected) ?? selected, type: card?.category, name: card?.name,
              targets: outcome.card_results[0]?.impact_details.map(row => ({ id: row.symbol, loss: -row.impact_pct * 100 })) ?? [],
            }], () => setResult(outcome))
            await fx.current.done
            await onSettled()
          }, '공격 결과를 확인하지 못했어요. 다시 공격하면 별개의 공격으로 처리될 수 있어요.')
        }}>선택한 카드로 공격</button>}
        <button type="button" className="ff-btn ff-btn--flat" disabled={pending} onClick={() => {
          stopFx(); setTarget(undefined); setChoosing(false); setResult(undefined); setSelected(''); setError('')
        }}>상대 목록</button>
      </> : opponents ? opponents.length ? opponents.map(opponent =>
        <button type="button" className="ff-btn ff-btn--flat" key={opponent.owner_id} disabled={pending} onClick={() => {
          void run(async () => setTarget(await getVillage(opponent.owner_id)), '상대 마을을 열지 못했어요.')
        }}>{opponent.owner_id} · 건물 {opponent.buildings}채</button>
      ) : <p>공격할 수 있는 마을이 없어요</p> : pending ? <p role="status">상대 마을을 불러오는 중이에요</p>
        : <button type="button" className="ff-btn ff-btn--flat" onClick={list}>다시 불러오기</button>}
    </div>
    <div className="pf"><button type="button" className="ff-btn ff-btn--flat" data-a="go:home" disabled={pending}>내 마을로</button></div>
  </>
}
