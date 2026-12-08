import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { enablePush, pushPermission, signOut } from '../push'
import { exitGame } from '../GameExit'
import { I, cl, sg, swon, won } from './display.ts'

interface HoldingRow {
  code: string
  name: string
  sector: string
  color: string
  qty: number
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
  canLogout: boolean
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

function HomeHeader({ villageName, alerts, renameVillage, canLogout }: Pick<HomeView, 'villageName' | 'alerts' | 'renameVillage' | 'canLogout'>) {
  const renameDialog = useRef<HTMLDialogElement>(null)
  const nameInput = useRef<HTMLInputElement>(null)
  const exitDialog = useRef<HTMLDialogElement>(null)
  const menuButton = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const [push, setPush] = useState(pushPermission)
  // 메뉴 밖을 누르거나 Esc를 누르면 닫고, 단추로 초점을 돌려줘요.
  useEffect(() => {
    if (!menuOpen) return
    const controller = new AbortController()
    const close = (focus: boolean) => { setMenuOpen(false); if (focus) menuButton.current?.focus({ preventScroll: true }) }
    document.addEventListener('pointerdown', event => {
      const target = event.target as Node
      if (!menu.current?.contains(target) && !menuButton.current?.contains(target)) close(false)
    }, { signal: controller.signal, capture: true })
    document.addEventListener('focusin', event => {
      const target = event.target as Node
      if (!menu.current?.contains(target) && target !== menuButton.current) close(false)
    }, { signal: controller.signal })
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape') { event.stopPropagation(); close(true) }
      if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
      const items = [...menu.current?.querySelectorAll<HTMLElement>('[role=menuitem]') ?? []]
      const at = items.indexOf(document.activeElement as HTMLElement)
      items[(at + (event.key === 'ArrowDown' ? 1 : items.length - 1)) % items.length]?.focus()
      event.preventDefault()
    }, { signal: controller.signal, capture: true })
    menu.current?.querySelector<HTMLElement>('[role=menuitem]')?.focus({ preventScroll: true })
    return () => controller.abort()
  }, [menuOpen])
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
          <div className="ff-home-menu">
            <button type="button" ref={menuButton} className="ff-home-tool" aria-label="메뉴" aria-haspopup="menu"
              aria-expanded={menuOpen} aria-controls={menuOpen ? 'ff-home-menu' : undefined} onClick={() => setMenuOpen(open => !open)}>
              <Icon paths={I.dots} />
            </button>
            {menuOpen && (
              <div className="ff-menu" id="ff-home-menu" role="menu" aria-label="메뉴" ref={menu}>
                <button type="button" role="menuitem" data-a="go:conf"><Icon paths={I.settings} size={18} />마을 설정</button>
                <button type="button" role="menuitem" data-a="go:log"><Icon paths={I.list} size={18} />거래 내역</button>
                {canLogout && push === 'default' && (
                  <button type="button" role="menuitem" onClick={() => {
                    setMenuOpen(false)
                    void enablePush().catch(() => {}).then(() => setPush(pushPermission()))
                  }}><Icon paths={I.bell} size={18} />공격 알림 켜기</button>
                )}
                {canLogout && <button type="button" role="menuitem" onClick={signOut}><Icon paths={I.logout} size={18} />로그아웃</button>}
                <button type="button" role="menuitem" className="ff-menu-exit" onClick={() => { setMenuOpen(false); exitDialog.current?.showModal() }}>
                  <Icon paths={I.power} size={18} />게임 종료
                </button>
              </div>
            )}
          </div>
        )}
        <button type="button" className="bell ff-home-tool" data-a="go:alerts"
          aria-label={alerts ? `알림, 새 공격 ${alerts}건` : '알림'}>
          <Icon paths={I.bell} />{alerts > 0 && <i>{alerts}</i>}
        </button>
      </div>
      {renameVillage && (
        <dialog className="ff-name-dialog ff-exit-dialog" ref={exitDialog} aria-labelledby="ff-exit-title"
          onClose={() => menuButton.current?.focus({ preventScroll: true })}
          onKeyDown={event => { if (event.key === 'Escape') event.stopPropagation() }}>
          <form method="dialog">
            <h2 id="ff-exit-title">게임을 종료할까요?</h2>
            <div className="row2">
              <button type="submit" className="ff-btn ff-btn--flat">취소</button>
              <button type="button" className="ff-btn ff-btn--pri" onClick={exitGame}>종료</button>
            </div>
          </form>
        </dialog>
      )}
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

function AssetSheet({ view }: { view: HomeView }) {
  const { open, holdings, buildingValue, cash, profit, profitRate, tier, tutorialHolding, renameVillage } = view
  const total = buildingValue + cash
  const buildingShare = total ? buildingValue / total * 100 : 0

  return (
    <div className={open ? 'ff-sheet hs ff-sheet--open' : 'ff-sheet hs'}>
      <div className="ff-sheet-grab">
        <button className="ff-sheet-toggle" type="button" data-a={open ? 'go:home' : 'go:acct'}
          aria-expanded={open} aria-label="내 자산" />
        <span className="hd" />
        <div className="ff-sheet-peek">
          <div className="hs-t">
            <span className="l"><small>총자산</small><b>{won(total)}</b></span>
            <button type="button" className="tier" data-a="go:tier" aria-haspopup="dialog" aria-label={`티어 ${tier}, 설명과 순위 보기`}>{tier}</button>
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
        <section className="ff-card2">
          <h4>보유 종목<small>{holdings.length}종목</small></h4>
          {holdings.length ? (
            <div className="ff-acct">
              {holdings.map(holding => {
                const filledCells = Math.max(1, Math.round(holding.weight * 0.16))
                return (
                  <div className="ff-acct-row" data-code={holding.code} key={holding.code}>
                    <span className="bar" style={{ background: holding.color }} />
                    <span className="nm"><span>{holding.name}</span><small className="qty-tag">{holding.qty.toLocaleString()}주</small></span>
                    <span className="amt num">{won(holding.value)}</span>
                    <span className="meta">{holding.sector} · 비중 <b>{`${holding.weight}%`}</b></span>
                    <span className={`ret num ${cl(holding.rate)}`}>{sg(holding.rate)}</span>
                    <span className="cells">
                      {Array.from({ length: 16 }, (_, index) => (
                        <i key={index} style={index < filledCells ? { background: holding.color } : undefined} />
                      ))}
                    </span>
                    {renameVillage && <div className="ff-acct-trade row2">
                      <button type="button" className="ff-btn ff-btn--flat" data-a={`quick:sell:${holding.code}`}
                        aria-label={`${holding.name} 매도`}>매도</button>
                      <button type="button" className="ff-btn ff-btn--buy" data-a={`quick:buy:${holding.code}`}
                        aria-label={`${holding.name} 매수`}>매수</button>
                    </div>}
                  </div>
                )
              })}
            </div>
          ) : <span className="mut">보유 종목이 없어요</span>}
        </section>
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
              <button type="button" data-a="go:map"><Icon paths={I.learn} /><span>학습</span></button>
              <button type="button" data-a="go:trade"><Icon paths={I.store} /><span>상점</span></button>
              <button type="button" data-a="go:battle"><Icon paths={I.attack} /><span>전투</span></button>
            </nav>
          </>
        )}
        <AssetSheet view={view} />
        {view.dialog && <HomeDialog {...view.dialog} />}
      </div>
    </>
  )
}
