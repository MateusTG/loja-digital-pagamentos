import { useCallback, useEffect, useRef, useState } from 'react'
import { api, errorMessage } from '../lib/api'
import type { Payment } from '../types'

const POLL_INTERVAL_MS = 4000

/**
 * Carrega o pagamento e, enquanto estiver PENDING, consulta a API a cada 4s (polling).
 * Pausa quando a aba está em segundo plano e para sozinho quando o status vira final.
 */
export function usePayment(paymentId: string) {
  const [payment, setPayment] = useState<Payment | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [notFound, setNotFound] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const load = useCallback(
    async (signal?: AbortSignal) => {
      try {
        const data = await api.getPayment(paymentId, signal)
        setPayment(data)
        setError(null)
        return data
      } catch (e) {
        if (signal?.aborted) return null
        if (e && typeof e === 'object' && 'status' in e && (e.status === 404 || e.status === 400)) setNotFound(true)
        else setError(errorMessage(e))
        return null
      }
    },
    [paymentId],
  )

  const isPending = payment?.status === 'PENDING'

  // Carga inicial (a página é remontada com key={paymentId}, então o estado começa limpo)
  useEffect(() => {
    const controller = new AbortController()
    load(controller.signal)
    return () => controller.abort()
  }, [load])

  // Polling enquanto pendente
  useEffect(() => {
    if (!isPending) return
    let cancelled = false
    const controller = new AbortController()

    const tick = async () => {
      if (cancelled) return
      if (document.visibilityState === 'visible') await load(controller.signal)
      if (!cancelled) timer.current = setTimeout(tick, POLL_INTERVAL_MS)
    }
    timer.current = setTimeout(tick, POLL_INTERVAL_MS)

    // Voltou para a aba: atualiza na hora.
    const onVisible = () => document.visibilityState === 'visible' && load(controller.signal)
    document.addEventListener('visibilitychange', onVisible)

    return () => {
      cancelled = true
      controller.abort()
      if (timer.current) clearTimeout(timer.current)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [isPending, load])

  return { payment, setPayment, error, notFound, reload: load }
}
