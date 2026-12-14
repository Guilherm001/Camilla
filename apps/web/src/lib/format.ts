/** "11987654321" -> "(11) 98765-4321"; aceita o valor parcial enquanto a pessoa digita. */
export function formatPhone(value: string) {
  const digits = value.replace(/\D/g, '').slice(0, 11);
  if (digits.length <= 2) return digits.length ? `(${digits}` : '';
  const ddd = digits.slice(0, 2);
  const rest = digits.slice(2);
  // Celular tem 9 dígitos depois do DDD (5 + 4); fixo tem 8 (4 + 4).
  const split = rest.length > 8 ? 5 : 4;
  if (rest.length <= split) return `(${ddd}) ${rest}`;
  return `(${ddd}) ${rest.slice(0, split)}-${rest.slice(split)}`;
}

/**
 * Só aceita redirecionar para caminhos DENTRO do site ("/minha-conta").
 * Sem isso, um link malicioso como /entrar?redirect=https://site-falso.com
 * mandaria a pessoa para outro site logo depois do login ("open redirect").
 */
export function safeRedirect(path: string | null | undefined) {
  if (!path || !path.startsWith('/') || path.startsWith('//')) return null;
  return path;
}
