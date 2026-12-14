/**
 * Erro "esperado" da aplicação (ex.: e-mail já cadastrado, sem permissão).
 * O error handler transforma em uma resposta HTTP com o status e a mensagem daqui.
 * Erros que NÃO são AppError viram 500 com mensagem genérica (detalhes só no log).
 */
export class AppError extends Error {
  readonly status: number;
  /** Erros por campo, para o formulário mostrar embaixo do campo certo. */
  readonly fields?: Record<string, string[]>;

  constructor(status: number, message: string, fields?: Record<string, string[]>) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.fields = fields;
  }
}

export const badRequest = (message: string, fields?: Record<string, string[]>) =>
  new AppError(400, message, fields);
export const unauthorized = (message = 'Você precisa estar logado') => new AppError(401, message);
export const forbidden = (message = 'Você não tem permissão para isso') =>
  new AppError(403, message);
export const notFound = (message = 'Não encontrado') => new AppError(404, message);
export const conflict = (message: string, fields?: Record<string, string[]>) =>
  new AppError(409, message, fields);

/** Erro de "senha atual incorreta", usado nas ações que pedem confirmação de senha. */
export const wrongCurrentPassword = () =>
  badRequest('Senha atual incorreta', { currentPassword: ['Senha atual incorreta'] });
