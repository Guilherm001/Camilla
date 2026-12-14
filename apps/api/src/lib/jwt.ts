import { SignJWT, jwtVerify } from 'jose';
import { env } from '../config/env.js';

// O JWT é um "crachá" assinado com o JWT_SECRET: a API consegue conferir que foi
// ela mesma que emitiu e que ninguém alterou o conteúdo.
// Guardamos só o id do usuário (claim "sub") e a versão da sessão ("ver").
// O perfil (admin/cliente) é lido do banco a cada requisição, então uma mudança
// de perfil vale na hora.

const secret = new TextEncoder().encode(env.JWT_SECRET);
const ALGORITHM = 'HS256';
export const SESSION_DURATION_SECONDS = 60 * 60 * 24 * 7; // 7 dias

export type SessionClaims = { userId: string; version: number };

export function signSessionToken({ userId, version }: SessionClaims) {
  return new SignJWT({ ver: version })
    .setProtectedHeader({ alg: ALGORITHM })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DURATION_SECONDS}s`)
    .sign(secret);
}

/** Devolve os dados do token, ou null se ele for inválido ou expirado. */
export async function verifySessionToken(token: string): Promise<SessionClaims | null> {
  try {
    const { payload } = await jwtVerify(token, secret, { algorithms: [ALGORITHM] });
    if (!payload.sub || typeof payload.ver !== 'number') return null;
    return { userId: payload.sub, version: payload.ver };
  } catch {
    return null;
  }
}
