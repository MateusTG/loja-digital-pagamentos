import { afterEach, describe, expect, it, vi } from 'vitest'
import { fetchPayment } from './usePayment'

const jsonResponse = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

describe('fetchPayment (resultado usado pelo polling)', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('devolve o pagamento', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(200, { id: 'p1', status: 'PENDING' })))
    await expect(fetchPayment('p1')).resolves.toMatchObject({ kind: 'ok', payment: { id: 'p1' } })
  })

  it('trata 404 e id inválido (400) como "não encontrado"', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(404, { error: 'NOT_FOUND', message: 'x' })))
    await expect(fetchPayment('p1')).resolves.toEqual({ kind: 'not-found' })

    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(400, { error: 'VALIDATION_ERROR', message: 'x' })))
    await expect(fetchPayment('abc')).resolves.toEqual({ kind: 'not-found' })
  })

  it('trata falha de rede como erro temporário (mantém o último status na tela)', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
    await expect(fetchPayment('p1')).resolves.toMatchObject({ kind: 'error' })
  })

  it('ignora requisições canceladas (ex.: o usuário saiu da página)', async () => {
    const controller = new AbortController()
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(() => {
        controller.abort()
        return Promise.reject(new DOMException('aborted', 'AbortError'))
      }),
    )
    await expect(fetchPayment('p1', controller.signal)).resolves.toEqual({ kind: 'aborted' })
  })
})
