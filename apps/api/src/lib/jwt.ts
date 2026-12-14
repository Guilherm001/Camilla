import { SignJWT, jwtVerify } from 'jose';
import { env } from '../config/env.js';

// O JWT é um "crachá" assinado com o JWT_SECRET: a API consegue conferir que foi
// ela mesma que emitiu e que ninguém alterou o conteúdo.
// Guardamos só o id do usuário (claim "sub"). O perfil (admin/cliente) é lido do
// banco a cada requisição, então uma mudança de perfil vale na hora.

const secret = new TextEncoder().encode(env.JWT_SECRET);
const ALGORITHM = 'HS256';
export const SESSION_DURATION_SECONDS = 60 * 60 * 24 * 7; // 7 dias

export function signSessionToken(userId: string) {
  return new SignJWT()
    .setProtectedHeader({ alg: ALGORITHM })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DURATION_SECONDS}s`)
    .sign(secret);
}

/** Devolve o id do usuário, ou null se o token for inválido ou expirado. */
export async function verifySessionToken(token: string): Promise<string | null> {
  try {
    const { payload } = await jwtVerify(token, secret, { algorithms: [ALGORITHM] });
    return payload.sub ?? null;
  } catch {
    return null;
  }
}
