import { hash, verify } from '@node-rs/argon2';

// argon2id: algoritmo recomendado para senhas. Ele é propositalmente "lento" e usa
// bastante memória, o que torna inviável testar bilhões de senhas por segundo
// caso o banco vaze. Os parâmetros padrão da biblioteca seguem as recomendações da OWASP.

export function hashPassword(password: string) {
  return hash(password);
}

export async function verifyPassword(passwordHash: string, password: string) {
  try {
    return await verify(passwordHash, password);
  } catch {
    return false; // hash corrompido/inválido: trata como senha errada
  }
}

// Hash de uma senha qualquer, usado quando o e-mail não existe no login.
// Assim o login demora o mesmo tempo com e-mail existente ou não, e ninguém
// descobre quais e-mails têm conta medindo o tempo de resposta.
let dummyHash: Promise<string> | undefined;
export function getDummyHash() {
  dummyHash ??= hash('senha-falsa-so-para-igualar-o-tempo');
  return dummyHash;
}
