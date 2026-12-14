// Dinheiro no front: a API trabalha com CENTAVOS (inteiros), a pessoa digita "49,90".
// Trabalhar com inteiros evita erros de arredondamento: em JS, 0.1 + 0.2 = 0.30000000000000004.

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

/** 4990 -> "R$ 49,90" */
export function formatMoney(cents: number) {
  return brl.format(cents / 100);
}

/** 4990 -> "49,90" (para preencher um campo de formulário) */
export function centsToInput(cents: number | null | undefined) {
  if (cents === null || cents === undefined) return '';
  const reais = Math.floor(cents / 100);
  const centavos = String(cents % 100).padStart(2, '0');
  return `${reais},${centavos}`;
}

/**
 * Converte o que a pessoa digitou em centavos. Devolve null se não for um valor válido.
 * Aceita: "49,90", "49,9", "49", "1.234,56", "R$ 49,90" e também "49.90".
 *
 * Não usamos parseFloat para não herdar erros de ponto flutuante:
 * separamos a parte inteira e os centavos e montamos o número na mão.
 */
export function parseMoney(text: string): number | null {
  const value = text.replace(/R\$/i, '').replace(/\s/g, '');
  if (!value) return null;

  let match: RegExpMatchArray | null;
  if (value.includes(',')) {
    // Padrão brasileiro: ponto separa milhar, vírgula separa os centavos
    match = value.match(/^(\d{1,3}(?:\.\d{3})+|\d+),(\d{1,2})$/);
  } else {
    // Sem vírgula: "49" ou "49.90" (ponto como decimal) ou "1.234" (ponto de milhar)
    match = value.match(/^(\d+)(?:\.(\d{1,2}))?$/) ?? value.match(/^(\d{1,3}(?:\.\d{3})+)()$/);
  }
  if (!match) return null;

  const reais = Number(match[1]!.replace(/\./g, ''));
  const centavos = Number((match[2] ?? '').padEnd(2, '0'));
  const cents = reais * 100 + centavos;
  return Number.isSafeInteger(cents) ? cents : null;
}
