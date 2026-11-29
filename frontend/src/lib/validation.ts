import { z } from 'zod'

// Mesmas regras do back-end: o usuário vê o erro na hora, sem esperar a API.
// (A API valida de novo: validação no front é conforto, não segurança.)

export const loginSchema = z.object({
  email: z.email('Informe um e-mail válido').trim(),
  password: z.string().min(1, 'Informe a senha'),
})

export const registerSchema = z
  .object({
    name: z.string().trim().min(2, 'Informe seu nome (mínimo de 2 letras)').max(100, 'Nome muito longo'),
    email: z.email('Informe um e-mail válido').trim(),
    phoneNumber: z
      .string()
      .trim()
      .refine((v) => v === '' || /^\+?[\d\s()-]{10,20}$/.test(v), 'Telefone inválido (ex.: 11 98888-7777)'),
    password: z.string().min(8, 'A senha precisa de pelo menos 8 caracteres').max(72, 'Senha muito longa'),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'As senhas não conferem',
  })

/** { campo: primeira mensagem de erro } para exibir abaixo de cada input. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const result: Record<string, string> = {}
  for (const issue of error.issues) {
    const key = issue.path.join('.')
    result[key] ??= issue.message
  }
  return result
}
