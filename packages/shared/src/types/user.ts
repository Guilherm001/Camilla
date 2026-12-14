import type { Role } from '../index.js';

/**
 * Dados do usuário que a API devolve para o front.
 * Repare que NÃO existe passwordHash aqui: a senha nunca sai da API.
 */
export type PublicUser = {
  id: string;
  name: string;
  email: string;
  role: Role;
  phone: string | null;
  cpf: string | null;
  birthDate: string | null; // "AAAA-MM-DD"
  createdAt: string; // ISO 8601
};

/** Formato padrão de erro de todas as respostas da API. */
export type ApiError = {
  error: {
    message: string;
    /** Erros por campo, quando a validação falha. Ex.: { email: ['E-mail inválido'] } */
    fields?: Record<string, string[]>;
  };
};

/**
 * Cliente como o admin vê na lista (só visualização).
 * Pela LGPD mostramos só o necessário: o CPF vem mascarado ("***.982.247-**")
 * e a data de nascimento e os endereços completos não aparecem.
 */
export type AdminCustomer = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  cpfMasked: string | null;
  /** Cidade do endereço padrão, ex.: "São Paulo - SP" */
  city: string | null;
  addressCount: number;
  createdAt: string; // ISO 8601
};
