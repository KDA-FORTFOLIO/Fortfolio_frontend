import '../../../docs/attack-cards/proposals/p3d/cards-data.js'
import '../../../docs/attack-cards/proposals/p3d/card-skin.js'
import '../../../docs/attack-cards/proposals/p3d/card-skin.css'

const params = new URLSearchParams(location.search)
export const attackCardPreview = params.get('demo') === '1' && params.get('cards') === '1'

// The playable sample uses the matching scenarios in the offline learning model.
const scenarios = {
  chip: ['memory_winter', new URL('../../../docs/attack-cards/proposals/p3d/art/memory_winter.jpg', import.meta.url).href],
  oil: ['war_outbreak', new URL('../../../docs/attack-cards/proposals/p3d/art/war_outbreak.jpg', import.meta.url).href],
  rate: ['tightening_shock', new URL('../../../docs/attack-cards/proposals/p3d/art/tightening_shock.jpg', import.meta.url).href],
  crisis: ['financial_crisis', new URL('../../../docs/attack-cards/proposals/p3d/art/financial_crisis.jpg', import.meta.url).href],
  virus: ['pandemic', new URL('../../../docs/attack-cards/proposals/p3d/art/pandemic.jpg', import.meta.url).href],
  china: ['china_shock_2004', new URL('../../../docs/attack-cards/proposals/p3d/art/china_shock_2004.jpg', import.meta.url).href],
}
const cardsByCode = new Map(globalThis.CARDS.map(card => [card.code, card]))
const cardsByScenario = new Map(Object.entries(scenarios).map(([key, [code, art]]) => [key, { card: cardsByCode.get(code), art }]))
const design = globalThis.AttackCardDesign

export function previewDeck(best) {
  const deck = Object.keys(scenarios)
  return best ? [...new Set([best, ...deck])].slice(0, 6) : deck
}

export function previewCard(key) {
  return attackCardPreview ? cardsByScenario.get(key) : undefined
}

export function previewFace(key) {
  const sample = previewCard(key)
  if (!sample) return undefined
  const { card, art } = sample
  return { title: card.name, face: design.front(card, art) }
}

const motion = matchMedia('(prefers-reduced-motion: reduce)')
let selection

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

function positionPreview(host) {
  const hand = host.parentElement.querySelector('.battle-hand-row')
  if (!hand) return

  const bounds = host.getBoundingClientRect()
  const zoom = bounds.width / host.offsetWidth
  const dockBottom = (bounds.bottom - hand.getBoundingClientRect().top) / zoom + 8
  host.style.setProperty('--preview-dock-bottom', `${dockBottom}px`)
}

export function syncPreviewSelection(host, key, { origin, previousCards, onPlay }) {
  if (selection?.host === host && selection?.key === key) {
    if (selection && !selection.playing) positionPreview(host)
    return
  }
  const returning = selection && selection.host === host && !selection.playing && !motion.matches
    ? { key: selection.key, rect: selection.stage.getBoundingClientRect() }
    : null
  if (selection) {
    selection.stage.getAnimations().forEach(animation => animation.cancel())
    selection.flipper.destroy()
    selection.host.replaceChildren()
    selection = undefined
  }
  const sample = previewCard(key)
  if (!host || !sample) {
    if (returning) animateReturn(host, returning)
    if (host) slidePreviewHand(host, previousCards)
    return
  }

  const { card, art } = sample
  host.innerHTML = `<div class="battle-preview-focus attack-card-skin" role="group" aria-label="선택한 카드">
    <div class="stage"></div>
  </div>`
  const stage = host.querySelector('.stage')
  const flipper = design.mountFlipper(stage, card, art, { play: previewPlayGesture(stage, host, onPlay) })
  selection = { host, key, stage, flipper, playing: false }
  positionPreview(host)
  if (returning) animateReturn(host, returning)
  slidePreviewHand(host, previousCards)

  if (origin?.keyboard) flipper.element.focus({ preventScroll: true })
  if (!origin || motion.matches) return

  const to = stage.getBoundingClientRect()
  const zoom = to.width / stage.offsetWidth
  stage.animate([
    { transform: transferTransform(origin.rect, to, zoom) },
    { transform: 'none' },
  ], { duration: 260, easing: motionEase(stage) })
}

function previewPlayGesture(stage, host, onPlay) {
  let zoom = 1
  let startY = 0
  let autoPlayY = -Infinity
  return {
    start() {
      zoom = host.getBoundingClientRect().width / host.offsetWidth
      const visual = getComputedStyle(stage).transform
      startY = visual === 'none' ? 0 : new DOMMatrixReadOnly(visual).m42
      stage.getAnimations().forEach(animation => animation.cancel())
      stage.style.removeProperty('transform')
      const villageName = host.parentElement.querySelector('.ff-hud-title')
      if (villageName) {
        const nameBottom = villageName.getBoundingClientRect().bottom
        autoPlayY = Math.min(-42, (nameBottom - stage.getBoundingClientRect().top) / zoom + 12)
      }
    },
    move(dy) {
      if (stage.inert) return
      const lift = Math.min(0, startY + dy / zoom)
      stage.style.transform = `translateY(${Math.max(autoPlayY, lift)}px)`
      if (dy < 0 && lift <= autoPlayY) onPlay()
    },
    release(dy) {
      if (stage.inert) return
      if (dy / zoom <= -Math.min(42, stage.offsetHeight * .24)) {
        onPlay()
        return
      }
      const visual = getComputedStyle(stage).transform
      stage.style.removeProperty('transform')
      if (!motion.matches && visual !== 'none') stage.animate([
        { transform: visual },
        { transform: 'none' },
      ], { duration: 180, easing: motionEase(stage) })
    },
    activate: onPlay,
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
    width: `${button.offsetWidth}px`,
    height: `${button.offsetHeight}px`,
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

function flashPreviewUse(host, x, y, delay, duration) {
  const screenFlash = document.createElement('span')
  screenFlash.className = 'battle-preview-screen-flash'
  screenFlash.setAttribute('aria-hidden', 'true')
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
  if (motion.matches) return true

  const activeTransform = getComputedStyle(entry.stage).transform
  const activeRect = entry.stage.getBoundingClientRect()
  entry.stage.getAnimations().forEach(animation => animation.cancel())
  entry.stage.style.removeProperty('transform')
  const rect = entry.stage.getBoundingClientRect()
  const hostBounds = entry.host.getBoundingClientRect()
  const fountain = entry.host.closest('.ff-stage')?.querySelector('.district-fountain-anchor')?.getBoundingClientRect()
  const zoom = rect.width / entry.stage.offsetWidth
  const targetX = fountain?.x ?? hostBounds.x + hostBounds.width / 2
  const targetY = fountain?.y ?? hostBounds.y + hostBounds.height / 2
  const riseScale = .54
  const fallScale = .35
  const launchX = activeRect.x + activeRect.width / 2
  const phoneTop = entry.host.closest('.ff-phone')?.getBoundingClientRect().top ?? hostBounds.top
  const apexY = phoneTop - rect.height * riseScale / 2 - 7 * zoom
  const transform = (x, y, scale) =>
    `translate(${(x - rect.x - rect.width / 2) / zoom}px, ${(y - rect.y - rect.height / 2) / zoom}px) scale(${scale})`

  const apex = 410
  const dive = apex + 40
  const landing = dive + 190
  const flashDuration = 480
  const duration = landing + flashDuration
  flashPreviewUse(entry.host, (targetX - hostBounds.x) / zoom, (targetY - hostBounds.y) / zoom, landing, flashDuration)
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

if (attackCardPreview) {
  const font = document.createElement('link')
  font.rel = 'stylesheet'
  font.href = 'https://fonts.googleapis.com/css2?family=Hahmlet:wght@800;900&display=swap'
  document.head.append(font)
}
