import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';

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

async function playCard(page, id) {
  await tap(page, 'pick:' + id);
  await tap(page, 'use');
}
async function assertResult(page, states, frameKinds, normalImage) {
  await page.locator('.ses[data-phase="show"]').waitFor();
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

async function checkHomeGestures(context, page) {
  const home = page.locator('.ff-street--home');
  const frame = home.locator('.district-frame');
  const picture = frame.locator('canvas').first();
  const resolution = () => picture.evaluate(canvas => canvas.width);
  const originalWidth = await resolution();
  const {x, y, width, height} = await building(page, 'ss').boundingBox();
  const center = {x: x + width / 2, y: y + height / 2};
  const cdp = await context.newCDPSession(page);
  const touch = (type, ...points) => cdp.send('Input.dispatchTouchEvent', {type, touchPoints: points});
  const pair = spread => [-spread, spread].map((dx, id) => ({x: center.x + dx, y: center.y, id}));

  await touch('touchStart', ...pair(20));
  await touch('touchMove', ...pair(40));
  await touch('touchEnd');
  await page.waitForFunction(initial => document.querySelector('.ff-street--home canvas').width > initial, originalWidth);
  const zoomedWidth = await resolution();
  assert.equal(await home.locator('[aria-pressed="true"]').count(), 0);

  const transform = await frame.evaluate(node => node.style.transform);
  await touch('touchStart', {...center, id: 0});
  await touch('touchMove', {...center, x: center.x + 18, y: center.y + 12, id: 0});
  await touch('touchEnd');
  assert.notEqual(await frame.evaluate(node => node.style.transform), transform);
  assert.equal(await home.locator('[aria-pressed="true"]').count(), 0);

  const zoomed = await building(page, 'ss').boundingBox();
  await page.touchscreen.tap(zoomed.x + zoomed.width / 2, zoomed.y + zoomed.height / 2);
  assert.deepEqual(await home.locator('[aria-pressed="true"]').evaluateAll(nodes => nodes.map(n => n.dataset.k)), ['ss']);
  assert.equal(await resolution(), zoomedWidth);
  const pill = home.locator('.vsel');
  const [labelBox, frameBox] = await Promise.all([pill.boundingBox(), frame.boundingBox()]);
  const scale = frameBox.width / await frame.evaluate(node => node.clientWidth);
  assert.ok(Math.abs(zoomed.y - labelBox.y - labelBox.height - 6 * scale) < 1);
  assert.ok(Math.abs(zoomed.x + zoomed.width / 2 - labelBox.x - labelBox.width / 2) < 1);

  await touch('touchStart', ...pair(40));
  await touch('touchMove', ...pair(20));
  await touch('touchEnd');
  await page.waitForFunction(initial => document.querySelector('.ff-street--home canvas').width === initial, originalWidth);
  assert.equal(await building(page, 'ss').getAttribute('aria-pressed'), 'true');
  await cdp.detach();
  const fitted = await building(page, 'ss').boundingBox();
  await page.touchscreen.tap(fitted.x + fitted.width / 2, fitted.y + fitted.height / 2);
  await sceneReady(page, 'product');
  await tap(page, 'go:home');
  await sceneReady(page, 'home');
}

try {
  const inApp = await browser.newContext(phone(320, 568));
  const inAppPage = await inApp.newPage();
  inAppPage.setDefaultTimeout(4500);
  const gameExit = inAppPage.getByRole('button', {name: '종료', exact: true});
  const ended = inAppPage.getByRole('heading', {name: '게임을 종료했어요'});
  async function endGame(button = gameExit) {
    await button.tap();
    await ended.waitFor();
    assert.equal(await gameExit.count(), 0);
    assert.equal(await inAppPage.locator('.ff-street, .enter, .coach').count(), 0);
  }
  const reopen = () => inAppPage.getByRole('link', {name: '게임 다시 열기'}).tap();

  await inAppPage.goto(base + '/?webview=1');
  await inAppPage.getByRole('textbox', {name: '닉네임'}).waitFor();
  assert.equal(await inAppPage.locator('.ff-host').count(), 0);
  await endGame();
  await reopen();
  await inAppPage.getByRole('textbox', {name: '닉네임'}).waitFor();

  await inAppPage.goto(base + '/?demo=1&webview=1');
  await sceneReady(inAppPage, 'sample');
  assert.equal(await inAppPage.locator('.ff-host, .ff-hero .ff-vtag, .ff-hero .foot p').count(), 0);
  await tap(inAppPage, 'begin');
  await inAppPage.locator('.coach').waitFor();
  // 튜토리얼에서는 종료 대신 건너뛰기만 보여요.
  assert.equal(await gameExit.count(), 0);
  await inAppPage.getByRole('button', {name: '건너뛰기', exact: true}).waitFor();

  await inAppPage.locator('[data-j="home"]').evaluate(button => button.click());
  await sceneReady(inAppPage, 'home');
  assert.equal(await inAppPage.locator('.ff-host').count(), 0);
  const gameExitBox = await gameExit.boundingBox();
  const alertsBox = await inAppPage.getByRole('button', {name: /^알림/}).boundingBox();
  assert.ok(gameExitBox.y + gameExitBox.height <= alertsBox.y);
  const homeLedger = await ledger(inAppPage);
  await endGame();
  assert.deepEqual(await ledger(inAppPage), homeLedger);
  await reopen();
  await sceneReady(inAppPage, 'home');

  await inAppPage.locator('[data-j="battle"]').evaluate(button => button.click());
  await inAppPage.getByRole('button', {name: '카드 도감', exact: true}).tap();
  await inAppPage.locator('.battle-gallery li button').first().tap();
  await endGame(inAppPage.getByRole('dialog').getByRole('button', {name: '종료', exact: true}));
  await inAppPage.goto(base + '/?webview=0');
  await endGame();
  await inApp.close();
  console.log('Chromium 320px: 시작 화면 문구 정리, 로그인·튜토리얼·내 마을·카드 상세의 종료 및 다시 열기 확인');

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
    assert.equal(await pill.innerText(), '삼성전자 100% · 정보기술');
    assert.equal(await pill.evaluate(el => parseFloat(getComputedStyle(el).height)), 22);
    await page.locator('.ff-street--home').tap({position:{x:4,y:4}});
    assert.equal(await pill.count(), 0);
    await building(page, 'ss').press('Enter');
    await pill.tap();
    await page.locator('.shop-detail .ff-street--product[data-ready]').waitFor();
    await tap(page, 'go:home');
    await sceneReady(page, 'home');

    await checkHomeGestures(context, page);

    await tap(page, 'go:map');
    await sceneReady(page, 'learn');
    await page.getByRole('button', {name: '다음 마을'}).tap();
    assert.match(await page.locator('.lsh').innerText(), /화학 항구/);
    assert.ok(await page.locator('[data-a="play:2"]').isDisabled());
    await page.getByRole('button', {name: '이전 마을'}).tap();
    const previewSites = await page.locator('.lrn .ff-vt').evaluateAll(nodes => nodes.map(n => [n.dataset.k, n.dataset.site]));
    if (screenshots) await page.screenshot({path: `${screenshots}/learn-${width}.png`});
    await tap(page, 'play:1');
    await sceneReady(page, 'battle');
    assert.deepEqual(await battle(page).locator('.ff-vt').evaluateAll(nodes => nodes.map(n => [n.dataset.k, n.dataset.site])), previewSites);
    await battle(page).evaluate(root => { window.initialStreet = root; });
    const normal = await canvas(page);
    if (screenshots) await page.screenshot({path: `${screenshots}/before-${width}.png`});

    // Pause while real frame images are still on the way. Closing the dialog resumes the same attempt.
    const delayed = Promise.withResolvers();
    await page.route('**/building-damage/frames/it-3/moderate.png', async route => {
      await delayed.promise;
      await route.continue();
    }, {times: 1});
    await playCard(page, 'crisis');
    await page.waitForFunction(() => window.cardEvents.length === 1);
    await tap(page, 'quit');
    assert.match(await page.getByRole('dialog').innerText(), /그만할까요/);
    assert.equal(await canvas(page), normal);
    delayed.resolve();
    await tap(page, 'close');
    const crisis = await assertResult(page, ['moderate', 'moderate', 'severe'], Array(3).fill('damage-png'), normal);
    assert.ok(assetOf(crisis.scene.buildings[0]).endsWith('/it-3/moderate.png'));
    assert.ok(assetOf(crisis.scene.buildings[2]).endsWith('/finance-2/severe.png'));
    assert.equal(await battle(page).evaluate(root => root === window.initialStreet), true);
    if (screenshots) await page.screenshot({path: `${screenshots}/after-${width}.png`});

    await tap(page, 'again');
    assert.equal(await canvas(page), normal);
    await playCard(page, 'chip');
    const chip = await assertResult(page, ['severe', 'severe', 'normal'], ['damage-png', 'damage-png', 'atlas'], normal);
    assert.notEqual(chip.result.attemptId, crisis.result.attemptId);
    assert.ok(assetOf(chip.scene.buildings[0]).endsWith('/it-3/severe.png'));
    await tap(page, 'again');
    await playCard(page, 'drug');
    await assertResult(page, Array(3).fill('normal'), Array(3).fill('atlas'));
    assert.equal(await canvas(page), normal);
    await tap(page, 'finish');
    await page.getByRole('dialog').waitFor();
    await tap(page, 'quit');
    await page.getByRole('button', {name: '나가기', exact: true}).tap();
    await sceneReady(page, 'learn');
    assert.equal((await ledger(page)).cash, 500_000);
    assert.equal((await events(page)).length, 6);

    await tap(page, 'play:1');
    await sceneReady(page, 'battle');
    assert.equal(await canvas(page), normal);
    const minorFrames = Promise.withResolvers();
    await page.route('**/building-damage/frames/**/minor.png', async route => {
      await minorFrames.promise;
      await route.continue();
    });
    await playCard(page, 'virus');
    await page.waitForFunction(() => window.cardEvents.length === 7);
    await tap(page, 'quit');
    await page.getByRole('button', {name: '나가기', exact: true}).tap();
    minorFrames.resolve();
    await sceneReady(page, 'learn');
    await tap(page, 'play:1');
    await sceneReady(page, 'battle');
    assert.equal(await canvas(page), normal);
    await playCard(page, 'virus');
    await assertResult(page, Array(3).fill('minor'), Array(3).fill('damage-png'), normal);
    assert.equal((await events(page)).length, 9);
    await tap(page, 'finish');
    await tap(page, 'claim');
    assert.equal((await ledger(page)).cash, 500_000, 'failed stage gives no reward');

    await tap(page, 'go:home');
    await sceneReady(page, 'home');
    await tap(page, 'go:alerts');
    await tap(page, 'alertd:0');
    assert.match(await page.locator('.pg').innerText(), /내 자산은 줄지 않아요/);
    await page.getByRole('button', {name: '내 마을 스트레스 테스트', exact: true}).tap();
    await sceneReady(page, 'self');
    assert.equal(await building(page, 'ss').getAttribute('data-site'), homeSite);
    assert.equal(await page.locator('.tst .battle-hand-row .battle-card-symbol svg').count(), 6);
    assert.equal(await page.locator('.tst .grid6, .tst .battle-card-symbol img').count(), 0);
    await tap(page, 'pick:chip');
    assert.equal(await page.locator('.tst [data-card=chip]').getAttribute('aria-pressed'), 'true');
    await tap(page, 'selfuse');
    await sceneReady(page, 'self');
    await page.locator('.ff-street--self [data-k=ss][data-damage=severe]').waitFor();
    await page.getByRole('button', {name: '마을로', exact: true}).tap();
    await sceneReady(page, 'home');
    assert.equal(await building(page, 'ss').getAttribute('data-damage'), 'normal');

    await tap(page, 'go:trade');
    await page.locator('.shop .shelf').waitFor();
    assert.equal(await page.locator('.shop input').count(), 0);
    await tap(page, 'kind:it');
    await tap(page, 'stock:ss');
    await page.locator('.shop-detail .ff-street--product[data-ready]').waitFor();
    await tap(page, 'order:buy');
    await tap(page, 'fill');
    await page.locator('.shop-filled').waitFor();
    assert.match(await page.locator('.shop-filled').innerText(), /증축 완료/);
    await page.locator('.shop-filled button[data-a=close]').tap();
    await tap(page, 'order:sell');
    await tap(page, 'fill');
    await page.locator('.shop-filled').waitFor();
    assert.match(await page.locator('.shop-filled').innerText(), /팔았어요/);
    assert.equal((await ledger(page)).cash, 500_000);
    await context.close();
    console.log(`Chromium ${width}×${height}: 학습 4가지 파손 단계, 대기 중 취소·재시도, 내 마을, 교육용 매매 및 서버 요청 격리 확인`);
  }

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
  await sceneReady(page, 'sample');
  await tap(page, 'begin');
  const advance = () => page.touchscreen.tap(160, 200);
  await advance();
  const tutorialTap = async action => {
    const {x, y, width, height} = await page.locator(`[data-a="${action}"]`).boundingBox();
    await page.touchscreen.tap(x + width / 2, y + height / 2);
  };
  await tutorialTap('go:trade');
  await hasHouseImage(page.locator('.bd[data-a="stock:gk"] img'));
  assert.equal(await page.locator('.bd[data-a="stock:gk"] .sic').count(), 0);
  await tutorialTap('stock:gk');
  await hasPaintedHouse('.shop-detail canvas');
  await tutorialTap('order:buy');
  await hasPaintedHouse('.shop-detail canvas');
  await tutorialTap('fill');
  await sceneReady(page, 'home');
  await hasPaintedHouse('.ff-street--home canvas');
  assert.match(await page.locator('.coach img').getAttribute('src'), mascotBuildAsset);
  await advance();
  for (const action of ['go:map', 'play:p']) await tutorialTap(action);
  await sceneReady(page, 'battle');
  await advance();
  for (const action of ['pick:chip', 'use']) await tutorialTap(action);
  await assertResult(page, ['severe', 'normal'], ['damage-png', 'atlas']);
  await page.reload();
  await sceneReady(page, 'battle');
  await page.locator('.ses[data-phase="show"] [data-damage="severe"]').waitFor();
  assert.equal((await events(page)).length, 0);
  await advance();
  await advance();
  for (const action of ['finish', 'prac']) await tutorialTap(action);
  await sceneReady(page, 'home');
  assert.equal((await ledger(page)).cash, 10_000_000);
  const {x,y,width,height} = await building(page, 'gk').boundingBox();
  await page.touchscreen.tap(x + width / 2, y + height / 2);
  await hasPaintedHouse('.shop-detail canvas');
  await tutorialTap('order:sell');
  await hasPaintedHouse('.shop-detail canvas');
  await tutorialTap('fill');
  await advance();
  await tutorialTap('recapok');
  await tap(page, 'confok');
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

  const etf = await browser.newContext(phone(390, 844));
  const fixture = await testPage(etf, {
    v: 3, began: true, done: Object.fromEntries(Array.from({length: 14}, (_, i) => [i + 1, 1])),
  });
  await enter(fixture.page);
  await tap(fixture.page, 'go:map');
  await tap(fixture.page, 'play:15');
  await sceneReady(fixture.page, 'battle');
  const etfNormal = await canvas(fixture.page);
  await playCard(fixture.page, 'crisis');
  const fallback = await assertResult(fixture.page, ['moderate', 'moderate'], ['atlas-tint', 'damage-png'], etfNormal);
  assert.match(fallback.scene.buildings[0].id, /KODEX 200/);
  assert.ok(assetOf(fallback.scene.buildings[0]).endsWith('/village-buildings.png'));
  await etf.close();
  assert.deepEqual(errors, []);
  console.log('Chromium 390px: ETF 파손 파일 대신 정상 아틀라스 채도 처리 확인');
} finally {
  await browser.close();
}
