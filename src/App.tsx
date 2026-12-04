import Home, { type HomeView } from './fortfolio/Home'
import ConnectedPortfolio from './fortfolio/ConnectedPortfolio'

export type Frame = { revision: number; webview: boolean; toast: string } & (
  | { kind: 'home'; home: HomeView }
  | { kind: 'portfolio' }
  | { kind: 'markup'; markup: string }
)

export default function App({ frame }: { frame?: Frame }) {
  const statusBar = <div className="sb"><span>9:41</span><span>키움</span></div>
  return (
    <>
      <nav id="side" aria-label="시제품 바로 가기">
        <b>게임</b>
        <button type="button" data-j="start">시작 화면</button>
        <button type="button" data-j="home">내 마을</button>
        <button type="button" data-j="map">학습</button>
        <button type="button" data-j="trade">매매</button>
        <b>진지 모드</b>
        <button type="button" data-j="pf">내 포트폴리오</button>
        <b>확인용</b>
        <button type="button" data-j="market" id="mk">장 시간</button>
        <button type="button" data-j="full">학습 모두 열기</button>
        <button type="button" data-j="reset">처음부터</button>
      </nav>
      <div id="wrap">
        <div id="app">
          {frame && (
            <div className="ff">
              {frame.kind === 'markup' ? (
                <div key={frame.revision} className="ff-phone" dangerouslySetInnerHTML={{
                  __html: (frame.webview ? '' : '<div class="sb"><span>9:41</span><span>키움</span></div>') + frame.markup + frame.toast,
                }} />
              ) : (
                <div key={frame.kind === 'portfolio' ? 'portfolio' : frame.revision} className="ff-phone">
                  {!frame.webview && statusBar}
                  {frame.kind === 'home' ? <Home view={frame.home} /> : <ConnectedPortfolio />}
                  {frame.toast && <div style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: frame.toast }} />}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </>
  )
}
