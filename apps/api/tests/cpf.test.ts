import { describe, expect, it } from 'vitest';
import { isValidCpf, updateProfileSchema } from '@loja/shared';

describe('isValidCpf', () => {
  it.each(['52998224725', '11144477735', '12345678909'])('aceita CPF válido %s', (cpf) => {
    expect(isValidCpf(cpf)).toBe(true);
  });

  it.each([
    ['52998224724', 'dígito verificador errado'],
    ['11111111111', 'todos os dígitos iguais'],
    ['1234567890', 'com 10 dígitos'],
    ['529.982.247-25', 'com pontuação (a função espera só dígitos)'],
  ])('recusa %s (%s)', (cpf) => {
    expect(isValidCpf(cpf)).toBe(false);
  });
});

describe('updateProfileSchema', () => {
  const base = { name: 'Ana Souza', phone: '11987654321' };

  it('aceita CPF com pontuação e guarda só os dígitos', () => {
    const data = updateProfileSchema.parse({ ...base, cpf: '529.982.247-25', birthDate: '' });
    expect(data.cpf).toBe('52998224725');
    expect(data.birthDate).toBeNull();
  });

  it('transforma campos opcionais vazios em null', () => {
    const data = updateProfileSchema.parse({ ...base, cpf: '  ', birthDate: null });
    expect(data).toMatchObject({ cpf: null, birthDate: null });
  });

  it('recusa data de nascimento no futuro', () => {
    const result = updateProfileSchema.safeParse({ ...base, birthDate: '2999-01-01' });
    expect(result.success).toBe(false);
  });
});
