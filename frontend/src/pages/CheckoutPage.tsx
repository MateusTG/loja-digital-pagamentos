import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { useToast } from '../hooks/useToast'
import { ApiError, api, errorMessage } from '../lib/api'
import { formatCents } from '../lib/format'
import type { Product } from '../types'
import { Alert, Button, ButtonLink, Card, LoadingBlock, PageState } from '../components/ui'

/** Formulário que inicia a transação: confirma produto, comprador e forma de pagamento. */
export function CheckoutPage() {
  const { productId = '' } = useParams()
  const { user } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const [product, setProduct] = useState<Product | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [accepted, setAccepted] = useState(false)
  const [acceptError, setAcceptError] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    api
      .getProduct(productId, controller.signal)
      .then(setProduct)
      .catch((e: unknown) => {
        if (controller.signal.aborted) return
        setLoadError(e instanceof ApiError && (e.status === 404 || e.status === 400) ? 'not-found' : errorMessage(e))
      })
    return () => controller.abort()
  }, [productId])

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (!accepted) {
      setAcceptError(true)
      return
    }
    setSubmitError(null)
    setSubmitting(true)
    try {
      const payment = await api.createPayment(productId)
      toast.success('Pix gerado! Agora é só pagar.')
      navigate(`/pagamentos/${payment.id}`, { replace: true })
    } catch (error) {
      setSubmitError(errorMessage(error))
      setSubmitting(false)
    }
  }

  if (loadError === 'not-found') {
    return (
      <PageState
        title="Produto indisponível"
        description="Este produto não existe ou saiu do catálogo."
        action={<ButtonLink to="/">Ver produtos</ButtonLink>}
      />
    )
  }
  if (loadError) {
    return <PageState title="Não foi possível carregar o produto" description={loadError} action={<ButtonLink to="/">Voltar</ButtonLink>} />
  }
  if (!product || !user) return <LoadingBlock />

  return (
    <div className="mx-auto max-w-4xl">
      <Link to="/" className="text-sm font-medium text-slate-600 hover:text-slate-900">
        ← Continuar comprando
      </Link>
      <h1 className="mt-3 text-2xl font-bold text-slate-900">Finalizar compra</h1>

      <form onSubmit={handleSubmit} noValidate className="mt-6 grid gap-6 lg:grid-cols-5">
        <div className="space-y-6 lg:col-span-3">
          <Card className="p-5 sm:p-6">
            <h2 className="font-semibold text-slate-900">1. Seus dados</h2>
            <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-slate-500">Nome</dt>
                <dd className="font-medium text-slate-900">{user.name}</dd>
              </div>
              <div>
                <dt className="text-slate-500">E-mail de entrega</dt>
                <dd className="break-all font-medium text-slate-900">{user.email}</dd>
              </div>
            </dl>
          </Card>

          <Card className="p-5 sm:p-6">
            <fieldset>
              <legend className="font-semibold text-slate-900">2. Forma de pagamento</legend>
              <label className="mt-4 flex cursor-pointer items-center gap-3 rounded-xl border-2 border-indigo-500 bg-indigo-50/50 p-4">
                <input type="radio" name="method" value="pix" checked readOnly className="h-4 w-4 accent-indigo-600" />
                <span className="flex-1">
                  <span className="block font-medium text-slate-900">Pix</span>
                  <span className="block text-sm text-slate-600">Aprovação em segundos. O código vale por 30 minutos.</span>
                </span>
                <span className="rounded-md bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-800">Instantâneo</span>
              </label>
            </fieldset>
          </Card>
        </div>

        <div className="lg:col-span-2">
          <Card className="p-5 sm:p-6 lg:sticky lg:top-24">
            <h2 className="font-semibold text-slate-900">Resumo</h2>
            <div className="mt-4 flex gap-4">
              <img src={product.imageUrl} alt="" className="h-16 w-24 shrink-0 rounded-lg object-cover" />
              <div className="min-w-0">
                <p className="font-medium text-slate-900">{product.name}</p>
                <p className="mt-0.5 text-xs text-slate-500">Produto digital · acesso imediato</p>
              </div>
            </div>
            <dl className="mt-5 space-y-2 border-t border-slate-100 pt-4 text-sm">
              <div className="flex justify-between">
                <dt className="text-slate-600">Subtotal</dt>
                <dd>{formatCents(product.priceCents)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-600">Entrega</dt>
                <dd className="text-emerald-700">Grátis (digital)</dd>
              </div>
              <div className="flex justify-between border-t border-slate-100 pt-3 text-base font-bold">
                <dt>Total</dt>
                <dd>{formatCents(product.priceCents)}</dd>
              </div>
            </dl>

            <label className="mt-5 flex items-start gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={accepted}
                onChange={(e) => {
                  setAccepted(e.target.checked)
                  setAcceptError(false)
                }}
                aria-invalid={acceptError}
                className="mt-0.5 h-4 w-4 accent-indigo-600"
              />
              <span>Li e concordo com os termos de uso e a política de reembolso de produtos digitais.</span>
            </label>
            {acceptError && <p className="mt-1.5 text-sm text-red-600">Aceite os termos para continuar.</p>}

            {submitError && (
              <div className="mt-4">
                <Alert title="Não foi possível gerar o Pix">{submitError}</Alert>
              </div>
            )}

            <Button type="submit" full loading={submitting} className="mt-5 py-3">
              {submitting ? 'Gerando Pix...' : `Pagar ${formatCents(product.priceCents)} com Pix`}
            </Button>
            <p className="mt-3 text-center text-xs text-slate-500">🔒 O valor é calculado pelo servidor. Ambiente de testes.</p>
          </Card>
        </div>
      </form>
    </div>
  )
}
