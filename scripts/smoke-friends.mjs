import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
const base = process.env.FORTFOLIO_SMOKE_URL || 'http://127.0.0.1:5224';
const browser = await chromium.launch();

try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  page.setDefaultTimeout(3000);
  await page.clock.install();
  const stockQueries = [];
  const stock = { symbol: '207940', name: '삼성바이오로직스', market: '코스피', sector_code: '80', sector_name: '헬스케어', group_code: '8020', group_name: '제약 및 바이오', market_cap: 5e12, holders: 3 };
  const etf = { symbol: '069500', name: 'KODEX 200', market: 'ETF', sector_code: '00', sector_name: '시장', group_code: '0010', group_name: '시장 전체', market_cap: 9e12, holders: 9 };
  const me = { nickname: '테스트마을', icon: null };
  let releaseInfo;
  const infoReady = new Promise(resolve => { releaseInfo = resolve; });
  let incoming = [{ nickname: '솔바람 마을', icon: null, buildings: 0 }];
  const responses = {
    '/auth/enter': { ...me, token: 'friend-smoke', created: true },
    '/auth/me': me,
    '/tutorial': { step: 'done' },
    '/portfolio/me': { holdings: [] },
    '/cash/me': { balance: '500000' },
    '/tier/me': { tier: 'bronze', total_assets: '500000' },
    '/prices': { quotes: [] },
    '/attacks/received': [],
    '/tier/top': Array.from({ length: 10 }, (_, i) => ({ rank: i + 1, nickname: i === 2 ? me.nickname : `영웅 ${i + 1}` })).reverse(),
    '/charts/207940': { candles: [] },
  };
  await page.route('**/api/v1/**', async route => {
    const path = new URL(route.request().url()).pathname.split('/api/v1')[1];
    if (path === '/stocks') {
      stockQueries.push(new URL(route.request().url()).searchParams.get('sector_code'));
      return route.fulfill({ json: [etf, stock] });   // 서버가 ETF를 섞어 보내도 상점에는 안 나와야 해요
    }
    if (path === '/stocks/207940/info') {
      await infoReady;
      return route.fulfill({ json: { ...stock, financials: [], peers: [], indicators: null } });
    }
    if (path === '/friends') return route.fulfill({ json: { friends: [], incoming, outgoing: [{ nickname: '푸른마을', icon: null, buildings: 3 }] } });
    if (path.endsWith('/accept') && route.request().method() === 'POST') {
      incoming = [];
      return route.fulfill({ json: { status: 'friends' } });
    }
    return Object.hasOwn(responses, path)
      ? route.fulfill({ json: responses[path] })
      : route.abort();
  });

  await page.goto(base + '/?webview=1');
  await page.getByRole('textbox', { name: '닉네임' }).fill(me.nickname);
  await page.getByLabel('PIN 숫자 4자리').fill('1234');
  await page.getByRole('button', { name: '입장', exact: true }).tap();
  const start = page.getByRole('button', { name: '시작하기', exact: true });
  const welcome = page.getByRole('status').filter({ hasText: `${me.nickname}님, 환영해요` });
  await welcome.waitFor();
  const notice = await welcome.boundingBox();
  assert.ok(notice.y + notice.height < (await start.boundingBox()).y);
  await start.tap();
  const friendButton = count => page.getByRole('button', { name: count ? `친구, 받은 요청 ${count}건` : '친구', exact: true });
  await friendButton(1).waitFor();
  assert.equal(await friendButton(1).innerText(), '1');
  await friendButton(1).tap();
  const dialog = page.getByRole('dialog', { name: '친구', exact: true });
  const sentRequest = dialog.locator('.ff-friend-row').filter({ hasText: '푸른마을' });
  await sentRequest.getByText('건물 3채', { exact: true }).waitFor();
  assert.equal(await sentRequest.getByText('친구 요청', { exact: true }).count(), 0);
  await dialog.getByRole('button', { name: '솔바람 마을 수락', exact: true }).tap();
  await dialog.getByText('받은 요청이 없어요').waitFor();
  await dialog.getByRole('button', { name: '닫기', exact: true }).tap();
  await friendButton(0).waitFor();

  incoming = [
    { nickname: '새벽 마을', icon: null, buildings: 1 },
    { nickname: '바다 마을', icon: null, buildings: 2 },
  ];
  await page.evaluate(() => navigator.serviceWorker.dispatchEvent(new MessageEvent('message', {
    data: { type: 'friend_request' },
  })));
  await friendButton(2).waitFor();
  assert.equal(await friendButton(2).innerText(), '2');
  await friendButton(2).tap();
  await dialog.getByRole('button', { name: '새벽 마을 수락', exact: true }).waitFor();
  await dialog.getByRole('button', { name: '닫기', exact: true }).tap();

  incoming = [{ nickname: '바다 마을', icon: null, buildings: 2 }];
  await page.clock.fastForward(31_000);
  await friendButton(1).waitFor();

  await page.setViewportSize({ width: 390, height: 568 });
  const tier = page.getByRole('button', { name: '티어 브론즈, 설명과 순위 보기' });
  assert.match(await tier.evaluate(button => getComputedStyle(button).boxShadow), /0px 0px 0px 1px inset$/);
  await tier.tap();
  const tierDialog = page.getByRole('dialog', { name: '티어', exact: true });
  await tierDialog.waitFor();
  assert.equal(await tierDialog.locator('.ff-tier-top').isVisible(), false, 'TOP 10 stays hidden away from the hero tier');
  await tierDialog.getByRole('button', { name: '영웅 보기', exact: true }).tap();
  const heroes = tierDialog.locator('.ff-tier-rank li');
  await heroes.nth(9).waitFor();
  assert.equal(await heroes.count(), 10);
  const rankLayout = await heroes.evaluateAll(rows => ({
    ordered: rows.every((row, i) => row.firstElementChild.textContent === String(i + 1)
      && (!i || row.offsetTop > rows[i - 1].offsetTop)),
    dialogScrolls: rows[0].closest('.ff-dialog-body').scrollHeight > rows[0].closest('.ff-dialog-body').clientHeight,
    listFits: rows[0].parentElement.scrollHeight === rows[0].parentElement.clientHeight,
    podiumHeight: rows[2].offsetHeight,
    rowHeight: rows[3].offsetHeight,
  }));
  assert.ok(rankLayout.ordered && rankLayout.dialogScrolls && rankLayout.listFits && rankLayout.podiumHeight > rankLayout.rowHeight);
  await heroes.nth(9).scrollIntoViewIfNeeded();
  assert.ok(await heroes.nth(9).evaluate(row => row.getBoundingClientRect().bottom <= row.closest('.ff-dialog-body').getBoundingClientRect().bottom + 1));
  assert.equal(await tierDialog.locator('.ff-tier-rank li.mine span').innerText(), me.nickname);
  if (process.env.FORTFOLIO_SMOKE_SCREENSHOTS) await page.screenshot({ path: process.env.FORTFOLIO_SMOKE_SCREENSHOTS + '/hero-top.png' });
  await tierDialog.getByRole('button', { name: '닫기', exact: true }).tap();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: '상점', exact: true }).tap();
  assert.equal(await page.getByRole('button', { name: 'ETF', exact: true }).count(), 0, 'the shop has no ETF tile');
  await page.getByRole('button', { name: '헬스케어', exact: true }).tap();
  await page.getByText('삼성바이오로직스').waitFor();
  assert.ok(stockQueries.includes('80'), 'the health tile asks the server for sector_code=80');
  assert.equal(await page.getByText('KODEX 200').count(), 0, 'ETF rows from the server are left out');
  await page.getByRole('button', { name: /삼성바이오로직스/ }).tap();
  const order = page.locator('.ff-market-modal');
  const infoTrigger = order.getByRole('button', { name: '정보 보기', exact: true });
  await order.getByRole('button', { name: '10주 늘리기' }).tap();
  await order.getByRole('button', { name: '1개월' }).tap();
  await infoTrigger.tap();
  const info = page.locator('#ff-order-info-dialog');
  assert.ok(await info.evaluate(node => node.matches(':modal')));
  const wait = info.getByRole('status');
  await wait.waitFor();
  assert.deepEqual(await wait.evaluate(node => {
    const style = getComputedStyle(node);
    return [style.borderTopWidth, style.backgroundColor];
  }), ['0px', 'rgba(0, 0, 0, 0)']);
  releaseInfo();
  await info.getByRole('button', { name: '시가총액' }).waitFor();
  const infoBounds = await info.boundingBox();
  for (const tab of ['손익', '재무상태', '비교', '지표']) {
    await info.getByRole('button', { name: tab, exact: true }).tap();
    assert.deepEqual(await info.boundingBox(), infoBounds, `${tab} keeps the same popup size and position`);
  }
  await info.getByRole('button', { name: '시가총액' }).tap();
  await page.locator('#ff-term-dialog[open]').waitFor();
  await page.keyboard.press('Escape');
  await page.locator('#ff-term-dialog').waitFor({ state: 'detached' });
  assert.ok(await info.isVisible());
  await page.keyboard.press('Escape');
  await info.waitFor({ state: 'detached' });
  assert.ok(await infoTrigger.evaluate(node => node === document.activeElement));
  assert.equal(await order.locator('.ff-order-step b').textContent(), '11주');
  assert.equal(await order.getByRole('button', { name: '1개월' }).getAttribute('aria-pressed'), 'true');
  console.log('Chromium: signup welcome placement, friend requests, hero ranking and scrolling, no-ETF shop, stock info popup and order state');
} finally {
  await browser.close();
}
