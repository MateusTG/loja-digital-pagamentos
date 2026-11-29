// Espelham as respostas da API (ver /docs no back-end).

export type Role = 'CUSTOMER' | 'ADMIN'

export type User = {
  id: string
  name: string
  email: string
  phoneNumber: string | null
  role: Role
  createdAt: string
}

export type AuthResult = { token: string; user: User }

export type Product = {
  id: string
  name: string
  description: string
  priceCents: number
  imageUrl: string
  active: boolean
}

export type PaymentStatus = 'PENDING' | 'APPROVED' | 'DECLINED' | 'FAILED' | 'EXPIRED' | 'CANCELED' | 'REFUNDED'

export type OrderStatus = 'PENDING' | 'PAID' | 'FAILED' | 'CANCELED'

export type PaymentEventSource = 'SYSTEM' | 'POLLING' | 'WEBHOOK' | 'SIMULATION'

export type PaymentEvent = {
  fromStatus: PaymentStatus
  toStatus: PaymentStatus
  source: PaymentEventSource
  createdAt: string
}

export type Payment = {
  id: string
  orderId: string
  status: PaymentStatus
  orderStatus: OrderStatus
  method: 'pix'
  amountCents: number
  pixCode: string | null
  expiresAt: string
  product: { id: string; name: string; imageUrl: string }
  createdAt: string
  updatedAt: string
  events?: PaymentEvent[]
}
