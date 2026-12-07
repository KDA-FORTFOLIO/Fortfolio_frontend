import { useLayoutEffect, useRef, type CSSProperties } from 'react'
import { debugUser, logout } from '../api'
import { exitGame } from '../GameExit'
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

interface HomeDialogView {
  title: string
  body: string
  back?: string
  foot?: string
  dismiss: () => void
}

export interface HomeView {
  open: boolean
  village: string
  villageName: string
  renameVillage?: (name: string) => void
  dialog?: HomeDialogView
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

function HomeDialog({ title, body, back, foot, dismiss }: HomeDialogView) {
  const dialog = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const popup = dialog.current
    const phone = popup?.closest<HTMLElement>('.ff-phone')
    if (!popup || !phone) return
    const bounds = phone.getBoundingClientRect()
    const scale = bounds.width / phone.offsetWidth
    if (!document.documentElement.hasAttribute('data-webview')) {
      popup.style.setProperty('--home-dialog-width', `${Math.min(360, phone.clientWidth - 32)}px`)
      popup.style.setProperty('--home-dialog-height', `${phone.clientHeight - 96}px`)
      popup.style.left = `${(bounds.left + bounds.width / 2) / scale}px`
      popup.style.top = `${(bounds.top + bounds.height / 2) / scale}px`
    }
    popup.showModal()
  }, [])
  return (
    <dialog ref={dialog} className="ff-dialog ff-home-dialog" aria-labelledby="ff-home-dialog-title"
      onKeyDown={event => { if (event.key === 'Escape') event.stopPropagation() }}
      onCancel={event => { event.preventDefault(); dismiss() }}
      onClick={event => { if (event.target === event.currentTarget) dismiss() }}>
      <div className="ff-home-dialog-panel">
        <header>
          {back && <button type="button" className="ff-dialog-x" data-a={back} aria-label="목록으로"><Icon paths={I.back} size={17} /></button>}
          <h2 id="ff-home-dialog-title">{title}</h2>
          <button type="button" className="ff-dialog-x" aria-label="닫기" onClick={dismiss}><Icon paths={I.x} size={17} /></button>
        </header>
        <div className="ff-dialog-body" dangerouslySetInnerHTML={{ __html: body }} />
        {foot && <div className="ff-dialog-foot" dangerouslySetInnerHTML={{ __html: foot }} />}
      </div>
    </dialog>
  )
}

function HomeHeader({ villageName, alerts, renameVillage }: Pick<HomeView, 'villageName' | 'alerts' | 'renameVillage'>) {
  const renameDialog = useRef<HTMLDialogElement>(null)
  const nameInput = useRef<HTMLInputElement>(null)
  const name = <><span className="ff-home-emblem"><Icon paths={I.build} size={18} /></span><span>{villageName}</span></>
  return (
    <header className="ff-home-head">
      <h1>
        {renameVillage ? (
          <button type="button" className="ff-home-name" aria-haspopup="dialog"
            aria-label={`마을 이름 변경, ${villageName}`} onClick={() => {
              const input = nameInput.current!
              input.value = villageName
              input.setCustomValidity('')
              renameDialog.current?.showModal()
              input.select()
            }}>{name}</button>
        ) : <span className="ff-home-name">{name}</span>}
      </h1>
      <div className="ff-home-tools">
        {renameVillage && (
          <details className="ff-home-menu" onBlur={event => {
            if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false
          }} onKeyDown={event => {
            if (event.key !== 'Escape' || !event.currentTarget.open) return
            event.stopPropagation()
            event.currentTarget.open = false
            event.currentTarget.querySelector('summary')?.focus()
          }}>
            <summary className="ff-home-tool" aria-label="설정 메뉴"><Icon paths={I.more} /></summary>
            <div className="ff-home-menu-items">
              <button type="button" data-a="go:conf"><Icon paths={I.settings} size={18} />마을 설정</button>
              <button type="button" onClick={exitGame}><Icon paths={I.exit} size={18} />게임 종료</button>
            </div>
          </details>
        )}
        <button type="button" className="bell ff-home-tool" data-a="go:alerts"
          aria-label={alerts ? `알림, 새 공격 ${alerts}건` : '알림'}>
          <Icon paths={I.bell} />{alerts > 0 && <i>{alerts}</i>}
        </button>
      </div>
      {renameVillage && (
        <dialog className="ff-name-dialog" ref={renameDialog} aria-labelledby="ff-name-title"
          onKeyDown={event => { if (event.key === 'Escape') event.stopPropagation() }}>
          <form onSubmit={event => {
            event.preventDefault()
            const input = nameInput.current!
            const next = input.value.trim()
            if (!next) {
              input.setCustomValidity('마을 이름을 입력해 주세요.')
              input.reportValidity()
              return
            }
            renameDialog.current?.close()
            renameVillage(next)
          }}>
            <h2 id="ff-name-title">마을 이름 변경</h2>
            <div className="nmf">
              <input ref={nameInput} aria-label="마을 이름" maxLength={12} required
                onInput={event => event.currentTarget.setCustomValidity('')} />
            </div>
            <div className="row2">
              <button type="button" className="ff-btn ff-btn--flat" onClick={() => renameDialog.current?.close()}>취소</button>
              <button type="submit" className="ff-btn ff-btn--pri">저장</button>
            </div>
          </form>
        </dialog>
      )}
    </header>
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
          <div className="hs-profit">
            <div>
              <small>평가손익</small>
              <strong className={cl(profit)}>{swon(profit)}</strong>
            </div>
            <div>
              <small>수익률</small>
              <strong className={cl(profitRate)}>{sg(profitRate)}</strong>
            </div>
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
        {holdings.length > 0 && (
          <button type="button" className="row1" data-a="go:self">
            <Icon paths={I.stress} size={18} />내 마을 스트레스 테스트<Icon paths={I.fwd} size={14} />
          </button>
        )}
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
            <HomeHeader {...view} />
            <nav className="acts" aria-label="마을 메뉴">
              <button type="button" data-a="go:map" aria-label="학습"><Icon paths={I.learn} /></button>
              <button type="button" data-a="go:trade" aria-label="상점"><Icon paths={I.store} /></button>
              <button type="button" data-a="go:battle" aria-label="전투"><Icon paths={I.attack} /></button>
            </nav>
          </>
        )}
        <AssetSheet view={view} demo={demo} />
        {view.dialog && <HomeDialog {...view.dialog} />}
      </div>
    </>
  )
}
