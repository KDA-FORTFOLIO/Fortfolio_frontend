import type { CSSProperties } from 'react'
import { CARDS } from './rules'
import type { CardType } from './rules'

const types: Record<CardType, [string, string]> = {
  '복합 위기': ['var(--brand)', 'M3 5h6v6H3zM11 3h6v6h-6zM10 13h6v5h-6z'],
  '한국 시장 하락': ['var(--sector-finance)', 'M3 8l7-4 7 4M5 9v6m5-6v6m5-6v6M3 17h14'],
  '원/달러 상승': ['var(--sector-health)', 'M4 7h12m-3-3 3 3-3 3M16 14H4m3-3-3 3 3 3'],
  '금리 상승': ['var(--sector-energy)', 'M4 15l5-5 3 2 4-7m-5 0h5v5'],
  '나스닥 하락': ['var(--sector-it)', 'M3 4v12h14M5 7l4 3 3-2 4 5'],
  '사건 고유': ['var(--sector-media)', 'M10 3l7 7-7 7-7-7zM10 7v4m0 2v1'],
  '대형주 하락': ['var(--sector-finance)', 'M4 17V8h4v9m2 0V3h6v14M2 17h16'],
  '금리 하락': ['var(--sector-mobility)', 'M4 5l5 5 3-2 4 7m-5 0h5v-5'],
  '유가 하락': ['var(--sector-health)', 'M8 3C6 6 4 8 4 11a4 4 0 0 0 8 0C12 8 10 6 8 3zM16 8v8m-2-2 2 2 2-2'],
  '유가 상승': ['var(--sector-energy)', 'M8 3C6 6 4 8 4 11a4 4 0 0 0 8 0C12 8 10 6 8 3zM16 16V8m-2 2 2-2 2 2'],
}

// Uses existing zero-based card IDs. Each scene uses the same paper and two inks.
const scenes = [
  // 0 · Bank with a broken pediment
  <><path d="M39 62l41-28 23 16-10 12zm65 0 14-14 26 14zM45 104h100v8H45zM53 68h12v32H53zm20 0h12v32H73zm42 0h12v32h-12zm19 0h8v32h-8z"/><path className="stamp" d="M156 69l14 9 15-4 14 22h-9l-9-13-14 4-14-9z"/><circle className="stamp" cx="160" cy="41" r="12"/></>,
  // 1 · Shuttered town shop
  <><path d="M54 37h84l16 30H38zM46 71h100v38H46zM153 86h22v23h-22z"/><path className="cut" d="M61 75h53v29H61z"/><path d="M61 80h53v3H61zm0 8h53v3H61zm0 8h53v3H61z"/><path className="stamp" d="M48 62l14-20h12L62 62zm30 0 6-20h12v20zm33 0-4-20h12l8 20zM157 50h19v6h-19z"/><circle className="stamp" cx="167" cy="45" r="17" fillOpacity=".22"/></>,
  // 2 · Bond certificate and slipping seal
  <><path d="M52 35h91v62H52zM45 43h4v62h87v4H45z"/><path className="cut" d="M57 41h80v48H57z"/><path d="M64 49h42v5H64zm0 13h59v3H64zm0 9h46v3H64z"/><path className="stamp" d="M137 80l12-5 12 6 4 12-8 10-14-1-10-10zm37-38v22h9l-13 14-13-14h9V42z"/><path d="M140 99l-6 13 11-3 5 6 4-11z"/></>,
  // 3 · Unwinding currency spool
  <><path d="M58 58q0-11 23-11t23 11v44q0 10-23 10t-23-10zM110 48h13v66h-13z"/><ellipse className="cut" cx="81" cy="58" rx="18" ry="6"/><path className="etch" d="M62 72q19 8 38 0m-38 9q19 8 38 0m-38 9q19 8 38 0"/><path className="mark" d="M102 85c27 20 30-29 61-29 29 0 34 28 7 32-12 2-14-12-3-13"/><circle className="stamp" cx="59" cy="38" r="12"/></>,
  // 4 · Factory with a dry cash pipe
  <><path d="M37 110V76l26-16v15l24-15v15l25-15v50zm11-42 4-27h11l4 19zM118 70h23V52h44v15h-29v31h-38z"/><path className="cut" d="M49 85h13v10H49zm24 0h13v10H73zm24 0h8v10h-8z"/><path className="stamp" d="M174 84q-9 11-9 16a9 9 0 0 0 18 0q0-5-9-16zM48 30h25v5H48z"/></>,
  // 5 · Barrel dropping through the zero line
  <><path d="M66 42q18-11 41 0l19 55q-19 14-42 8z"/><ellipse className="cut" cx="86" cy="44" rx="20" ry="5" transform="rotate(10 86 44)"/><path className="etch" d="M74 62q22 4 40-5M79 79q22 4 40-5"/><path className="mark" d="M38 76h39m47 0h62"/><path className="stamp" d="M151 54h10v43h13l-18 19-18-19h13z"/></>,
  // 6 · Market stairs
  <><path d="M42 63h28v12h29v12h29v12h39v13H42zM173 88h10v24h-10z"/><path className="etch" d="M52 74v29m27-16v16m29-5v5"/><path className="mark" d="M47 43h37l13 10h22l12 13h33l14 12"/><path className="stamp" d="M161 80l20 4 2-17z"/></>,
  // 7 · Financial exchange ticker
  <><path d="M47 44h126l11 12v39l-11 11H47L36 95V56z"/><path className="cut" d="M46 55h128v33H46z"/><path className="mark" d="M53 63h28l12 6h20l13 11h38"/><path className="etch" d="M54 96h14m9 0h14m9 0h14m9 0h14m9 0h14"/></>,
  // 8 · Mortgage house with closed fund gate
  <><path d="M37 69l41-32 42 32h-8v39H45V69zm113-4h8v43h-8zm29 0h8v43h-8z"/><path className="cut" d="M55 76h15v14H55zm26 1h19v31H81z"/><path className="stamp" d="M130 70h64v13h-64z"/><path className="etch" d="M137 81l7-9m5 9 7-9m5 9 7-9m5 9 7-9"/></>,
  // 9 · Exchange scale tipping
  <><path d="M106 53h8v49h19v8H86v-8h20zM63 49l91 24-2 7-91-24zM44 71h35l-7 13H52zm91 28h43l-8 13h-27z"/><path className="mark" d="M49 70l12-17 12 17m68 29 13-23 16 23"/><circle className="stamp" cx="150" cy="48" r="14"/><path className="etch" d="M143 48h14"/></>,
  // 10 · Currency ropes through the treasury vault
  <><path d="M47 43h68v61H47zM53 104h11v8H53zm47 0h10v8h-10z"/><circle className="cut" cx="81" cy="74" r="22"/><path d="M79 57h5v34h-5zM64 72h34v5H64z"/><path className="mark" d="M116 80q10 8 16-2l25-40h24"/><path className="stamp" d="M172 28l20 10-20 12zM137 91h46v10h-46z"/></>,
  // 11 · Two offset coins, one drifting low
  <><ellipse cx="75" cy="56" rx="31" ry="20" transform="rotate(-24 75 56)"/><ellipse className="stamp" cx="148" cy="89" rx="35" ry="20" transform="rotate(20 148 89)"/><path className="etch" d="M59 52l31 9M72 45l-5 19m69 21 24 8m-9-15-7 22"/><path className="mark" d="M104 49l19 13m-8 2 8-2-1-9"/></>,
  // 12 · March calendar and currency bundles
  <><path d="M43 44h77v62H43zM54 35h6v14h-6zm49 0h6v14h-6zM137 80l36-9 20 11-36 12zM137 85l20 12 36-11v7l-36 12-20-13z"/><path className="cut" d="M50 57h63v43H50z"/><path d="M57 64h8v6h-8zm14 0h8v6h-8zm14 0h8v6h-8zm14 0h8v6h-8zM57 77h8v6h-8zm14 0h8v6h-8zm28 0h8v6h-8z"/><circle className="stamp" cx="89" cy="80" r="7"/><path className="mark" d="M137 68l24-18h23"/></>,
  // 13 · Central-bank speaking lectern
  <><path d="M68 65h77l-10 16h-13v22h19v9H74v-9h18V81H78zM100 59V44l18-10 3 5-16 8v12z"/><ellipse cx="123" cy="36" rx="9" ry="5" transform="rotate(-23 123 36)"/><path className="mark" d="M46 86h13m-19-15h20m91-11 14-10m-10 17h23"/><path className="stamp" d="M149 84l10-8 10 7 15-10v11l-15 10-10-7-10 8z"/></>,
  // 14 · Rising rate steps and a falling market strip
  <><path d="M49 111V92h30V76h30V58h30V38h34v73z"/><path className="etch" d="M57 101h26m3-17h26m5-17h26m2-18h21"/><path className="stamp" d="M43 40h17l25 19 16-5 34 36 14-1-6 19-22-5 8-8-30-30-17 5z"/></>,
  // 15 · Long clock over stacked bonds
  <><path d="M51 81h116v9H51zm6 12h116v8H57zm-9 11h116v7H48z"/><circle cx="106" cy="57" r="31"/><circle className="cut" cx="106" cy="57" r="24"/><path d="M104 38h4v18l12 7-2 4-14-8z"/><path className="stamp" d="M55 54h16v6H55zm89 0h19v6h-19z"/></>,
  // 16 · Circuit breaker and falling quote strip
  <><path d="M48 42h72v65H48zm81 8h46v42h-46zM136 94h33v10h-33z"/><path className="cut" d="M55 49h58v44H55zm80 7h34v27h-34z"/><path className="mark" d="M60 57l12 9 11-2 17 18h8"/><path d="M147 59h9v12h-9z"/><path className="stamp" d="M154 64l25 13-5 9-25-14z"/></>,
  // 17 · Volatility seismograph
  <><path d="M39 70h40v40H39zm104 0h39v40h-39zM67 84h87v20H67z"/><path className="cut" d="M80 87h61v12H80z"/><circle className="stamp" cx="58" cy="89" r="11"/><circle className="stamp" cx="162" cy="89" r="11"/><path className="mark" d="M42 58h28l12-13 13 16 12-25 13 30 11-18 9 10h42"/></>,
  // 18 · Import crate stamped at a tariff booth
  <><path d="M38 76h54v33H38zm59 5h58v28H97zM157 65h28v44h-28zM149 59l23-16 23 16z"/><path className="etch" d="M44 82l42 21m0-21-42 21m59-16 46 16m-46 0 46-16"/><path className="stamp" d="M78 40h48v8H78zm12 11h45v7H90z"/><path className="cut" d="M166 72h11v14h-11z"/></>,
  // 19 · Ballot box and split market signal
  <><path d="M51 69h87v42H51zM46 60h97v10H46zM71 41l36-12 12 27H77z"/><path className="etch" d="M70 81h46m-46 9h46m-46 9h27"/><path className="stamp" d="M151 78h14V64h9v14h15v8h-38zm0 9h25v7h-25z"/></>,
  // 20 · Supply gate and parts awaiting clearance
  <><path d="M41 110V63h9v47zm129 0V63h9v47zM38 55h144v11H38zM57 77h38v32H57zm70 8h33v24h-33z"/><path className="etch" d="M63 82h26v17H63zm69 8h23v14h-23z"/><path className="stamp" d="M54 68h112v9H54z"/><path className="mark" d="M106 83v20m-5-15 10 10m0-10-10 10"/></>,
  // 21 · Platform storefront inside a marked window
  <><path d="M63 35h84q7 0 7 7v63q0 7-7 7H63q-7 0-7-7V42q0-7 7-7z"/><path className="cut" d="M63 46h84v52H63z"/><path d="M78 71h49v22H78zM74 68l7-14h42l8 14z"/><path className="etch" d="M89 74v16m25-16v16"/><path className="stamp" d="M139 58h42v29h-17l-10 8v-8h-15z"/><path className="etch" d="M149 68h22m-22 8h15"/></>,
  // 22 · Fractured chip across two pin banks
  <><path d="M63 49h35l9 15-10 9 13 10-14 18H63zM110 49h47v52h-52l14-19-13-9 10-8zM48 53h12v6H48zm0 14h12v6H48zm0 14h12v6H48zm0 14h12v6H48zm112-42h12v6h-12zm0 14h12v6h-12zm0 14h12v6h-12zm0 14h12v6h-12zM72 36h6v11h-6zm15 0h6v11h-6zm49 0h6v11h-6zm-62 68h6v10h-6zm57 0h6v10h-6z"/><path className="stamp" d="M76 62h21l4 6-12 8 10 8-4 5H76zm49 0h20v27h-22l4-8-12-8z"/></>,
  // 23 · Compute rack and an earnings ledger
  <><path d="M47 46h62v66H47zM65 36h26v8H65zM127 49h49v55h-49zM119 56h6v51h46v5h-52z"/><path className="etch" d="M54 58h48M54 74h48m-48 17h48m-43 8h6m-6-17h6m-6-16h6M135 60h33m-33 10h33m-33 10h20"/><path className="stamp" d="M131 85h52v18h-52z"/><path className="etch" d="M137 95h39"/></>,
  // 24 · Coupon clipped under falling rates
  <><path d="M47 48h89v18a9 9 0 0 0 0 18v18H47V84a9 9 0 0 0 0-18z"/><path className="etch" d="M61 63h32m-32 12h22m-22 12h32m15-35v8m0 6v8m0 6v8m0 6v5"/><path className="stamp" d="M156 41h10v42h13l-18 20-18-20h13z"/></>,
  // 25 · Fuel pump with a lower quote
  <><path d="M52 108V46q0-7 7-7h46q7 0 7 7v62zm-7 0h74v6H45z"/><path className="cut" d="M60 49h44v23H60z"/><path className="mark" d="M112 60c28-6 3 40 27 44 12 2 12-7 12-16V59"/><path className="stamp" d="M159 45h10v36h12l-17 16-17-16h12z"/><path d="M66 58h32v5H66z"/></>,
  // 26 · Tanker channel and climbing oil quote
  <><path d="M42 86h135l-17 20H62zM59 63h28v21H59zm8-12h10v10H67zM92 74h25v10H92zm30 0h24v10h-24zm29 0h15v10h-15z"/><path className="etch" d="M66 72h14m-8 4v6"/><path className="mark" d="M97 64l19-11 16 3 17-12h25M45 112q17-5 33 0t33 0 33 0 33 0"/><path className="stamp" d="M163 33l22 11-22 11z"/></>,
]

export function CardFace({ id, compact = false }: { id: number; compact?: boolean }) {
  const card = CARDS[id]
  const [tint, glyph] = card ? types[card.type] : ['var(--ash)', 'M6 10h8']
  return <span className={`battle-card${compact ? ' battle-card--compact' : ''}`}
    style={{ '--card-accent': tint } as CSSProperties}>
    <span className="battle-type">
      <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d={glyph} /></svg>
      {card?.type ?? '유형 미확인'}
    </span>
    <svg className="battle-card-art" viewBox="0 0 220 130" aria-hidden="true">
      <path className="stamp" opacity=".2" d="M0 112l45-23 44 12 51-16 80 27v18H0z" />
      <path className="battle-print" d="M7 110h24m161 0h21M14 100h12m170 0h10M0 121h220M18 118l-12 12m24-12-12 12m24-12-12 12m24-12-12 12m24-12-12 12m24-12-12 12m24-12-12 12m24-12-12 12m24-12-12 12m24-12-12 12m24-12-12 12m24-12-12 12m24-12-12 12m24-12-12 12m24-12-12 12m24-12-12 12m24-12-12 12" />
      {scenes[id] ?? <path d="M79 44h62v53H79z" />}
    </svg>
    <strong className="battle-card-title">{card?.name ?? '카드 정보 없음'}</strong>
  </span>
}
