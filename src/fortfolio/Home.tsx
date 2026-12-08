import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { signOut } from '../push'
import { exitGame } from '../GameExit'
import { I, cl, sg, swon, tierEmblem, won } from './display.ts'

interface HoldingRow {
  code: string
  name: string
  sector: string
  color: string
  qty: number
  value: number
  rate: number | null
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
  // 이름표의 그림(내 프로필 아이콘)과 고를 수 있는 목록
  emblem: string
  icon: string
  icons: { key: string; label: string; markup: string }[]
  changeIcon: (key: string) => void
  dialog?: HomeDialogView
  alerts: number
  cash: number
  buildingValue: number
  // 오늘(전일 종가 대비) 손익. 시세를 아직 못 받았으면 null
  profit: number | null
  profitRate: number | null
  tier: string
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

function HomeHeader({ villageName, alerts, renameVillage, emblem, icon, icons, changeIcon, canLogout }: Pick<HomeView, 'villageName' | 'alerts' | 'renameVillage' | 'emblem' | 'icon' | 'icons' | 'changeIcon' | 'canLogout'>) {
  const [picked, setPicked] = useState(icon)
  const [menu, setMenu] = useState(false)
  const exitDialog = useRef<HTMLDialogElement>(null)
  const renameDialog = useRef<HTMLDialogElement>(null)
  const nameInput = useRef<HTMLInputElement>(null)
  const name = <><span className="ff-home-emblem" aria-hidden="true" dangerouslySetInnerHTML={{ __html: emblem }} /><span>{villageName}</span></>
  return (
    <header className="ff-home-head">
      <h1>
        {renameVillage ? (
          <button type="button" className="ff-home-name" aria-haspopup="dialog"
            aria-label={`마을 이름과 아이콘 변경, ${villageName}`} onClick={() => {
              setPicked(icon)
              const input = nameInput.current!
              input.value = villageName
              input.setCustomValidity('')
              renameDialog.current?.showModal()
            }}>{name}</button>
        ) : <span className="ff-home-name">{name}</span>}
      </h1>
      <div className="ff-home-tools">
        {renameVillage && (
          <div className="ff-home-more" onKeyDown={event => {
            if (event.key !== 'Escape' || !menu) return
            event.stopPropagation()
            setMenu(false)
            event.currentTarget.querySelector<HTMLButtonElement>('.ff-menu-tool')?.focus()
          }}>
            <button type="button" className="ff-home-tool ff-menu-tool" aria-label="메뉴" aria-expanded={menu} onClick={() => setMenu(!menu)}>
              <svg width={22} height={22} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <circle cx="12" cy="5" r="2.1" /><circle cx="12" cy="12" r="2.1" /><circle cx="12" cy="19" r="2.1" />
              </svg>
            </button>
            {menu && (
              <>
                <div className="ff-home-menu-veil" aria-hidden="true" onClick={() => setMenu(false)} />
                <div className="ff-home-menu" role="group" aria-label="메뉴">
                  <button type="button" data-a="go:conf" aria-haspopup="dialog">테마 설정</button>
                  <button type="button" data-a="go:log" aria-haspopup="dialog">거래 내역</button>
                  {canLogout && <button type="button" onClick={signOut}>로그아웃</button>}
                  <button type="button" aria-haspopup="dialog" onClick={() => { setMenu(false); exitDialog.current?.showModal() }}>게임 종료</button>
                </div>
              </>
            )}
          </div>
        )}
        {renameVillage && <button type="button" className="ff-home-tool ff-friends-tool" data-a="go:friends" aria-label="친구" aria-haspopup="dialog">
          <Icon paths={I.friends} />
        </button>}
        <button type="button" className="bell ff-home-tool" data-a="go:alerts"
          aria-label={alerts ? `알림, 새 공격 ${alerts}건` : '알림'}>
          <Icon paths={I.bell} />{alerts > 0 && <i>{alerts}</i>}
        </button>
      </div>
      {renameVillage && (
        <dialog className="ff-name-dialog ff-exit-dialog" ref={exitDialog} aria-labelledby="ff-exit-title"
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
            if (picked !== icon) changeIcon(picked)
            if (next !== villageName) renameVillage(next)
          }}>
            <h2 id="ff-name-title">내 마을 꾸미기</h2>
            <div className="nmf">
              <input ref={nameInput} aria-label="마을 이름" maxLength={12} required
                onInput={event => event.currentTarget.setCustomValidity('')} />
            </div>
            <div className="ff-icon-options" role="group" aria-label="프로필 아이콘">
              {icons.map(choice => (
                <button type="button" key={choice.key} aria-label={choice.label} aria-pressed={picked === choice.key}
                  onClick={() => setPicked(choice.key)} dangerouslySetInnerHTML={{ __html: choice.markup }} />
              ))}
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
            <button type="button" className="tier" data-tier={tier} data-a="go:tier" aria-haspopup="dialog" aria-label={`티어 ${tier}, 설명과 순위 보기`}>
              <span className="ff-tier-icon" aria-hidden="true" dangerouslySetInnerHTML={{ __html: tierEmblem(tier, true) }} />{tier}
            </button>
          </div>
          <div className="hs-profit">
            <div>
              <small>오늘 평가손익</small>
              <strong className={cl(profit ?? 0)}>{profit == null ? '—' : swon(profit)}</strong>
            </div>
            <div>
              <small>일간 수익률</small>
              <strong className={cl(profitRate ?? 0)}>{profitRate == null ? '—' : sg(profitRate)}</strong>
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
              <b className={cl(tutorialHolding.rate ?? 0)}>{sg(tutorialHolding.rate ?? 0)}</b>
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
                    <span className={`ret num ${cl(holding.rate ?? 0)}`} aria-label={holding.rate == null ? '일간 수익률 확인 중' : `일간 수익률 ${sg(holding.rate)}`}>{holding.rate == null ? '—' : sg(holding.rate)}</span>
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
              <button type="button" data-a="go:map"><Icon paths={I.learn} /><span>모험</span></button>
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
