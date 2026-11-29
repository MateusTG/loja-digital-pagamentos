import type { OrderStatus, PaymentEventSource, PaymentStatus } from '../types'

const currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const dateTime = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
const time = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })

/** A API trabalha em centavos (inteiro). */
export const formatCents = (cents: number) => currency.format(cents / 100)
export const formatDateTime = (iso: string) => dateTime.format(new Date(iso))
export const formatTime = (iso: string) => time.format(new Date(iso))

export type Tone = 'warning' | 'success' | 'danger' | 'neutral'

export const paymentStatusInfo: Record<PaymentStatus, { label: string; tone: Tone; description: string }> = {
  PENDING: { label: 'Aguardando pagamento', tone: 'warning', description: 'Pague o Pix para liberar seu produto.' },
  APPROVED: { label: 'Pago', tone: 'success', description: 'Pagamento confirmado. Seu produto está liberado!' },
  DECLINED: { label: 'Recusado', tone: 'danger', description: 'O pagamento foi recusado. Você pode tentar de novo.' },
  FAILED: { label: 'Falhou', tone: 'danger', description: 'Houve uma falha no pagamento. Tente novamente.' },
  EXPIRED: { label: 'Expirado', tone: 'neutral', description: 'O prazo do Pix acabou. Gere um novo para comprar.' },
  CANCELED: { label: 'Cancelado', tone: 'neutral', description: 'Este pagamento foi cancelado.' },
  REFUNDED: { label: 'Estornado', tone: 'neutral', description: 'O valor foi devolvido.' },
}

export const orderStatusLabel: Record<OrderStatus, string> = {
  PENDING: 'Pedido em aberto',
  PAID: 'Pedido pago',
  FAILED: 'Pedido não concluído',
  CANCELED: 'Pedido cancelado',
}

export const eventSourceLabel: Record<PaymentEventSource, string> = {
  SYSTEM: 'Sistema',
  POLLING: 'Consulta ao gateway',
  WEBHOOK: 'Notificação do gateway',
  SIMULATION: 'Simulação (sandbox)',
}

/** "04:59" a partir de milissegundos. */
export function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000))
  const minutes = String(Math.floor(total / 60)).padStart(2, '0')
  const seconds = String(total % 60).padStart(2, '0')
  return `${minutes}:${seconds}`
}
