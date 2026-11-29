import { useState, type FormEvent, type ReactNode } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { useToast } from '../hooks/useToast'
import { ApiError, errorMessage } from '../lib/api'
import { fieldErrors, loginSchema, registerSchema } from '../lib/validation'
import { Alert, Button, Card, Field } from '../components/ui'

/** Para onde voltar depois do login (ex.: o checkout que exigiu login). */
function useRedirectTarget() {
  const location = useLocation()
  const from = (location.state as { from?: string } | null)?.from
  // Só caminhos internos: evita redirecionar para outro site (open redirect).
  return from && from.startsWith('/') && !from.startsWith('//') ? from : '/'
}

function AuthCard({ title, subtitle, children }: { title: string; subtitle: ReactNode; children: ReactNode }) {
  return (
    <div className="mx-auto max-w-md">
      <Card className="p-6 sm:p-8">
        <h1 className="text-2xl font-bold text-slate-900">{title}</h1>
        <p className="mt-1 text-sm text-slate-600">{subtitle}</p>
        <div className="mt-6">{children}</div>
      </Card>
    </div>
  )
}

export function LoginPage() {
  const { user, login } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const redirectTo = useRedirectTarget()
  const [form, setForm] = useState({ email: '', password: '' })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  if (user) return <Navigate to={redirectTo} replace />

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setFormError(null)
    const parsed = loginSchema.safeParse(form)
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error))
      return
    }
    setErrors({})
    setSubmitting(true)
    try {
      const loggedUser = await login(parsed.data.email, parsed.data.password)
      toast.success(`Bem-vindo(a), ${loggedUser.name.split(' ')[0]}!`)
      navigate(redirectTo, { replace: true })
    } catch (error) {
      setFormError(errorMessage(error))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthCard
      title="Entrar"
      subtitle={
        <>
          Não tem conta?{' '}
          <Link to="/cadastro" state={{ from: redirectTo }} className="font-semibold text-indigo-600 hover:underline">
            Cadastre-se
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {formError && <Alert>{formError}</Alert>}
        <Field
          label="E-mail"
          type="email"
          autoComplete="email"
          value={form.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })}
          error={errors.email}
        />
        <Field
          label="Senha"
          type="password"
          autoComplete="current-password"
          value={form.password}
          onChange={(e) => setForm({ ...form, password: e.target.value })}
          error={errors.password}
        />
        <Button type="submit" full loading={submitting}>
          {submitting ? 'Entrando...' : 'Entrar'}
        </Button>
      </form>
      <p className="mt-6 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-500">
        Conta de demonstração: <code className="font-mono">cliente@loja.com</code> (a senha está no README do projeto)
      </p>
    </AuthCard>
  )
}

export function RegisterPage() {
  const { user, register } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const redirectTo = useRedirectTarget()
  const [form, setForm] = useState({ name: '', email: '', phoneNumber: '', password: '', confirmPassword: '' })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  if (user) return <Navigate to={redirectTo} replace />

  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [key]: e.target.value })

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setFormError(null)
    const parsed = registerSchema.safeParse(form)
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error))
      return
    }
    setErrors({})
    setSubmitting(true)
    try {
      const { name, email, password, phoneNumber } = parsed.data
      await register({ name, email, password, ...(phoneNumber ? { phoneNumber } : {}) })
      toast.success('Conta criada com sucesso!')
      navigate(redirectTo, { replace: true })
    } catch (error) {
      // Erros de campo vindos da API (ex.: e-mail já cadastrado) aparecem no próprio campo.
      if (error instanceof ApiError && error.code === 'EMAIL_IN_USE') {
        setErrors({ email: error.message })
      } else if (error instanceof ApiError && error.issues.length > 0) {
        setErrors(error.fieldErrors())
      } else {
        setFormError(errorMessage(error))
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthCard
      title="Criar conta"
      subtitle={
        <>
          Já tem conta?{' '}
          <Link to="/entrar" state={{ from: redirectTo }} className="font-semibold text-indigo-600 hover:underline">
            Entrar
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {formError && <Alert>{formError}</Alert>}
        <Field label="Nome completo" autoComplete="name" value={form.name} onChange={set('name')} error={errors.name} />
        <Field label="E-mail" type="email" autoComplete="email" value={form.email} onChange={set('email')} error={errors.email} />
        <Field
          label="Telefone (opcional)"
          type="tel"
          autoComplete="tel"
          placeholder="(11) 98888-7777"
          value={form.phoneNumber}
          onChange={set('phoneNumber')}
          error={errors.phoneNumber}
        />
        <Field
          label="Senha"
          type="password"
          autoComplete="new-password"
          value={form.password}
          onChange={set('password')}
          error={errors.password}
          hint="Mínimo de 8 caracteres"
        />
        <Field
          label="Confirmar senha"
          type="password"
          autoComplete="new-password"
          value={form.confirmPassword}
          onChange={set('confirmPassword')}
          error={errors.confirmPassword}
        />
        <Button type="submit" full loading={submitting}>
          {submitting ? 'Criando conta...' : 'Criar conta'}
        </Button>
      </form>
    </AuthCard>
  )
}
