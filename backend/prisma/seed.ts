import { db } from '../src/prisma/db';
import { hashPassword } from '../src/lib/password';

/**
 * Dados iniciais para a demonstração. Pode rodar várias vezes: não duplica nada.
 * As senhas das contas de demonstração vêm do ambiente (SEED_ADMIN_PASSWORD e
 * SEED_CUSTOMER_PASSWORD), para não ficarem escritas no código.
 */
function seedPassword(name: string): string {
  const value = process.env[name];
  if (!value || value.length < 8) {
    console.error(`Defina ${name} no .env (mínimo de 8 caracteres) antes de rodar o seed.`);
    process.exit(1);
  }
  return value;
}

const users = [
  {
    name: 'Admin da Loja',
    email: 'admin@loja.com',
    phoneNumber: '+55 11 99999-0001',
    password: seedPassword('SEED_ADMIN_PASSWORD'),
    role: 'ADMIN' as const,
  },
  {
    name: 'Cliente Teste',
    email: 'cliente@loja.com',
    phoneNumber: '+55 11 99999-0002',
    password: seedPassword('SEED_CUSTOMER_PASSWORD'),
    role: 'CUSTOMER' as const,
  },
];

const products = [
  {
    name: 'E-book: Guia de TypeScript',
    description: 'Guia completo de TypeScript do básico ao avançado, com exercícios práticos. PDF com 320 páginas.',
    priceCents: 4990,
    imageUrl: 'https://placehold.co/600x400/1e3a8a/ffffff?text=TypeScript',
    active: true,
  },
  {
    name: 'Curso: Node.js na Prática',
    description: 'Curso em vídeo com 40 aulas sobre APIs REST com Node.js, Express e PostgreSQL.',
    priceCents: 19990,
    imageUrl: 'https://placehold.co/600x400/166534/ffffff?text=Node.js',
    active: true,
  },
  {
    name: 'Template: Dashboard Admin',
    description: 'Template de painel administrativo em React e Tailwind, responsivo e pronto para uso.',
    priceCents: 8990,
    imageUrl: 'https://placehold.co/600x400/7c2d12/ffffff?text=Dashboard',
    active: true,
  },
  {
    name: 'Planilha: Controle Financeiro',
    description: 'Planilha de orçamento pessoal com gráficos automáticos e metas mensais.',
    priceCents: 1990,
    imageUrl: 'https://placehold.co/600x400/4c1d95/ffffff?text=Planilha',
    active: true,
  },
  {
    name: 'Pack de Ícones Premium',
    description: 'Mais de 1.000 ícones em SVG e PNG para uso comercial. (Inativo: não aparece na vitrine.)',
    priceCents: 2990,
    imageUrl: 'https://placehold.co/600x400/334155/ffffff?text=Icones',
    active: false,
  },
];

async function main() {
  for (const { password, ...user } of users) {
    const existing = await db.orm.public.User.where({ email: user.email }).first();
    if (existing) {
      // Garante o papel certo mesmo em bancos criados antes da coluna "role".
      await db.orm.public.User.where({ id: existing.id }).update({ role: user.role, name: user.name });
      console.log(`Usuário já existe (atualizado): ${user.email}`);
      continue;
    }
    await db.orm.public.User.create({ ...user, password: hashPassword(password) });
    console.log(`Usuário criado: ${user.email}`);
  }

  for (const product of products) {
    const existing = await db.orm.public.Product.where({ name: product.name }).first();
    if (existing) {
      console.log(`Produto já existe: ${product.name}`);
      continue;
    }
    await db.orm.public.Product.create(product);
    console.log(`Produto criado: ${product.name}`);
  }
}

try {
  await main();
  console.log('Seed concluído.');
} catch (error) {
  console.error('Erro no seed:', error);
  process.exitCode = 1;
} finally {
  await db.close();
}
