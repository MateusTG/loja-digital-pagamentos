/**
 * Especificação OpenAPI 3.1 da API, servida pelo Swagger UI em /docs (e o JSON em /docs.json).
 * Escrita à mão: documenta os contratos que o front e o gateway precisam respeitar.
 */

const errorResponse = (description: string, example: { error: string; message: string }) => ({
  description,
  content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' }, example } },
});

const validationError = {
  description: 'Dados inválidos',
  content: { 'application/json': { schema: { $ref: '#/components/schemas/ValidationError' } } },
};

const unauthorized = errorResponse('Token ausente, inválido ou expirado', {
  error: 'UNAUTHORIZED',
  message: 'Token ausente ou inválido',
});

const paymentNotFound = errorResponse('Pagamento não existe ou pertence a outro usuário', {
  error: 'NOT_FOUND',
  message: 'Pagamento não encontrado',
});

const paymentIdParam = {
  name: 'paymentId',
  in: 'path',
  required: true,
  schema: { type: 'string', format: 'uuid' },
};

const productIdParam = { name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } };

const paymentOk = (description: string) => ({
  description,
  content: { 'application/json': { schema: { $ref: '#/components/schemas/Payment' } } },
});

const gatewayErrors = {
  '502': errorResponse('Erro do gateway (credencial inválida, resposta inesperada)', {
    error: 'GATEWAY_INVALID_CREDENTIALS',
    message: 'Falha de autenticação com o gateway',
  }),
  '503': errorResponse('Gateway indisponível ou inalcançável', {
    error: 'GATEWAY_UNAVAILABLE',
    message: 'Gateway de pagamento indisponível',
  }),
  '504': errorResponse('Gateway não respondeu a tempo (timeout de 10s)', {
    error: 'GATEWAY_TIMEOUT',
    message: 'O gateway de pagamento não respondeu a tempo',
  }),
};

export const openApiDocument = {
  openapi: '3.1.0',
  info: {
    title: 'Loja Digital — API de Pagamentos',
    version: '1.0.0',
    description: [
      'API da loja de produtos digitais com pagamento via **Pix** integrado ao gateway **Juntos Se Faz** (ambiente de testes).',
      '',
      '**Como testar aqui:**',
      '1. `POST /api/auth/login` com a conta de demonstração do seed (`cliente@loja.com`, senha no README).',
      '2. Copie o `token`, clique em **Authorize** e cole.',
      '3. `GET /api/products` → `POST /api/payments` com um `productId`.',
      '4. `POST /api/payments/{paymentId}/simulate` para aprovar/recusar o Pix (sandbox).',
      '',
      'Todos os valores monetários estão em **centavos** (`4990` = R$ 49,90).',
    ].join('\n'),
  },
  servers: [{ url: '/', description: 'Servidor atual' }],
  tags: [
    { name: 'Auth', description: 'Cadastro, login e usuário atual' },
    { name: 'Produtos', description: 'Vitrine pública' },
    { name: 'Pagamentos', description: 'Criação, consulta, histórico, cancelamento e simulação (exige login)' },
    { name: 'Webhooks', description: 'Notificações de mudança de status enviadas pelo gateway' },
    { name: 'Admin', description: 'Gestão de produtos (papel ADMIN)' },
    { name: 'Sistema', description: 'Saúde da aplicação' },
  ],
  components: {
    securitySchemes: {
      bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
    },
    schemas: {
      Error: {
        type: 'object',
        required: ['error', 'message'],
        properties: {
          error: { type: 'string', description: 'Código estável do erro', example: 'NOT_FOUND' },
          message: { type: 'string', description: 'Mensagem para humanos', example: 'Produto não encontrado' },
        },
      },
      ValidationError: {
        type: 'object',
        properties: {
          error: { type: 'string', const: 'VALIDATION_ERROR' },
          message: { type: 'string', example: 'Dados inválidos' },
          issues: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                path: { type: 'string', example: 'productId' },
                message: { type: 'string', example: 'produto inválido' },
              },
            },
          },
        },
      },
      User: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          name: { type: 'string', example: 'Cliente Teste' },
          email: { type: 'string', format: 'email', example: 'cliente@loja.com' },
          phoneNumber: { type: ['string', 'null'], example: '+55 11 99999-0002' },
          role: { type: 'string', enum: ['CUSTOMER', 'ADMIN'] },
          createdAt: { type: 'string', format: 'date-time' },
        },
      },
      AuthResult: {
        type: 'object',
        properties: {
          token: { type: 'string', description: 'JWT (HS256). Envie em `Authorization: Bearer <token>`.' },
          user: { $ref: '#/components/schemas/User' },
        },
      },
      Product: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          name: { type: 'string', example: 'E-book: Guia de TypeScript' },
          description: { type: 'string' },
          priceCents: { type: 'integer', example: 4990 },
          imageUrl: { type: 'string', format: 'uri' },
          active: { type: 'boolean' },
        },
      },
      ProductInput: {
        type: 'object',
        required: ['name', 'description', 'priceCents', 'imageUrl'],
        properties: {
          name: { type: 'string', minLength: 2, maxLength: 120 },
          description: { type: 'string', minLength: 10, maxLength: 2000 },
          priceCents: { type: 'integer', minimum: 1, maximum: 10000000, example: 4990 },
          imageUrl: { type: 'string', format: 'uri' },
          active: { type: 'boolean', default: true },
        },
      },
      PaymentStatus: {
        type: 'string',
        enum: ['PENDING', 'APPROVED', 'DECLINED', 'FAILED', 'EXPIRED', 'CANCELED', 'REFUNDED'],
        description:
          'PENDING pode ir para APPROVED, DECLINED, FAILED, EXPIRED ou CANCELED. APPROVED só pode ir para REFUNDED. Os demais são finais.',
      },
      PaymentEvent: {
        type: 'object',
        properties: {
          fromStatus: { $ref: '#/components/schemas/PaymentStatus' },
          toStatus: { $ref: '#/components/schemas/PaymentStatus' },
          source: { type: 'string', enum: ['SYSTEM', 'POLLING', 'WEBHOOK', 'SIMULATION'] },
          createdAt: { type: 'string', format: 'date-time' },
        },
      },
      Payment: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          orderId: { type: 'string', format: 'uuid' },
          status: { $ref: '#/components/schemas/PaymentStatus' },
          orderStatus: { type: 'string', enum: ['PENDING', 'PAID', 'FAILED', 'CANCELED'] },
          method: { type: 'string', const: 'pix' },
          amountCents: { type: 'integer', example: 4990 },
          pixCode: {
            type: ['string', 'null'],
            description: 'Código Pix "copia e cola". Só vem preenchido enquanto o pagamento está PENDING.',
          },
          expiresAt: { type: 'string', format: 'date-time', description: 'Depois disso, um Pix pendente vira EXPIRED.' },
          product: {
            type: 'object',
            properties: {
              id: { type: 'string', format: 'uuid' },
              name: { type: 'string' },
              imageUrl: { type: 'string', format: 'uri' },
            },
          },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
          events: {
            type: 'array',
            description: 'Linha do tempo de status (só em GET /api/payments/{paymentId}).',
            items: { $ref: '#/components/schemas/PaymentEvent' },
          },
        },
      },
    },
  },
  paths: {
    '/health': {
      get: {
        tags: ['Sistema'],
        summary: 'Health check',
        responses: {
          '200': {
            description: 'API no ar',
            content: { 'application/json': { example: { status: 'ok', gateway: 'mock' } } },
          },
        },
      },
    },
    '/api/auth/register': {
      post: {
        tags: ['Auth'],
        summary: 'Cria uma conta e já devolve o token',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['name', 'email', 'password'],
                properties: {
                  name: { type: 'string', minLength: 2, maxLength: 100, example: 'Maria Silva' },
                  email: { type: 'string', format: 'email', example: 'maria@exemplo.com' },
                  password: { type: 'string', format: 'password', minLength: 8, maxLength: 72 },
                  phoneNumber: { type: 'string', example: '+55 11 98888-7777' },
                },
              },
            },
          },
        },
        responses: {
          '201': { description: 'Conta criada', content: { 'application/json': { schema: { $ref: '#/components/schemas/AuthResult' } } } },
          '400': validationError,
          '409': errorResponse('E-mail já cadastrado', { error: 'EMAIL_IN_USE', message: 'Este e-mail já está cadastrado' }),
          '429': errorResponse('Muitas tentativas', { error: 'TOO_MANY_REQUESTS', message: 'Muitas tentativas. Tente novamente em alguns minutos.' }),
        },
      },
    },
    '/api/auth/login': {
      post: {
        tags: ['Auth'],
        summary: 'Login com e-mail e senha',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email', 'password'],
                properties: {
                  email: { type: 'string', format: 'email', example: 'cliente@loja.com' },
                  password: { type: 'string', format: 'password', description: 'Conta de demonstração: veja o README' },
                },
              },
            },
          },
        },
        responses: {
          '200': { description: 'Autenticado', content: { 'application/json': { schema: { $ref: '#/components/schemas/AuthResult' } } } },
          '400': validationError,
          '401': errorResponse('Credenciais inválidas (mesma mensagem para e-mail ou senha errados)', {
            error: 'UNAUTHORIZED',
            message: 'E-mail ou senha inválidos',
          }),
          '429': errorResponse('Muitas tentativas', { error: 'TOO_MANY_REQUESTS', message: 'Muitas tentativas. Tente novamente em alguns minutos.' }),
        },
      },
    },
    '/api/auth/me': {
      get: {
        tags: ['Auth'],
        summary: 'Usuário autenticado',
        security: [{ bearerAuth: [] }],
        responses: {
          '200': { description: 'Usuário', content: { 'application/json': { schema: { $ref: '#/components/schemas/User' } } } },
          '401': unauthorized,
        },
      },
    },
    '/api/products': {
      get: {
        tags: ['Produtos'],
        summary: 'Lista os produtos ativos (vitrine)',
        responses: {
          '200': {
            description: 'Produtos ativos, do mais barato ao mais caro',
            content: { 'application/json': { schema: { type: 'array', items: { $ref: '#/components/schemas/Product' } } } },
          },
        },
      },
    },
    '/api/products/{id}': {
      get: {
        tags: ['Produtos'],
        summary: 'Detalhe de um produto ativo',
        parameters: [productIdParam],
        responses: {
          '200': { description: 'Produto', content: { 'application/json': { schema: { $ref: '#/components/schemas/Product' } } } },
          '400': validationError,
          '404': errorResponse('Produto não existe ou está inativo', { error: 'NOT_FOUND', message: 'Produto não encontrado' }),
        },
      },
    },
    '/api/payments': {
      post: {
        tags: ['Pagamentos'],
        summary: 'Inicia uma compra: cria o pedido e a cobrança Pix no gateway',
        description:
          'O valor é **sempre** o preço do produto no banco; qualquer valor enviado pelo cliente é ignorado. A cobrança nasce `PENDING` com o código Pix.',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['productId'],
                properties: {
                  productId: { type: 'string', format: 'uuid' },
                  method: { type: 'string', const: 'pix', default: 'pix' },
                },
              },
            },
          },
        },
        responses: {
          '201': paymentOk('Pagamento criado (PENDING)'),
          '400': validationError,
          '401': unauthorized,
          '404': errorResponse('Produto não existe ou está inativo', { error: 'NOT_FOUND', message: 'Produto não encontrado' }),
          '422': errorResponse('O gateway recusou os dados', { error: 'GATEWAY_INVALID_VALUE', message: 'O gateway recusou os dados da cobrança' }),
          '429': errorResponse('Limite de requisições', { error: 'TOO_MANY_REQUESTS', message: 'Muitas requisições de pagamento. Aguarde um instante.' }),
          ...gatewayErrors,
        },
      },
      get: {
        tags: ['Pagamentos'],
        summary: 'Histórico de transações do usuário (mais recentes primeiro)',
        security: [{ bearerAuth: [] }],
        responses: {
          '200': {
            description: 'Pagamentos',
            content: { 'application/json': { schema: { type: 'array', items: { $ref: '#/components/schemas/Payment' } } } },
          },
          '401': unauthorized,
        },
      },
    },
    '/api/payments/{paymentId}': {
      get: {
        tags: ['Pagamentos'],
        summary: 'Consulta um pagamento (com linha do tempo)',
        description:
          'Se estiver `PENDING`: após o prazo vira `EXPIRED`; senão o gateway é consultado (polling). Se o gateway estiver fora, devolve o status salvo.',
        security: [{ bearerAuth: [] }],
        parameters: [paymentIdParam],
        responses: {
          '200': paymentOk('Pagamento'),
          '400': validationError,
          '401': unauthorized,
          '404': paymentNotFound,
        },
      },
    },
    '/api/payments/{paymentId}/cancel': {
      post: {
        tags: ['Pagamentos'],
        summary: 'Cancela um Pix pendente (no gateway e localmente)',
        security: [{ bearerAuth: [] }],
        parameters: [paymentIdParam],
        responses: {
          '200': paymentOk('Pagamento cancelado'),
          '401': unauthorized,
          '404': paymentNotFound,
          '409': errorResponse('Pagamento já não está pendente', { error: 'PAYMENT_NOT_PENDING', message: 'Este pagamento não está mais pendente' }),
          ...gatewayErrors,
        },
      },
    },
    '/api/payments/{paymentId}/simulate': {
      post: {
        tags: ['Pagamentos'],
        summary: 'Sandbox: simula o cliente pagando (ou o banco recusando) o Pix',
        description:
          'Usa as ações de teste do gateway (`POST /payments/{id}/approve|decline` no Juntos Se Faz). No modo `mock`, o resultado é simulado localmente.',
        security: [{ bearerAuth: [] }],
        parameters: [paymentIdParam],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['outcome'],
                properties: { outcome: { type: 'string', enum: ['approved', 'declined'] } },
              },
            },
          },
        },
        responses: {
          '200': paymentOk('Pagamento com o novo status'),
          '400': validationError,
          '401': unauthorized,
          '404': paymentNotFound,
          '409': errorResponse('Pagamento já não está pendente', { error: 'PAYMENT_NOT_PENDING', message: 'Este pagamento não está mais pendente' }),
          ...gatewayErrors,
        },
      },
    },
    '/api/webhooks/payment': {
      post: {
        tags: ['Webhooks'],
        summary: 'Recebe a mudança de status de uma cobrança',
        description: [
          'A documentação do Juntos Se Faz não define um formato de webhook, então este contrato foi definido pela aplicação.',
          '',
          '- **Autenticação:** header `X-Signature` = HMAC-SHA256 (hex) do corpo **cru**, com a chave `WEBHOOK_SECRET`.',
          '- **Idempotente:** reenviar o mesmo evento não duplica nada.',
          '- **Sem regressão:** transições inválidas (ex.: `approved` → `pending`) são ignoradas.',
          '',
          'Exemplo para gerar a assinatura:',
          '```bash',
          'BODY=\'{"gatewayId":"mock_123","status":"approved"}\'',
          'SIG=$(printf \'%s\' "$BODY" | openssl dgst -sha256 -hmac "$WEBHOOK_SECRET" -hex | awk \'{print $NF}\')',
          '```',
        ].join('\n'),
        parameters: [
          {
            name: 'X-Signature',
            in: 'header',
            required: true,
            schema: { type: 'string' },
            description: 'HMAC-SHA256 (hex) do corpo da requisição',
          },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['gatewayId', 'status'],
                properties: {
                  gatewayId: { type: 'string', description: 'id da cobrança no gateway', example: 'payments_0123456789abcdef' },
                  status: { type: 'string', enum: ['pending', 'approved', 'declined', 'failed', 'cancelled', 'refunded', 'expired'] },
                },
              },
            },
          },
        },
        responses: {
          '200': { description: 'Evento recebido', content: { 'application/json': { example: { received: true } } } },
          '400': validationError,
          '401': errorResponse('Assinatura ausente ou inválida', { error: 'UNAUTHORIZED', message: 'Assinatura inválida' }),
          '404': errorResponse('Cobrança desconhecida', { error: 'NOT_FOUND', message: 'Pagamento não encontrado' }),
        },
      },
    },
    '/api/admin/products': {
      get: {
        tags: ['Admin'],
        summary: 'Lista todos os produtos (inclusive inativos)',
        security: [{ bearerAuth: [] }],
        responses: {
          '200': { description: 'Produtos', content: { 'application/json': { schema: { type: 'array', items: { $ref: '#/components/schemas/Product' } } } } },
          '401': unauthorized,
          '403': errorResponse('Usuário não é ADMIN', { error: 'FORBIDDEN', message: 'Apenas administradores' }),
        },
      },
      post: {
        tags: ['Admin'],
        summary: 'Cria um produto',
        security: [{ bearerAuth: [] }],
        requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/ProductInput' } } } },
        responses: {
          '201': { description: 'Criado', content: { 'application/json': { schema: { $ref: '#/components/schemas/Product' } } } },
          '400': validationError,
          '401': unauthorized,
          '403': errorResponse('Usuário não é ADMIN', { error: 'FORBIDDEN', message: 'Apenas administradores' }),
        },
      },
    },
    '/api/admin/products/{id}': {
      patch: {
        tags: ['Admin'],
        summary: 'Atualiza campos de um produto',
        security: [{ bearerAuth: [] }],
        parameters: [productIdParam],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/ProductInput', required: [] } } },
        },
        responses: {
          '200': { description: 'Atualizado', content: { 'application/json': { schema: { $ref: '#/components/schemas/Product' } } } },
          '400': validationError,
          '401': unauthorized,
          '403': errorResponse('Usuário não é ADMIN', { error: 'FORBIDDEN', message: 'Apenas administradores' }),
          '404': errorResponse('Produto não encontrado', { error: 'NOT_FOUND', message: 'Produto não encontrado' }),
        },
      },
      delete: {
        tags: ['Admin'],
        summary: 'Desativa o produto (exclusão lógica: pedidos antigos continuam apontando para ele)',
        security: [{ bearerAuth: [] }],
        parameters: [productIdParam],
        responses: {
          '204': { description: 'Desativado' },
          '401': unauthorized,
          '403': errorResponse('Usuário não é ADMIN', { error: 'FORBIDDEN', message: 'Apenas administradores' }),
          '404': errorResponse('Produto não encontrado', { error: 'NOT_FOUND', message: 'Produto não encontrado' }),
        },
      },
    },
  },
} as const;
