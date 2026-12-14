/**
 * Valida um CPF pelos dígitos verificadores (os 2 últimos números).
 * Os 9 primeiros dígitos passam por uma conta; se o resultado não bater com os
 * 2 últimos, o CPF foi digitado errado. Recebe só dígitos ("52998224725").
 */
export function isValidCpf(cpf: string) {
  if (!/^\d{11}$/.test(cpf)) return false;
  // "111.111.111-11" passa na conta, mas não é um CPF válido
  if (/^(\d)\1{10}$/.test(cpf)) return false;

  const digits = cpf.split('').map(Number);

  const checkDigit = (length: number) => {
    // Multiplica cada dígito por um peso decrescente (10, 9, 8... ou 11, 10, 9...)
    const sum = digits.slice(0, length).reduce((acc, d, i) => acc + d * (length + 1 - i), 0);
    const rest = (sum * 10) % 11;
    return rest === 10 ? 0 : rest;
  };

  return checkDigit(9) === digits[9] && checkDigit(10) === digits[10];
}
