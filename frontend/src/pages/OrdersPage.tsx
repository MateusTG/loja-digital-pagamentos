import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, errorMessage } from '../lib/api'
import { formatCents, formatDateTime } from '../lib/format'
import type { Payment, PaymentStatus } from '../types'
import { StatusBadge } from '../components/StatusBadge'
import { Button, ButtonLink, Card, LoadingBlock, PageState } from '../components/ui'

type Filter = 'ALL' | 'PENDING' | 'APPROVED' | 'OTHER'

const filters: { value: Filter; label: string }[] = [
  { value: 'ALL', label: 'Todos' },
  { value: 'PENDING', label: 'Pendentes' },
  { value: 'APPROVED', label: 'Pagos' },
  { value: 'OTHER', label: 'Não concluídos' },
]

const matches = (status: PaymentStatus, filter: Filter) =>
  filter === 'ALL' ? true : filter === 'OTHER' ? status !== 'PENDING' && status !== 'APPROVED' : status === filter

/** Histórico de transações do usuário. */
export function OrdersPage() {
  const [payments, setPayments] = useState<Payment[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [filter, setFilter] = useState<Filter>('ALL')
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    api
      .listPayments(controller.signal)
      .then(setPayments)
      .catch((e: unknown) => !controller.signal.aborted && setError(errorMessage(e)))
    return () => controller.abort()
  }, [reloadKey])

  const visible = useMemo(() => payments?.filter((p) => matches(p.status, filter)) ?? [], [payments, filter])
  const totalPaid = useMemo(
    () => payments?.filter((p) => p.status === 'APPROVED').reduce((sum, p) => sum + p.amountCents, 0) ?? 0,
    [payments],
  )

  if (error) {
    return (
      <PageState
        title="Não foi possível carregar seus pedidos"
        description={error}
        action={
          <Button
            onClick={() => {
              setError(null)
              setReloadKey((k) => k + 1)
            }}
          >
            Tentar novamente
          </Button>
        }
      />
    )
  }
  if (!payments) return <LoadingBlock label="Carregando pedidos..." />

  return (
    <div className="mx-auto max-w-4xl">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Meus pedidos</h1>
          <p className="mt-1 text-sm text-slate-600">
            {payments.length} {payments.length === 1 ? 'transação' : 'transações'} · {formatCents(totalPaid)} em compras pagas
          </p>
        </div>
        {payments.length > 0 && (
          <div className="flex gap-1 rounded-xl bg-slate-100 p-1" role="tablist" aria-label="Filtrar por status">
            {filters.map((f) => (
              <button
                key={f.value}
                type="button"
                role="tab"
                aria-selected={filter === f.value}
                onClick={() => setFilter(f.value)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors sm:text-sm ${
                  filter === f.value ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="mt-6">
        {payments.length === 0 ? (
          <PageState
            title="Você ainda não fez nenhum pedido"
            description="Explore o catálogo e compre seu primeiro produto digital."
            action={<ButtonLink to="/">Ver produtos</ButtonLink>}
          />
        ) : visible.length === 0 ? (
          <PageState title="Nenhum pedido neste filtro" />
        ) : (
          <Card className="divide-y divide-slate-100">
            {visible.map((payment) => (
              <Link
                key={payment.id}
                to={`/pagamentos/${payment.id}`}
                className="flex items-center gap-4 p-4 transition-colors hover:bg-slate-50 sm:p-5"
              >
                <img src={payment.product.imageUrl} alt="" className="hidden h-12 w-16 shrink-0 rounded-lg object-cover sm:block" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-slate-900">{payment.product.name}</p>
                  <p className="text-xs text-slate-500">
                    {formatDateTime(payment.createdAt)} · Pedido #{payment.orderId.slice(0, 8)}
                  </p>
                </div>
                <div className="flex flex-col items-end gap-1.5">
                  <span className="font-semibold text-slate-900">{formatCents(payment.amountCents)}</span>
                  <StatusBadge status={payment.status} />
                </div>
              </Link>
            ))}
          </Card>
        )}
      </div>
    </div>
  )
}
