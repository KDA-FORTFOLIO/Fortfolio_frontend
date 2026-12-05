# FortFolio Frontend

React + TypeScript + Vite.

## 시작하기

Node.js 22.12 이상이 필요해요.

```bash
git clone https://github.com/KDA-FORTFOLIO/Fortfolio_frontend.git
cd Fortfolio_frontend
npm ci
cp .env.example .env.local
npm run dev
```

환경 변수는 `.env.local`에만 적어요. 토큰이나 키는 커밋하지 마세요.

| 키 | 쓰임 |
|---|---|
| `VITE_API_URL` | 백엔드 API 주소(`/api/v1`까지) |
| `VITE_DEBUG_USER_ID` | 로컬 개발용. 입장 화면을 건너뛰어요. 배포 빌드에는 넣지 않아요 |

- 게임은 [기본 주소](http://127.0.0.1:5173/), 진지 모드는 [포트폴리오 진입점](http://127.0.0.1:5173/?entry=portfolio)에서 열어요.
- 데스크톱 미리보기에는 화면 이동 메뉴가 있어요. `?webview=1`로 메뉴와 가상 상태 바를 숨기고, `?time=day` 또는 `?time=night`로 마을 조명을 고정할 수 있어요.
- 앱을 열면 닉네임과 PIN으로 입장해요. 서버 없이 튜토리얼, 가상 거래, 학습, 스트레스 테스트 예시를 체험하려면 `VITE_DEBUG_USER_ID`를 설정해 입장 화면을 건너뛰세요. 게임 진행은 브라우저에 저장해요.
- API 주소는 `.env.example`을 `.env.local`로 복사해 지정하세요. 백엔드의 `CORS_ORIGINS`에 프런트 주소가 있어야 해요. 진지 모드에서 `GET /portfolio/me`의 잔고를 조회하고, 스트레스 테스트는 예시 계좌로 전환해서 체험해요. `?entry=portfolio&demo=1`로 예시 계좌를 바로 열 수 있어요.
- 12월 4일 시제품을 기준으로 홈·자산 시트는 React 컴포넌트로 옮겼고, 나머지 화면은 시제품 마크업과 동작을 가져왔어요. 코드는 `src/fortfolio/`에 있어요.

## 팀 작업 방법

각자 최신 `main`에서 브랜치를 만들고 PR로 합쳐요. `main`에 바로 push하지 않아요.

```bash
git switch main
git pull --ff-only
git switch -c feat/작업이름
# 작업한 뒤
npm run build && npm run lint && npm run check:street
git push -u origin feat/작업이름
```

PR은 base를 `main`으로 열어요. `.env.local`, `node_modules`, `dist`는 올리지 않아요.

## 내 마을: 키움 거리

홈과 "내 마을 스트레스 테스트"의 마을은 승인한 키움 거리 시안이에요. 시작·입장 화면의 예시 마을과 학습 마을은 이전 마을(`village.js`) 그대로예요.

| 파일 | 역할 |
|---|---|
| `src/fortfolio/street/layout.js` | 필지·앵커·카메라·단계 계산. DOM이 필요 없어요 |
| `src/fortfolio/street/draw.js` | 시안의 캔버스 그리기와 탭 판정 |
| `src/fortfolio/street/index.js` | 앱과 잇는 어댑터. 마크업과 캔버스 |
| `docs/building-damage/` | 아틀라스와 파손 4상태 그림. 앱이 이 파일을 직접 빌드해요. 옮기거나 지우지 마세요 |
| `docs/kiwoom-street/approved-preview.html` | 승인 시안 단독 미리보기. 브라우저로 직접 열어요. 예시 데이터와 자체 저장소를 써서 앱 장부와 관계없고, 빌드에 들어가지 않아요 |

### 어댑터 계약

```js
const view = streetVillage({
  holdings: [{id, name, sector, value, change}], // sector는 data.js의 업종 키(etf 포함), value는 원
  cash,                  // 주문 가능 현금(원)
  anchors,               // 저장해 둔 [[id, 블록, 필지]]
  interactive,           // 건물·현금을 누를 수 있는지
  layout,                // 'home' | 'self'
})
view.anchors             // 다시 저장할 앵커
view.fits                // false면 view.unplaced가 있고 markup·mount가 없어요
view.markup              // 마을 영역에 넣을 HTML
view.mount(root, signal) // root는 .ff-street. 캔버스를 그리고 pick(event)를 돌려줘요
```

- **데이터:** 홈은 지금처럼 게임 장부(`localStorage`의 `ff1203`: `cash`, `hold`)를 써요. 앵커만 같은 곳의 `street`에 더 저장해요. `GET /portfolio/me`는 진지 모드의 목록에만 보여주고 홈 마을에는 연결하지 않았어요.
- **누르기:** 건물을 누르면 그 종목 화면이 열리고, 현금 광장을 누르면 현금 금액을 보여줘요. 건물 버튼은 `.ff-vt[data-k]`이고 키보드와 튜토리얼이 써요.
- **앵커:** 블록 9곳, 필지 12곳이고 한 블록은 한 업종만 받아요. 저장한 자리는 유지하고, 새 종목은 같은 업종에서 가까운 빈자리에 넣어요. 다 판 종목의 자리는 다음에 마을을 그릴 때 비워요. 서버에 저장하게 되면 `(포트폴리오, 종목)`과 `(포트폴리오, 블록, 필지)`가 각각 유일해야 해요.
- **자리가 모자랄 때:** 13종목 이상이거나, 10개 업종(ETF 포함)을 모두 가졌거나, 남은 필지가 다른 업종 블록에만 있으면 키움 거리 대신 이전 마을 전체를 보여주고 안내 문구를 띄워요. 종목을 빼거나 매수를 막지 않아요. 이전 마을은 한 업종에 6종목이 넘으면 "외 N종목"으로 묶어요.
- **건물 단계:** 시안대로 평가금액 50만 원 미만 1단계, 200만 원 미만 2단계, 그 이상 3단계예요. 임시 기준이에요.
- **파손:** 손실률(`-change`) 5% 이상 `minor`, 15% 이상 `moderate`, 25% 이상 `severe`예요. 프레임은 342×636, 지면 앵커 (171, 518)로 아틀라스와 겹쳐요. **ETF는 파손 그림이 없어** 정상 그림의 색을 낮춰 구분해요. 그림을 못 받은 경우도 같아요. 지금 파손을 보여주는 곳은 내 마을 스트레스 테스트뿐이고, 값은 `data.js`의 예시 영향률이에요.
- **백엔드 값을 연결할 때:** Model B의 `impact_pct`는 비율이라 `change = impact_pct * 100`으로 넘겨요. `/portfolio/me`는 `id = symbol`, `value = Number(current_value ?? market_value)`, `sector`는 `sector_code`를 앱 업종 키로 바꿔요. `sector_code`가 `null`인 종목은 거리에 못 올리니 대체 표시를 먼저 정하세요.
- **애니메이션:** 새로 만들지 않았어요. 프론트팀 담당이에요. 이미 있던 먹구름·흔들림·변화율 표시만 이어 써요.
- **밤 화면:** 키움 거리는 낮 그림만 있어요.

## 확인 방법

```bash
npm run build
npm run lint
npm run check:street   # 파손 108장·아틀라스 해시, 필지 배치와 앵커 계약
```

- **화면:** 390px와 320px 폭에서 빈 마을, 한 종목, 여러 업종(ETF 포함), 13종목을 확인해요.
- **백엔드(읽기 전용):** 서버를 띄운 뒤 `http://localhost:8000/docs`에서 필드를 대조하고, 확인용 계정으로 입장해 `/auth/me`, `/prices`, `/stocks`, `/charts/{symbol}`, `/portfolio/me`가 화면에 보이는지 확인해요. 백엔드 `CORS_ORIGINS`에 프런트 주소가 있어야 해요.
- **매매와 스트레스 테스트:** 매수·매도는 브라우저 안의 모의 체결이고, 스트레스 테스트는 예시 영향률이에요. `POST /attacks`, `POST /stress-tests/me`(Model B)는 아직 프런트에서 부르지 않아요.

---

# FortFolio 프론트 연동 가이드

프론트(지금 `ux/fortfolio/` 시제품)를 백엔드에 붙일 때 읽는 문서예요. 아래는 후속 API 연동 가이드예요. 응답 예시는 2026-12-04 로컬 서버에서 실제 키움 시세로 받은 값이에요.

## 1. 정한 방향

| 항목 | 결정 |
|---|---|
| 프레임워크 | React + TypeScript로 옮겨요. 지금 화면이 기준본이에요. 새로 디자인하지 않고 HTML 구조·CSS·아이콘·동작을 그대로 가져가요. |
| 옮기는 순서 | 홈 + 자산 시트 한 세트만 먼저 옮기고, 전후 캡처를 나란히 비교해요. 건물 탭과 시트 드래그가 그대로 되면 나머지로 넓혀요. |
| 마을 | 홈의 내 마을은 위의 키움 거리(2D 캔버스)예요. 이전 마을(`.glb` + Three.js)은 자리가 모자랄 때의 대체 화면으로 남아 있어요. |
| 계산 | 피해율·손익·마을 가치는 서버가 확정해요. 프론트는 받은 값으로 건물 상태와 애니메이션만 보여줘요. 프론트에서 다시 계산하지 마세요. |
| 첫 작업 | 지금 홈 디자인 그대로 `GET /portfolio/me` 하나 붙이기. |

**먼저 확인할 것:** 키움 앱 안의 웹뷰가 목표인지 팀에서 확정해 주세요.
- 웹뷰라면 Capacitor나 스토어 앱은 필요 없어요.
- 로그인은 키움 앱이 넘겨주는 사용자 정보를 쓰게 돼요.
- 저사양 폰 웹뷰에서 Three.js가 버티는지 봐야 해요. 건물은 9섹터 × 3크기 = 27개예요. `.glb`를 압축(Draco 등)하고, 2D로 대체되는 경로가 실제로 동작하는지 시험해 주세요.

## 2. 붙이는 방법

1. **요청은 `src/api.ts`를 거쳐요.** `fetch`와 응답 타입만 담아요. 새 API는 `api<T>(path, options)`로 추가하면 인증 헤더와 401 처리가 따라와요.
2. **`data.js`의 예시값을 API 응답으로 바꿔요.** 데이터를 공급하는 부분만 바꾸고 화면 코드는 건드리지 않아요.
3. **`localStorage`에는 입장 토큰과 화면 상태만 남겨요.** 보유 종목이나 돈 같은 게임 데이터는 서버에서 받아요.

```ts
import { api, type Portfolio } from './api'

const portfolio = await api<Portfolio>('/portfolio/me')
```

### 입장 API

회원가입 화면은 따로 없어요. 닉네임과 숫자 4자리 PIN을 받는 입장 화면(`src/EnterScreen.tsx`) 하나예요.

`POST /api/v1/auth/enter`, 요청: `{"nickname": "개미왕", "pin": "1234"}`

| 응답 | 뜻 | 화면 문구 |
|---|---|---|
| 200 `{"nickname", "token", "created"}` | 처음 쓰는 닉네임이면 등록(`created: true`), 있으면 로그인(`false`) | 등록이면 "OOO님, 환영해요" |
| 401 | 이미 있는 닉네임인데 PIN이 틀림 | 이미 쓰는 닉네임이거나 PIN이 틀렸어요 |
| 429 | PIN을 5번 틀려 15분 잠김 | 잠시 후 다시 시도해 주세요 |
| 422 | 형식 오류. 닉네임은 한글·영문·숫자·`_` 2–16자, PIN은 숫자 4자리 | 닉네임은 한글·영문·숫자·_ 2–16자, PIN은 숫자 4자리예요 |

`GET /api/v1/auth/me`(토큰 필요) → `{"nickname": "개미왕"}`. 앱을 열 때 저장된 토큰이 유효한지 확인해요.

- **토큰:** `localStorage`의 `token`에 저장하고, 요청마다 `Authorization: Bearer <token>`으로 보내요.
- **401:** 토큰을 지우고 입장 화면으로 보내요. 다른 기기에서 같은 닉네임으로 들어가면 예전 토큰은 401이 나요.
- **연결 실패:** 앱을 열 때 서버에 닿지 않으면 토큰은 남기고 "다시 시도"를 보여줘요.
- **로그아웃:** 홈 자산 시트 맨 아래와 내 포트폴리오 상단에 있어요. 토큰만 지우고, 브라우저에 저장한 게임 진행은 남아요.
- **플레이어 ID:** 닉네임이 곧 ID예요. 포트폴리오의 `owner_id`, 공격 상대 `defender_id`에 닉네임이 들어가요.
- **로컬 개발:** `.env.local`에 `VITE_DEBUG_USER_ID`를 넣으면 토큰 대신 `X-Debug-User-ID` 헤더를 붙이고 입장 화면을 건너뛰어요. 배포 빌드에는 넣지 마세요.

**알아둘 규칙**
- **숫자는 문자열로 와요** (`"209000"`). 돈 계산 정확도 때문이에요. 화면에 보여줄 때만 `Number()`로 바꿔요.
- **`seed`는 그대로 쓰지 마세요.** JS 숫자 범위를 넘어서 값이 틀어져요. 화면에 쓸 일도 없어요.
- **CORS:** 프론트를 여는 주소(예: `http://localhost:5173`)를 백엔드 `CORS_ORIGINS`에 넣어야 브라우저가 요청을 막지 않아요. 주소를 알려주면 백엔드에서 추가할게요.
- **전체 형식:** 백엔드를 로컬에서 띄우면 `http://localhost:8000/docs`에 모든 API와 필드가 나와요. 필드명은 이걸 기준으로 해요. 나중에 여기서 TS 타입을 자동으로 뽑을 수 있어요(`openapi-typescript`).

## 3. 포트폴리오 조회 (홈·자산 시트)

`GET /api/v1/portfolio/me`. 저장된 포트폴리오가 없으면 404예요. 저장은 `PUT /api/v1/portfolio/me`에 `{"holdings": [{"symbol", "name", "quantity", "price"}]}`를 보내요.

```json
{
  "owner_id": "local-check",
  "synced_at": "2026-12-04T00:53:36.526411Z",
  "total_value": "4100000.00000000",
  "current_total_value": "5779000.00000000",
  "holdings": [
    {
      "symbol": "005930",
      "name": "삼성전자",
      "quantity": "10.00000000",
      "price": "70000.00000000",
      "asset_group": null,
      "market_value": "700000.00000000",
      "weight": "0.1707317073170731707317073171",
      "sector_code": "50",
      "sector_name": "정보기술",
      "sector_slug": "information_technology",
      "group_code": "5030",
      "group_name": "반도체 및 디스플레이",
      "current_price": "209000",
      "current_value": "2090000.00000000",
      "price_as_of": "2026-12-04T00:53:36.891553Z"
    }
  ]
}
```

| 필드 | 뜻 | 화면에서 |
|---|---|---|
| `current_total_value` | 지금 시세로 계산한 마을 가치 | 홈의 총자산 |
| `current_price`, `current_value` | 실시간 현재가, 그 가격 × 수량 | 자산 시트 |
| `price`, `market_value`, `total_value` | 포트폴리오를 저장할 때의 가격과 금액 | 수익률 계산의 기준 |
| `weight` | 저장 시점 금액 기준 비중(0–1) | 건물 크기 3단계 |
| `sector_code`, `sector_slug` | KRICS 대분류(9개) | 건물 종류(`.glb` 선택) |
| `group_name` | KRICS 중분류(24개) | 건물 정보 팝업 |

- **값이 `null`일 때:** 키움 시세를 못 받으면 `current_price`가 `null`이에요. 이때 `current_total_value`는 저장 가격으로 대신 계산돼요. 종목 마스터에 없는 종목은 `sector_*`가 `null`이에요. 이런 종목은 기본 건물로 보여주세요.
- **두 가지 금액:** `weight`는 저장 시점 금액 기준이라, 실시간 금액(`current_value`)으로 계산한 비중과 다를 수 있어요.

**건물 종류: `sector_code` → 섹터**

| 코드 | slug | 섹터 | 중분류 |
|---|---|---|---|
| 10 | energy_chemicals | 에너지화학 | 에너지, 기초 화학, 유틸리티 |
| 20 | materials | 소재 | 소재 |
| 30 | industrials | 산업재 | 자본재, 배터리 및 전기 장비, 기업 서비스, 무역 및 물류 서비스, 복합 기업 |
| 40 | mobility | 모빌리티 | 자동차 및 부품, 모빌리티 서비스 |
| 50 | information_technology | 정보기술 | IT 소프트웨어, IT 하드웨어, 반도체 및 디스플레이, IT 서비스 |
| 60 | financials_real_estate | 금융 및 부동산 | 금융, 부동산 |
| 70 | consumer | 소비재 | 필수소비재, 자유소비재 |
| 80 | healthcare | 헬스케어 | 헬스케어 제품 및 서비스, 제약 및 바이오 |
| 90 | media_content | 미디어·콘텐츠 | 통신 서비스, 미디어, 콘텐츠 |

건물 파일 이름을 slug와 맞추면 편해요(예: `information_technology_large.glb`).

## 4. 모델 B 결과 (공격 연출·분석 화면)

모델 B 결과를 주는 API는 두 개예요. 화면마다 쓰는 쪽이 달라요.

| 화면 | API | 주는 값 |
|---|---|---|
| 공격 애니메이션, 승패 | `POST /api/v1/attacks` | 한 번 실행해서 확정된 결과(저장됨) |
| 내 포트폴리오 위험 분석 | `POST /api/v1/stress-tests/me` | 수천 번 돌린 분포: 나쁠 때(`p05`) / 보통(`median`) / 좋을 때(`p95`) |

카드 목록은 `GET /api/v1/cards`예요. 카드 코드는 `tightening_shock`(긴축 쇼크), `financial_crisis`(금융위기), `pandemic`(팬데믹), `war_outbreak`(전쟁 발발), `supply_oil_shock`(공급발 유가 쇼크), `won_crash`(원화 급락)예요.

### 4-1. 공격: `POST /api/v1/attacks`

요청: `{"defender_id": "상대 닉네임", "card_code": "tightening_shock"}`

```json
{
  "id": "32c3f70b-6ddd-4b13-849a-5eb1b44c02d4",
  "attacker_id": "local-attacker",
  "defender_id": "local-check",
  "attacked_at": "2026-12-04T00:53:42.958731Z",
  "portfolio_synced_at": "2026-12-04T00:53:36.526411Z",
  "base_value": "4100000.00000000",
  "weighted_return_pct": "-0.41017876",
  "equal_weight_return_pct": "-0.41515791",
  "card_results": [
    {
      "card_code": "tightening_shock",
      "card_name": "긴축 쇼크",
      "play_order": 1,
      "weighted_return_pct": "-0.41017876",
      "impact_details": [
        {
          "symbol": "005930",
          "name": "삼성전자",
          "weight": 0.17073171,
          "sector": "반도체",
          "model_source": "symbol",
          "impact_pct": -0.32024672,
          "factor_contributions": { "rate": -0.0484, "nasdaq": -0.176448, "usdkrw": -0.016409, "oil": 0.004446, "kr": -0.006041 },
          "top_factor": "nasdaq",
          "reason": "삼성전자: 나스닥 하락(나스닥 민감도 0.47) 영향이 가장 컸습니다.",
          "sector_effect": null
        }
      ]
    }
  ]
}
```

- **마을 전체 피해율:** `weighted_return_pct` (-0.41 = 41% 하락)
- **건물별 피해율:** `impact_details[].impact_pct`. 건물이 부서지는 정도에 써요.
- **원 단위 손익:** `base_value × weighted_return_pct`. 건물별 손익은 `보유금액 × impact_pct`예요.
- **"더보기" 해설:** `reason`, 그리고 가장 큰 원인인 `top_factor`
- **`model_source`가 `"unmodeled"`인 종목:** 아직 모델에 없는 종목이라 피해가 0이에요. 지금 모델에 있는 종목은 11개뿐이에요: 삼성전자, SK하이닉스, NAVER, 카카오, 삼성SDI, 현대차, 기아, S-Oil, 대한항공, 아모레퍼시픽, POSCO홀딩스.
- 지난 공격은 `GET /api/v1/attacks/{id}`로 다시 열어요. 방어자에게만 `holdings`가 채워져 와요.

### 4-2. 위험 분석: `POST /api/v1/stress-tests/me`

요청: `{"card_code": "tightening_shock"}`. 내 저장된 포트폴리오로 돌리고, 결과는 저장하지 않아요.

```json
{
  "card_code": "tightening_shock",
  "card_name": "긴축 쇼크",
  "analysis_version": "draft-2026-12-03",
  "simulations": 1000,
  "weighted_return": { "p05": -0.45697, "median": -0.264254, "p95": -0.00452, "mean": -0.252642 },
  "equal_weight_return": { "p05": -0.405419, "median": -0.2559, "p95": -0.080716, "mean": -0.253659 },
  "holdings": [
    {
      "symbol": "005930",
      "name": "삼성전자",
      "weight": 0.17073171,
      "sector": "반도체",
      "model_source": "symbol",
      "impact": { "p05": -0.414682, "median": -0.215328, "p95": 0.035226, "mean": -0.20588 },
      "factor_contributions": { "rate": -0.0484, "nasdaq": -0.176448, "usdkrw": -0.016409, "oil": 0.004446, "kr": -0.006041 },
      "top_factor": "nasdaq",
      "reason": "삼성전자: 나스닥 하락(나스닥 민감도 0.47) 영향이 가장 컸습니다.",
      "sector_effect": null
    }
  ]
}
```

여기 `sector`("반도체")는 모델 B가 쓰는 분류라, KRICS `sector_name`과 달라요. 건물 종류는 포트폴리오 응답의 `sector_code`로 정해요.

## 5. 실시간 시세만 따로: `GET /api/v1/prices`

`GET /api/v1/prices?symbols=005930,000660` (한 번에 최대 50개). 매수 화면처럼 포트폴리오 밖 종목의 가격이 필요할 때 써요. 키움 키가 없는 서버에서는 503이에요.

```json
{
  "quotes": [
    { "symbol": "005930", "price": "209250", "change": "8250", "change_rate": "4.10", "as_of": "2026-12-04T00:44:26.866508Z", "source": "rest" }
  ],
  "missing": [],
  "realtime": false
}
```

## 6. 아직 백엔드에 없는 것

이 기능들이 필요한 화면은 지금은 예시 데이터로 두세요.
- 플레이어 현금, 매수·매도 주문
- 섹터별 시가총액 상위 10개, 종목 검색
- 튜토리얼(굳건주식), 퀘스트와 진행 상황
- 키움 계정 로그인 연동
