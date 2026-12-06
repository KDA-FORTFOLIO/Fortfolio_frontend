import { useLayoutEffect, useRef } from 'react'
import { districtStreet } from './district.js'

export type PreviewHolding = {
  id: string
  name: string
  sector: string
  value: number
  change?: number
}

export default function DistrictPreview({ holdings, className }: { holdings: PreviewHolding[]; className: string }) {
  const host = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const container = host.current
    if (!container) return
    const controller = new AbortController()
    const street = districtStreet({ holdings, cash: 0, layout: 'scout' })
    container.innerHTML = street.markup
    const root = container.querySelector('.ff-street')
    if (root) street.mount(root, controller.signal)
    return () => controller.abort()
  }, [holdings])
  return <div ref={host} className={'district-preview ' + className} />
}
