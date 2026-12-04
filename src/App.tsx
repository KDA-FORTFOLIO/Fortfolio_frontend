import { useEffect, useState } from 'react'
import { getMyPortfolio, type Portfolio } from './api'

// 연결 확인용 임시 화면이에요. ux/fortfolio/ 시제품의 홈 + 자산 시트를 옮기면서 바꿔요.
export default function App() {
  const [portfolio, setPortfolio] = useState<Portfolio>()
  const [error, setError] = useState<string>()

  useEffect(() => {
    getMyPortfolio().then(setPortfolio, (e: Error) => setError(e.message))
  }, [])

  if (error) return <pre>{error}</pre>
  if (!portfolio) return <p>불러오는 중…</p>
  return (
    <main>
      <h1>{Number(portfolio.current_total_value).toLocaleString()}원</h1>
      <ul>
        {portfolio.holdings.map((h) => (
          <li key={h.symbol}>
            {h.name} · {h.sector_name ?? '기본 건물'} · {Number(h.current_value ?? h.market_value).toLocaleString()}원
          </li>
        ))}
      </ul>
    </main>
  )
}
