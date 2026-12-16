import { describe, expect, it } from 'vitest';
import type { Receipt } from '@loja/shared';
import {
  paymentLine,
  receiptFileName,
  receiptText,
  shippingValue,
  type StoreInfo,
} from './receipt-text';

const store: StoreInfo = {
  name: 'Mylla Acessórios',
  whatsapp: '(11) 94860-6100',
  site: 'mylla-acessorios.onrender.com',
};

const orderReceipt: Receipt = {
  kind: 'order',
  title: 'Pedido #1042',
  number: 1042,
  date: '2026-12-09',
  status: { tone: 'paid', label: 'Pago · Enviado' },
  paidOn: '2026-12-10',
  paymentMethod: 'Pix',
  channel: 'Site',
  customer: {
    name: 'Maria Silva',
    phone: '11988887777',
    email: 'maria@exemplo.com',
    cpfMasked: '***.982.247-**',
    instagram: null,
  },
  address: ['Avenida Paulista, 1000', 'Bela Vista - São Paulo/SP', 'CEP 01310-100'],
  items: [
    {
      name: 'Anel Folhas',
      variantLabel: 'Dourado',
      quantity: 2,
      unitPriceCents: 4990,
      totalCents: 9980,
    },
    {
      name: 'Colar Pérola',
      variantLabel: null,
      quantity: 1,
      unitPriceCents: 8990,
      totalCents: 8990,
    },
  ],
  subtotalCents: 18970,
  discountCents: 1897,
  discountLabel: 'Cupom NATAL10',
  shippingCents: 0,
  shippingLabel: 'Correios PAC',
  shippingPending: false,
  totalCents: 17073,
  trackingCode: 'AB123456789BR',
};

const nb = (text: string) => text.replace(/\u00a0/g, ' ');

describe('texto do comprovante', () => {
  it('traz pedido, cliente, entrega, itens, totais e pagamento', () => {
    expect(nb(receiptText(orderReceipt, store))).toBe(
      [
        '🧾 *Comprovante de compra · Mylla Acessórios*',
        'Pedido #1042 · 09/12/2026',
        'Situação: *Pago · Enviado* ✅',
        '',
        '*Cliente:* Maria Silva',
        'Telefone: (11) 98888-7777',
        '',
        '*Entrega:*',
        'Avenida Paulista, 1000',
        'Bela Vista - São Paulo/SP',
        'CEP 01310-100',
        '',
        '*Itens*',
        '• 2x Anel Folhas (Dourado): R$ 99,80',
        '• 1x Colar Pérola: R$ 89,90',
        '',
        'Subtotal: R$ 189,70',
        'Cupom NATAL10: -R$ 18,97',
        'Correios PAC: Grátis',
        '*Total: R$ 170,73*',
        'Pagamento: Pix · pago em 10/12/2026',
        'Rastreio: AB123456789BR',
        '',
        'Obrigada pela preferência! 💖',
        'Mylla Acessórios · WhatsApp (11) 94860-6100',
        'mylla-acessorios.onrender.com',
        '_Este comprovante não é documento fiscal._',
      ].join('\n'),
    );
  });

  it('nunca leva o CPF; venda avulsa e motoboy a combinar', () => {
    const text = receiptText(
      {
        ...orderReceipt,
        kind: 'sale',
        title: 'Venda nº 3',
        status: { tone: 'pending', label: 'Aguardando pagamento' },
        customer: null,
        address: null,
        shippingPending: true,
        shippingLabel: 'Motoboy / Uber',
        discountCents: 0,
        trackingCode: null,
      },
      store,
    );
    expect(text).not.toContain('982.247');
    expect(text).not.toContain('Cliente');
    expect(text).toContain('Situação: *Aguardando pagamento* ⏳');
    expect(text).toContain('Motoboy / Uber: a combinar');
    expect(text).toContain('Pagamento: Pix\n'); // sem "pago em" enquanto não pagou
    expect(receiptFileName({ ...orderReceipt, kind: 'sale', number: 3 })).toBe(
      'comprovante-venda-3',
    );
  });

  it('pagamento sem forma conhecida e frete sem nome de serviço', () => {
    const paid = { ...orderReceipt, paymentMethod: null };
    expect(paymentLine(paid)).toBe('Pago em 10/12/2026');
    expect(paymentLine({ ...paid, status: { tone: 'pending', label: 'Aguardando' } })).toBeNull();
    const text = receiptText({ ...orderReceipt, shippingLabel: null, shippingCents: 0 }, store);
    expect(text).toContain('Frete: Grátis');
    expect(
      shippingValue({ ...orderReceipt, address: null, shippingLabel: null, shippingCents: 0 }),
    ).toBeNull();
  });
});
