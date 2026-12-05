import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
const base = process.env.FORTFOLIO_SMOKE_URL || 'http://127.0.0.1:5198';
const screenshots = process.env.FORTFOLIO_SMOKE_SCREENSHOTS;
const key = 'ff1203';
const stock = {symbol: '005930', name: '삼성전자', sector_code: '50', group_code: '5030'};
const quote = {symbol: stock.symbol, price: '95000', change_rate: '2.15'};
const phone = (width, height) => ({viewport: {width, height}, isMobile: true, hasTouch: true, reducedMotion: 'reduce'});
const errors = [];
const browser = await chromium.launch();

async function testPage(context, seed) {
  const page = await context.newPage();
  const requests = [];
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
  // Fulfill the existing public client contract locally. Unexpected API paths/methods fail closed.
  await page.route('**/api/v1/**', async route => {
    const request = route.request(), url = new URL(request.url());
    const path = url.pathname.replace('/api/v1', ''), method = request.method();
    if (method === 'OPTIONS') return route.fulfill({status: 204, headers: {
      'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*',
    }});
    requests.push({path, method, search: url.searchParams.toString(), authorization: request.headers().authorization});
    const responses = {
      'POST /auth/enter': {nickname: 'local_smoke', token: 'fixture-only', created: false},
      'GET /auth/me': {nickname: 'local_smoke'},
      'GET /prices': {quotes: [quote], missing: [], realtime: false},
      'GET /stocks': [stock],
      'GET /charts/005930': {symbol: stock.symbol, interval: 'minute', candles: [
        {time: '2026-12-04T09:00:00', close: '94000'},
        {time: '2026-12-04T09:01:00', close: '95000'},
      ]},
      'GET /portfolio/me': {current_total_value: '95000', holdings: [{...stock, current_value: '95000'}]},
    };
    const json = responses[method + ' ' + path];
    if (!json) {
      errors.push('Unexpected API request ' + method + ' ' + path);
      return route.abort();
    }
    return route.fulfill({json, headers: {'access-control-allow-origin': '*'}});
  });
  return {page, requests};
}

const tap = (page, action) => page.locator(`#app :is(button,[role=button])[data-a="${action}"]`).tap();
const sceneReady = (page, type) => page.locator(`.ff-street--${type}[data-ready]`).waitFor();
const building = (page, code) => page.locator(`.ff-street [data-k="${code}"]`);
const battle = page => page.locator('.ses .ff-street');
const ledger = page => page.evaluate(key => JSON.parse(localStorage.getItem(key)), key);
const canvas = async page => createHash('sha256').update(await battle(page).locator('canvas').evaluate(c => c.toDataURL())).digest('hex');
const events = page => page.evaluate(() => window.cardEvents);
const assetOf = b => new URL(b.url, base).pathname;
const placement = ({id, level, site, depth, groundAnchor, anchorCss, scale}) => ({id, level, site, depth, groundAnchor, anchorCss, scale});

async function enter(page) {
  await page.goto(base);
  await sceneReady(page, 'sample');
  assert.equal(await page.locator('.gate .ff-vlg').count(), 0);
  await page.getByRole('textbox', {name: '닉네임'}).fill('local_smoke');
  await page.getByLabel('PIN 숫자 4자리').fill('1234');
  await page.getByRole('button', {name: '입장', exact: true}).tap();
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

try {
  for (const [width, height] of [[320, 720], [390, 844]]) {
    const context = await browser.newContext(phone(width, height));
    const {page, requests} = await testPage(context, {
      v: 3, began: true, cash: 500_000, hold: {ss: {q: 3, a: 90_000}}, px: {ss: 95_000, gk: 10_000},
    });
    await enter(page);
    await sceneReady(page, 'home');
    assert.equal(await page.locator('.ff-st-cash, .ff-st-plaza').count(), 0);
    assert.match(await page.locator('.mixl').innerText(), /500,000/);
    const homeSite = await building(page, 'ss').getAttribute('data-site');
    await building(page, 'ss').press('Enter');
    await page.locator('.cht').waitFor();
    await tap(page, 'go:home');
    await sceneReady(page, 'home');
    await page.getByRole('button', {name: '확대', exact: true}).tap();
    await page.getByRole('button', {name: '전체 보기', exact: true}).tap();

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
    await tap(page, 'pick:chip');
    await tap(page, 'selfuse');
    await sceneReady(page, 'self');
    await page.locator('.ff-street--self [data-k=ss][data-damage=severe]').waitFor();
    await page.getByRole('button', {name: '마을로', exact: true}).tap();
    await sceneReady(page, 'home');
    assert.equal(await building(page, 'ss').getAttribute('data-damage'), 'normal');

    await tap(page, 'go:trade');
    await tap(page, 'tv:buy');
    await Promise.all([
      page.waitForResponse(response => response.url().includes('sector_code=50')),
      tap(page, 'kind:it'),
    ]);
    await Promise.all([
      page.waitForResponse(response => response.url().includes('group_code=5030')),
      tap(page, 'grp:5030'),
    ]);
    await page.getByRole('textbox', {name: '종목 이름 또는 코드'}).fill('삼성');
    await page.waitForFunction(() => document.querySelector('#q')?.value === '삼성' && !!document.querySelector('.sr[data-a="stock:ss"]'));
    await tap(page, 'stock:ss');
    await page.locator('.cht').waitFor();
    await tap(page, 'order:buy');
    await tap(page, 'fill');
    assert.match(await page.getByRole('dialog').innerText(), /1주 매수 체결 완료/);
    await tap(page, 'close');
    await tap(page, 'order:sell');
    await tap(page, 'fill');
    assert.match(await page.getByRole('dialog').innerText(), /1주 매도 체결 완료/);
    assert.equal((await ledger(page)).cash, 500_000);

    await page.goto(base + '/?entry=portfolio');
    await page.getByText('총 평가금액', {exact: true}).waitFor();
    for (const path of ['/auth/enter', '/auth/me', '/prices', '/stocks', '/charts/005930', '/portfolio/me']) {
      assert.ok(requests.some(entry => entry.path === path), path);
    }
    for (const query of ['sector_code=50', 'group_code=5030', 'q=%EC%82%BC%EC%84%B1']) {
      assert.ok(requests.some(entry => entry.path === '/stocks' && entry.search.includes(query)), query);
    }
    assert.ok(requests.filter(entry => entry.method === 'POST').every(entry => entry.path === '/auth/enter'));
    assert.ok(requests.some(entry => entry.path === '/portfolio/me' && entry.authorization === 'Bearer fixture-only'));
    await context.close();
    console.log(`Chromium ${width}×${height}: 학습 4가지 파손 단계, 대기 중 취소·재시도, 내 마을, 교육용 매매, API 연결 확인`);
  }

  const tutorial = await browser.newContext(phone(320, 720));
  const {page} = await testPage(tutorial);
  await enter(page);
  await sceneReady(page, 'sample');
  await tap(page, 'begin');
  const advance = () => page.locator('.veil').tap({position: {x: 2, y: 2}});
  await advance();
  const tutorialTap = async action => {
    const {x, y, width, height} = await page.locator(`[data-a="${action}"]`).boundingBox();
    await page.touchscreen.tap(x + width / 2, y + height / 2);
  };
  for (const action of ['go:trade', 'stock:gk', 'order:buy', 'fill']) await tutorialTap(action);
  await sceneReady(page, 'home');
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
  await advance();
  await sceneReady(page, 'home');
  const {x,y,width,height} = await building(page, 'gk').boundingBox();
  await page.touchscreen.tap(x + width / 2, y + height / 2);
  for (const action of ['order:sell', 'fill']) await tutorialTap(action);
  await advance();
  await tutorialTap('recapok');
  await tap(page, 'confok');
  assert.equal((await ledger(page)).cash, 10_011_000);
  assert.equal((await ledger(page)).tut, null);
  await tutorial.close();
  console.log('Chromium 320px: 튜토리얼 매수→연습 카드→새로고침→모의 보상→매도 완료 확인');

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
