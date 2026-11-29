import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { api } from '../lib/api'

function Logo() {
  return (
    <Link to="/" className="flex items-center gap-2 font-bold text-slate-900">
      <img src="/favicon.svg" alt="" className="h-8 w-8" />
      <span className="text-lg tracking-tight">
        Estante<span className="text-indigo-600">Digital</span>
      </span>
    </Link>
  )
}

const navClass = ({ isActive }: { isActive: boolean }) =>
  `rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
    isActive ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
  }`

/** Mostra uma faixa quando o back-end está em modo sandbox/mock. */
function SandboxBanner() {
  const [mode, setMode] = useState<'mock' | 'juntosefaz' | null>(null)
  useEffect(() => {
    api.health().then((h) => setMode(h.gateway)).catch(() => setMode(null))
  }, [])
  if (!mode) return null
  return (
    <div className="bg-amber-50 px-4 py-1.5 text-center text-xs text-amber-900">
      Ambiente de testes{mode === 'mock' ? ' (gateway simulado)' : ' (sandbox Juntos Se Faz)'}: nenhum valor real é cobrado.
    </div>
  )
}

export function Layout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [menuOpen, setMenuOpen] = useState(false)

  const handleLogout = () => {
    logout()
    setMenuOpen(false)
    navigate('/')
  }

  return (
    <div className="flex min-h-screen flex-col">
      <SandboxBanner />
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
          <Logo />

          <nav className="hidden items-center gap-1 sm:flex" aria-label="Principal">
            <NavLink to="/" end className={navClass}>
              Produtos
            </NavLink>
            {user && (
              <NavLink to="/meus-pedidos" className={navClass}>
                Meus pedidos
              </NavLink>
            )}
          </nav>

          <div className="hidden items-center gap-3 sm:flex">
            {user ? (
              <>
                <span className="max-w-40 truncate text-sm text-slate-600" title={user.email}>
                  Olá, <strong className="font-semibold text-slate-900">{user.name.split(' ')[0]}</strong>
                </span>
                <button type="button" onClick={handleLogout} className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100">
                  Sair
                </button>
              </>
            ) : (
              <>
                <Link to="/entrar" className="rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100">
                  Entrar
                </Link>
                <Link to="/cadastro" className="rounded-lg bg-indigo-600 px-3 py-2 text-sm font-semibold text-white hover:bg-indigo-700">
                  Criar conta
                </Link>
              </>
            )}
          </div>

          {/* Menu mobile */}
          <button
            type="button"
            className="-mr-2 rounded-lg p-2 text-slate-700 hover:bg-slate-100 sm:hidden"
            aria-label={menuOpen ? 'Fechar menu' : 'Abrir menu'}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((open) => !open)}
          >
            <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              {menuOpen ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
            </svg>
          </button>
        </div>

        {menuOpen && (
          <nav className="border-t border-slate-200 bg-white px-4 py-3 sm:hidden" aria-label="Menu mobile">
            <div className="flex flex-col gap-1" onClick={() => setMenuOpen(false)}>
              <NavLink to="/" end className={navClass}>
                Produtos
              </NavLink>
              {user ? (
                <>
                  <NavLink to="/meus-pedidos" className={navClass}>
                    Meus pedidos
                  </NavLink>
                  <button type="button" onClick={handleLogout} className="rounded-lg px-3 py-2 text-left text-sm font-medium text-slate-600 hover:bg-slate-100">
                    Sair ({user.email})
                  </button>
                </>
              ) : (
                <>
                  <NavLink to="/entrar" className={navClass}>
                    Entrar
                  </NavLink>
                  <NavLink to="/cadastro" className={navClass}>
                    Criar conta
                  </NavLink>
                </>
              )}
            </div>
          </nav>
        )}
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
        <Outlet />
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-1 px-4 py-6 text-xs text-slate-500 sm:flex-row sm:justify-between">
          <p>Estante Digital: projeto de desafio técnico.</p>
          <p>Pagamentos via Pix processados pelo gateway Juntos Se Faz (ambiente de testes).</p>
        </div>
      </footer>
    </div>
  )
}
