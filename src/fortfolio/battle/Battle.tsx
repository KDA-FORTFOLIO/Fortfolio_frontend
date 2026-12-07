import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import GameExit from '../../GameExit'
import { I, won } from '../display'
import { ASSETS, compare, DEFAULT_CASH, penalty, REFERENCE, SECTORS, TARGETS } from './fixtures'
import type { BattleResult, Holding } from './fixtures'
import { CARDS, CARD_TYPES, HANDS, RULES } from './rules'
import type { CardType } from './rules'
import { CardFace } from './CardFace'
import { cardLabel, cardNote } from './cardDetails'
import Hand from './Hand'
import DistrictPreview from '../street/DistrictPreview'
import { playBattleCards } from './attackFx'
import './battle.css'

const qa = new URLSearchParams(location.search).get('battleQA') === '1'

const signed = (value: number, suffix = '%') => {
  const rounded = Math.round(value * 10) / 10
  return `${rounded > 0 ? '+' : ''}${rounded.toFixed(1)}${suffix}`
}
const label = (result: BattleResult) => {
  if (!result.targetScore) return '판정할 종목이 없어요'
  if (result.gap === null) return '기준선 미연동'
  if (result.gap === 0) return '동률'
  return result.gap > 0 ? '공격 성공' : '방어 성공'
}

function sectorWeights(rows: Holding[]) {
  return SECTORS.map((name, sector) => ({
    name, weight: rows.filter(row => row.sector === sector).reduce((sum, row) => sum + row.weight, 0),
  })).filter(row => row.weight > 0).sort((a, b) => b.weight - a.weight)
}

const previewSectors = ['it', 'industrial', 'materials', 'mobility', 'consumer', 'health', 'finance', 'energy', 'media']

function previewHoldings(rows: Holding[], change?: Map<string, number>) {
  return rows.map(row => ({
    id: row.name, name: row.name, sector: previewSectors[row.sector],
    value: row.weight * 100_000, change: change?.get(row.name),
  }))
}

function DetailTable({ rows, item }: { rows: { name: string; values: number[] }[]; item: string }) {
  return <table className="battle-table">
    <thead><tr><th scope="col">{item}</th><th scope="col">첫 장</th><th scope="col">둘째 장</th><th scope="col">누적</th></tr></thead>
    <tbody>{rows.map(row => <tr key={row.name}><th scope="row">{row.name}</th>
      {row.values.map((value, i) => <td key={i}>{signed(value)}</td>)}</tr>)}</tbody>
  </table>
}

function Result({ result, animate, played }: { result: BattleResult; animate: boolean; played: () => void }) {
  const { target, cards, gap, targetScore, reference, examplePair } = result
  const [settlement, showSettlement] = useState(false)
  // 공격 연출: 0 = 맞기 전, 1 = 첫 장 반영, 2 = 누적 반영. 기록에서 다시 볼 때는 바로 2
  const [shown, setShown] = useState(animate && targetScore ? 0 : 2)
  useEffect(() => {
    if (!animate || !targetScore) return
    played()
    const fx = playBattleCards(() => document.querySelector<HTMLElement>('.battle-summary .battle-scout-art'),
      cards.map((id, i) => ({
        type: CARDS[id].type, name: CARDS[id].name,
        targets: targetScore.detail.map(row => ({ id: row.name, loss: -row.values[i] })),
      })), i => setShown(i + 1))
    return () => fx.stop()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps -- 결과 화면이 열릴 때 한 번만 재생해요
  const attacking = shown < 2
  const example = examplePair && !!target.example
  const amount = gap === null ? 0 : penalty(gap)
  const cash = target.cash ?? DEFAULT_CASH
  const sectors = sectorWeights(target.holdings).map(sector => {
    const stocks = targetScore?.detail.filter(row => SECTORS[row.sector] === sector.name) ?? []
    const first = stocks.reduce((sum, stock) => sum + stock.weight * stock.values[0], 0) / sector.weight
    const total = stocks.reduce((sum, stock) => sum + stock.weight * stock.values[2], 0) / sector.weight
    return { name: sector.name, values: [first, (total - first) / (1 + first / 100), total] }
  })
  return <>
    <section className={`battle-panel battle-scout battle-summary${attacking ? ' is-attacking' : ''}`}>
      <DistrictPreview className="battle-scout-art" holdings={previewHoldings(target.holdings,
        shown ? new Map(targetScore?.detail.map(row => [row.name, row.values[shown === 1 ? 0 : 2]])) : undefined)} />
      {attacking ? <div aria-live="polite">
        <p>{target.name} 마을 공격 중 · {shown + 1}/{cards.length}</p>
        <h1>{CARDS[cards[shown]].name}</h1>
      </div> : <div>
        <p>{target.name} · {example ? '모의 결과 · 기준 예시' : '모의 결과 · 샘플'}</p>
        <h1>{label(result)}</h1>
        {!targetScore && <p>{target.holdings.length}종목</p>}
        {gap !== null && <p><strong>{signed(gap, '%p')}</strong> {gap > 0 ? '기준선보다 더 피해' : gap < 0 ? '기준선보다 덜 피해' : '기준선과 같은 피해'}</p>}
      </div>}
    </section>
    {!attacking && <>
    <section className="battle-panel">
      <h2>시뮬레이션 피해</h2>
      <ol className="battle-pair" aria-label="적용한 카드 순서">{cards.map(id =>
        <li key={id}><CardFace id={id} compact /></li>)}</ol>
      <table className="battle-table">
        <thead><tr><th scope="col">적용 순서</th><th scope="col">상대 마을</th><th scope="col">기준선</th></tr></thead>
        <tbody>{[`1. ${CARDS[cards[0]].name}`, `2. ${CARDS[cards[1]].name}`, '누적'].map((stage, i) =>
          <tr key={stage}><th scope="row">{stage}</th>
            <td>{targetScore ? signed(targetScore.stages[i]) : '—'}</td>
            <td>{reference ? signed(reference.stages[i]) : '—'}</td></tr>)}</tbody>
      </table>
      <p className="battle-muted">둘째 장은 첫 장 적용 직후의 가치 대비 변화예요. 이 시안에서는 같은 두 장을 가상 대표 마을에 적용해 피해를 비교해요.</p>
      {example && <p className="battle-muted">리먼 1장과 두 장 누적 요약을 참조했어요. 나머지 값은 화면 확인용 샘플이에요.</p>}
    </section>
    <details className="battle-panel">
      <summary>섹터별 변화</summary>
      {targetScore ? <DetailTable rows={sectors} item="섹터" /> : <p>0종목</p>}
      <p className="battle-muted">샘플 비중으로 합산한 섹터 가치 변화예요.</p>
    </details>
    <details className="battle-panel">
      <summary>종목별 변화</summary>
      {targetScore ? <DetailTable rows={targetScore.detail} item="종목" /> : <p>0종목</p>}
      <p className="battle-muted">화면 확인용 샘플이에요. 종목별 실제 주가를 예측할 수 없어요.</p>
    </details>
    <details className="battle-panel">
      <summary>대표 마을 구성 · {REFERENCE.length}종목</summary>
      <p className="battle-muted">9개 섹터의 가상 종목을 각 10개씩 동일 비중으로 담았어요. 실제 대표 종목 목록은 미연동 상태예요.</p>
      <ul className="battle-reference">{REFERENCE.map(row => <li key={row.name}>{SECTORS[row.sector]} · {row.name}</li>)}</ul>
    </details>
    <section className="battle-panel">
      <h2>가상 재화 이동</h2>
      <p><strong>적용된 이동 0원</strong></p>
      {qa && <label className="battle-toggle"><input type="checkbox" checked={settlement} onChange={event => showSettlement(event.target.checked)} /> 시안 설정 · 정산 후보 보기</label>}
      {settlement && <>
        <p>초과 피해 × {RULES.pending.rate * 100}% · 1회 상한 {RULES.pending.perBattleCap * 100}% · 월 상한 {RULES.pending.monthlyCap * 100}%</p>
        <p>가상 총자산 {won(ASSETS)} · 현금 {won(cash)} · 이번 달 누적 차감 0원 가정</p>
        <p>{gap === null ? '판정 결과가 있어야 정산 후보를 표시할 수 있어요.' : `차감 후보 ${won(amount)}`}</p>
        {amount > cash && <p><strong>현금 부족 · 정산 보류</strong></p>}
      </>}
      <p className="battle-muted">패널티 규칙은 아직 확정되지 않았어요.</p>
    </section>
    </>}
  </>
}

export default function Battle({ history, record, practice = false }: {
  history: BattleResult[]; record: (result: BattleResult) => void; practice?: boolean
}) {
  type PlayScreen = 'scout' | 'hand' | 'result'
  const [screen, setScreen] = useState<PlayScreen | 'history' | 'gallery'>('scout')
  const [historyReturn, setHistoryReturn] = useState<PlayScreen>('scout')
  const [galleryReturn, setGalleryReturn] = useState<PlayScreen>('scout')
  const [resultFromHistory, setResultFromHistory] = useState(false)
  const [active, setActive] = useState(0)
  const [filter, setFilter] = useState<CardType | ''>('')
  const [inspected, setInspected] = useState(0)
  const dialog = useRef<HTMLDialogElement>(null)
  const inspectOpener = useRef<HTMLButtonElement>(null)
  const galleryButton = useRef<HTMLButtonElement>(null)
  const historyButton = useRef<HTMLButtonElement>(null)
  const nextFocus = useRef<'heading' | 'gallery' | 'history' | 'carousel'>('heading')
  const [targetIndex, setTarget] = useState(0)
  const [handIndex, setHand] = useState(0)
  const [selection, setSelection] = useState<number[]>([])
  const [result, setResult] = useState<BattleResult>()
  const [liveResult, setLiveResult] = useState<BattleResult>()
  const submitted = useRef(false)
  const [fresh, setFresh] = useState<BattleResult>()   // 방금 낸 결과만 공격 연출을 보여 줘요
  const page = useRef<HTMLDivElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const target = TARGETS[targetIndex]
  const hand = HANDS[handIndex]
  const sectors = sectorWeights(target.holdings)

  useLayoutEffect(() => {
    page.current?.scrollTo(0, 0)
    const element = {
      heading: heading.current,
      gallery: galleryButton.current,
      history: historyButton.current,
      carousel: page.current?.querySelector<HTMLElement>('.battle-carousel'),
    }[nextFocus.current]
    const destination = element ?? heading.current
    destination?.focus({ preventScroll: true })
  }, [screen])

  function navigate(next: typeof screen, focus: typeof nextFocus.current = 'heading') {
    nextFocus.current = focus
    setScreen(next)
  }
  function inspect(id: number, opener: HTMLButtonElement) {
    inspectOpener.current = opener
    setInspected(id)
    dialog.current?.showModal()
  }
  function toggle(card: number) {
    setSelection(previous => {
      if (previous.includes(card)) return previous.filter(item => item !== card)
      return previous.length < RULES.proposal.pickCount ? [...previous, card] : previous
    })
  }
  function submit() {
    if (submitted.current) return
    const next = compare(target, hand, selection)
    if (!next) return
    submitted.current = true
    setResultFromHistory(false)
    setResult(next)
    setFresh(next)
    setLiveResult(next)
    record(next)
    navigate('result')
  }
  function scout() {
    setSelection([])
    setActive(0)
    submitted.current = false
    navigate('scout')
  }

  const playScreen = screen === 'scout' || screen === 'hand' || screen === 'result'
  const visibleCards = CARDS.map((card, id) => ({ ...card, id })).filter(card => !filter || card.type === filter)

  return <>
    <header className="ff-host battle-host">
      <button key={screen === 'scout' ? 'exit' : 'back'} type="button" className="bk" data-a={screen === 'scout' ? (practice ? 'go:battle' : 'go:home') : undefined}
        aria-label={screen === 'scout' ? (practice ? '서버 전투로 돌아가기' : '내 마을로 돌아가기') : '이전 화면'}
        onClick={() => {
          if (screen === 'gallery') navigate(galleryReturn, 'gallery')
          if (screen === 'history') {
            if (historyReturn === 'result') {
              setResult(liveResult)
              setResultFromHistory(false)
            }
            navigate(historyReturn, 'history')
          }
          if (screen === 'hand') navigate('scout')
          if (screen === 'result') {
            if (resultFromHistory) navigate('history')
            else scout()
          }
        }}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d={I.back} /></svg>
      </button>
      <h2 ref={heading} tabIndex={-1}>{({ scout: practice ? '모의 연습' : '상대 정찰', hand: '카드 선택', result: '전투 결과', history: '전투 기록', gallery: '카드 도감' })[screen]}</h2>
      {playScreen && <div className="battle-header-links">
        <button ref={galleryButton} className="battle-link" onClick={() => { setGalleryReturn(screen); navigate('gallery') }}>카드 도감</button>
        {!(screen === 'result' && resultFromHistory) && <button ref={historyButton} className="battle-link"
          onClick={() => { setHistoryReturn(screen); navigate('history') }}>전투 기록</button>}
      </div>}
    </header>
    <div className="pg battle-page" ref={page}>
      {screen === 'scout' && <>
        <section className="battle-panel battle-scout">
          <DistrictPreview className="battle-scout-art" holdings={previewHoldings(target.holdings)} />
          <div className="battle-scout-info">
            <h1>어느 마을을 공략할까요?</h1>
            <label>상대 마을<select value={targetIndex} onChange={event => setTarget(+event.target.value)}>
              {(qa ? TARGETS : TARGETS.slice(0, 3)).map((item, i) => <option key={item.name} value={i}>{item.name}</option>)}
            </select></label>
            <p className="battle-muted">모의 전투 · 샘플 {target.holdings.length}종목</p>
          </div>
        </section>
        <section className="battle-panel">
          <h2>섹터 비중</h2>
          {sectors.length ? <>
            <p>가장 큰 비중은 <strong>{sectors[0].name} {sectors[0].weight.toFixed(1)}%</strong>예요.</p>
            <ul className="battle-weights">{sectors.map(sector => <li key={sector.name}>
              <span>{sector.name}</span><meter aria-label={sector.name} min={0} max={100} value={sector.weight} /><b>{sector.weight.toFixed(1)}%</b>
            </li>)}</ul>
          </> : <p>보유 종목이 없어요. 빈 결과 상태를 확인할 수 있어요.</p>}
        </section>
        <details className="battle-panel">
          <summary>보유 종목 보기</summary>
          <ul className="battle-list">{target.holdings.map(row => <li key={row.name}>{row.name}<b>{row.weight.toFixed(1)}%</b></li>)}</ul>
          {!target.holdings.length && <p>0종목</p>}
          <p className="battle-muted">비중은 카드가 적용되기 전의 샘플이에요.</p>
        </details>
      </>}
      {screen === 'hand' && <>
        <div className="battle-hand-intro">
          <h1>{RULES.proposal.handSize}장 중 {RULES.proposal.pickCount}장을 고르세요</h1>
          <p className="battle-muted">{target.name} 마을 · 고른 순서대로 적용해요.</p>
        </div>
        <Hand key={handIndex} hand={hand} active={active} setActive={setActive} selection={selection}
          toggle={toggle} clear={() => setSelection([])} inspect={inspect} />
        {qa && <details className="battle-panel">
          <summary>검수용 손패 바꾸기</summary>
          <p>손패를 바꾸면 선택을 비워요.</p>
          <button className="ff-btn ff-btn--flat" onClick={() => {
            setHand((handIndex + 1) % HANDS.length)
            setActive(0)
            setSelection([])
          }}>다른 샘플 손패</button>
        </details>}
      </>}
      {screen === 'gallery' && <>
        <section className="battle-panel battle-gallery-head">
          <h1>공격 카드 {CARDS.length}장</h1>
          <p className="battle-muted">확정된 카드 유형 {CARD_TYPES.length}개</p>
          <label>유형 필터<select value={filter} onChange={event => setFilter(event.target.value as CardType | '')}>
            <option value="">모든 유형</option>
            {CARD_TYPES.map(type => <option key={type}>{type}</option>)}
          </select></label>
          <p role="status">{visibleCards.length}장 표시</p>
        </section>
        <ul className="battle-gallery">{visibleCards.map(({ id }) =>
          <li key={id}><button type="button" aria-label={`${cardLabel(id)} 자세히 보기`}
            onClick={event => inspect(id, event.currentTarget)}><CardFace id={id} compact /></button></li>
        )}</ul>
      </>}
      {screen === 'result' && result && <>
        <Result key={history.indexOf(result)} result={result} animate={!resultFromHistory && result === fresh}
          played={() => setFresh(undefined)} />
        <button className="ff-btn ff-btn--pri battle-replay"
          onClick={() => resultFromHistory ? navigate('history') : scout()}>
          {resultFromHistory ? '전투 기록으로 돌아가기' : '상대 다시 고르기'}
        </button>
      </>}
      {screen === 'history' && <section className="battle-panel">
        <p className="battle-muted">현재 탭에서 실행한 모의 전투만 표시해요.</p>
        {history.length ? <div className="battle-history">{history.map((item, i) =>
          <button key={i} type="button" onClick={() => { setResultFromHistory(true); setResult(item); navigate('result') }}>
            <b>{item.target.name} · {label(item)}</b>
            <span className="battle-pair">{item.cards.map(id => <CardFace key={id} id={id} compact />)}</span>
            {item.gap !== null && <span>{signed(item.gap, '%p')}</span>}
          </button>)}</div> : <p>전투 기록이 없어요.</p>}
      </section>}
    </div>
    {(screen === 'scout' || screen === 'hand') && <div className="pf battle-footer">
      {screen === 'scout' ? <button className="ff-btn ff-btn--pri" onClick={() => navigate('hand', 'carousel')}>손패 보기</button>
        : <>
          <button className="ff-btn ff-btn--flat" onClick={() => navigate('scout')}>정찰로 돌아가기</button>
          <button className="ff-btn ff-btn--pri" disabled={selection.length !== RULES.proposal.pickCount} onClick={submit}>전투 결과 보기</button>
        </>}
    </div>}
    <dialog ref={dialog} className="battle-inspect" aria-label={cardLabel(inspected)}
      onClose={() => inspectOpener.current?.focus({ preventScroll: true })}>
      <div className="battle-inspect-head">
        <h2>카드 상세</h2>
        <form method="dialog"><button className="ff-btn ff-btn--flat">닫기</button></form>
        <GameExit />
      </div>
      <CardFace id={inspected} />
      <p>{cardNote(inspected)}</p>
    </dialog>
  </>
}
