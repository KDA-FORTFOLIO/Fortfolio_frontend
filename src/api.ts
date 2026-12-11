// fetch와 응답 타입만 둬요. 필드명 기준은 백엔드 http://localhost:8000/docs
const API = import.meta.env?.VITE_API_URL ?? 'http://localhost:8000/api/v1'
const TOKEN_KEY = 'token'
// 값이 있으면 토큰 대신 X-Debug-User-ID를 쓰고 입장 화면을 건너뛰어요(로컬 개발용).
export const debugUser: string = import.meta.env?.VITE_DEBUG_USER_ID ?? ''

export class ApiError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

export const getToken = () => localStorage.getItem(TOKEN_KEY)

// 새로 열면 App이 토큰이 없는 것을 보고 입장 화면을 띄워요. 시제품의 타이머와 화면 상태도 함께 초기화돼요.
export function logout() {
  localStorage.removeItem(TOKEN_KEY)
  location.reload()
}

async function request<T>(path: string, options: RequestInit, auth: Record<string, string>): Promise<T> {
  const response = await fetch(API + path, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...auth, ...options.headers },
  })
  if (!response.ok) throw new ApiError(response.status, `${response.status} ${await response.text()}`)
  if (response.status === 204) return undefined as T
  return response.json()
}

export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = debugUser ? null : getToken()
  const auth: Record<string, string> = {}
  if (debugUser) auth['X-Debug-User-ID'] = debugUser
  else if (token) auth.Authorization = `Bearer ${token}`
  try {
    return await request<T>(path, options, auth)
  } catch (error) {
    // 늦게 도착한 예전 토큰의 401이 새 토큰을 지우지 않게, 보낸 토큰이 그대로일 때만 내보내요.
    if (error instanceof ApiError && error.status === 401 && token && getToken() === token) logout()
    throw error
  }
}

export interface Me {
  nickname: string
  icon: string | null
}

export interface Entered extends Me {
  token: string
  created: boolean
}

// 처음 쓰는 닉네임이면 등록, 있으면 로그인. 여기의 401은 PIN 오류라 api()를 거치지 않아요.
export async function enter(nickname: string, pin: string) {
  const entered = await request<Entered>('/auth/enter', { method: 'POST', body: JSON.stringify({ nickname, pin }) }, {})
  localStorage.setItem(TOKEN_KEY, entered.token)
  return entered
}

export const getMe = (signal?: AbortSignal) => api<Me>('/auth/me', { signal })
export const updateProfile = (icon: string) =>
  api<Me>('/profile/me', { method: 'PUT', body: JSON.stringify({ icon }) })

export interface Friend {
  nickname: string
  icon: string | null
  buildings: number
}
export interface Friends {
  friends: Friend[]
  incoming: Friend[]
  outgoing: Friend[]
}
export const getFriends = () => api<Friends>('/friends')
export const requestFriend = (nickname: string) =>
  api<{ status: 'requested' | 'friends' }>('/friends', { method: 'POST', body: JSON.stringify({ nickname }) })
export const acceptFriend = (nickname: string) =>
  api<{ status: 'friends' }>('/friends/' + encodeURIComponent(nickname) + '/accept', { method: 'POST' })
// pendingOnly: 요청 거절·취소. 그 사이 친구가 됐으면 지우지 않고 409가 와요.
export const removeFriend = (nickname: string, pendingOnly = false) =>
  api<{ status: 'removed' }>('/friends/' + encodeURIComponent(nickname) + (pendingOnly ? '?pending=true' : ''), { method: 'DELETE' })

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

export interface Quote {
  symbol: string
  price: Decimal
  change: Decimal | null
  change_rate: Decimal | null
  as_of: string
  source: 'rest' | 'realtime'
}

export interface Prices {
  quotes: Quote[]
  missing: string[]
  realtime: boolean
}

// 한 번에 최대 50개. 키움 키가 없는 서버는 503이거나 quotes가 비어 와요.
export const getPrices = (symbols: string[]) => api<Prices>('/prices?symbols=' + symbols.join(','))

export interface Candle {
  time: string
  open: Decimal
  high: Decimal
  low: Decimal
  close: Decimal
  volume: Decimal
}

export interface Chart {
  symbol: string
  interval: 'minute' | 'day'
  as_of: string
  candles: Candle[]
}

// 오래된 것부터 와요. 분봉은 약 2거래일치예요.
export const getChart = (symbol: string, interval: Chart['interval'] = 'minute') =>
  api<Chart>(`/charts/${symbol}?interval=${interval}`)

export interface Stock {
  symbol: string
  name: string
  market: string
  sector_code: string
  sector_name: string
  group_code: string
  group_name: string
  market_cap: number | null
  market_cap_as_of: string | null
  holders?: number // 이 종목을 가진 마을 수(새 서버부터)
}

// 시가총액 큰 순서예요. q는 이름 일부나 코드 앞자리, 다음 페이지는 offset만큼 건너뛰어요.
export const getStocks = (params: { q?: string; sector_code?: string; group_code?: string; sort?: 'popular'; limit: number; offset: number }) =>
  api<Stock[]>('/stocks?' + new URLSearchParams(Object.entries(params).map(([key, value]) => [key, String(value)])))

// 종목 정보(GET /stocks/{symbol}/info). 재무 금액 단위는 백만원, 비율은 %예요.
export interface FinancialYear {
  year: number
  statement: string // 연결 또는 별도
  revenue: number | null
  operating_income: number | null
  pretax_income: number | null
  net_income: number | null
  current_assets: number | null
  assets: number | null
  current_liabilities: number | null
  liabilities: number | null
  capital_stock: number | null
  retained_earnings: number | null
  equity: number | null
  debt_ratio: number | null
  operating_margin: number | null
  net_margin: number | null
  current_ratio: number | null
}

export interface StockIndicators {
  per: Decimal | null
  pbr: Decimal | null
  eps: Decimal | null
  bps: Decimal | null
  roe: Decimal | null
  market_cap: number | null
  listed_shares: number | null
  float_rate: Decimal | null
  foreign_exhaustion_rate: Decimal | null
  high_250: Decimal | null
  high_250_date: string | null
  low_250: Decimal | null
  low_250_date: string | null
  as_of: string
}

export interface StockInfo extends Stock {
  unit: '백만원'
  financials_source: string
  financials: FinancialYear[] // 오래된 해부터
  indicators: StockIndicators | null // 키움이 응답하지 않으면 null
  peers: { symbol: string; name: string; market_cap: number | null; latest: FinancialYear | null }[]
}

export const getStockInfo = (symbol: string) => api<StockInfo>(`/stocks/${encodeURIComponent(symbol)}/info`)

export const getMyPortfolio =(signal?: AbortSignal) => api<Portfolio>('/portfolio/me', { signal })

export interface GameCash { balance: Decimal }
export interface GameOrder {
  id: string
  symbol: string
  name: string
  side: 'buy' | 'sell'
  quantity: Decimal
  price: Decimal
  amount: Decimal
  fee: Decimal
  tax: Decimal
  realized_pnl: Decimal | null
  created_at: string
}
export interface GameCard {
  code: string
  name: string
  summary: string
  commentary: string
  event_type: 'acute' | 'chronic'
  context: Record<string, number> // kospi_change_pct: 그 사건 때 코스피 변화(%)
  // 8라운드 방식(팀공유_8라운드방식_설명.md)에서 오기로 한 필드. 아직 서버가 보내지 않으면 화면에서 빠져요
  category?: string                 // 유형: 금융위기, 금리 급등, 산업 사이클, 관세·무역, 전쟁·지정학, 팬데믹, 유가 급등, 환율·외환, 규제
  grade?: 'official' | 'caution' | 'reference' | '정식' | '주의' | '참고'
  grade_reason?: string             // 주의 카드의 사유 (예: 구간이 짧음)
  start_date?: string               // 위기 구간 YYYY-MM-DD
  end_date?: string
}
export interface AttackDetails {
  card_code: string
  card_name: string
  impact_details: {
    symbol: string; name: string; impact_pct: number; reason: string
    weight?: number
    // 세 몫: contrib_market + contrib_sector + contrib_stock = impact_pct (같은 비율 단위). 신뢰 등급 A~D
    contrib_market?: number; contrib_sector?: number; contrib_stock?: number; confidence?: 'A' | 'B' | 'C' | 'D'
  }[]
  baseline_pct?: number             // 같은 카드의 평균 마을 피해(기준선). "평균보다 얼마나 더 맞았나" 표시용
}
// 공격에 낸 카드 한 장. 마을이 시장 평균보다 더 빠지면 star예요.
export interface AttackCardResult extends AttackDetails {
  play_order: number
  weighted_return_pct: Decimal
  market_return_pct: Decimal
  star: boolean
}
export interface AttackResult {
  id: string
  defender_id: string
  weighted_return_pct: Decimal
  equal_weight_return_pct: Decimal
  destruction_pct: Decimal
  stars: number
  fee: Decimal
  reward: Decimal
  loss: Decimal
  broken_buildings?: { name: string }[]
  card_results: AttackCardResult[]
}
export interface ReceivedAttack {
  id: string
  attacker_id: string
  card_names?: string[]
  card_name?: string
  loss?: Decimal
  weighted_return_pct: Decimal
  attacked_at: string
  attacker_icon: string | null
}
export interface TutorialState {
  step: 'start' | 'buy' | 'attack' | 'sell' | 'done'
  stock_symbol: string
  stock_name: string
  stock_price: Decimal
  cash_balance: Decimal
}
export interface TutorialAttack extends TutorialState {
  defender_id: string
  won: boolean
  reward: Decimal
  result: AttackDetails & { weighted_return_pct: Decimal }
}
export const getGameCash = () => api<GameCash>('/cash/me')
export const getOrders = () => api<GameOrder[]>('/orders/me')
export const submitGameOrder = (symbol: string, side: GameOrder['side'], quantity: number) =>
  api<{ order: GameOrder; cash_balance: Decimal }>('/orders', {
    method: 'POST', body: JSON.stringify({ symbol, side, quantity }),
  })
// ladder는 낮은 티어부터의 전체 구간이에요. 예전 서버에는 없어요.
export const getGameTier = () => api<{
  tier: string; village_value: Decimal; total_assets: Decimal
  best_tier?: string
  next_tier?: string | null; next_tier_at?: Decimal | null; ladder?: { tier: string; floor: Decimal }[]
}>('/tier/me')
// 영웅: 서버 전체 총자산 TOP 10. 순위와 닉네임만 와요.
export const getTierTop = () => api<{ rank: number; nickname: string }[]>('/tier/top')
export const getGameCards = () => api<GameCard[]>('/cards')
// Without q: 20 random villages. With q: nicknames containing q.
export const getVillages = (q = '') =>
  api<{ owner_id: string; buildings: number }[]>('/villages' + (q ? '?q=' + encodeURIComponent(q) : ''))
// The 8 cards the server dealt for my next attack; the same until an attack uses them.
// With target (the village I'm raiding) the 8 are dealt for that village and only attack it.
export const getHand = (target?: string) =>
  api<GameCard[]>('/hand/me' + (target ? '?target=' + encodeURIComponent(target) : ''))
// Plays one card on any holdings (weights are relative). Saves nothing; asset_group is a KRICS group code for unmodeled symbols.
export const stressTest = (card_code: string, holdings: { symbol: string; name: string; weight: number; asset_group?: string }[]) =>
  api<AttackDetails & { weighted_return_pct: Decimal }>('/stress-test', { method: 'POST', body: JSON.stringify({ card_code, holdings }) })
export const getVillage = (id: string) => api<Portfolio>('/villages/' + encodeURIComponent(id))
const raidReservationPath = (id: string) => '/villages/' + encodeURIComponent(id) + '/raid-reservation'
export const reserveRaid = (id: string) =>
  api<{ reservation_id: string }>(raidReservationPath(id), { method: 'POST' })
export const releaseRaid = (id: string, reservation: string) =>
  api<void>(raidReservationPath(id) + '/' + encodeURIComponent(reservation), { method: 'DELETE', keepalive: true })
export const getReceivedAttacks = () => api<ReceivedAttack[]>('/attacks/received')
export const getAttack = (id: string) => api<AttackResult>('/attacks/' + encodeURIComponent(id))
// An attack plays three different cards from my hand, in order, and uses the hand up.
export const submitAttack = (defender_id: string, card_codes: string[], reservation_id?: string) =>
  api<AttackResult>('/attacks', { method: 'POST', body: JSON.stringify({ defender_id, card_codes, reservation_id }) })
// Learning mode: NPC villages. quiz villages (stages 1-8) play one of four cards at a time; battle villages (9-15) take three hand cards.
// A village is cleared on its first success, which pays its chapter reward once. There are no stars.
export type Quest = {
  code: string; title: string; chapter: number; sector_code: string | null; reward: Decimal; cleared: boolean
  mode: 'quiz' | 'battle'; cards: string[] | null
  holdings: { symbol: string; name: string; weight: number }[]
}
export type QuestAttack = {
  quest: Quest; success: boolean; reward: Decimal; cash_balance: Decimal
  weighted_return_pct: Decimal; destruction_pct: Decimal; card_results: AttackCardResult[]
}
// 1대1 대전(FRONTEND_GUIDE 13-1). 요청한 사람이 선공이고, 한 장씩 번갈아 공격해요. 앱이 GET /duels/{id}를 몇 초마다 불러 상대 공격을 받아요.
export interface DuelSummary {
  id: string
  challenger: string
  challenger_icon: string | null
  opponent: string
  opponent_icon: string | null
  status: 'pending' | 'playing' | 'tied' | 'done'
  round: number
  turn: string | null
  // 지금 차례가 끝나는 시각(UTC). 차례마다 1분이고, 지나면 그 차례는 별 0개로 넘어가요. playing이 아니면 null.
  turn_deadline: string | null
  // 응답 시점에 남은 초. 옛 서버에는 없어요.
  turn_seconds_left?: number | null
  created_at: string
}
export interface Duel extends DuelSummary {
  challenger_stars: number
  opponent_stars: number
  winner: string | null
  forfeited_by: string | null
  challenger_rematch: boolean | null
  opponent_rematch: boolean | null
  // 아직 안 낸 내 카드(8 → 7 → 6 → 5장)
  my_cards: GameCard[]
  // 이번 판에 남은 내 차례(처음 3). 시간이 지나 넘어간 차례도 하나를 써요.
  my_turns_left: number
  // 이번 판 공격, 낸 순서대로(선공·후공 번갈아). 한 개가 카드 한 장이에요.
  attacks: (AttackResult & { attacker_id: string })[]
}
const duelPath = (id: string) => '/duels/' + encodeURIComponent(id)
// 휴대폰 시계가 서버와 다르면 타이머가 1:00에 멈추거나 바로 0:00이 돼서, 마감 시각을 남은 초로 이 기기 시계에 맞춰 다시 적어요.
const duelApi = async (path: string, init?: RequestInit) => {
  const duel = await api<Duel>(path, init)
  if (duel.turn_seconds_left != null) duel.turn_deadline = new Date(Date.now() + duel.turn_seconds_left * 1000).toISOString()
  return duel
}
export const getDuels = () => api<DuelSummary[]>('/duels')
export const getDuel = (id: string) => duelApi(duelPath(id))
export const requestDuel = (nickname: string) => duelApi('/duels', { method: 'POST', body: JSON.stringify({ nickname }) })
export const acceptDuel = (id: string) => duelApi(duelPath(id) + '/accept', { method: 'POST' })
// 받은 요청 거절, 보낸 요청 취소. 204라 본문이 없어요.
export const dropDuel = (id: string) => api<void>(duelPath(id), { method: 'DELETE' })
// 내 차례에 카드 한 장. 바로 정산되고 차례가 상대로 넘어가요.
export const duelAttack = (id: string, card_code: string) =>
  duelApi(duelPath(id) + '/attack', { method: 'POST', body: JSON.stringify({ card_code }) })
export const duelRematch = (id: string, again: boolean) =>
  duelApi(duelPath(id) + '/rematch', { method: 'POST', body: JSON.stringify({ again }) })
export const forfeitDuel = (id: string) => duelApi(duelPath(id) + '/forfeit', { method: 'POST' })
// 대전 화면에 있는 동안 열어 둬요. 서버는 대전이 바뀔 때마다 {"type":"changed"}만 보내고, 앱은 그때 getDuel로 읽어요.
// 토큰은 서버 로그에 남지 않게 주소가 아니라 첫 메시지로 보내요.
export function openDuelSocket(id: string) {
  const socket = new WebSocket(new URL(API + duelPath(id) + '/ws', location.href).href.replace(/^http/, 'ws'))
  socket.onopen = () => socket.send(JSON.stringify(debugUser ? { debug_user: debugUser } : { token: getToken() }))
  return socket
}
export type QuestPlay = {
  card_code: string; card_name: string; correct: boolean; reward: Decimal; quest: Quest; cash_balance: Decimal
  impact: { weighted_return_pct: Decimal; holdings: { symbol: string; name: string; weight: number; impact_pct: number }[] }
}
export const getQuests = () => api<Quest[]>('/quests')
export const playQuest = (code: string, card_code: string) =>
  api<QuestPlay>(`/quests/${encodeURIComponent(code)}/play`, { method: 'POST', body: JSON.stringify({ card_code }) })
export const attackQuest = (code: string, card_codes: string[]) =>
  api<QuestAttack>(`/quests/${encodeURIComponent(code)}/attack`, { method: 'POST', body: JSON.stringify({ card_codes }) })
// Sub-quests: stages 1-6 of five tasks each, judged by the server. A cleared stage's box, and a tier box, put one share
// of a random stock in the box's price band straight into the village (bought at the live price).
export type SubquestBox = { symbol: string; name: string; price: Decimal; opened_at: string }
export type Subquest = {
  stage: number; tier: string; min_price: Decimal; max_price: Decimal | null; cleared: boolean; box: SubquestBox | null
  tasks: { key: 'adventure' | 'battle' | 'shop1' | 'shop2' | 'village'; title: string; done: boolean }[]
}
// box: f0-f5 = first time at that tier, m2026-12 = that month's box (open it as 'm').
export type TierBox = { box: string; rank: number; symbol: string; name: string; price: Decimal; opened_at: string }
export const getSubquests = () => api<Subquest[]>('/subquests')
export const openSubquestBox = (stage: number) => api<Subquest>(`/subquests/${stage}/open`, { method: 'POST' })
export const getTierBoxes = () => api<TierBox[]>('/tier/boxes')
export const openTierBox = (box: string) => api<TierBox>(`/tier/boxes/${encodeURIComponent(box)}/open`, { method: 'POST' })
export const getTutorial = () => api<TutorialState>('/tutorial')
export const advanceTutorial = (step: 'start' | 'buy' | 'sell') =>
  api<TutorialState>('/tutorial/' + step, { method: 'POST' })
export const playTutorial = (card_code: string) =>
  api<TutorialAttack>('/tutorial/attack', { method: 'POST', body: JSON.stringify({ card_code }) })
