import { describe, expect, it } from 'vitest'
import { fieldErrors, loginSchema, registerSchema } from './validation'

const validRegister = {
  name: 'Maria Silva',
  email: 'maria@exemplo.com',
  phoneNumber: '',
  password: 'uma-senha-longa',
  confirmPassword: 'uma-senha-longa',
}

describe('validação dos formulários', () => {
  it('aceita um cadastro válido (telefone é opcional)', () => {
    expect(registerSchema.safeParse(validRegister).success).toBe(true)
    expect(registerSchema.safeParse({ ...validRegister, phoneNumber: '(11) 98888-7777' }).success).toBe(true)
  })

  it('aponta cada campo inválido do cadastro', () => {
    const result = registerSchema.safeParse({
      name: 'A',
      email: 'nao-e-email',
      phoneNumber: '123',
      password: 'curta',
      confirmPassword: 'curta',
    })
    expect(result.success).toBe(false)
    const errors = fieldErrors(result.error!)
    expect(Object.keys(errors).sort()).toEqual(['email', 'name', 'password', 'phoneNumber'])
  })

  it('exige que a confirmação seja igual à senha', () => {
    const result = registerSchema.safeParse({ ...validRegister, confirmPassword: 'outra-coisa-qualquer' })
    expect(result.success).toBe(false)
    expect(fieldErrors(result.error!)).toEqual({ confirmPassword: 'As senhas não conferem' })
  })

  it('no login só exige e-mail válido e senha preenchida', () => {
    expect(loginSchema.safeParse({ email: 'a@b.com', password: 'x' }).success).toBe(true)
    const result = loginSchema.safeParse({ email: '', password: '' })
    expect(Object.keys(fieldErrors(result.error!)).sort()).toEqual(['email', 'password'])
  })
})
