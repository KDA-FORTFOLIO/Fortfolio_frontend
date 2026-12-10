import { ic, won, esc, r1 } from '../display.ts'
import './raid-hud.css'

const CHEVRON_DOWN = 'M6 9l6 6 6-6'

export function renderRaidHud({ title, icon, value, sectors, expanded, portfolio, retreat = '', mode = 'raid', badge = '', extra = '', stars = '' }) {
  const name = esc(title)
  const money = won(value)
  const slices = sectors.map(({ share, color }) =>
    `<span style="--share:${share};--sector-color:${color}"></span>`).join('')
  const legend = sectors.map(({ label, share, color }) =>
    `<li><i aria-hidden="true" style="--sector-color:${color}"></i><span>${esc(label)}</span><b>${share < 0.1 ? '&lt;0.1' : r1(share)}%</b></li>`).join('')

  return `<header class="ff-hud ff-raid-hud" data-mode="${mode}">
    <div class="ff-raid-panel">
      <div class="ff-raid-summary${stars ? ' has-stars' : ''}">
        <h1 class="ff-hud-title" title="${name}">${icon}<span class="ff-hud-name">${name}</span>${badge ? `<em class="ff-hud-badge">${esc(badge)}</em>` : ''}</h1>${stars}
        <p class="ff-raid-total"${money.length > 17 ? ' data-long' : ''}><span>평가금액</span><b>${esc(money)}</b></p>
      </div>
      <div class="ff-raid-mix">
        <div class="ff-raid-bar" aria-hidden="true">${slices}</div>
        <ul class="ff-raid-legend" aria-label="업종별 비중">${legend}</ul>
        <button type="button" class="ff-raid-chevron" data-a="raidPortfolio" aria-label="포트폴리오 상세 보기" aria-expanded="${expanded}" aria-controls="ff-raid-portfolio">${ic(CHEVRON_DOWN, 14)}</button>
      </div>
      <section class="ff-raid-portfolio" id="ff-raid-portfolio" tabindex="0" aria-label="포트폴리오 상세"${expanded ? '' : ' hidden'}>${portfolio}</section>
      ${extra}
    </div>
    ${retreat}
  </header>`
}
