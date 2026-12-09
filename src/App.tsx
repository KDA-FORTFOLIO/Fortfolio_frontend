import { memo, useEffect, useState } from 'react'
import { ApiError, debugUser, getMe, getToken } from './api'
import { signOut } from './push'
import EnterScreen, { Gate } from './EnterScreen'
import Home, { type HomeView } from './fortfolio/Home'
import './fortfolio/battle/battle.css'
import { loadingMarkup } from './fortfolio/loading.js'

const demo = new URLSearchParams(location.search).get('demo') === '1'

export type Frame = { revision: number; webview: boolean; toast: string } & (
  | { kind: 'home'; home: HomeView }
  | { kind: 'markup'; markup: string }
  | { kind: 'battle'; battle: {sceneKey: string | number; header: string; street: string; overlay: string; dialog: string; phase: string; mode?: string} }
)

type Screen = 'checking' | 'offline' | 'enter' | 'app'

const BattleOverlay = memo(function BattleOverlay({ markup }: { markup: string }) {
  return <div className="ff-battle-part" dangerouslySetInnerHTML={{ __html: markup }} />
})

export default function App({ frame, onReady }: { frame?: Frame; onReady: (nickname: string) => void }) {
  const [screen, setScreen] = useState<Screen>(() => demo || debugUser ? 'app' : getToken() ? 'checking' : 'enter')
  const [nickname, setNickname] = useState(debugUser)
  const [welcome, setWelcome] = useState('')

  useEffect(() => {
    if (screen !== 'checking') return
    const controller = new AbortController()
    getMe(controller.signal).then(
      me => {
        setNickname(me.nickname)
        setScreen('app')
      },
      error => {
        // 401은 api()가 토큰을 지우고 입장 화면으로 보내요. 그 밖의 실패는 토큰을 남겨요.
        if (controller.signal.aborted || (error instanceof ApiError && error.status === 401)) return
        setScreen('offline')
      },
    )
    return () => controller.abort()
  }, [screen])

  // 시제품은 flushSync로 그려서 effect가 끝난 뒤에 시작해야 해요.
  useEffect(() => {
    if (screen === 'app') queueMicrotask(() => onReady(nickname))
  }, [screen, onReady, nickname])

  useEffect(() => {
    if (!welcome) return
    const timer = setTimeout(() => setWelcome(''), 3000)
    return () => clearTimeout(timer)
  }, [welcome])

  const statusBar = <div className="sb"><span>9:41</span><span>키움</span></div>
  const webview = document.documentElement.hasAttribute('data-webview')
  return (
    <>
      {screen === 'app' && demo && <nav id="side" aria-label="시제품 바로 가기">
        {/* 화면이 낮아도 보이게 맨 위에 둬요(개발 서버만) */}
        {import.meta.env.DEV && <><b>연출 확인</b><button type="button" data-j="fxtour">공격 연출 9개 보기</button></>}
        <b>게임</b>
        <button type="button" data-j="start">시작 화면</button>
        <button type="button" data-j="home">내 마을</button>
        <button type="button" data-j="map">모험</button>
        <button type="button" data-j="trade">건물 상점</button>
        {demo && <button type="button" data-j="battle">전투</button>}
        <b>확인용</b>
        <button type="button" data-j="market" id="mk">장 시간</button>
        <button type="button" data-j="full">모험 모두 열기</button>
        <button type="button" data-j="reset">처음부터</button>
      </nav>}
      <div id="wrap">
        <div id="app">
          {screen !== 'app' && (
            <div className="ff">
              <div className="ff-phone">
                {statusBar}
                {!webview && <div className="ff-host">FortFolio</div>}
                {screen === 'enter' ? (
                  <>
                    <EnterScreen onEnter={({ nickname, created }) => {
                      setNickname(nickname)
                      if (created) setWelcome(`${nickname}님, 환영해요`)
                      setScreen('app')
                    }} />
                    <div className="pf gate-demo"><a className="ff-btn ff-btn--flat" href="?demo=1">모의 게임 체험</a></div>
                  </>
                ) : screen === 'checking' ? (
                  <div style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: loadingMarkup('내 마을을 불러오는 중이에요') }} />
                ) : (
                  <Gate pose="worry" title={<>서버에 연결하지<br />못했어요</>}>
                    <div className="row2" role="alert">
                      <button type="button" className="ff-btn ff-btn--flat" onClick={() => {
                        if (window.confirm('로그아웃 하시겠습니까?')) void signOut()
                      }}>로그아웃</button>
                      <button type="button" className="ff-btn ff-btn--pri" onClick={() => setScreen('checking')}>다시 시도</button>
                    </div>
                  </Gate>
                )}
              </div>
            </div>
          )}
          {screen === 'app' && frame && (
            <div className="ff">
              {frame.kind === 'markup' ? (
                <div key={frame.revision} className="ff-phone" dangerouslySetInnerHTML={{
                  __html: (frame.webview ? '' : '<div class="sb"><span>9:41</span><span>키움</span></div>') + frame.markup + frame.toast,
                }} />
              ) : frame.kind === 'battle' ? (
                <div className="ff-phone" key="battle">
                  {!frame.webview && statusBar}
                  <div className="ff-stage ses" data-phase={frame.battle.phase} data-mode={frame.battle.mode} inert={Boolean(frame.battle.dialog)}>
                    <div key={frame.battle.sceneKey} className="ff-village" dangerouslySetInnerHTML={{ __html: frame.battle.street }} />
                    <div className="ff-battle-part" dangerouslySetInnerHTML={{ __html: frame.battle.header }} />
                    <BattleOverlay markup={frame.battle.overlay} />
                    <div className="battle-preview-host" />
                  </div>
                  <div className="ff-battle-part" dangerouslySetInnerHTML={{ __html: frame.battle.dialog }} />
                  {frame.toast && <div className="ff-battle-part" dangerouslySetInnerHTML={{ __html: frame.toast }} />}
                </div>
              ) : (
                <div key={frame.revision} className="ff-phone">
                  {!frame.webview && statusBar}
                  <Home view={frame.home} demo={demo} webview={frame.webview} />
                  {frame.toast && <div style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: frame.toast }} />}
                </div>
              )}
              {welcome && <div className="toast welcome" role="status">{welcome}</div>}
            </div>
          )}
        </div>
      </div>
    </>
  )
}
