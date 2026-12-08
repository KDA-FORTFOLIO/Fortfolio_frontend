// 전투 화면에 공격 연출(attack-fx)을 붙이는 도우미예요. 마을 미리보기(DistrictPreview) 위에 카드를 차례로 보여 줘요.
import { playAttack } from '../attack-fx/index.js'

export type FxHit = { id: string; loss: number }
export type FxCard = { card?: string; key?: string; type?: string; name?: string; targets: FxHit[] }
type Playing = { done: Promise<unknown>; aftermath: () => void; stop: () => void }

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

/**
 * 카드를 한 장씩 보여 줘요. 한 장이 끝날 때마다 reveal(i)를 불러 그 장의 피해를 마을에 반영해요.
 * 마지막 장의 잔여 효과(연기·물·불씨)는 남겨 두고, 돌려준 stop으로 지워요.
 */
export function playBattleCards(stage: () => HTMLElement | null, cards: FxCard[], reveal: (index: number) => void) {
  let alive = true
  let current: Playing | undefined
  const run = (async () => {
    for (const [i, card] of cards.entries()) {
      if (!alive) return
      current = playAttack({ stage, card: card.card ?? '', key: card.key, type: card.type, name: card.name, targets: card.targets }) as Playing
      await current.done
      if (!alive) return
      reveal(i)
      if (i < cards.length - 1) {
        current.stop()
        await wait(450)
      }
    }
    await wait(0)                      // 마지막 피해가 화면에 그려진 뒤 잔여 효과를 시작해요
    if (alive) current?.aftermath()
  })()
  return {
    done: run,
    stop() { alive = false; current?.stop() },
  }
}
