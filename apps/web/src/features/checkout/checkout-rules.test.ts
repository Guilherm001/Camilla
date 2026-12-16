import { describe, expect, it } from 'vitest';
import type { Address } from '@loja/shared';
import { ApiRequestError } from '../../api/client';
import { checkCpf, describeCheckoutError, pickAddress } from './checkout-rules';

const address = (id: string, isDefault = false): Address => ({
  id,
  label: null,
  cep: '01310100',
  street: 'Avenida Paulista',
  number: '1000',
  complement: null,
  district: 'Bela Vista',
  city: 'São Paulo',
  state: 'SP',
  isDefault,
});

describe('pickAddress', () => {
  const list = [address('casa'), address('trabalho', true), address('mae')];

  it('usa o endereço que a pessoa marcou', () => {
    expect(pickAddress(list, 'mae')?.id).toBe('mae');
  });

  it('sem escolha (ou escolha que não existe mais), usa o padrão', () => {
    expect(pickAddress(list, null)?.id).toBe('trabalho');
    expect(pickAddress(list, 'apagado')?.id).toBe('trabalho');
  });

  it('sem padrão, usa o primeiro; sem endereços, nenhum', () => {
    expect(pickAddress([address('casa'), address('mae')], null)?.id).toBe('casa');
    expect(pickAddress([], null)).toBeUndefined();
  });
});

describe('checkCpf', () => {
  it('aceita com ou sem máscara e devolve só os números', () => {
    expect(checkCpf('529.982.247-25')).toEqual({ cpf: '52998224725' });
    expect(checkCpf('52998224725')).toEqual({ cpf: '52998224725' });
  });

  it('é opcional: em branco passa sem CPF; preenchido precisa ser válido', () => {
    expect(checkCpf('')).toEqual({ cpf: undefined });
    expect(checkCpf('   ')).toEqual({ cpf: undefined });
    expect(checkCpf('111.111.111-11')).toEqual({ error: 'CPF inválido' });
    expect(checkCpf('529.982')).toEqual({ error: 'CPF inválido' });
  });
});

describe('describeCheckoutError', () => {
  it('sacola mudou (409 sem campo): mostra a mensagem e confere a sacola de novo', () => {
    const error = new ApiRequestError(409, 'Alguns itens da sua sacola mudaram.');
    expect(describeCheckoutError(error)).toEqual({
      message: 'Alguns itens da sua sacola mudaram.',
      refreshCart: true,
      refreshAddresses: false,
    });
  });

  it('CPF de outra conta: a mensagem vai para o campo CPF', () => {
    const error = new ApiRequestError(409, 'Este CPF já está cadastrado em outra conta', {
      cpf: ['Este CPF já está cadastrado em outra conta'],
    });
    expect(describeCheckoutError(error)).toEqual({
      cpfError: 'Este CPF já está cadastrado em outra conta',
      refreshCart: false,
      refreshAddresses: false,
    });
  });

  it('endereço sumiu: avisa e busca a lista de novo', () => {
    const error = new ApiRequestError(400, 'Endereço não encontrado', {
      addressId: ['Escolha um endereço da lista'],
    });
    expect(describeCheckoutError(error)).toMatchObject({
      message: 'Escolha um endereço da lista',
      refreshAddresses: true,
      refreshCart: false,
    });
  });

  it('limite de pedidos e erros inesperados só mostram a mensagem', () => {
    const tooMany = new ApiRequestError(429, 'Muitas tentativas.');
    expect(describeCheckoutError(tooMany)).toMatchObject({
      message: 'Muitas tentativas.',
      refreshCart: false,
    });
    expect(describeCheckoutError(new Error('x')).message).toBe('Algo deu errado. Tente novamente.');
  });
});

describe('describeCheckoutError (frete)', () => {
  it('frete não escolhido: mostra a mensagem do campo', () => {
    const error = new ApiRequestError(400, 'Dados inválidos', {
      shippingOptionId: ['Escolha uma opção de frete'],
    });
    expect(describeCheckoutError(error)).toEqual({
      message: 'Escolha uma opção de frete',
      refreshCart: false,
      refreshAddresses: false,
    });
  });

  it('opção de frete sumiu (409): confere de novo', () => {
    const error = new ApiRequestError(409, 'Escolha o frete de novo.');
    expect(describeCheckoutError(error).refreshCart).toBe(true);
  });
});
