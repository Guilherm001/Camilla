// Schemas e tipos compartilhados entre front-end e back-end.
export const ROLES = ['CUSTOMER', 'ADMIN'] as const;
export type Role = (typeof ROLES)[number];

export * from './schemas/auth.js';
export type * from './types/user.js';
