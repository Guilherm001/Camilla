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

/** "52998224725" -> "529.982.247-25" (também formata enquanto digita). */
export function formatCpf(value: string) {
  const d = value.replace(/\D/g, '').slice(0, 11);
  if (d.length <= 3) return d;
  if (d.length <= 6) return `${d.slice(0, 3)}.${d.slice(3)}`;
  if (d.length <= 9) return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6)}`;
  return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;
}

/** "01310100" -> "01310-100" (também formata enquanto digita). */
export function formatCep(value: string) {
  const d = value.replace(/\D/g, '').slice(0, 8);
  return d.length <= 5 ? d : `${d.slice(0, 5)}-${d.slice(5)}`;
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
