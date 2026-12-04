// fetch와 응답 타입만 둬요. 필드명 기준은 백엔드 http://localhost:8000/docs
const API = import.meta.env.VITE_API_URL ?? 'http://localhost:8000/api/v1'
const USER = import.meta.env.VITE_DEBUG_USER_ID ?? 'dev-yourname'

export class ApiError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(API + path, {
    ...options,
    headers: { 'Content-Type': 'application/json', 'X-Debug-User-ID': USER, ...options.headers },
  })
  if (!response.ok) throw new ApiError(response.status, `${response.status} ${await response.text()}`)
  return response.json()
}

// 숫자는 문자열로 와요. 화면에 보여줄 때만 Number()로 바꿔요.
type Decimal = string

export interface Holding {
  symbol: string
  name: string
  quantity: Decimal
  price: Decimal
  asset_group: string | null
  market_value: Decimal
  weight: Decimal
  sector_code: string | null
  sector_name: string | null
  sector_slug: string | null
  group_code: string | null
  group_name: string | null
  current_price: Decimal | null
  current_value: Decimal | null
  price_as_of: string | null
}

export interface Portfolio {
  owner_id: string
  synced_at: string
  total_value: Decimal
  current_total_value: Decimal
  holdings: Holding[]
}

export const getMyPortfolio = (signal?: AbortSignal) => api<Portfolio>('/portfolio/me', { signal })
