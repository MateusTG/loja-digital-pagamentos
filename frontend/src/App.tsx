import { BrowserRouter, Route, Routes, useParams } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import { ToastProvider } from './context/ToastContext'
import { Layout } from './components/Layout'
import { RequireAuth } from './components/RequireAuth'
import { ButtonLink, PageState } from './components/ui'
import { HomePage } from './pages/HomePage'
import { LoginPage, RegisterPage } from './pages/AuthPages'
import { CheckoutPage } from './pages/CheckoutPage'
import { PaymentPage } from './pages/PaymentPage'
import { OrdersPage } from './pages/OrdersPage'

/** key força um estado novo ao navegar de um pagamento para outro. */
function PaymentRoute() {
  const { paymentId = '' } = useParams()
  return <PaymentPage key={paymentId} />
}

function NotFoundPage() {
  return <PageState title="Página não encontrada" description="O endereço acessado não existe." action={<ButtonLink to="/">Ir para a loja</ButtonLink>} />
}

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <Routes>
            <Route element={<Layout />}>
              <Route index element={<HomePage />} />
              <Route path="entrar" element={<LoginPage />} />
              <Route path="cadastro" element={<RegisterPage />} />
              <Route
                path="checkout/:productId"
                element={
                  <RequireAuth>
                    <CheckoutPage />
                  </RequireAuth>
                }
              />
              <Route
                path="pagamentos/:paymentId"
                element={
                  <RequireAuth>
                    <PaymentRoute />
                  </RequireAuth>
                }
              />
              <Route
                path="meus-pedidos"
                element={
                  <RequireAuth>
                    <OrdersPage />
                  </RequireAuth>
                }
              />
              <Route path="*" element={<NotFoundPage />} />
            </Route>
          </Routes>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  )
}
