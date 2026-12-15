import { describe, expect, it } from 'vitest';
import { buildMessage, customerWhatsappUrl, suggestedMessage } from './customer-messages';

const order = {
  number: 1003,
  totalCents: 9076,
  shippingCents: 1894,
  shippingService: 'Correios PAC',
  trackingCode: 'AA123456789BR',
  customer: { name: '  Ana Paula Souza ' },
};
const origin = 'https://loja.exemplo.com';

describe('mensagens para a cliente', () => {
  it('sugere a mensagem da situação', () => {
    expect(suggestedMessage({ status: 'AWAITING_PAYMENT', shippingPending: true })).toBe(
      'shipping_pending',
    );
    expect(suggestedMessage({ status: 'AWAITING_PAYMENT', shippingPending: false })).toBe(
      'payment',
    );
    expect(suggestedMessage({ status: 'SHIPPED', shippingPending: false })).toBe('shipped');
  });

  it('enviado: primeiro nome, rastreio e link', () => {
    const text = buildMessage('shipped', order, origin);
    expect(text).toContain('Oi, Ana! Aqui é da Mylla Acessórios');
    expect(text).toContain('Seu pedido #1003 foi enviado pelo Correios PAC!');
    expect(text).toContain('*AA123456789BR*');
    expect(text).toContain('https://www.melhorrastreio.com.br/rastreio/AA123456789BR');
  });

  it('enviado sem rastreio (motoboy): saiu para entrega', () => {
    const text = buildMessage(
      'shipped',
      { ...order, trackingCode: null, shippingService: null },
      origin,
    );
    expect(text).toContain('saiu para entrega!');
    expect(text).toContain(`${origin}/minha-conta/pedidos/1003`);
  });

  it('pagamento: total com frete e link do pedido', () => {
    const text = buildMessage('payment', order, origin);
    expect(text).toMatch(/total ficou em \*R\$\s90,76\* \(com o frete de R\$\s18,94\)/);
    expect(text).toContain(`${origin}/minha-conta/pedidos/1003`);
  });

  it('link do WhatsApp com 55 + DDD; sem telefone, sem número', () => {
    expect(customerWhatsappUrl('(11) 98765-4321', 'Oi & tchau')).toBe(
      'https://wa.me/5511987654321?text=Oi%20%26%20tchau',
    );
    expect(customerWhatsappUrl(null, 'Oi')).toBe('https://wa.me/?text=Oi');
    expect(customerWhatsappUrl('123', 'Oi')).toBe('https://wa.me/?text=Oi');
  });
});
