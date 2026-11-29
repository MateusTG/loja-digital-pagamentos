import { describe, expect, it } from 'vitest'
import { formatCents, formatCountdown, paymentStatusInfo } from './format'
import type { PaymentStatus } from '../types'

// Intl usa espaço não separável entre "R$" e o número.
const normalize = (s: string) => s.replace(/\s/g, ' ')

describe('formatação', () => {
  it('formata centavos em reais', () => {
    expect(normalize(formatCents(4990))).toBe('R$ 49,90')
    expect(normalize(formatCents(199990))).toBe('R$ 1.999,90')
    expect(normalize(formatCents(1))).toBe('R$ 0,01')
  })

  it('formata a contagem regressiva e nunca fica negativa', () => {
    expect(formatCountdown(30 * 60_000)).toBe('30:00')
    expect(formatCountdown(65_500)).toBe('01:05')
    expect(formatCountdown(-5_000)).toBe('00:00')
  })

  it('tem rótulo e descrição para todos os status de pagamento', () => {
    const statuses: PaymentStatus[] = ['PENDING', 'APPROVED', 'DECLINED', 'FAILED', 'EXPIRED', 'CANCELED', 'REFUNDED']
    for (const status of statuses) {
      expect(paymentStatusInfo[status].label).toBeTruthy()
      expect(paymentStatusInfo[status].description).toBeTruthy()
    }
    expect(paymentStatusInfo.APPROVED.tone).toBe('success')
    expect(paymentStatusInfo.PENDING.tone).toBe('warning')
  })
})
