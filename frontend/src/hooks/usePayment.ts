import { useCallback, useEffect, useRef, useState } from 'react'
import { ApiError, api, errorMessage } from '../lib/api'
import type { Payment } from '../types'

const POLL_INTERVAL_MS = 4000

type FetchResult =
  | { kind: 'ok'; payment: Payment }
  | { kind: 'not-found' }
  | { kind: 'error'; message: string }
  | { kind: 'aborted' }

/** Busca o pagamento e traduz o resultado, sem mexer em estado (fácil de testar e de compor). */
export async function fetchPayment(paymentId: string, signal?: AbortSignal): Promise<FetchResult> {
  try {
    return { kind: 'ok', payment: await api.getPayment(paymentId, signal) }
  } catch (e) {
    if (signal?.aborted) return { kind: 'aborted' }
    if (e instanceof ApiError && (e.status === 404 || e.status === 400)) return { kind: 'not-found' }
    return { kind: 'error', message: errorMessage(e) }
  }
}

/**
 * Carrega o pagamento e, enquanto estiver PENDING, consulta a API a cada 4s (polling).
 * Pausa quando a aba está em segundo plano e para sozinho quando o status vira final.
 */
export function usePayment(paymentId: string) {
  const [payment, setPayment] = useState<Payment | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [notFound, setNotFound] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const apply = useCallback((result: FetchResult) => {
    if (result.kind === 'ok') {
      setPayment(result.payment)
      setError(null)
    } else if (result.kind === 'not-found') {
      setNotFound(true)
    } else if (result.kind === 'error') {
      // Mantém o último status conhecido na tela e mostra o aviso.
      setError(result.message)
    }
  }, [])

  const reload = useCallback(() => fetchPayment(paymentId).then(apply), [paymentId, apply])

  const isPending = payment?.status === 'PENDING'

  // Carga inicial (a página é remontada com key={paymentId}, então o estado começa limpo)
  useEffect(() => {
    const controller = new AbortController()
    fetchPayment(paymentId, controller.signal).then(apply)
    return () => controller.abort()
  }, [paymentId, apply])

  // Polling enquanto pendente
  useEffect(() => {
    if (!isPending) return
    let cancelled = false
    const controller = new AbortController()

    const tick = async () => {
      if (cancelled) return
      if (document.visibilityState === 'visible') apply(await fetchPayment(paymentId, controller.signal))
      if (!cancelled) timer.current = setTimeout(tick, POLL_INTERVAL_MS)
    }
    timer.current = setTimeout(tick, POLL_INTERVAL_MS)

    // Voltou para a aba: atualiza na hora.
    const onVisible = () => {
      if (document.visibilityState === 'visible') fetchPayment(paymentId, controller.signal).then(apply)
    }
    document.addEventListener('visibilitychange', onVisible)

    return () => {
      cancelled = true
      controller.abort()
      if (timer.current) clearTimeout(timer.current)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [isPending, paymentId, apply])

  return { payment, setPayment, error, notFound, reload }
}
