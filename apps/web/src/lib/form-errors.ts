import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';
import { ApiRequestError } from '../api/client';

/**
 * Mostra no formulário os erros que vieram da API:
 * - erros de um campo específico aparecem embaixo do campo;
 * - a mensagem geral aparece no topo do formulário (errors.root.server).
 */
export function showServerErrors<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
) {
  if (error instanceof ApiRequestError && error.fields) {
    for (const [field, messages] of Object.entries(error.fields)) {
      if (messages[0]) setError(field as Path<T>, { message: messages[0] });
    }
  }
  const message =
    error instanceof ApiRequestError ? error.message : 'Algo deu errado. Tente novamente.';
  setError('root.server', { message });
}
