import type { AuthResult, Payment, Product, User } from '../types'

/**
 * Cliente HTTP da API. Em dev o Vite faz proxy de /api para o back-end;
 * em produção o nginx faz o mesmo. VITE_API_URL permite apontar para outra origem.
 */
const BASE_URL = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '')
const TOKEN_KEY = 'estante:token'

export const tokenStorage = {
  get: () => {
    try {
      return localStorage.getItem(TOKEN_KEY)
    } catch {
      return null
    }
  },
  set: (token: string) => {
    try {
      localStorage.setItem(TOKEN_KEY, token)
    } catch {
      /* modo privado: segue só em memória */
    }
  },
  clear: () => {
    try {
      localStorage.removeItem(TOKEN_KEY)
    } catch {
      /* ignora */
    }
  },
}

export type FieldIssue = { path: string; message: string }

/** Erro padronizado: o back-end sempre responde { error, message, issues? }. */
export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly issues: FieldIssue[]

  constructor(status: number, code: string, message: string, issues: FieldIssue[] = []) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.issues = issues
  }

  /** Erros de validação no formato { campo: mensagem }, para mostrar ao lado de cada input. */
  fieldErrors(): Record<string, string> {
    return Object.fromEntries(this.issues.map((issue) => [issue.path, issue.message]))
  }
}

/** Chamado quando a API responde 401 numa rota autenticada (token expirado). */
let onUnauthorized: (() => void) | null = null
export const setUnauthorizedHandler = (handler: (() => void) | null) => {
  onUnauthorized = handler
}

type RequestOptions = { method?: string; body?: unknown; auth?: boolean; signal?: AbortSignal }

async function request<T>(path: string, { method = 'GET', body, auth = false, signal }: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  const token = tokenStorage.get()
  if (auth && token) headers.Authorization = `Bearer ${token}`

  let res: Response
  try {
    res = await fetch(`${BASE_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
    })
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error
    throw new ApiError(0, 'NETWORK_ERROR', 'Não foi possível conectar ao servidor. Verifique sua conexão.')
  }

  if (res.status === 204) return undefined as T

  const data: unknown = await res.json().catch(() => null)

  if (!res.ok) {
    const payload = (data ?? {}) as { error?: string; message?: string; issues?: FieldIssue[] }
    if (res.status === 401 && auth) onUnauthorized?.()
    throw new ApiError(
      res.status,
      payload.error ?? 'UNKNOWN_ERROR',
      payload.message ?? friendlyStatusMessage(res.status),
      payload.issues ?? [],
    )
  }

  return data as T
}

function friendlyStatusMessage(status: number): string {
  if (status >= 500) return 'O servidor teve um problema. Tente novamente em instantes.'
  if (status === 429) return 'Muitas requisições. Aguarde um instante.'
  return 'Não foi possível concluir a operação.'
}

export const api = {
  register: (input: { name: string; email: string; password: string; phoneNumber?: string }) =>
    request<AuthResult>('/api/auth/register', { method: 'POST', body: input }),
  login: (input: { email: string; password: string }) =>
    request<AuthResult>('/api/auth/login', { method: 'POST', body: input }),
  me: () => request<User>('/api/auth/me', { auth: true }),

  listProducts: (signal?: AbortSignal) => request<Product[]>('/api/products', { signal }),
  getProduct: (id: string, signal?: AbortSignal) => request<Product>(`/api/products/${encodeURIComponent(id)}`, { signal }),

  createPayment: (productId: string) =>
    request<Payment>('/api/payments', { method: 'POST', auth: true, body: { productId, method: 'pix' } }),
  listPayments: (signal?: AbortSignal) => request<Payment[]>('/api/payments', { auth: true, signal }),
  getPayment: (id: string, signal?: AbortSignal) =>
    request<Payment>(`/api/payments/${encodeURIComponent(id)}`, { auth: true, signal }),
  cancelPayment: (id: string) =>
    request<Payment>(`/api/payments/${encodeURIComponent(id)}/cancel`, { method: 'POST', auth: true }),
  simulatePayment: (id: string, outcome: 'approved' | 'declined') =>
    request<Payment>(`/api/payments/${encodeURIComponent(id)}/simulate`, { method: 'POST', auth: true, body: { outcome } }),

  health: () => request<{ status: string; gateway: 'mock' | 'juntosefaz' }>('/health'),
}

/** Mensagem amigável para qualquer erro capturado. */
export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message
  return 'Algo deu errado. Tente novamente.'
}
