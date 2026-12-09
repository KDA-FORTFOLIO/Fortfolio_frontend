import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
const base = process.env.FORTFOLIO_SMOKE_URL || 'http://127.0.0.1:5224';
const browser = await chromium.launch();

try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  page.setDefaultTimeout(3000);
  await page.clock.install();
  await page.addInitScript(() => localStorage.setItem('token', 'friend-smoke'));
  let incoming = [{ nickname: '솔바람 마을', icon: null, buildings: 0 }];
  const responses = {
    '/auth/me': { nickname: '테스트 마을', icon: null },
    '/tutorial': { step: 'done' },
    '/portfolio/me': { holdings: [] },
    '/cash/me': { balance: '500000' },
    '/tier/me': { tier: 'bronze', total_assets: '500000' },
    '/prices': { quotes: [] },
    '/attacks/received': [],
  };
  await page.route('**/api/v1/**', route => {
    const path = new URL(route.request().url()).pathname.split('/api/v1')[1];
    if (path === '/friends') return route.fulfill({ json: { friends: [], incoming, outgoing: [] } });
    if (path.endsWith('/accept') && route.request().method() === 'POST') {
      incoming = [];
      return route.fulfill({ json: { status: 'friends' } });
    }
    return Object.hasOwn(responses, path)
      ? route.fulfill({ json: responses[path] })
      : route.abort();
  });

  await page.goto(base + '/?webview=1');
  await page.getByRole('button', { name: '시작하기', exact: true }).tap();
  const friendButton = count => page.getByRole('button', { name: count ? `친구, 받은 요청 ${count}건` : '친구', exact: true });
  await friendButton(1).waitFor();
  assert.equal(await friendButton(1).innerText(), '1');
  await friendButton(1).tap();
  const dialog = page.getByRole('dialog', { name: '친구', exact: true });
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

  const tier = page.getByRole('button', { name: '티어 브론즈, 설명과 순위 보기' });
  assert.match(await tier.evaluate(button => getComputedStyle(button).boxShadow), /0px 0px 0px 1px inset$/);
  await tier.tap();
  await page.getByRole('dialog', { name: '티어', exact: true }).waitFor();
  console.log('Chromium: friend request badges, push and polling refresh, requests tab, and tier button');
} finally {
  await browser.close();
}
