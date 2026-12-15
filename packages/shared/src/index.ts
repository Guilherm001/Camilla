// Schemas e tipos compartilhados entre front-end e back-end.
export const ROLES = ['CUSTOMER', 'ADMIN'] as const;
export type Role = (typeof ROLES)[number];

export * from './schemas/auth.js';
export * from './schemas/profile.js';
export * from './schemas/address.js';
export * from './schemas/catalog.js';
export * from './schemas/customers.js';
export * from './schemas/cart.js';
export * from './schemas/orders.js';
export * from './schemas/shipping.js';
export * from './schemas/settings.js';
export * from './schemas/banner.js';
export * from './schemas/coupons.js';
export * from './schemas/sales.js';
export * from './validators/cpf.js';
export type * from './types/user.js';
export type * from './types/catalog.js';
export type * from './types/cart.js';
export type * from './types/orders.js';
export type * from './types/shipping.js';
