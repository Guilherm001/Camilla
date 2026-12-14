/**
 * Erro "esperado" da aplicação (ex.: e-mail já cadastrado, sem permissão).
 * O error handler transforma em uma resposta HTTP com o status e a mensagem daqui.
 * Erros que NÃO são AppError viram 500 com mensagem genérica (detalhes só no log).
 */
export class AppError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'AppError';
    this.status = status;
  }
}

export const badRequest = (message: string) => new AppError(400, message);
export const unauthorized = (message = 'Você precisa estar logado') => new AppError(401, message);
export const forbidden = (message = 'Você não tem permissão para isso') =>
  new AppError(403, message);
export const notFound = (message = 'Não encontrado') => new AppError(404, message);
export const conflict = (message: string) => new AppError(409, message);
