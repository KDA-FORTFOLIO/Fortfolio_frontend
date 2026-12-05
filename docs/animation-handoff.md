# 학습 카드와 키움 거리 애니메이션 인계

## 브라우저에서 재현하기

개발용 입장 우회를 켜면 서버 없이 앱에서 확인할 수 있어요. 아래 명령은 5198 포트의 로컬 주소에만 서버를 열어요.

```sh
npm ci
VITE_DEBUG_USER_ID=learning-preview npm run dev -- --host 127.0.0.1 --port 5198 --strictPort
```

[로컬 학습 미리보기](http://127.0.0.1:5198/?time=day)를 새 브라우저 프로필에서 여세요. 데스크톱 확인용 메뉴에서 **학습 → 반도체 골짜기 → 시작**을 누르면 바로 재현할 수 있어요. 모바일에서는 **시작하기**로 튜토리얼을 마친 뒤 홈의 **학습**에서 열 수 있어요. 다음 마을은 화살표, 마을 칸, 또는 좌우로 밀어서 미리 볼 수 있어요.

| 반도체 골짜기 카드 | 삼성전자 · SK하이닉스 | KB금융 | 마을 가치 변화 |
| --- | --- | --- | --- |
| 금융위기 (`crisis`) | −18%, 중간 | −30%, 심각 | −19.8% |
| 반도체 경기 둔화 (`chip`) | −28%, 심각 | −2%, 정상 | −24.1% |
| 감염병 충격 (`virus`) | −6%, 경미 | −8%, 경미 | −6.3% |
| 약값 인하 (`drug`) | 0%, 정상 | 0%, 정상 | 0% |

카드를 고르고 **사용**을 누르면 기존 자리에서 프레임이 바뀌어요. **다른 카드**를 누르면 같은 자리에서 정상으로 돌아가요. 같은 카드를 다시 고르면 같은 수치와 그림을 볼 수 있어요. **끝내기**는 이번 판의 최고 성적을 보여줘요. 상단 **뒤로**를 누르면 현재 판을 나가거나 계속할 수 있어요. 완료 시 보상은 기존 학습 규칙을 따르는 브라우저 모의 현금이에요.

튜토리얼도 확인하려면 새 프로필에서 **시작하기**를 누르세요. **굳건주식 매수 → 학습 → 연습 마을 → 반도체 경기 둔화**가 실습이에요. 삼성전자는 −28% 심각, KB금융은 −2% 정상으로 표시돼요. 카드 사용 뒤 실습을 새로 열면 결과부터 이어져요. 일반 학습의 진행 중 한 판은 메모리에만 두고, 확정한 기록은 기존 저장소에 남겨요.

## 카드 결과 계약

[learning.js](../src/fortfolio/learning.js)의 `learningResult(attemptId, stage, cardId, holdings)`가 반환하는 읽기 전용 값이에요. 상대 구성은 [data.js](../src/fortfolio/data.js)의 `STAGES`와 `PRACTICE`에서 읽어요. 영향률은 같은 파일의 교육용 `impact`와 `total`을 그대로 사용해요. 1,000만 원에 비중을 곱한 기준 평가액은 상대 건물 크기 계산에만 써요.

```ts
type DamageStage = 'normal' | 'minor' | 'moderate' | 'severe'

type LearningResult = Readonly<{
  source: 'education'
  attemptId: string
  targetId: string
  cardId: string
  villageReturnPercent: number
  buildings: readonly Readonly<{
    id: string
    returnPercent: number
    fromStage: 'normal'
    toStage: DamageStage
  }>[]
}>
```

- `attemptId`는 브라우저의 이번 실행에서 한 번의 카드 사용을 식별해요. 같은 카드를 다시 사용하면 새 ID가 생겨요. 이 ID를 서버나 브라우저 저장소에 보관할 필요는 없어요.
- `targetId`는 학습 단계 ID예요. 연습은 `p`, 반도체 골짜기는 `1`이에요. `id`는 상대 보유 건물의 키예요. 화면 요소 `.ff-vt[data-k]`와 결과의 `buildings[].id`를 그대로 연결하세요. 반도체 골짜기의 삼성전자는 `learning:1:삼성전자`예요. 홈의 키는 기존 장부 종목 키를 써요.
- 수치는 모두 퍼센트 단위예요. `-18`은 18% 하락이에요. 파손은 종목 손실 크기 5%·15%·25%부터 각각 경미·중간·심각으로 넘어가요. 임계값 미만의 손실, 0%, 상승은 정상 프레임이에요. 마을 수치는 비중을 반영한 전체 변화율이고, 마을 수치로 건물 파손을 고르지 않아요.

## 트리거와 이미지 교체 시점

[app.js](../src/fortfolio/app.js)의 `playCard`와 `revealCard`가 한 번의 사용을 처리해요. `.ses[data-phase]`는 `pick → processing → show → end`로 바뀌어요. `again`은 `show` 또는 `end`에서 `pick`으로 되돌아가요. 카드 선택, 처리, 결과는 같은 캔버스와 건물 DOM을 공유해요.

| 이벤트 | 발행 시점 |
| --- | --- |
| `fortfolio:card-use` | 정상 캔버스가 준비되고 카드 결과를 한 번 확정한 뒤. 이때 DOM과 `detail.scene`은 정상 상태예요. |
| `fortfolio:card-result` | 필요한 이미지 디코딩, 프레임 교체, 결과 화면 갱신이 끝난 뒤. `detail.scene`은 실제로 선택한 이미지와 적용한 단계를 담아요. |

두 이벤트는 전투의 `.ff-street`에서 발생하고 상위 요소로 전파돼요. 두 시점 모두 `event.detail = { result, scene }`을 받아요. 원본 프레임을 캡처한다면 `card-use`에서 읽으세요. 애니메이션 종료에 맞춰 파손 그림을 교체하려면 `prepareDamage`가 준비한 커밋 함수를 호출하는 `revealCard`에 연결하세요. 현재 구현은 그림이 준비되면 바로 교체해요.

```js
const controller = new AbortController()
document.addEventListener('fortfolio:card-use', ({ detail: { result, scene } }) => {
  // 여기에서 정상 그림을 캡처하고 result.attemptId로 한 번만 시작해요.
  console.table(scene.buildings.map(({ id, anchorCss, depth }) => ({ id, anchorCss, depth })))
}, { signal: controller.signal })
document.addEventListener('fortfolio:card-result', ({ detail: { result, scene } }) => {
  console.table(scene.buildings.map(({ id, stage, kind }) => ({ id, stage, kind })))
}, { signal: controller.signal })
```

- 로딩 중 추가 사용 입력은 무시돼요. 나가기 확인 창이 열리면 교체가 보류되고, **계속하기**는 같은 결과를 한 번만 이어서 반영해요.
- **다른 카드**는 정상 프레임과 표시를 복구해요. 이전 피해는 누적되지 않아요. 이전 카드의 점수는 한 판의 최고 점수를 정할 때만 사용해요.
- 나가면 이전 렌더러는 중단되고 늦게 도착한 결과는 새 장면에 적용되지 않아요. 실습 결과를 새로고침으로 복원할 땐 화면만 복원하며 카드 이벤트를 다시 보내지 않아요.

## 캔버스 좌표와 검수 그림

[street/index.js](../src/fortfolio/street/index.js)의 장면 스냅샷은 카메라와 건물별 `site`, `level`, `depth`, `stage`, `kind`, `url`, `sourceRect`, `groundAnchor`, `anchorCss`, `scale`을 돌려줘요. `depth`는 거리 렌더러의 앞뒤 정렬에 쓰는 값이에요. 한 장면의 필지, 카메라 맞춤, 크기와 앞뒤 순서는 화면 크기가 같으면 카드로 바뀌지 않아요.

- 프레임은 342×636 RGBA예요. 원본 실수 지면 좌표는 (171, 517.5)이고 거리 렌더러는 (171, 518)을 네 상태에 공통 적용해요. `anchorCss`는 `.ff-st-frame` 왼쪽 위 기준 CSS 픽셀 좌표예요. 같은 부모에서 풀 프레임의 왼쪽 위는 `anchorCss - groundAnchor * scale`이고 크기는 `342 * scale` × `636 * scale`이에요.
- `atlas`는 [정상 아틀라스](building-damage/village-buildings.png)의 `sourceRect`를 써요. `damage-png`는 `docs/building-damage/frames/<업종>-<크기>/{minor,moderate,severe}.png`의 원본 프레임이에요. [목록과 해시](building-damage/manifest.json)에서 확인할 수 있어요. 운영 빌드는 해시가 붙으므로 이미지 주소는 스냅샷의 `url`을 써요.
- `atlas-tint`는 승인된 파손 프레임이 없는 ETF나 로딩에 실패한 파손 파일에 사용해요. 정상 그림의 채도를 낮춰 상태를 표현하고 실제 교육용 수치는 그대로 보여줘요. 정상 아틀라스나 거리 공통 그림이 로드되지 않으면 거리 안에 안내가 표시돼요. 거리는 검수된 낮 그림을 사용해요.

## 검증 명령과 연동 범위

```sh
npm run lint
npm run build
npm run check:street
npm run check:learning
```

브라우저 회귀는 Playwright가 설치된 경로를 `NODE_PATH`에 지정해 실행할 수 있어요. 이때 API 입장과 조회를 스크립트가 대체하므로 **디버그 사용자 환경 변수 없이** 개발 서버를 실행하세요.

```sh
npm install --prefix /tmp/fortfolio-smoke --no-save --no-package-lock playwright
/tmp/fortfolio-smoke/node_modules/.bin/playwright install chromium
npm run dev -- --host 127.0.0.1 --port 5198 --strictPort
# 다른 터미널에서 실행
NODE_PATH=/tmp/fortfolio-smoke/node_modules node scripts/smoke-learning.mjs
```

스모크 스크립트는 320px와 390px Chromium에서 카드와 파손 전환, 대기 중 뒤로/계속/나가기, 재사용, 내 마을과 스트레스 테스트, 입장·시세·검색·종목·계좌 경로와 로컬 매수·매도를 확인해요. 인증과 조회에는 고정 응답을 사용해요. 학습에 새 공격·재화 API 호출은 없어요. 현행 Model B 응답을 연결할 때는 서버가 확정한 값을 명시적으로 변환해서 새 어댑터를 붙이세요. 현재 인계는 애니메이션을 얹을 수 있는 화면과 상태까지예요.
