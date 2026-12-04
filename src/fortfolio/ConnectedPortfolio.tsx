import { useEffect, useState } from 'react'
import { ApiError, debugUser, getMyPortfolio, logout, type Portfolio } from '../api'
import { won } from './display.ts'

type AccountState =
  | { status: 'loading' | 'empty' | 'error' }
  | { status: 'ready'; portfolio: Portfolio }

export default function ConnectedPortfolio() {
  const [attempt, setAttempt] = useState(0)
  const [account, setAccount] = useState<AccountState>({ status: 'loading' })

  useEffect(() => {
    const controller = new AbortController()
    getMyPortfolio(controller.signal).then(
      portfolio => setAccount({ status: 'ready', portfolio }),
      error => {
        if (controller.signal.aborted) return
        setAccount({ status: error instanceof ApiError && error.status === 404 ? 'empty' : 'error' })
      },
    )
    return () => controller.abort()
  }, [attempt])

  const portfolio = account.status === 'ready' ? account.portfolio : undefined
  const message = {
    loading: '계좌를 불러오는 중이에요',
    empty: '저장된 포트폴리오가 없어요',
    error: '계좌를 불러오지 못했어요',
    ready: '보유 종목이 없어요',
  }[account.status]

  return (
    <>
      <div className="ff-host">
        내 포트폴리오
        {!debugUser && <button type="button" className="logout r" onClick={logout}>로그아웃</button>}
      </div>
      <div className="pg" aria-busy={account.status === 'loading'}>
        {portfolio && (
          <section className="ff-card2">
            <span className="mut">총 평가금액</span>
            <span className="big">{won(Number(portfolio.current_total_value))}</span>
          </section>
        )}
        <section className="ff-card2">
          {portfolio?.holdings.length ? (
            <>
              <h4>보유 종목<small>{portfolio.holdings.length}종목</small></h4>
              <div>
                {portfolio.holdings.map(holding => (
                  <div className="ln" key={holding.symbol}>
                    <span><b>{holding.name}</b><small>{holding.sector_name ?? '업종 미분류'}</small></span>
                    <span><b>{won(Number(holding.current_value ?? holding.market_value))}</b></span>
                  </div>
                ))}
              </div>
            </>
          ) : <span className="mut" role={account.status === 'error' ? 'alert' : 'status'}>{message}</span>}
        </section>
      </div>
      <div className="pf">
        {account.status === 'error' && (
          <button type="button" className="ff-btn ff-btn--flat" onClick={() => {
            setAccount({ status: 'loading' })
            setAttempt(attempt + 1)
          }}>다시 시도</button>
        )}
        <button type="button" className="ff-btn ff-btn--pri" data-a="samplepf">예시 계좌로 체험</button>
      </div>
    </>
  )
}
