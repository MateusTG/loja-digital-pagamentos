import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError, api, errorMessage, setUnauthorizedHandler, tokenStorage } from './api'

/** Resposta JSON falsa para o fetch. */
const jsonResponse = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

/** localStorage em memória (os testes rodam no Node, sem navegador). */
function memoryStorage() {
  const data = new Map<string, string>()
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
  }
}

describe('cliente da API', () => {
  let fetchMock: ReturnType<typeof vi.fn>

  beforeEach(() => {
    fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    vi.stubGlobal('localStorage', memoryStorage())
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    setUnauthorizedHandler(null)
  })

  it('envia o token só nas rotas autenticadas', async () => {
    tokenStorage.set('meu-token')
    fetchMock.mockResolvedValue(jsonResponse(200, []))

    await api.listProducts()
    await api.listPayments()

    const publicHeaders = fetchMock.mock.calls[0]![1].headers as Record<string, string>
    const authHeaders = fetchMock.mock.calls[1]![1].headers as Record<string, string>
    expect(publicHeaders.Authorization).toBeUndefined()
    expect(authHeaders.Authorization).toBe('Bearer meu-token')
  })

  it('cria o pagamento só com productId e método (o preço é do servidor)', async () => {
    fetchMock.mockResolvedValue(jsonResponse(201, { id: 'p1' }))
    await api.createPayment('prod-1')

    const [url, init] = fetchMock.mock.calls[0]!
    expect(url).toBe('/api/payments')
    expect(init.method).toBe('POST')
    expect(JSON.parse(init.body)).toEqual({ productId: 'prod-1', method: 'pix' })
  })

  it('traduz o erro da API para ApiError com código e campos', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(400, {
        error: 'VALIDATION_ERROR',
        message: 'Dados inválidos',
        issues: [{ path: 'email', message: 'e-mail inválido' }],
      }),
    )

    const error = await api.register({ name: 'A', email: 'x', password: '1' }).catch((e: unknown) => e)
    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ status: 400, code: 'VALIDATION_ERROR', message: 'Dados inválidos' })
    expect((error as ApiError).fieldErrors()).toEqual({ email: 'e-mail inválido' })
  })

  it('mostra mensagem amigável em falha de rede', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'))
    const error = await api.listProducts().catch((e: unknown) => e)
    expect(error).toMatchObject({ status: 0, code: 'NETWORK_ERROR' })
    expect(errorMessage(error)).toMatch(/conectar ao servidor/)
  })

  it('usa mensagem genérica quando o servidor não devolve JSON', async () => {
    fetchMock.mockResolvedValue(new Response('Bad Gateway', { status: 502 }))
    const error = await api.listProducts().catch((e: unknown) => e)
    expect(error).toMatchObject({ status: 502, code: 'UNKNOWN_ERROR' })
    expect((error as ApiError).message).toMatch(/servidor teve um problema/)
  })

  it('avisa a aplicação (logout) quando uma rota autenticada responde 401', async () => {
    const onUnauthorized = vi.fn()
    setUnauthorizedHandler(onUnauthorized)
    fetchMock.mockResolvedValue(jsonResponse(401, { error: 'UNAUTHORIZED', message: 'Token ausente ou inválido' }))

    await api.me().catch(() => {})
    expect(onUnauthorized).toHaveBeenCalledOnce()

    // Login errado também é 401, mas não é sessão expirada: não desloga.
    onUnauthorized.mockClear()
    await api.login({ email: 'a@b.com', password: 'x' }).catch(() => {})
    expect(onUnauthorized).not.toHaveBeenCalled()
  })

  it('codifica o id na URL', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, {}))
    await api.getPayment('../admin')
    expect(fetchMock.mock.calls[0]![0]).toBe('/api/payments/..%2Fadmin')
  })

  it('funciona mesmo sem localStorage (modo privado)', async () => {
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('bloqueado')
      },
      setItem: () => {
        throw new Error('bloqueado')
      },
      removeItem: () => {
        throw new Error('bloqueado')
      },
    })
    expect(() => tokenStorage.set('x')).not.toThrow()
    expect(tokenStorage.get()).toBeNull()
  })
})
