import { QRCodeSVG } from 'qrcode.react'
import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useToast } from '../hooks/useToast'
import { usePayment } from '../hooks/usePayment'
import { api, errorMessage } from '../lib/api'
import { eventSourceLabel, formatCents, formatCountdown, formatDateTime, formatTime, paymentStatusInfo } from '../lib/format'
import type { Payment, PaymentStatus } from '../types'
import { StatusBadge } from '../components/StatusBadge'
import { Alert, Button, ButtonLink, Card, LoadingBlock, PageState } from '../components/ui'

function useCountdown(target: string, active: boolean) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!active) return
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [active])
  return new Date(target).getTime() - now
}

async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    // Fallback para navegadores/contextos sem a Clipboard API (ex.: http fora de localhost).
    const textarea = document.createElement('textarea')
    textarea.value = text
    textarea.style.position = 'fixed'
    textarea.style.opacity = '0'
    document.body.appendChild(textarea)
    textarea.select()
    const ok = document.execCommand('copy')
    document.body.removeChild(textarea)
    return ok
  }
}

function PixPanel({ payment, onExpired }: { payment: Payment; onExpired: () => void }) {
  const toast = useToast()
  const [copied, setCopied] = useState(false)
  const remaining = useCountdown(payment.expiresAt, true)
  const expiredNotified = useRef(false)

  useEffect(() => {
    if (remaining <= 0 && !expiredNotified.current) {
      expiredNotified.current = true
      onExpired()
    }
  }, [remaining, onExpired])

  if (!payment.pixCode) return null

  const handleCopy = async () => {
    if (await copyToClipboard(payment.pixCode!)) {
      setCopied(true)
      toast.success('Código Pix copiado!')
      setTimeout(() => setCopied(false), 2500)
    } else {
      toast.error('Não foi possível copiar. Selecione o código manualmente.')
    }
  }

  return (
    <div className="grid gap-6 sm:grid-cols-[auto_1fr] sm:items-center">
      <div className="mx-auto rounded-2xl border border-slate-200 bg-white p-3">
        <QRCodeSVG value={payment.pixCode} size={184} marginSize={1} title="QR Code do Pix" />
      </div>
      <div>
        <p className="text-sm text-slate-600">Escaneie o QR Code no app do seu banco ou use o Pix Copia e Cola:</p>
        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <input
            readOnly
            value={payment.pixCode}
            onFocus={(e) => e.target.select()}
            aria-label="Código Pix copia e cola"
            className="min-w-0 flex-1 truncate rounded-lg border border-slate-300 bg-slate-50 px-3 py-2.5 font-mono text-xs text-slate-700"
          />
          <Button variant={copied ? 'success' : 'primary'} onClick={handleCopy}>
            {copied ? '✓ Copiado' : 'Copiar código'}
          </Button>
        </div>
        <p className="mt-3 text-sm text-slate-600">
          Expira em <strong className="font-mono text-slate-900">{formatCountdown(remaining)}</strong>
        </p>
        <div className="mt-3 h-1 overflow-hidden rounded-full bg-amber-100" aria-hidden="true">
          <div className="animate-progress h-full w-2/5 rounded-full bg-amber-400" />
        </div>
        <p className="mt-2 text-xs text-slate-500">Aguardando a confirmação do pagamento. Esta página atualiza sozinha.</p>
      </div>
    </div>
  )
}

/** Painel do sandbox: simula o cliente pagando ou o banco recusando. */
function SandboxPanel({ busy, onSimulate }: { busy: null | 'approved' | 'declined' | 'cancel'; onSimulate: (o: 'approved' | 'declined') => void }) {
  return (
    <div className="rounded-xl border border-dashed border-amber-300 bg-amber-50 p-4">
      <p className="text-sm font-semibold text-amber-900">Ambiente de testes</p>
      <p className="mt-0.5 text-sm text-amber-800">
        Como o Pix é simulado, use os botões abaixo para simular o desfecho no gateway.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button variant="success" loading={busy === 'approved'} disabled={busy !== null} onClick={() => onSimulate('approved')}>
          Simular pagamento aprovado
        </Button>
        <Button variant="danger" loading={busy === 'declined'} disabled={busy !== null} onClick={() => onSimulate('declined')}>
          Simular recusa
        </Button>
      </div>
    </div>
  )
}

function Timeline({ payment }: { payment: Payment }) {
  if (!payment.events?.length) return null
  return (
    <Card className="p-5 sm:p-6">
      <h2 className="font-semibold text-slate-900">Linha do tempo</h2>
      <ol className="mt-4 space-y-4 border-l-2 border-slate-100 pl-5">
        {payment.events.map((event, index) => (
          <li key={index} className="relative">
            <span className="absolute -left-[27px] top-1 h-3 w-3 rounded-full border-2 border-white bg-indigo-500 ring-2 ring-indigo-100" />
            <p className="text-sm font-medium text-slate-900">
              {index === 0 ? 'Pix gerado' : paymentStatusInfo[event.toStatus].label}
            </p>
            <p className="text-xs text-slate-500">
              {formatTime(event.createdAt)} · {eventSourceLabel[event.source]}
            </p>
          </li>
        ))}
      </ol>
    </Card>
  )
}

const failedStatuses: PaymentStatus[] = ['DECLINED', 'FAILED', 'EXPIRED', 'CANCELED']

export function PaymentPage() {
  const { paymentId = '' } = useParams()
  const toast = useToast()
  const { payment, setPayment, error, notFound, reload } = usePayment(paymentId)
  const [busy, setBusy] = useState<null | 'approved' | 'declined' | 'cancel'>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const previousStatus = useRef<PaymentStatus | null>(null)

  // Avisa quando o status muda (ex.: o polling detectou a aprovação).
  useEffect(() => {
    if (!payment) return
    const prev = previousStatus.current
    previousStatus.current = payment.status
    if (prev === 'PENDING' && payment.status !== 'PENDING') {
      if (payment.status === 'APPROVED') toast.success('Pagamento confirmado! Seu produto foi liberado.')
      else toast.info(paymentStatusInfo[payment.status].description)
    }
  }, [payment, toast])

  const runAction = async (kind: 'approved' | 'declined' | 'cancel') => {
    setBusy(kind)
    setActionError(null)
    try {
      const updated = kind === 'cancel' ? await api.cancelPayment(paymentId) : await api.simulatePayment(paymentId, kind)
      setPayment(updated)
    } catch (e) {
      setActionError(errorMessage(e))
      reload() // o status pode ter mudado por outro caminho (ex.: webhook)
    } finally {
      setBusy(null)
    }
  }

  const handleCancel = () => {
    if (window.confirm('Cancelar este Pix? Você poderá gerar um novo depois.')) runAction('cancel')
  }

  if (notFound) {
    return (
      <PageState
        title="Pagamento não encontrado"
        description="Ele não existe ou pertence a outra conta."
        action={<ButtonLink to="/meus-pedidos">Ver meus pedidos</ButtonLink>}
      />
    )
  }
  if (!payment && error) {
    return <PageState title="Não foi possível carregar o pagamento" description={error} action={<Button onClick={() => reload()}>Tentar novamente</Button>} />
  }
  if (!payment) return <LoadingBlock label="Carregando pagamento..." />

  const info = paymentStatusInfo[payment.status]
  const isPending = payment.status === 'PENDING'
  const isPaid = payment.status === 'APPROVED'
  const isFailed = failedStatuses.includes(payment.status)

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to="/meus-pedidos" className="text-sm font-medium text-slate-600 hover:text-slate-900">
          ← Meus pedidos
        </Link>
        <p className="text-xs text-slate-500">
          Pedido <span className="font-mono">#{payment.orderId.slice(0, 8)}</span> · {formatDateTime(payment.createdAt)}
        </p>
      </div>

      <Card className="overflow-hidden">
        <div
          className={`px-5 py-5 sm:px-6 ${
            isPaid ? 'bg-emerald-50' : isFailed ? 'bg-slate-50' : 'bg-white'
          } border-b border-slate-100`}
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <StatusBadge status={payment.status} size="md" />
              <h1 className="mt-3 text-xl font-bold text-slate-900 sm:text-2xl">
                {isPaid ? 'Pagamento confirmado!' : isPending ? 'Pague com Pix para concluir' : info.label}
              </h1>
              <p className="mt-1 text-sm text-slate-600">{info.description}</p>
            </div>
            <div className="text-right">
              <p className="text-xs text-slate-500">Total</p>
              <p className="text-2xl font-bold text-slate-900">{formatCents(payment.amountCents)}</p>
            </div>
          </div>
          {/* Leitores de tela anunciam a mudança de status */}
          <p className="sr-only" aria-live="polite">
            Status do pagamento: {info.label}
          </p>
        </div>

        <div className="space-y-5 p-5 sm:p-6">
          <div className="flex items-center gap-4">
            <img src={payment.product.imageUrl} alt="" className="h-14 w-20 shrink-0 rounded-lg object-cover" />
            <div className="min-w-0">
              <p className="font-medium text-slate-900">{payment.product.name}</p>
              <p className="text-xs text-slate-500">Pagamento via Pix</p>
            </div>
          </div>

          {error && <Alert tone="warning">Sem conexão no momento. Tentando atualizar novamente...</Alert>}
          {actionError && <Alert>{actionError}</Alert>}

          {isPending && (
            <>
              <PixPanel payment={payment} onExpired={() => reload()} />
              <SandboxPanel busy={busy} onSimulate={runAction} />
              <div className="flex justify-end">
                <Button variant="ghost" onClick={handleCancel} loading={busy === 'cancel'} disabled={busy !== null}>
                  Cancelar pagamento
                </Button>
              </div>
            </>
          )}

          {isPaid && (
            <div className="rounded-xl border border-emerald-200 bg-white p-5">
              <p className="font-semibold text-emerald-900">Seu acesso está liberado 🎉</p>
              <p className="mt-1 text-sm text-slate-600">
                Enviamos também as instruções de acesso para o seu e-mail.
              </p>
              <Button
                variant="success"
                className="mt-4"
                onClick={() => toast.info('Demonstração: aqui o download do produto seria iniciado.')}
              >
                Acessar conteúdo
              </Button>
            </div>
          )}

          {isFailed && (
            <div className="flex flex-wrap gap-3">
              <ButtonLink to={`/checkout/${payment.product.id}`}>Tentar novamente</ButtonLink>
              <ButtonLink to="/" variant="secondary">
                Ver outros produtos
              </ButtonLink>
            </div>
          )}
        </div>
      </Card>

      <Timeline payment={payment} />
    </div>
  )
}
