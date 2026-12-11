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
  // 1주 현재가(시세를 못 받았으면 계좌 조회 때의 평가액 ÷ 수량)
  price: number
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

interface IconChoice {
  key: string
  label: string
  locked: boolean
  markup: string
}

export interface HomeView {
  open: boolean
  village: string
  villageName: string
  renameVillage?: (name: string) => void
  // 이름표의 그림(내 프로필 아이콘)과 고를 수 있는 목록
  emblem: string
  icon: string
  icons: { tiers: IconChoice[]; emblems: IconChoice[] }
  changeIcon: (key: string) => void
  announcement?: string
  dialog?: HomeDialogView
  alerts: number
  // 퀘스트: 받을 수 있는 단계 상자 수. 튜토리얼 중에는 버튼을 숨겨요(undefined).
  quests?: number
  hideTools?: boolean
  questGift?: boolean
  friendRequests: number
  cash: number
  buildingValue: number
  // 오늘(전일 종가 대비) 손익. 시세를 아직 못 받았으면 null
  profit: number | null
  profitRate: number | null
  tier: string
  tierBoxes?: number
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

function HomeHeader({ villageName, hideTools, alerts, quests, questGift, friendRequests, renameVillage, emblem, icon, icons, changeIcon, canLogout }: Pick<HomeView, 'villageName' | 'hideTools' | 'alerts' | 'quests' | 'questGift' | 'friendRequests' | 'renameVillage' | 'emblem' | 'icon' | 'icons' | 'changeIcon' | 'canLogout'>) {
  const [picked, setPicked] = useState<IconChoice | null>(null)
  const [menu, setMenu] = useState(false)
  const exitDialog = useRef<HTMLDialogElement>(null)
  const logoutDialog = useRef<HTMLDialogElement>(null)
  const renameDialog = useRef<HTMLDialogElement>(null)
  const nameInput = useRef<HTMLInputElement>(null)
  const iconOptions = useRef<HTMLDivElement>(null)
  const name = <><span className="ff-home-emblem" aria-hidden="true" dangerouslySetInnerHTML={{ __html: picked?.markup ?? emblem }} /><span>{villageName}</span></>
  const iconButton = (choice: IconChoice) => (
    <button type="button" key={choice.key} aria-label={choice.locked ? `${choice.label} 티어 달성 후 사용 가능` : choice.label}
      aria-pressed={(picked?.key ?? icon) === choice.key} disabled={choice.locked} onClick={() => setPicked(choice)}>
      <span className="ff-icon-art" aria-hidden="true" dangerouslySetInnerHTML={{ __html: choice.markup }} />
      {choice.locked && <span className="ff-icon-lock"><Icon paths={I.lock} size={10} /></span>}
    </button>
  )
  return (
    <header className="ff-home-head">
      <h1>
        {renameVillage ? (
          <button type="button" className="ff-home-name" aria-haspopup="dialog"
            aria-label={`마을 이름과 아이콘 변경, ${villageName}`} onClick={() => {
              const input = nameInput.current!
              input.value = villageName
              input.setCustomValidity('')
              renameDialog.current?.showModal()
              if (iconOptions.current) iconOptions.current.scrollTop = 0
            }}>{name}</button>
        ) : <span className="ff-home-name">{name}</span>}
      </h1>
      {!hideTools && <div className="ff-home-tools">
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
                  <button type="button" data-a="go:conf" aria-haspopup="dialog">설정</button>
                  <button type="button" data-a="go:log" aria-haspopup="dialog">거래 내역</button>
                  {canLogout && <button type="button" className="ff-logout-trigger" aria-haspopup="dialog" onClick={() => { setMenu(false); logoutDialog.current?.showModal() }}>로그아웃</button>}
                  <button type="button" className="ff-menu-exit" aria-haspopup="dialog" onClick={() => { setMenu(false); exitDialog.current?.showModal() }}>게임 종료</button>
                </div>
              </>
            )}
          </div>
        )}
        {renameVillage && <button type="button" className="ff-home-tool ff-friends-tool" data-a="go:friends"
          aria-label={friendRequests ? `친구, 받은 요청 ${friendRequests}건` : '친구'} aria-haspopup="dialog">
          <Icon paths={I.friends} />{friendRequests > 0 && <i aria-hidden="true">{friendRequests > 99 ? '99+' : friendRequests}</i>}
        </button>}
        <button type="button" className="bell ff-home-tool" data-a="go:alerts"
          aria-label={alerts ? `전투 기록, 새 공격 ${alerts}건` : '전투 기록'}>
          <Icon paths={I.record} />{alerts > 0 && <i>{alerts}</i>}
        </button>
        {quests != null && <button type="button" className={`ff-home-tool ff-quest-tool${questGift ? ' is-gift' : ''}`} data-a="go:quests" aria-haspopup="dialog"
          aria-label={questGift ? '퀘스트, 환영 선물이 도착했어요' : quests ? `퀘스트, 받을 상자 ${quests}개` : '퀘스트'}>
          <Icon paths={I.quest} />{quests > 0 && <i>{quests}</i>}
          {questGift && <span className="ff-quest-callout" aria-hidden="true">환영 선물 도착!</span>}
        </button>}
      </div>}
      {canLogout && <dialog className="ff-name-dialog ff-exit-dialog" ref={logoutDialog} aria-labelledby="ff-logout-title"
        onKeyDown={event => { if (event.key === 'Escape') event.stopPropagation() }}>
        <form method="dialog">
          <h2 id="ff-logout-title">로그아웃 하시겠습니까?</h2>
          <div className="row2">
            <button type="submit" className="ff-btn ff-btn--flat">취소</button>
            <button type="button" className="ff-btn ff-btn--pri" onClick={signOut}>로그아웃</button>
          </div>
        </form>
      </dialog>}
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
        <dialog className="ff-name-dialog ff-profile-dialog" ref={renameDialog} aria-labelledby="ff-name-title"
          onClose={() => setPicked(null)}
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
            if (picked && picked.key !== icon) changeIcon(picked.key)
            if (next !== villageName) renameVillage(next)
          }}>
            <h2 id="ff-name-title">내 마을 꾸미기</h2>
            <div className="nmf">
              <input ref={nameInput} aria-label="마을 이름" maxLength={12} required
                onInput={event => event.currentTarget.setCustomValidity('')} />
            </div>
            <div className="ff-icon-options" ref={iconOptions} role="group" aria-label="프로필 아이콘">
              <h3>마을 아이콘</h3>
              {icons.emblems.map(iconButton)}
              <h3>티어 문장</h3>
              {icons.tiers.map(iconButton)}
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
  const { open, holdings, buildingValue, cash, profit, profitRate, tier, tierBoxes, tutorialHolding, renameVillage } = view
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
            <span className="hs-amt">
              <small>총자산</small>
              <b className="hs-total">{won(total)}</b>
            </span>
            <span className="hs-lbl">
              <button type="button" className="tier" data-tier={tier} data-a="go:tier" aria-haspopup="dialog" aria-label={`티어 ${tier}, 설명과 순위 보기${tierBoxes ? `, 받을 상자 ${tierBoxes}개` : ''}`}>
                <span className="ff-tier-icon" aria-hidden="true" dangerouslySetInnerHTML={{ __html: tierEmblem(tier, true) }} /><span className="ff-tier-name">{tier}</span>{tierBoxes ? <i className="ff-tier-dot" aria-hidden="true" /> : null}
              </button>
            </span>
          </div>
          <div className="hs-profit">
            <div>
              <small>평가손익</small>
              <strong className={cl(profit ?? 0)}>{profit == null ? '—' : swon(profit)}</strong>
            </div>
            <div>
              <small>수익률</small>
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
                return (
                  <div className="ff-acct-row" data-code={holding.code} key={holding.code}>
                    <span className="bar" style={{ background: holding.color }} />
                    {/* 실제 계좌에서는 종목 이름 버튼이 줄 전체를 덮어서(::after) 줄 어디를 눌러도 기업 정보가 열려요. 매수·매도 버튼은 그 위에 있어요. */}
                    {renameVillage
                      ? <button type="button" className="nm ff-acct-open" data-a={`info:${holding.code}`} aria-haspopup="dialog"
                          aria-label={`${holding.name} ${holding.qty.toLocaleString()}주, 기업 정보 보기`}><span>{holding.name}</span><small className="qty-tag">{holding.qty.toLocaleString()}주</small></button>
                      : <span className="nm"><span>{holding.name}</span><small className="qty-tag">{holding.qty.toLocaleString()}주</small></span>}
                    <span className="amt num"><small>합계</small>{won(holding.value)}</span>
                    <span className="unit num">1주 <b>{won(holding.price)}</b></span>
                    <span className={`ret num ${cl(holding.rate ?? 0)}`} aria-label={holding.rate == null ? '수익률 확인 중' : `평균 매수가 대비 수익률 ${sg(holding.rate)}`}>{holding.rate == null ? '—' : sg(holding.rate)}</span>
                    <span className="meta">{holding.sector} · 비중 <b>{`${holding.weight}%`}</b></span>
                    {/* 비중만큼 채운 막대예요. 칸(16칸)으로 나누면 1%와 7%가 같은 한 칸으로 보여서 그대로 이어서 그려요. */}
                    <span className="cells" aria-hidden="true">
                      <i style={{ width: `${Math.min(100, Math.max(0, holding.weight))}%`, background: holding.color }} />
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

const villageMenu = [
  {
    action: 'go:map', label: '모험',
    shape: 'M2 19 9 7l3 4 3-7 7 15z',
    detail: 'm8 13 1-2 2 3m3-3 1-2 2 3',
  },
  {
    action: 'go:trade', label: '상점',
    shape: 'M4 10 12 5l8 5v9H4z',
    detail: 'M8 19v-5h4v5m3-5h2m-11-3h12',
  },
  {
    action: 'go:battle', label: '전투',
    shape: I.swords.replaceAll('|', ' '), line: true,  // 전투 화면의 전투 버튼과 같은 칼
  },
]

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
              {villageMenu.map(({action, label, shape, detail, line}) => (
                <button key={action} type="button" data-a={action}>
                  <span className="ff-home-action-mark" aria-hidden="true">
                    <svg viewBox="0 0 24 24">
                      <path className={line ? 'ff-home-action-line' : undefined} d={shape} />
                      {detail && <path className="ff-home-action-detail" d={detail} />}
                    </svg>
                  </span>
                  <span>{label}</span>
                </button>
              ))}
            </nav>
            {view.announcement && <div style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: view.announcement }} />}
          </>
        )}
        <AssetSheet view={view} />
        {view.dialog && <HomeDialog {...view.dialog} />}
      </div>
    </>
  )
}
