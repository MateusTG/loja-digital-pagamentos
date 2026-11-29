import { useEffect, useState } from 'react'
import { api, errorMessage } from '../lib/api'
import { formatCents } from '../lib/format'
import type { Product } from '../types'
import { Button, ButtonLink, Card, PageState } from '../components/ui'

function ProductSkeleton() {
  return (
    <div className="animate-pulse overflow-hidden rounded-2xl border border-slate-200 bg-white">
      <div className="aspect-[3/2] bg-slate-200" />
      <div className="space-y-3 p-5">
        <div className="h-4 w-3/4 rounded bg-slate-200" />
        <div className="h-3 w-full rounded bg-slate-100" />
        <div className="h-3 w-2/3 rounded bg-slate-100" />
        <div className="h-9 w-full rounded bg-slate-200" />
      </div>
    </div>
  )
}

function ProductCard({ product }: { product: Product }) {
  return (
    <Card className="group flex flex-col overflow-hidden transition-shadow hover:shadow-md">
      <div className="aspect-[3/2] overflow-hidden bg-slate-100">
        <img
          src={product.imageUrl}
          alt=""
          loading="lazy"
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
      </div>
      <div className="flex flex-1 flex-col p-5">
        <h2 className="font-semibold text-slate-900">{product.name}</h2>
        <p className="mt-1.5 line-clamp-3 flex-1 text-sm text-slate-600">{product.description}</p>
        <div className="mt-4 flex items-end justify-between gap-3">
          <div>
            <p className="text-xs text-slate-500">à vista no Pix</p>
            <p className="text-xl font-bold text-slate-900">{formatCents(product.priceCents)}</p>
          </div>
          <ButtonLink to={`/checkout/${product.id}`}>Comprar</ButtonLink>
        </div>
      </div>
    </Card>
  )
}

export function HomePage() {
  const [products, setProducts] = useState<Product[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    api
      .listProducts(controller.signal)
      .then(setProducts)
      .catch((e: unknown) => {
        if (!controller.signal.aborted) setError(errorMessage(e))
      })
    return () => controller.abort()
  }, [reloadKey])

  return (
    <div>
      <section className="mb-10 overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-600 to-violet-600 px-6 py-10 text-white sm:px-10 sm:py-14">
        <p className="text-sm font-medium uppercase tracking-wider text-indigo-200">Produtos digitais</p>
        <h1 className="mt-2 max-w-2xl text-3xl font-bold tracking-tight sm:text-4xl">
          Conhecimento na hora: pague com Pix e receba acesso imediato.
        </h1>
        <p className="mt-3 max-w-xl text-indigo-100">
          E-books, cursos e templates para devs. Sem frete, sem espera: o acesso é liberado assim que o pagamento é confirmado.
        </p>
        <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-sm text-indigo-100">
          <li>✓ Pix com QR Code</li>
          <li>✓ Confirmação automática</li>
          <li>✓ Histórico de pedidos</li>
        </ul>
      </section>

      <div className="mb-5 flex items-baseline justify-between">
        <h2 className="text-xl font-bold text-slate-900">Catálogo</h2>
        {products && <p className="text-sm text-slate-500">{products.length} produtos</p>}
      </div>

      {error ? (
        <PageState
          title="Não foi possível carregar os produtos"
          description={error}
          action={
            <Button
              variant="secondary"
              onClick={() => {
                setError(null)
                setProducts(null)
                setReloadKey((k) => k + 1)
              }}
            >
              Tentar novamente
            </Button>
          }
        />
      ) : !products ? (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true" aria-label="Carregando produtos">
          {Array.from({ length: 3 }, (_, i) => (
            <ProductSkeleton key={i} />
          ))}
        </div>
      ) : products.length === 0 ? (
        <PageState title="Nenhum produto disponível" description="Volte mais tarde para conferir as novidades." />
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {products.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </div>
  )
}
