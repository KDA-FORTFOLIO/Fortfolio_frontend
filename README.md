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

- 게임은 [기본 주소](http://127.0.0.1:5173/)에서 열어요. 모의 상점과 전투는 [샘플 모드](http://127.0.0.1:5173/?demo=1)에서 열어요.
- 데스크톱 미리보기에는 화면 이동 메뉴가 있어요. `?webview=1`로 메뉴와 가상 상태 바를 숨기고, `?time=day` 또는 `?time=night`로 마을 조명을 고정할 수 있어요.
- 앱을 열면 닉네임과 PIN으로 입장해요. 서버 없이 체험하려면 `?demo=1`을 사용하세요. 모의 장부는 별도 키로 브라우저에 저장해요.
- API 주소는 `.env.example`을 `.env.local`로 복사해 지정하세요. 백엔드의 `CORS_ORIGINS`에 프런트 주소가 있어야 해요. 내 마을 스트레스 테스트는 자산 시트에서 열어요.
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

## 키움 거리와 서버 연결

- 앱에서는 내 마을과 스트레스 테스트에 굳건의 키움 거리 구역·분수·조명·차량을 사용해요. 입장·학습·전투의 마을은 정상 아틀라스와 승인 파손 그림을 공유해요. 교육용 카드의 파손 시점과 지면 좌표 계약은 [애니메이션 인계 문서](docs/animation-handoff.md)를 참고하세요.
- 로그인 게임에서 종목·시세·보유·현금·티어·튜토리얼·체결·공격 결과는 서버 응답으로 표시해요. 상점의 금액은 제출 전 예상치이고 체결 후에는 서버가 계산한 수수료와 세금을 표시해요.
- 공격 알림(웹 푸시)은 홈 메뉴의 "공격 알림 켜기"로 켜요. 코드는 `src/push.ts`와 `public/sw.js`예요. 받은 공격은 홈의 종에 새 공격 수로 뜨고, 종을 열면 지워져요(알림을 켜지 않아도 게임을 열거나 돌아올 때 맞춰요). 아이폰은 홈 화면에 추가한 앱에서만 받고, 서버에 `VAPID_PRIVATE_KEY`가 있어야 해요.
- 서버 전투는 한 장을 보내요. 두 장 비교는 `?demo=1`의 화면 시안이에요. 학습 별과 스트레스 테스트는 교육용이고 서버 잔고에 반영하지 않아요. 백엔드 `main`에는 내 마을 스트레스 테스트 전용 엔드포인트가 없어요.
- 앱을 연결하려면 `VITE_API_URL`에 백엔드의 `/api/v1`까지 지정하고, 백엔드 `CORS_ORIGINS`에 실제 앱 주소를 넣으세요. 배포 환경과 요청 형식은 [팀 백엔드 연동 가이드](https://github.com/KDA-FORTFOLIO/Fortfolio_backend/blob/main/docs/FRONTEND_GUIDE.md)를 참고하세요.

## 확인 방법

```bash
npm run lint
npm run build
npm run check:street
npm run check:learning
```

- 로컬 디자인 검수는 `/prototypes/gudgun/fortfolio/review.html?webview=0&time=day`에서 열어요. 이 경로의 거래는 브라우저 시뮬레이션이에요.
- 서버 주문·공격 테스트는 공유 데이터와 격리된 테스트 계정·DB에서만 실행해요.
