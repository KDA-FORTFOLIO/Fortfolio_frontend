// 마을이 공격받으면 오는 웹 푸시예요. 서버 쪽 약속은 백엔드 docs/FRONTEND_GUIDE.md 12장에 있어요.
import { api, debugUser, getToken, logout } from './api'

// 아이폰은 홈 화면에 추가한 앱에서만 PushManager가 있어요.
const supported = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

const preferenceKey = 'ff-attack-push'
export const pushPermission = () => (supported ? Notification.permission : 'unsupported')
export const pushEnabled = () => pushPermission() === 'granted' && localStorage.getItem(preferenceKey) !== 'off'

let pushWork: Promise<unknown> = Promise.resolve()
let signingOut = false
function queuePush<T>(work: () => Promise<T>) {
  const pending = pushWork.then(work)
  pushWork = pending.catch(() => {})
  return pending
}

async function subscribe(stillWanted: () => boolean) {
  if (!stillWanted()) return false
  await navigator.serviceWorker.register(import.meta.env.BASE_URL + 'sw.js')
  const registration = await navigator.serviceWorker.ready
  const { public_key } = await api<{ public_key: string }>('/push/key')
  if (!stillWanted()) return false
  const options = { userVisibleOnly: true, applicationServerKey: public_key }
  const subscription = await registration.pushManager.subscribe(options).catch(async () => {
    if (!stillWanted()) return null
    // 서버 키가 바뀌면 예전 구독으로는 받을 수 없어서 버리고 다시 구독해요.
    await (await registration.pushManager.getSubscription())?.unsubscribe()
    return stillWanted() ? registration.pushManager.subscribe(options) : null
  })
  if (!subscription) return false
  if (!stillWanted()) {
    await subscription.unsubscribe()
    return false
  }
  await api('/push/subscription', { method: 'PUT', body: JSON.stringify(subscription) })
  return true
}

// 단추를 누른 순간에 불러요. 권한 창은 사용자 동작 안에서만 떠요.
export async function enablePush() {
  if (!supported || (await Notification.requestPermission()) !== 'granted') return false
  localStorage.setItem(preferenceKey, 'off')
  const token = getToken()
  return queuePush(async () => {
    const stillWanted = () => !signingOut && (Boolean(debugUser) || (token !== null && getToken() === token))
    if (!await subscribe(stillWanted) || !stillWanted()) return false
    localStorage.setItem(preferenceKey, 'on')
    return true
  })
}

export async function disablePush() {
  localStorage.setItem(preferenceKey, 'off')
  return queuePush(async () => {
    const registration = supported ? await navigator.serviceWorker.getRegistration() : undefined
    try {
      await (await registration?.pushManager.getSubscription())?.unsubscribe()
    } finally {
      if (getToken() || debugUser) await api('/push/subscription', { method: 'DELETE' })
    }
  })
}

// 입장한 뒤와 앱을 열 때 불러요. 이미 허용한 기기의 알림을 지금 로그인한 닉네임에게 맞춰요.
export function syncPush() {
  const token = getToken()
  const stillWanted = () => !signingOut && pushEnabled()
    && (Boolean(debugUser) || (token !== null && getToken() === token))
  if (stillWanted()) void queuePush(() => subscribe(stillWanted))
}

// 로그아웃 단추용이에요. 이 기기의 구독을 없애서, 서버가 답하지 않아도 로그아웃한 닉네임의 알림이 오지 않아요.
export async function signOut() {
  signingOut = true
  try {
    const registration = supported ? await navigator.serviceWorker.getRegistration() : undefined
    await (await registration?.pushManager.getSubscription())?.unsubscribe()
  } catch {
    // 구독을 지우지 못해도 로그아웃은 해요.
  }
  // keepalive: 바로 뒤의 새로고침에도 요청이 끊기지 않아요.
  if (getToken()) void api('/push/subscription', { method: 'DELETE', keepalive: true }).catch(() => {})
  logout()
}
