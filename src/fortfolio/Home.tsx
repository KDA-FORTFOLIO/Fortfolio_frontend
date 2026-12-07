import type { CSSProperties } from 'react'
import { debugUser, logout } from '../api'
import { I, cl, sg, swon, won } from './display.ts'

interface HoldingRow {
  code: string
  name: string
  sector: string
  color: string
  value: number
  rate: number
  weight: number
}

export interface HomeView {
  open: boolean
  village: string
  alerts: number
  cash: number
  buildingValue: number
  profit: number
  profitRate: number
  tier: string
  scope: string
  holdings: HoldingRow[]
  tutorialHolding?: HoldingRow
}

function Icon({ paths, size = 20 }: { paths: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {paths.split('|').map(path => <path key={path} d={path} />)}
    </svg>
  )
}

function AssetSheet({ view, demo }: { view: HomeView; demo: boolean }) {
  const { open, holdings, buildingValue, cash, profit, profitRate, tier, scope, tutorialHolding } = view
  const total = buildingValue + cash
  const buildingShare = total ? buildingValue / total * 100 : 0

  return (
    <div className={open ? 'ff-sheet hs ff-sheet--open' : 'ff-sheet hs'}>
      <div className="ff-sheet-grab" data-a={open ? 'go:home' : 'go:acct'} role="button"
        tabIndex={0} aria-expanded={open} aria-label="내 자산">
        <span className="hd" />
        <div className="ff-sheet-peek">
          <div className="hs-t">
            <span className="l"><small>총자산</small><b>{won(total)}</b></span>
            <span className="tier">{tier}</span>
          </div>
          <div className="mix" style={{ '--b': `${buildingShare}%` } as CSSProperties}><i /><i /></div>
          <div className="mixl">
            <span>건물 <b>{won(buildingValue)}</b></span>
            <span>현금 <b>{won(cash)}</b></span>
          </div>
          {tutorialHolding && (
            <div className="tutorial-holding">
              <b>{tutorialHolding.name}</b>
              <b className={cl(tutorialHolding.rate)}>{sg(tutorialHolding.rate)}</b>
            </div>
          )}
        </div>
      </div>
      <div className="ff-sheet-full">
        {holdings.length > 0 && (
          <>
            <section className="ff-card2">
              <div>
                <span className="mut">평가손익</span>
                <div className={`big ${cl(profit)}`}>{swon(profit)}</div>
                <b className={cl(profit)}>{sg(profitRate)}</b>
              </div>
            </section>
            <button type="button" className="row1" data-a="go:self">
              <Icon paths={I.stress} size={18} />내 마을 스트레스 테스트<Icon paths={I.fwd} size={14} />
            </button>
          </>
        )}
        <section className="ff-card2">
          <h4>보유 종목<small>{holdings.length}종목</small></h4>
          {holdings.length ? (
            <div className="ff-acct">
              {holdings.map(holding => {
                const filledCells = Math.max(1, Math.round(holding.weight * 0.16))
                return (
                  <div className="ff-acct-row" data-a={`stock:${holding.code}`} role="button"
                    tabIndex={0} key={holding.code}>
                    <span className="bar" style={{ background: holding.color }} />
                    <span className="nm">{holding.name}</span>
                    <span className="amt num">{won(holding.value)}</span>
                    <span className="meta">{holding.sector} · 비중 <b>{`${holding.weight}%`}</b></span>
                    <span className={`ret num ${cl(holding.rate)}`}>{sg(holding.rate)}</span>
                    <span className="cells">
                      {Array.from({ length: 16 }, (_, index) => (
                        <i key={index} style={index < filledCells ? { background: holding.color } : undefined} />
                      ))}
                    </span>
                  </div>
                )
              })}
            </div>
          ) : <span className="mut">보유 종목이 없어요</span>}
        </section>
        <button type="button" className="row1" data-a="go:log">
          <Icon paths={I.list} size={18} />거래 내역<Icon paths={I.fwd} size={14} />
        </button>
        <button type="button" className="row1" data-a="go:conf">
          <Icon paths={I.build} size={18} />마을 설정{demo && <small>{scope}</small>}<Icon paths={I.fwd} size={14} />
        </button>
        {!demo && !debugUser && <button type="button" className="row1" onClick={logout}>로그아웃</button>}
      </div>
    </div>
  )
}

export default function Home({ view, demo, webview }: { view: HomeView; demo: boolean; webview: boolean }) {
  return (
    <>
      {!webview && <div className="ff-host">FortFolio{demo && <span className="r">게임 모드</span>}</div>}
      <div className="ff-stage ff-home-stage">
        <div className="ff-village" dangerouslySetInnerHTML={{ __html: view.village }} />
        {!view.open && (
          <>
            <button type="button" className="bell" data-a="go:alerts"
              aria-label={view.alerts ? `알림, 새 공격 ${view.alerts}건` : '알림'}>
              <Icon paths={I.bell} />{view.alerts > 0 && <i>{view.alerts}</i>}
            </button>
            <div className="acts">
              <button type="button" data-a="go:map"><Icon paths={I.learn} />학습</button>
              <button type="button" data-a="go:trade"><Icon paths={I.store} />상점</button>
              <button type="button" data-a="go:battle"><Icon paths={I.attack} />전투</button>
            </div>
          </>
        )}
        <AssetSheet view={view} demo={demo} />
      </div>
    </>
  )
}
