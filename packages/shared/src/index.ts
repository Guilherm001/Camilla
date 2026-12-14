// Schemas e tipos compartilhados entre front-end e back-end.
// Os schemas de validação (Zod) entram aqui a partir do passo 2.
export const ROLES = ['CUSTOMER', 'ADMIN'] as const;
export type Role = (typeof ROLES)[number];
