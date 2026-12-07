import { useLayoutEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { ApiError, enter, type Entered } from './api'
import hello from './fortfolio/img/pose-hello.png'
import worry from './fortfolio/img/pose-worry.png'
import { districtStreet } from './fortfolio/street/district.js'
import { exampleHoldings } from './fortfolio/street/sample.js'
import { loadingMarkup } from './fortfolio/loading.js'

const NICKNAME = /^[가-힣A-Za-z0-9_]{2,16}$/
const PIN = /^[0-9]{4}$/
const ERRORS: Record<number, string> = {
  401: '이미 쓰는 닉네임이거나 PIN이 틀렸어요',
  422: '닉네임은 2~16자의 한글·영문·숫자·밑줄(_), PIN은 숫자 4자리예요',
  429: '잠시 후 다시 시도해 주세요',
}

const POSES = { hello, worry }
const street = districtStreet({ holdings: exampleHoldings, cash: 0, layout: 'sample' })
const TOWN = { __html: street.markup }

// 입장 전 화면은 시작 화면과 같은 예시 마을 위에 키우마와 아래 패널을 올려요.
export function Gate({ pose, title, busy, children }: { pose: keyof typeof POSES; title: ReactNode; busy?: boolean; children?: ReactNode }) {
  const village = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const root = village.current?.querySelector('.ff-street')
    if (!root) return
    const controller = new AbortController()
    street.mount(root, controller.signal)
    return () => controller.abort()
  }, [])

  return (
    <div className="ff-stage ff-hero gate" aria-busy={busy}>
      <div ref={village} className="ff-village" aria-hidden="true" dangerouslySetInnerHTML={TOWN} />
      <div className="foot">
        <div className="gate-t">
          <h2 role={busy ? 'status' : undefined}>{title}</h2>
          <img src={POSES[pose]} alt="" />
        </div>
        {children}
      </div>
    </div>
  )
}

export default function EnterScreen({ onEnter }: { onEnter: (entered: Entered) => void }) {
  const [nickname, setNickname] = useState('')
  const [pin, setPin] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  // 맥에서 붙여 넣은 한글은 자모가 풀려 있을 수 있어요.
  const name = nickname.normalize('NFC')
  const valid = NICKNAME.test(name) && PIN.test(pin)

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!valid || sending) return
    setSending(true)
    setError('')
    try {
      onEnter(await enter(name, pin))
    } catch (e) {
      setError((e instanceof ApiError && ERRORS[e.status]) || '서버에 연결하지 못했어요')
      setSending(false)
    }
  }

  return (
    <>
      <Gate pose={error ? 'worry' : 'hello'} title="내 마을에 들어가요">
        <form className="enter" onSubmit={submit} noValidate>
          <label className="srch">
            <input aria-label="닉네임" aria-describedby="enter-note" placeholder="닉네임" value={nickname} maxLength={16}
              autoComplete="username" autoCapitalize="none" spellCheck={false}
              onChange={e => { setNickname(e.target.value); setError('') }} />
          </label>
          <label className="srch pin">
            <input aria-label="PIN 숫자 4자리" placeholder="PIN 숫자 4자리" value={pin} maxLength={4}
              type="password" inputMode="numeric" autoComplete="current-password"
              onChange={e => { setPin(e.target.value.replace(/[^0-9]/g, '')); setError('') }} />
            {pin && <span className="dots" aria-hidden="true">{[0, 1, 2, 3].map(i => <i key={i} className={i < pin.length ? 'f' : undefined} />)}</span>}
          </label>
          {error
            ? <span className="enter-err" id="enter-note" role="alert">{error}</span>
            : <span className="mut" id="enter-note">닉네임은 2~16자, 한글·영문·숫자·밑줄(_)만 쓸 수 있어요</span>}
          <button type="submit" className="ff-btn ff-btn--pri" disabled={!valid || sending}>입장</button>
        </form>
      </Gate>
      {sending && <div style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: loadingMarkup('입장하는 중이에요') }} />}
    </>
  )
}
