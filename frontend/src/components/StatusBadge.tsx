import { paymentStatusInfo, type Tone } from '../lib/format'
import type { PaymentStatus } from '../types'

const toneStyles: Record<Tone, string> = {
  warning: 'bg-amber-100 text-amber-800 ring-amber-200',
  success: 'bg-emerald-100 text-emerald-800 ring-emerald-200',
  danger: 'bg-red-100 text-red-800 ring-red-200',
  neutral: 'bg-slate-100 text-slate-700 ring-slate-200',
}

const dotStyles: Record<Tone, string> = {
  warning: 'bg-amber-500 animate-pulse',
  success: 'bg-emerald-500',
  danger: 'bg-red-500',
  neutral: 'bg-slate-400',
}

export function StatusBadge({ status, size = 'sm' }: { status: PaymentStatus; size?: 'sm' | 'md' }) {
  const info = paymentStatusInfo[status]
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full font-medium ring-1 ring-inset ${toneStyles[info.tone]} ${
        size === 'md' ? 'px-3 py-1 text-sm' : 'px-2.5 py-0.5 text-xs'
      }`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${dotStyles[info.tone]}`} aria-hidden="true" />
      {info.label}
    </span>
  )
}
