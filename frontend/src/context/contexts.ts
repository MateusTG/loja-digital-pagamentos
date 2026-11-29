import { createContext } from 'react'
import type { User } from '../types'

// Os objetos de contexto ficam separados dos providers (componentes) para o Fast Refresh do Vite funcionar.

export type AuthState = {
  user: User | null
  /** true enquanto valida o token salvo (evita "piscar" a tela de login). */
  loading: boolean
  login: (email: string, password: string) => Promise<User>
  register: (input: { name: string; email: string; password: string; phoneNumber?: string }) => Promise<User>
  logout: () => void
}

export const AuthContext = createContext<AuthState | null>(null)

export type ToastApi = {
  success: (message: string) => void
  error: (message: string) => void
  info: (message: string) => void
}

export const ToastContext = createContext<ToastApi | null>(null)
