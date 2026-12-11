import '../../../docs/attack-cards/proposals/p3d/cards-data.js'
import '../../../docs/attack-cards/proposals/p3d/card-skin.js'
import '../../../docs/attack-cards/proposals/p3d/card-skin.css'
import { sfx } from '../sound/index.js'
import { effectFor } from '../attack-fx/index.js'

// 서버 카드 코드로 승인된 46장을 찾아요. 그림은 빌드할 때 함께 묶여서 하위 경로 배포에서도 열려요.
const art = import.meta.glob('../../../docs/attack-cards/proposals/p3d/art/*.jpg', { eager: true, query: '?url', import: 'default' })
const design = globalThis.AttackCardDesign
const cards = new Map(globalThis.CARDS.map(card => [card.code, {
  card, art: art[`../../../docs/attack-cards/proposals/p3d/art/${card.code}.jpg`],
}]))
// 체험 모드의 교육용 영향표 10종은 가장 가까운 승인 카드의 모습으로 보여요.
const demoCards = {
  chip: 'memory_winter', oil: 'iran_israel_2024', rate: 'tightening_shock',
  crisis: 'financial_crisis', virus: 'swine_flu_2009', china: 'china_shock_2004',
  fx: 'msci_outflow_2019', ad: 'covid_korea_2020', drug: 'us_election_2020', order: 'trade_war',
}

export function previewCard(key) {
  return cards.get(demoCards[key] ?? key)
}

export function previewFace(key) {
  const entry = previewCard(key)
  return entry && { title: entry.card.name, face: design.front(entry.card, entry.art) }
}

// 한 줄에 안 들어가는 제목·분류만 그만큼 줄여요. 들어가는 글자는 원래 크기 그대로예요.
// Safari는 확대한 손패에서 글자를 더 크게 그려서, 글자 수가 아니라 그려진 폭을 재요.
const cardText = '.attack-card-skin :is(.title b, .info strong)'
function fitCardText(text) {
  text.style.removeProperty('--fit')
  const { clientWidth: room, scrollWidth: need } = text
  if (room && need > room) text.style.setProperty('--fit', (room / need * .97).toFixed(3))
}
const textSizes = new ResizeObserver(entries => requestAnimationFrame(() => entries.forEach(entry => fitCardText(entry.target))))
new MutationObserver(() => document.querySelectorAll(cardText).forEach(text => textSizes.observe(text)))
  .observe(document.documentElement, { childList: true, subtree: true })
document.fonts.addEventListener('loadingdone', () => document.querySelectorAll(cardText).forEach(fitCardText))

const motion = matchMedia('(prefers-reduced-motion: reduce)')
let selection
let lifted   // 마지막으로 집어 든 카드(소리를 한 번만 내려고 기억해요)

export function previewCardPlaying() {
  return selection?.playing === true
}

export function snapshotPreviewHand(row, key) {
  if (!row || motion.matches) return
  const lifted = row.querySelector('[data-lifted-card]')?.dataset.liftedCard
  const next = previewCard(key) ? key : undefined
  if (lifted === next) return
  return new Map([...row.querySelectorAll('.attack-card-button')].map(button => [
    button.dataset.card, button.getBoundingClientRect().left,
  ]))
}

function slidePreviewHand(host, previousCards) {
  const row = host.parentElement.querySelector('.battle-hand-row')
  if (!previousCards || !row) return
  const zoom = row.getBoundingClientRect().width / row.offsetWidth
  const moves = [...row.querySelectorAll('.attack-card-button')].flatMap(button => {
    const previous = previousCards.get(button.dataset.card)
    const offset = (previous - button.getBoundingClientRect().left) / zoom
    return Number.isFinite(offset) && Math.abs(offset) > .5 ? [{ button, offset }] : []
  })
  for (const { button, offset } of moves) {
    button.animate([{ transform: `translateX(${offset}px)` }, { transform: 'none' }], {
      duration: 210, easing: motionEase(button),
    })
  }
}

function positionPreview(host, guideSpace) {
  const hand = host.parentElement.querySelector('.battle-hand-row')
  if (!hand) return

  const bounds = host.getBoundingClientRect()
  const zoom = bounds.width / host.offsetWidth
  const firstCard = hand.querySelector('.attack-card-button') ?? hand
  const dockTop = firstCard.getBoundingClientRect().top
  const dockBottom = (bounds.bottom - dockTop) / zoom + 30
  const stage = host.closest('.ff-stage')
  const hud = stage?.querySelector('.scoutc') ?? stage?.querySelector('.ff-hud')
  const hudBottom = hud ? (hud.getBoundingClientRect().bottom - bounds.top) / zoom : 0
  host.style.setProperty('--preview-dock-bottom', `${dockBottom}px`)
  host.style.setProperty('--preview-available', `${Math.max(112, host.offsetHeight - dockBottom - hudBottom - guideSpace - 8)}px`)
}

export function syncPreviewSelection(host, key, { origin, previousCards, onPlay, onCancel, onFlip, guideSpace = 0 }) {
  if (selection?.host === host && selection?.key === key) {
    if (selection && !selection.playing) positionPreview(host, guideSpace)
    return
  }
  const returning = selection && selection.host === host && !selection.playing && !motion.matches
    ? { key: selection.key, rect: selection.stage.getBoundingClientRect() }
    : null
  if (selection) {
    selection.resize.disconnect()
    selection.stage.getAnimations().forEach(animation => animation.cancel())
    selection.flipper.destroy()
    selection.host.replaceChildren()
    selection = undefined
  }
  const sample = previewCard(key)
  if (!host || !sample) {
    if (lifted !== undefined && returning) sfx('cardReturn')
    lifted = undefined
    if (returning && host.parentElement.dataset.mode !== 'raid') animateReturn(host, returning)
    if (host) slidePreviewHand(host, previousCards)
    return
  }

  const { card, art } = sample
  const fx = effectFor({ card: key })   // 공격 연출 이름. 불빛 색(app.css의 data-fx)과 유형 소리가 이걸 따라가요
  host.innerHTML = `<div class="battle-preview-focus attack-card-skin" data-fx="${fx}" role="group" aria-label="선택한 카드">
    <div class="battle-preview-size"><div class="stage"></div></div>
  </div>`
  const surface = host.querySelector('.battle-preview-size')
  const stage = surface.firstElementChild
  const flipper = design.mountFlipper(stage, card, art, {
    play: previewPlayGesture(stage, host, onPlay, onCancel),
    onFlip: showingBack => {
      surface.dataset.side = showingBack ? 'back' : 'front'
      sfx('cardFlip')
      onFlip?.(showingBack)
    },
  })
  const resize = new ResizeObserver(() => {
    if (selection?.stage === stage && !selection.playing) positionPreview(host, guideSpace)
  })
  selection = { host, key, fx, surface, stage, flipper, resize, playing: false }
  resize.observe(host)
  // 새 카드를 집을 때만 소리를 내요(같은 카드로 화면만 다시 그릴 때는 조용히)
  if (lifted !== key) { sfx('cardLift'); sfx('cardMotif', fx) }
  lifted = key
  positionPreview(host, guideSpace)
  if (returning && host.parentElement.dataset.mode !== 'raid') animateReturn(host, returning)
  slidePreviewHand(host, previousCards)

  if (origin?.keyboard) flipper.element.focus({ preventScroll: true })
  if (!origin || motion.matches) return

  const to = stage.getBoundingClientRect()
  const zoom = to.width / stage.offsetWidth
  stage.animate([
    { transform: transferTransform(origin.rect, to, zoom) },
    { transform: 'none' },
  ], { duration: 240, easing: motionEase(stage) })
}

function previewPlayGesture(stage, host, onPlay, onCancel) {
  let zoom = 1
  let hostZoom = 1
  let initial
  let autoPlayY = -Infinity
  return {
    start() {
      const surface = stage.parentElement
      zoom = surface.getBoundingClientRect().width / surface.offsetWidth
      hostZoom = host.getBoundingClientRect().width / host.offsetWidth
      const visual = getComputedStyle(stage).transform
      initial = visual === 'none' ? new DOMMatrix() : new DOMMatrix(visual)
      stage.getAnimations().forEach(animation => animation.cancel())
      stage.style.transform = initial.toString()
      const villageName = host.parentElement.querySelector('.ff-hud-title')
      autoPlayY = -Infinity
      if (villageName) {
        const nameBottom = villageName.getBoundingClientRect().bottom
        autoPlayY = Math.min(-42, initial.m42 + (nameBottom - stage.getBoundingClientRect().top) / zoom + 12)
      }
    },
    move(dy) {
      if (stage.inert) return
      const lift = initial.m42 + dy / zoom
      const transform = DOMMatrix.fromMatrix(initial)
      transform.m42 = Math.max(autoPlayY, lift)
      stage.style.transform = transform.toString()
      if (dy < 0 && lift <= autoPlayY) onPlay()
    },
    release(dy) {
      if (stage.inert) return
      if (dy / hostZoom <= -42 && onPlay()) return
      if (dy / hostZoom >= 36 && onCancel() !== false) return
      const visual = getComputedStyle(stage).transform
      stage.style.removeProperty('transform')
      if (!motion.matches && visual !== 'none') stage.animate([
        { transform: visual },
        { transform: 'none' },
      ], { duration: 180, easing: motionEase(stage) })
    },
    activate: onPlay,
    cancel: onCancel,
  }
}

function transferTransform(from, to, zoom) {
  const x = (from.x + from.width / 2 - to.x - to.width / 2) / zoom
  const y = (from.y + from.height / 2 - to.y - to.height / 2) / zoom
  return `translate(${x}px, ${y}px) scale(${from.width / to.width})`
}

function animateReturn(host, { key, rect }) {
  const button = host.parentElement.querySelector(`.battle-hand-row [data-card="${CSS.escape(key)}"]`)
  if (!button) return

  const to = button.getBoundingClientRect()
  const rail = button.closest('.battle-hand-row').getBoundingClientRect()
  if (to.right <= rail.left || to.left >= rail.right) return

  // Animate above the hand so its scrolling viewport only clips the settled card.
  const bounds = host.getBoundingClientRect()
  const zoom = bounds.width / host.offsetWidth
  const card = document.createElement('div')
  card.className = 'battle-preview-return attack-card-skin'
  card.setAttribute('aria-hidden', 'true')
  Object.assign(card.style, {
    left: `${(to.left - bounds.left) / zoom}px`,
    top: `${(to.top - bounds.top) / zoom}px`,
    width: `${to.width / zoom}px`,
    height: `${to.height / zoom}px`,
  })
  card.append(button.querySelector('.holder').cloneNode(true))
  host.append(card)

  const duration = 230
  const animation = card.animate([
    { transform: transferTransform(rect, to, zoom), opacity: 1 },
    { transform: 'none', opacity: 1, offset: .94 },
    { transform: 'none', opacity: 0 },
  ], { duration, easing: motionEase(card) })
  button.animate([{ opacity: 0 }, { opacity: 0, offset: .94 }, { opacity: 1 }], { duration })
  animation.addEventListener('finish', () => card.remove(), { once: true })
}

function motionEase(element) {
  return getComputedStyle(element).getPropertyValue('--ff-ease-out').trim() || 'ease-out'
}

function flashPreviewUse(host, x, y, delay, duration, fx) {
  const screenFlash = document.createElement('span')
  screenFlash.className = 'battle-preview-screen-flash'
  screenFlash.setAttribute('aria-hidden', 'true')
  if (fx) screenFlash.dataset.fx = fx
  const light = document.createElement('i')
  const burst = document.createElement('span')
  burst.className = 'battle-preview-burst'
  const diameter = 2 * Math.hypot(Math.max(x, host.offsetWidth - x), Math.max(y, host.offsetHeight - y))
  Object.assign(light.style, {
    left: `${x}px`,
    top: `${y}px`,
    width: `${diameter}px`,
    height: `${diameter}px`,
  })
  burst.style.left = light.style.left
  burst.style.top = light.style.top
  screenFlash.append(light, burst)
  host.append(screenFlash)
  light.animate([
    { transform: 'scale(.10)', opacity: 0, easing: 'ease-out' },
    { transform: 'scale(.70)', opacity: .40, offset: .16 },
    { transform: 'scale(1.27)', opacity: .43, offset: .42, easing: 'ease-out' },
    { transform: 'scale(1.68)', opacity: 0 },
  ], { delay, duration })
  burst.animate([
    { transform: 'scale(.36) rotate(-8deg)', opacity: 0, easing: 'ease-out' },
    { transform: 'scale(1.25) rotate(0deg)', opacity: .94, offset: .17, easing: 'ease-out' },
    { transform: 'scale(2.95) rotate(5deg)', opacity: .72, offset: .51, easing: 'ease-out' },
    { transform: 'scale(4.9) rotate(7deg)', opacity: 0 },
  ], { delay, duration })
}

export async function animatePreviewUse() {
  const entry = selection
  if (!entry || entry.playing) return false

  entry.playing = true
  entry.stage.inert = true
  lifted = undefined
  sfx('cardLaunch')
  if (motion.matches) { sfx('cardImpact'); return true }

  // A flip can still be resizing the card when it is launched.
  const surfaceTransform = getComputedStyle(entry.surface).transform
  entry.surface.style.transition = 'none'
  entry.surface.style.transform = surfaceTransform
  const activeTransform = getComputedStyle(entry.stage).transform
  const activeRect = entry.stage.getBoundingClientRect()
  entry.stage.getAnimations().forEach(animation => animation.cancel())
  entry.stage.style.removeProperty('transform')
  const rect = entry.stage.getBoundingClientRect()
  const hostBounds = entry.host.getBoundingClientRect()
  const fountain = entry.host.closest('.ff-stage')?.querySelector('.district-fountain-anchor')?.getBoundingClientRect()
  const zoom = rect.width / entry.stage.offsetWidth
  const hostZoom = hostBounds.width / entry.host.offsetWidth
  const targetX = fountain?.x ?? hostBounds.x + hostBounds.width / 2
  const targetY = fountain?.y ?? hostBounds.y + hostBounds.height / 2
  const riseScale = .54
  const fallScale = .35
  const launchX = activeRect.x + activeRect.width / 2
  const phoneTop = entry.host.closest('.ff-phone')?.getBoundingClientRect().top ?? hostBounds.top
  const apexY = phoneTop - rect.height * riseScale / 2 - 7 * hostZoom
  const transform = (x, y, scale) =>
    `translate(${(x - rect.x - rect.width / 2) / zoom}px, ${(y - rect.y - rect.height / 2) / zoom}px) scale(${scale})`

  const apex = 410
  const dive = apex + 40
  const landing = dive + 190
  const flashDuration = 480
  const duration = landing + flashDuration
  flashPreviewUse(entry.host, (targetX - hostBounds.x) / hostZoom, (targetY - hostBounds.y) / hostZoom, landing, flashDuration, entry.fx)
  sfx('cardImpact', landing / 1000)   // 카드가 분수대에 내리꽂히는 순간 '콰앙'
  const flight = entry.stage.animate([
    { transform: activeTransform, opacity: 1, easing: 'cubic-bezier(.22, .53, .35, 1)' },
    { transform: transform(launchX, apexY, riseScale), opacity: 1, offset: apex / duration },
    { transform: transform(targetX, apexY, fallScale), opacity: 1, offset: dive / duration, easing: 'ease-in' },
    { transform: transform(targetX, targetY, fallScale), opacity: 1, offset: landing / duration, easing: motionEase(entry.stage) },
    { transform: transform(targetX, targetY, fallScale * .4), opacity: 0, offset: (landing + 155) / duration },
    { transform: transform(targetX, targetY, fallScale * .4), opacity: 0 },
  ], { duration, fill: 'forwards' })
  try {
    await flight.finished
  } catch {
    return false
  }
  return entry === selection
}
