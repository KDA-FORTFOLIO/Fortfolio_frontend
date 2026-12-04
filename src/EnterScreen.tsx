import { useState, type FormEvent } from 'react'
import { ApiError, enter, type Entered } from './api'

const NICKNAME = /^[가-힣A-Za-z0-9_]{2,16}$/
const PIN = /^[0-9]{4}$/
const ERRORS: Record<number, string> = {
  401: '이미 쓰는 닉네임이거나 PIN이 틀렸어요',
  422: '닉네임은 한글·영문·숫자·_ 2–16자, PIN은 숫자 4자리예요',
  429: '잠시 후 다시 시도해 주세요',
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
    <form className="enter" onSubmit={submit} noValidate>
      <div className="pg">
        <label className="srch">
          <input aria-label="닉네임" placeholder="닉네임" value={nickname} maxLength={16}
            autoComplete="username" autoCapitalize="none" spellCheck={false}
            onChange={e => { setNickname(e.target.value); setError('') }} />
        </label>
        <span className="mut">한글·영문·숫자·_ 2–16자</span>
        <label className="srch">
          <input aria-label="PIN 숫자 4자리" placeholder="PIN 숫자 4자리" value={pin} maxLength={4}
            type="password" inputMode="numeric" autoComplete="current-password"
            onChange={e => { setPin(e.target.value.replace(/[^0-9]/g, '')); setError('') }} />
        </label>
        {error && <span className="enter-err" role="alert">{error}</span>}
      </div>
      <div className="pf">
        <button type="submit" className="ff-btn ff-btn--pri" disabled={!valid || sending}>입장</button>
      </div>
    </form>
  )
}
