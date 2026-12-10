import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { STAGES } from '../src/fortfolio/data.js';

const { chromium } = createRequire(import.meta.url)('playwright');
const base = process.env.FORTFOLIO_SMOKE_URL || 'http://127.0.0.1:5198';
const screenshots = process.env.FORTFOLIO_SMOKE_SCREENSHOTS;
const key = 'ff-game-prototype';
const phone = (width, height) => ({viewport: {width, height}, isMobile: true, hasTouch: true, reducedMotion: 'reduce'});
const errors = [];
const browser = await chromium.launch();

async function testPage(context, seed) {
  const page = await context.newPage();
  page.setDefaultTimeout(4500);
  page.on('pageerror', error => errors.push(error.message));
  await context.addInitScript(({key, seed}) => {
    if (seed && !localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(seed));
    window.cardEvents = [];
    for (const type of ['use', 'result']) {
      document.addEventListener('fortfolio:card-' + type, event => {
        window.cardEvents.push({type, ...event.detail});
      });
    }
  }, {key, seed});
  await page.route('**/api/v1/**', route => {
    errors.push('Demo requested the server: ' + route.request().method());
    return route.abort();
  });
  return {page};
}

const tap = (page, action) => page.locator(`#app :is(button,[role=button])[data-a="${action}"]`).tap();
const sceneReady = (page, type) => page.locator(`.ff-street--${type}[data-ready]`).waitFor();
const building = (page, code) => page.locator(`.ff-street [data-k="${code}"].ff-vt`);
const battle = page => page.locator('.ses .ff-street');
const ledger = page => page.evaluate(key => JSON.parse(localStorage.getItem(key)), key);
const canvas = async page => createHash('sha256').update(await battle(page).locator('.district-frame > canvas').first().evaluate(c => c.toDataURL())).digest('hex');
const houseAsset = /\/house-yard-kiwoom(?:-[^/]+)?\.png$/;
const mascotBuildAsset = /(?:^|\/)pose-build(?:-[^/]+)?\.png$/;
const hasHouseImage = async locator => assert.match(await locator.evaluate(async img => {
  await img.decode();
  return img.currentSrc;
}), houseAsset);
const events = page => page.evaluate(() => window.cardEvents);
const assetOf = b => new URL(b.url, base).pathname;
const placement = ({id, level, site, depth, groundAnchor, anchorCss, scale}) => ({id, level, site, depth, groundAnchor, anchorCss, scale});

async function enter(page) {
  await page.goto(base + '/?demo=1');
}

// 올라온 카드를 손가락으로 위로 밀어 써요.
async function swipeCard(page) {
  const card = page.locator('.battle-preview-focus .flipper');
  await card.evaluate(node => Promise.all(node.closest('.stage').getAnimations().map(animation => animation.finished)));
  const {x, y, width, height} = await card.boundingBox();
  const at = {x: x + width / 2, y: y + height / 2};
  const cdp = await page.context().newCDPSession(page);
  const touch = (type, ...points) => cdp.send('Input.dispatchTouchEvent', {type, touchPoints: points});
  await touch('touchStart', at);
  for (let step = 1; step <= 6; step++) await touch('touchMove', {x: at.x, y: at.y - 15 * step});
  await touch('touchEnd');
  await cdp.detach();
}
async function playCard(page, id) {
  await tap(page, 'pick:' + id);
  await swipeCard(page);
}
async function assertResult(page, states, frameKinds, normalImage) {
  await page.locator('.ses:is([data-phase="show"],[data-phase="end"],[data-phase="wrong"])').waitFor();
  const [start, end] = (await events(page)).slice(-2);
  assert.equal(start.type, 'use');
  assert.equal(end.type, 'result');
  assert.deepEqual(start.result, end.result);
  assert.equal(start.result.source, 'education');
  assert.deepEqual(start.scene.camera, end.scene.camera);
  assert.ok(start.scene.buildings.every(b => b.stage === 'normal' && b.kind === 'atlas'));
  assert.deepEqual(end.scene.buildings.map(placement), start.scene.buildings.map(placement));
  assert.deepEqual(end.scene.buildings.map(b => b.stage), states);
  assert.deepEqual(end.scene.buildings.map(b => b.kind), frameKinds);
  assert.deepEqual(await battle(page).locator('.ff-vt').evaluateAll(nodes => nodes.map(n => n.dataset.damage)), states);
  if (normalImage) assert.notEqual(await canvas(page), normalImage);
  return end;
}

async function checkHomeCamera(context, page) {
  const home = page.locator('.ff-street--home');
  const frame = home.locator('.district-frame');
  const scale = () => frame.evaluate(node => new DOMMatrixReadOnly(getComputedStyle(node).transform).a);
  const {x, y, width, height} = await building(page, 'ss').boundingBox();
  const center = {x: x + width / 2, y: y + height / 2};
  const cdp = await context.newCDPSession(page);
  const touch = (type, ...points) => cdp.send('Input.dispatchTouchEvent', {type, touchPoints: points});
  const pair = spread => [-spread, spread].map((dx, id) => ({x: center.x + dx, y: center.y, id}));

  // 두 손가락을 오므리면 마을이 작아지고, 건물은 눌리지 않아요.
  await touch('touchStart', ...pair(60));
  await touch('touchMove', ...pair(30));
  await touch('touchEnd');
  assert.ok(await scale() < .9);
  assert.equal(await home.locator('[aria-pressed="true"]').count(), 0);

  const small = await building(page, 'ss').boundingBox();
  await page.touchscreen.tap(small.x + small.width / 2, small.y + small.height / 2);
  assert.deepEqual(await home.locator('[aria-pressed="true"]').evaluateAll(nodes => nodes.map(n => n.dataset.k)), ['ss']);
  await home.getByRole('region', {name: '정보기술 종목'}).waitFor();
  await cdp.detach();
}

try {
  const inApp = await browser.newContext(phone(320, 568));
  const inAppPage = await inApp.newPage();
  inAppPage.setDefaultTimeout(4500);
  const gameExit = inAppPage.getByRole('button', {name: '게임 종료', exact: true});
  const ended = inAppPage.getByRole('heading', {name: '게임을 종료했어요'});
  async function endGame() {
    await inAppPage.getByRole('button', {name: '메뉴', exact: true}).tap();
    await gameExit.tap();
    await inAppPage.getByRole('dialog').getByRole('button', {name: '종료', exact: true}).tap();
    await ended.waitFor();
    assert.equal(await gameExit.count(), 0);
    assert.equal(await inAppPage.locator('.ff-street, .enter, .coach').count(), 0);
  }
  const reopen = () => inAppPage.getByRole('link', {name: '게임 다시 열기'}).tap();

  await inAppPage.goto(base + '/?webview=1');
  await inAppPage.getByRole('textbox', {name: '닉네임'}).waitFor();
  assert.equal(await inAppPage.locator('.ff-host').count(), 0);
  assert.equal(await gameExit.count(), 0);

  await inAppPage.goto(base + '/?demo=1&webview=1');
  await inAppPage.getByRole('button', {name: '시작하기', exact: true}).waitFor();
  assert.equal(await inAppPage.locator('.ff-host, .ff-launch .ff-vtag').count(), 0);
  await tap(inAppPage, 'begin');
  await inAppPage.locator('.coach').waitFor();
  // 튜토리얼에서는 종료 대신 건너뛰기만 보여요.
  assert.equal(await gameExit.count(), 0);
  await inAppPage.getByRole('button', {name: '건너뛰기', exact: true}).waitFor();

  await inAppPage.locator('[data-j="home"]').evaluate(button => button.click());
  await sceneReady(inAppPage, 'home');
  assert.equal(await inAppPage.locator('.ff-host').count(), 0);
  const homeLedger = await ledger(inAppPage);
  await endGame();
  assert.deepEqual(await ledger(inAppPage), homeLedger);
  await reopen();
  await sceneReady(inAppPage, 'home');

  await inApp.close();
  console.log('Chromium 320px: 시작 화면 문구 정리, 로그인·튜토리얼에는 종료 없음, 내 마을의 종료 확인 팝업과 다시 열기 확인');

  for (const [width, height] of [[320, 720], [390, 844]]) {
    const context = await browser.newContext(phone(width, height));
    const {page} = await testPage(context, {
      v: 3, began: true, cash: 500_000, hold: {ss: {q: 3, a: 90_000}}, px: {ss: 95_000, gk: 10_000},
    });
    await enter(page);
    await sceneReady(page, 'home');
    assert.equal(await page.locator('.ff-st-cash, .ff-st-plaza').count(), 0);
    assert.match(await page.locator('.mixl').innerText(), /500,000/);
    const homeSite = await building(page, 'ss').getAttribute('data-site');
    assert.equal(await page.locator('.ff-street--home [data-zoom]').count(), 0);
    await building(page, 'ss').press('Enter');
    assert.equal(await building(page, 'ss').getAttribute('aria-pressed'), 'true');
    const pill = page.locator('.ff-street--home .vsel');
    assert.equal(await pill.innerText(), '삼성전자');
    assert.match(await page.getByRole('region', {name: '정보기술 종목'}).innerText(), /삼성전자[\s\S]*100%/);
    await page.locator('.ff-street--home').tap({position:{x:4,y:4}});
    assert.equal(await pill.count(), 0);
    await building(page, 'ss').press('Enter');
    await tap(page, 'held:ss');
    await page.locator('.ff-sheet--open [data-code="ss"]').waitFor();
    await page.getByRole('button', {name: '내 자산'}).tap();
    await sceneReady(page, 'home');

    await checkHomeCamera(context, page);

    await tap(page, 'go:map');
    const map = page.locator('.ff-adventure-map');
    await map.waitFor();
    assert.equal(await map.locator(':scope > button[data-a="go:home"]').count(), 1);
    assert.equal(await map.locator(':scope > .ff-hud, .ff-map-km').count(), 0);
    await tap(page, 'node:2');
    assert.ok(await page.locator('[data-a="play:2"]').isDisabled());
    assert.equal(await map.locator('[data-open=true] .ff-map-km').count(), 1);
    await tap(page, 'node:2');
    assert.equal(await map.locator('.ff-map-km').count(), 0);
    await tap(page, 'node:1');
    if (screenshots) await page.screenshot({path: `${screenshots}/learn-${width}.png`});
    await tap(page, 'play:1');
    await sceneReady(page, 'battle');
    const adventureHud = page.locator('.ff-raid-hud[data-mode="adventure"]');
    const adventureRetreat = adventureHud.getByRole('button', {name:'후퇴하기', exact:true});
    assert.equal(await adventureRetreat.count(), 1);
    assert.equal((await adventureRetreat.boundingBox()).x, (await adventureHud.boundingBox()).x);
    await battle(page).evaluate(root => { window.initialStreet = root; });
    const normal = await canvas(page);
    if (screenshots) await page.screenshot({path: `${screenshots}/before-${width}.png`});

    // 1단계는 정보기술 마을 하나예요: 카드 4장 중 정답 1장만 크게 흔들고, 오답은 팝업으로 알려 줘요.
    const lesson = STAGES[0].lesson, [wrongA, wrongB] = lesson.wrong;
    assert.equal(await page.locator('.battle-hand-row .attack-card-button').count(), 4);
    assert.match(await page.locator('.learn-hint').innerText(), /가장 크게 영향을 줄 카드/);
    assert.equal(await page.locator('.learn-quiz, .learn-opt').count(), 0);

    // Pause while real frame images are still on the way. Closing the dialog resumes the same attempt.
    const delayed = Promise.withResolvers();
    await page.route('**/building-damage/frames/**/severe.png', async route => {
      await delayed.promise;
      await route.continue();
    });
    await playCard(page, lesson.right);
    await page.waitForFunction(() => window.cardEvents.length === 1);
    await tap(page, 'quit');
    assert.match(await page.getByRole('dialog').innerText(), /그만할까요/);
    assert.equal(await canvas(page), normal);
    delayed.resolve();
    await tap(page, 'close');
    const clear = await assertResult(page, Array(3).fill('severe'), Array(3).fill('damage-png'), normal);
    assert.equal(await battle(page).evaluate(root => root === window.initialStreet), true);
    const clearPop = page.getByRole('dialog', {name: '클리어'});
    await clearPop.waitFor();
    assert.match(await clearPop.innerText(), /클리어!/);
    assert.equal(await clearPop.getByText(lesson.head).count(), 1);
    assert.equal(await page.locator('.learn-pop [class*="star"], .ff-stars').count(), 0, 'clear popup shows no stars');
    if (screenshots) await page.screenshot({path: `${screenshots}/after-${width}.png`});

    // 다시 하기: 새 판이 같은 마을로 시작하고, 오답 카드는 팝업 뒤 쓴 카드로 남아요.
    await tap(page, 'restartStage');
    await sceneReady(page, 'battle');
    assert.equal(await canvas(page), normal);
    await playCard(page, wrongA);
    const miss = await assertResult(page, Array(3).fill('normal'), Array(3).fill('atlas'));
    assert.notEqual(miss.result.attemptId, clear.result.attemptId);
    const wrongPop = page.getByRole('dialog', {name: '오답'});
    await wrongPop.waitFor();
    assert.match(await wrongPop.innerText(), /오답입니다/);
    assert.match(await wrongPop.innerText(), /거의 영향이 없어요/);
    assert.equal(await page.locator('[data-a="claim"]').count(), 0);
    await tap(page, 'lessonRetry');
    assert.equal(await canvas(page), normal);
    assert.equal(await page.locator('.battle-hand-row .attack-card-button:disabled').count(), 1);
    await playCard(page, wrongB);
    await assertResult(page, Array(3).fill('normal'), Array(3).fill('atlas'));
    await page.getByRole('dialog', {name: '오답'}).waitFor();
    await tap(page, 'lessonRetry');
    assert.equal(await page.locator('.battle-hand-row .attack-card-button:disabled').count(), 2);
    await playCard(page, lesson.right);
    await assertResult(page, Array(3).fill('severe'), Array(3).fill('damage-png'), normal);
    await page.getByRole('dialog', {name: '클리어'}).waitFor();
    assert.equal((await events(page)).length, 8);
    assert.equal((await ledger(page)).cash, 500_000, 'no reward before claiming');
    await tap(page, 'claim');
    await map.waitFor();
    assert.equal((await ledger(page)).cash, 600_000, 'first clear pays the reward once');
    assert.equal((await ledger(page)).done[1], 2, 'clear counts as two stars');

    await tap(page, 'go:home');
    await sceneReady(page, 'home');
    await tap(page, 'go:alerts');
    await tap(page, 'alertd:0');
    const receivedDetail = page.getByRole('dialog', {name: '받은 공격 상세'});
    assert.match(await receivedDetail.innerText(), /종목별 평가금액 변화/);
    assert.ok(await receivedDetail.getByRole('meter').count());
    await page.getByRole('button', {name: '스트레스 테스트', exact: true}).tap();
    await sceneReady(page, 'self');
    assert.equal(await building(page, 'ss').getAttribute('data-site'), homeSite);
    // 스트레스 테스트도 승인된 카드 그림만 쓰고, 옛 '사용' 단추는 없어요.
    // 알림에서 오면 맞았던 카드가 미리 올라와 있어 손패에는 빈자리가 하나 있어요.
    assert.equal(await page.locator('.tst .battle-hand-row .battle-card-slot').count(), 6);
    assert.equal(await page.locator('.tst .battle-hand-row .attack-card-button, .tst .battle-preview-focus').count(), 6);
    assert.equal(await page.locator('.tst .battle-card-symbol, .tst .battle-use').count(), 0);
    if (await page.locator('.tst [data-lifted-card="chip"]').count()) await swipeCard(page);
    else await playCard(page, 'chip');
    await sceneReady(page, 'self');
    await page.locator('.ff-street--self [data-k=ss][data-damage=severe]').waitFor();
    await page.getByRole('button', {name: '마을로', exact: true}).tap();
    await sceneReady(page, 'home');
    assert.equal(await building(page, 'ss').getAttribute('data-damage'), 'normal');

    await tap(page, 'go:trade');
    await page.locator('.ff-market-modal .shelf').waitFor();
    // 업종을 고르기 전에도 위쪽 검색창으로 전체 종목을 찾을 수 있어요.
    assert.equal(await page.locator('.ff-market-modal input[aria-label="종목 검색"]').count(), 1);
    await tap(page, 'kind:it');
    await tap(page, 'quick:buy:ss');
    await page.getByRole('dialog', {name: '삼성전자', exact: true}).waitFor();
    await tap(page, 'fill');
    await page.getByRole('heading', {name: '증축 완료'}).waitFor();
    await tap(page, 'finishOrder');
    await sceneReady(page, 'home');
    await tap(page, 'go:acct');
    await tap(page, 'quick:sell:ss');
    await tap(page, 'fill');
    await page.getByRole('heading', {name: '매도 완료'}).waitFor();
    assert.equal((await ledger(page)).cash, 600_000);
    await context.close();
    console.log(`Chromium ${width}×${height}: 업종 하나 마을의 정답·오답 카드, 대기 중 취소·재시도, 내 마을, 교육용 매매 및 서버 요청 격리 확인`);
  }

  const raids = await browser.newContext(phone(320, 568));
  // 같은 수의 건물을 가진 두 마을 사이를 이동해야 재사용 오류를 잡을 수 있어요.
  await raids.addInitScript(() => { Math.random = () => .382; });
  const {page: raidPage} = await testPage(raids, {v:4, began:true, cash:4900000});
  await enter(raidPage);
  await tap(raidPage, 'go:battle');
  await sceneReady(raidPage, 'battle');
  const raidView = battle(raidPage);
  const target = raidPage.locator('.ff-hud-name');
  const firstTarget = await target.textContent();
  const buildingCount = await raidView.locator('.ff-vt').count();
  await raidView.evaluate(root => { window.initialRaid = root; });
  await raidPage.locator('.raid-wipe').waitFor({state:'detached'});
  const portfolio = raidPage.getByRole('button', {name: '포트폴리오 상세 보기'});
  const mix = raidPage.locator('.ff-raid-hud');
  assert.equal(await mix.getByRole('button').count(), 1);
  assert.deepEqual(await raidPage.locator('.raid-actions button').evaluateAll(buttons =>
    buttons.map(button => button.getAttribute('aria-label') ?? button.textContent.trim())), ['후퇴하기', '다른 마을', '전투']);
  assert.equal(await raidPage.getByRole('button', {name:'후퇴하기', exact:true}).getAttribute('data-a'), 'go:home');
  const scoutActions = await raidPage.locator('.raid-actions button').evaluateAll(buttons => {
    return buttons.map(button => button.getBoundingClientRect().toJSON());
  });
  const [retreat, nextVillage, fight] = scoutActions;
  // 한 줄: 왼쪽 후퇴, 가운데 큰 전투, 오른쪽 다른 마을
  assert.ok(retreat.y === nextVillage.y && retreat.right < fight.x && fight.right < nextVillage.x);
  assert.ok(fight.width > retreat.width && fight.height > retreat.height);
  const slices = await mix.locator('.ff-raid-bar > span').evaluateAll(parts =>
    parts.map(part => getComputedStyle(part).backgroundColor));
  const swatches = await mix.getByRole('list', {name: '업종별 비중'}).locator('i').evaluateAll(parts =>
    parts.map(part => getComputedStyle(part).backgroundColor));
  assert.ok(slices.length > 1);
  assert.deepEqual(slices, swatches);
  assert.equal(await portfolio.getAttribute('aria-expanded'), 'false');
  await portfolio.tap();
  const holdings = raidPage.getByRole('region', {name: '포트폴리오 상세'});
  await holdings.getByRole('meter').first().waitFor();
  assert.equal(await portfolio.getAttribute('aria-expanded'), 'true');
  await raidPage.keyboard.press('Escape');
  await holdings.waitFor({state:'hidden'});
  assert.ok(await portfolio.evaluate(button => button === document.activeElement));
  await tap(raidPage, 'raidStart');
  assert.equal(await mix.getByRole('button', {name: '돌아가기'}).count(), 1);   // 첫 카드를 내기 전에는 정찰로 돌아가요
  const remaining = count => raidPage.getByRole('status').filter({hasText: new RegExp(`^사용 가능 카드 ${count}/3$`)});
  await remaining(3).waitFor();
  const firstCard = raidPage.locator('.battle-hand-row .attack-card-button:not([disabled])').first();
  const firstCode = await firstCard.getAttribute('data-card');
  await raidPage.locator('.battle-hand-row').evaluate(row => { window.initialHand = row; });
  await firstCard.tap();
  const preview = raidPage.locator('.battle-preview-focus .flipper');
  await preview.waitFor();
  assert.ok(await raidPage.locator('.battle-hand-row').evaluate(row => row === window.initialHand));
  await firstCard.tap();
  assert.ok(await raidPage.locator('.battle-hand-row').evaluate(row => row === window.initialHand));
  assert.notEqual(await raidPage.locator('[data-lifted-card]').getAttribute('data-lifted-card'), firstCode);
  assert.equal(await raidPage.locator('.raid-count').isVisible(), false);
  const villageBounds = await raidView.boundingBox();
  await raidPage.touchscreen.tap(villageBounds.x + 24, villageBounds.y + villageBounds.height / 2);
  await preview.waitFor({state:'detached'});
  await remaining(3).waitFor();
  assert.equal(await firstCard.getAttribute('data-card'), firstCode);
  await tap(raidPage, 'raidBack');
  await raidPage.getByRole('button', {name:'다른 마을', exact:true}).waitFor();
  assert.equal(await target.textContent(), firstTarget);
  await tap(raidPage, 'raidStart');
  for (let i = 0; i < 3; i++) {
    await firstCard.tap();
    if (i === 0) {
      const frontWidth = await preview.evaluate(el => el.getBoundingClientRect().width);
      await preview.press('Enter');
      await raidPage.locator('.battle-preview-focus .side--back[aria-hidden="false"]').waitFor();
      const backWidth = await preview.evaluate(el => el.getBoundingClientRect().width);
      assert.ok(backWidth > frontWidth * 1.4);
      const gap = await raidPage.locator('.battle-preview-focus').evaluate(node => {
        const handCard = document.querySelector('.battle-hand-row .attack-card-button:not([disabled])');
        const rect = node.getBoundingClientRect();
        return (handCard.getBoundingClientRect().top - rect.bottom) * node.offsetWidth / rect.width;
      });
      assert.ok(gap >= 24 && gap <= 32, `카드와 손패 사이 간격이 ${gap.toFixed(1)}px예요`);
      await raidPage.locator('.raid-count').waitFor({ state: 'hidden' });
    }
    if (i === 0) await raidPage.emulateMedia({ reducedMotion: 'no-preference' });
    await preview.press('ArrowUp');
    if (i === 0) {
      const skipAttack = raidPage.locator('.ff-afx-skip');
      await skipAttack.waitFor();
      const stageBounds = await raidPage.locator('.ses').boundingBox();
      const skipBounds = await skipAttack.boundingBox();
      assert.ok(stageBounds.x + stageBounds.width - (skipBounds.x + skipBounds.width) <= 16);
      assert.ok(stageBounds.y + stageBounds.height - (skipBounds.y + skipBounds.height) <= 16);
      await skipAttack.tap();
      await raidPage.emulateMedia({ reducedMotion: 'reduce' });
    }
    if (i < 2) await remaining(2 - i).waitFor();
  }
  await raidPage.locator('.raid-result').waitFor();
  assert.ok(await raidView.locator('.ff-vt:not([data-damage="normal"])').count() > 0);
  // 전투 결과는 카드 설명(설명이 있는 카드만)을 보여 주고, 종목별 영향은 더보기로 펼쳐요.
  const play = raidPage.locator('.raid-result .raid-play').filter({has:raidPage.locator('.raid-more')}).first();
  await play.locator(':scope > summary').tap();
  await play.locator('.raid-more > summary').tap();
  const label = play.locator('.raid-sec').first();
  assert.ok(await label.evaluate(pill => {
    const name = pill.previousElementSibling.getBoundingClientRect();
    const box = pill.getBoundingClientRect();
    const text = document.createRange();
    text.selectNodeContents(pill);
    return box.left > name.right && box.width - text.getBoundingClientRect().width <= 13;
  }));
  await tap(raidPage, 'raidNext');
  await raidPage.locator('.ses[data-phase="scout"]').waitFor();
  await sceneReady(raidPage, 'battle');
  assert.notEqual(await target.textContent(), firstTarget);
  assert.equal(await raidView.locator('.ff-vt').count(), buildingCount);
  assert.equal(await raidView.evaluate(root => root === window.initialRaid), false);
  assert.equal(await raidView.locator('.ff-vt:not([data-damage="normal"])').count(), 0);

  // 좁은 화면에서 여러 종목이 담긴 정보창을 열어도 퀘스트 버튼을 누를 수 있어요.
  await raidPage.evaluate(key => {
    const hold = Object.fromEntries(['ss','kb','lc','hy','ki','kz','nv','kk'].map(code => [code, {q:20, a:90000}]));
    localStorage.setItem(key, JSON.stringify({v:4, began:true, cash:500000, hold}));
    localStorage.removeItem(key + '.progress');
  }, key);
  await raidPage.reload();
  await sceneReady(raidPage, 'home');
  await building(raidPage, 'ss').press('Enter');
  const info = await raidPage.locator('.vmembers').boundingBox();
  const tools = await raidPage.locator('.ff-home-tools').boundingBox();
  assert.ok(info.y >= tools.y + tools.height);
  await tap(raidPage, 'go:quests');
  const quests = raidPage.getByRole('dialog', {name:'퀘스트', exact:true});
  await quests.waitFor();
  assert.equal(await quests.locator('.ff-quest-list > li').count(), 5);
  assert.equal(await quests.locator('.ff-quest-card, #ff-quest-title').count(), 0);
  const questReward = quests.locator('.ff-quest-list + .ff-quest-reward');
  assert.equal(await questReward.locator('.ff-quest-chest').count(), 1);
  assert.match(await questReward.getByRole('progressbar', {name:'깬 퀘스트'}).innerText(), /^[1-5]개 더 깨면 열려요$/);
  assert.equal(await questReward.getByRole('button', {name:'보상 받기', exact:true}).count(), 0);
  await quests.getByRole('button', {name:'닫기'}).tap();
  await tap(raidPage, 'go:tier');
  const rewardRows = raidPage.locator('.ff-tier-rewards li');
  assert.ok((await rewardRows.first().innerText()).includes('티어 첫 달성'));
  assert.ok((await rewardRows.last().innerText()).includes('월간 보상'));
  assert.equal(await rewardRows.locator('small').count(), 0);
  await tap(raidPage, 'tierClaim:f0');
  const chest = raidPage.locator('#ff-unboxing[open]');
  await chest.locator('[data-open-chest]').tap();
  await chest.locator('.result-stock').waitFor();
  assert.match(await chest.locator('.result-stock').innerText(), /1주/);
  await chest.getByRole('button', {name:'확인', exact:true}).tap();
  assert.equal((await ledger(raidPage)).sq.rewards.filter(reward => reward.tier === 'f0').length, 1);
  await raids.close();
  console.log('Chromium 320×568: 카드 간격, 전투 상세, 다음 상대의 정상 마을, 정보창과 메뉴, 티어 상자와 보상 확인');

  const tutorial = await browser.newContext(phone(320, 720));
  await tutorial.addInitScript(() => {
    const drawImage = CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage = function (image, ...args) {
      if (image instanceof HTMLImageElement && /\/house-yard[^/]*\.png$/.test(image.src)) {
        this.canvas.dataset.houseArt = image.src;
      }
      return drawImage.call(this, image, ...args);
    };
  });
  const {page} = await testPage(tutorial);
  async function hasPaintedHouse(canvasSelector) {
    const painted = page.locator(`${canvasSelector}[data-house-art]`);
    await painted.waitFor();
    assert.match(await painted.getAttribute('data-house-art'), houseAsset);
  }
  await enter(page);
  await page.getByRole('button', {name: '시작하기', exact: true}).waitFor();
  await tap(page, 'begin');
  await page.getByRole('button', {name:'화면을 누르면 다음'}).waitFor();
  const advance = () => page.touchscreen.tap(160, 200);
  await advance();
  const tutorialTap = async action => {
    const {x, y, width, height} = await page.locator(`[data-a="${action}"]`).boundingBox();
    await page.touchscreen.tap(x + width / 2, y + height / 2);
  };
  await tutorialTap('go:trade');
  assert.match(await page.locator('.coach').innerText(), /업종[\s\S]*종목/);
  assert.ok(await page.locator('.shelf .bd').count()>1);
  await tutorialTap('tutorialSector');
  assert.match(await page.locator('.coach').innerText(), /종목 이름이나 코드로도 검색/);
  await hasHouseImage(page.locator('.bd[data-a="stock:gk"] img'));
  assert.equal(await page.locator('.bd[data-a="stock:gk"] .sic').count(), 0);
  await tutorialTap('stock:gk');
  await hasPaintedHouse('.ff-market-modal canvas');
  assert.match(await page.locator('.coach').innerText(), /키움 시세/);
  await tutorialTap('fill');
  await sceneReady(page, 'home');
  await hasPaintedHouse('.ff-street--home canvas');
  assert.match(await page.locator('.coach img').getAttribute('src'), mascotBuildAsset);
  assert.match(await page.locator('.coach').innerText(), /보유 수량 × 현재가/);
  assert.equal(await page.locator('.ff-tutorial-levels [data-level]').count(), 3);
  await advance();
  for (const action of ['go:map', 'play:p']) await tutorialTap(action);
  await sceneReady(page, 'battle');
  await advance();
  await tutorialTap('pick:chip');
  const pickedCard = page.locator('.battle-preview-focus .flipper');
  await pickedCard.press('ArrowDown');
  await pickedCard.waitFor({state:'detached'});
  await tutorialTap('pick:chip');
  await pickedCard.press('ArrowUp');
  assert.equal((await events(page)).length, 0);
  await swipeCard(page);
  assert.equal(await pickedCard.evaluate(card => card.closest('.stage').style.transform), '');
  assert.equal((await events(page)).length, 0);
  await pickedCard.press('ArrowRight');
  assert.match(await pickedCard.getAttribute('aria-label'), /카드 뒷면/);
  assert.match(await page.locator('.coach').innerText(), /위로/);
  await swipeCard(page);
  await assertResult(page, ['severe', 'normal'], ['damage-png', 'atlas']);
  await page.reload();
  await sceneReady(page, 'battle');
  await page.locator('.ses[data-phase="show"] [data-damage="severe"]').waitFor();
  assert.equal((await events(page)).length, 0);
  await advance();
  for (const action of ['finish', 'prac']) await tutorialTap(action);
  await sceneReady(page, 'home');
  assert.equal((await ledger(page)).cash, 10_000_000);
  const {x,y,width,height} = await building(page, 'gk').boundingBox();
  await page.touchscreen.tap(x + width / 2, y + height / 2);
  await tutorialTap('order:sell');
  assert.match(await page.locator('.ff-order-preview-label').innerText(), /건물 없음/);
  await tutorialTap('fill');
  await advance();
  await tutorialTap('recapok');
  await tap(page, 'confok');
  const greeting = page.locator('.ff-tutorial-welcome');
  await greeting.waitFor();
  assert.match(await greeting.innerText(), /환영해요/);
  const shopButton = await page.locator('.acts [data-a="go:trade"]').boundingBox();
  const welcomeBox = await greeting.boundingBox();
  assert.ok(welcomeBox.y + welcomeBox.height < shopButton.y);
  assert.ok(Math.abs(welcomeBox.x + welcomeBox.width / 2 - shopButton.x - shopButton.width / 2) <= 2);
  assert.equal((await ledger(page)).cash, 10_011_000);
  assert.equal((await ledger(page)).tut, null);
  await page.goto(base + '/prototypes/gudgun/fortfolio/index.html?webview=1&time=day');
  await page.locator('[data-a="begin"]').waitFor();
  await tutorialTap('begin');
  await advance();
  await tutorialTap('go:trade');
  await hasHouseImage(page.locator('.bd[data-a="stock:gk"] img'));
  await tutorialTap('stock:gk');
  await hasPaintedHouse('.ff-vlg canvas');
  await tutorialTap('order:buy');
  await hasPaintedHouse('.ff-vlg canvas');
  await tutorialTap('fill');
  await hasPaintedHouse('.hom .ff-vlg canvas');
  assert.match(await page.locator('.coach img').getAttribute('src'), mascotBuildAsset);
  await tutorial.close();
  console.log('Chromium 320px: 앱과 정적 튜토리얼의 굳건주식 이미지, 연습 카드·새로고침·모의 보상·매도 확인');

  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
