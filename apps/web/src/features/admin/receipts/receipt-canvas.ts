import type { Receipt } from '@loja/shared';
import { formatMoney } from '../../../lib/money';
import {
  formatDay,
  itemTitle,
  paymentLine,
  phoneText,
  shippingValue,
  type StoreInfo,
} from './receipt-text';

// Desenha o comprovante numa imagem (canvas). Desenhar direto no canvas, em vez de
// "fotografar" o HTML, funciona igual em qualquer celular (inclusive no iPhone).
// A imagem tem 1080px de largura: nítida no WhatsApp e boa para imprimir.

const WIDTH = 540; // largura de desenho; a imagem sai no dobro (SCALE)
const SCALE = 2;
const PAD = 40; // margem interna do cartão
const SANS = '"Nunito Variable", system-ui, sans-serif';
const SCRIPT = '"Great Vibes", cursive';

const COLORS = {
  page: '#fdf2f6',
  card: '#ffffff',
  brand: '#c04566',
  brandSoft: '#d9617f',
  text: '#1c1917',
  muted: '#78716c',
  line: '#f2d5df',
};

const STATUS = {
  paid: { bg: '#ecfdf5', fg: '#047857', icon: '✓' },
  pending: { bg: '#fffbeb', fg: '#b45309', icon: '…' },
  canceled: { bg: '#fef2f2', fg: '#b91c1c', icon: '×' },
};

/** Espera as fontes do site carregarem (senão o canvas usaria a fonte padrão). */
async function loadFonts() {
  if (!('fonts' in document)) return;
  await Promise.all([
    document.fonts.load(`44px ${SCRIPT}`),
    document.fonts.load(`700 16px ${SANS}`),
    document.fonts.load(`400 16px ${SANS}`),
    document.fonts.load(`800 16px ${SANS}`),
  ]).catch(() => undefined);
}

type Ctx = CanvasRenderingContext2D;

/**
 * O desenho é feito duas vezes: a primeira só mede a altura (o comprovante cresce
 * com o número de itens); a segunda desenha de verdade no tamanho certo.
 */
function layout(ctx: Ctx, receipt: Receipt, store: StoreInfo, draw: boolean, issuedOn: string) {
  const inner = WIDTH - PAD * 2 - 40; // largura útil dentro do cartão
  const left = PAD + 20;
  const right = WIDTH - PAD - 20;
  let y = PAD + 36;

  const font = (size: number, weight = 400, family = SANS) => {
    ctx.font = `${weight} ${size}px ${family}`;
  };
  const text = (value: string, x: number, align: CanvasTextAlign = 'left', color = COLORS.text) => {
    if (!draw) return;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.fillText(value, x, y);
  };
  /** Quebra o texto em linhas que caibam na largura */
  const wrap = (value: string, maxWidth: number) => {
    const words = value.split(' ');
    const lines: string[] = [];
    let current = '';
    for (const word of words) {
      const test = current ? `${current} ${word}` : word;
      if (ctx.measureText(test).width > maxWidth && current) {
        lines.push(current);
        current = word;
      } else {
        current = test;
      }
    }
    if (current) lines.push(current);
    return lines;
  };
  const divider = (gap = 18, dashed = true) => {
    y += gap;
    if (draw) {
      ctx.strokeStyle = COLORS.line;
      ctx.lineWidth = 1;
      ctx.setLineDash(dashed ? [5, 5] : []);
      ctx.beginPath();
      ctx.moveTo(left, y);
      ctx.lineTo(right, y);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    y += gap + 6;
  };
  const sectionTitle = (title: string) => {
    font(11, 800);
    if (draw) ctx.letterSpacing = '2px';
    text(title.toUpperCase(), left, 'left', COLORS.brand);
    if (draw) ctx.letterSpacing = '0px';
    y += 22;
  };
  /** Linha "rótulo .......... valor" */
  const row = (label: string, value: string, size = 14, weight = 400, color = COLORS.text) => {
    font(size, weight);
    text(label, left, 'left', weight >= 700 ? color : COLORS.muted);
    text(value, right, 'right', color);
    y += size + 10;
  };

  // ----- Cabeçalho: logo + título -----
  font(46, 400, SCRIPT);
  y += 14;
  text(store.name, WIDTH / 2, 'center', COLORS.brand);
  y += 20;
  font(9, 700);
  if (draw) ctx.letterSpacing = '5px';
  text('EXCLUSIVOS', WIDTH / 2 + 2.5, 'center', COLORS.brandSoft);
  if (draw) ctx.letterSpacing = '0px';
  y += 36;

  font(20, 800);
  text('Comprovante de compra', WIDTH / 2, 'center');
  y += 24;
  font(14, 400);
  text(`${receipt.title} · ${formatDay(receipt.date)}`, WIDTH / 2, 'center', COLORS.muted);
  y += 22;

  // Selo da situação
  const status = STATUS[receipt.status.tone];
  font(13, 800);
  const label = `${status.icon}  ${receipt.status.label.toUpperCase()}`;
  const pillWidth = ctx.measureText(label).width + 36;
  if (draw) {
    ctx.fillStyle = status.bg;
    ctx.beginPath();
    ctx.roundRect(WIDTH / 2 - pillWidth / 2, y, pillWidth, 30, 15);
    ctx.fill();
  }
  y += 20;
  text(label, WIDTH / 2, 'center', status.fg);
  y += 10;

  // ----- Cliente -----
  if (receipt.customer) {
    divider();
    sectionTitle('Cliente');
    font(16, 700);
    text(receipt.customer.name, left);
    y += 22;
    font(13, 400);
    const contact = [
      receipt.customer.phone && phoneText(receipt.customer.phone),
      receipt.customer.instagram && `@${receipt.customer.instagram}`,
    ].filter(Boolean) as string[];
    if (contact.length) {
      text(contact.join('  ·  '), left, 'left', COLORS.muted);
      y += 20;
    }
    if (receipt.customer.email) {
      text(receipt.customer.email, left, 'left', COLORS.muted);
      y += 20;
    }
    if (receipt.customer.cpfMasked) {
      text(`CPF ${receipt.customer.cpfMasked}`, left, 'left', COLORS.muted);
      y += 20;
    }
    y -= 6;
  }

  // ----- Entrega -----
  if (receipt.address) {
    divider();
    sectionTitle('Entrega');
    font(13, 400);
    for (const line of receipt.address) {
      for (const part of wrap(line, inner)) {
        text(part, left);
        y += 20;
      }
    }
    if (receipt.shippingLabel) {
      text(receipt.shippingLabel, left, 'left', COLORS.muted);
      y += 20;
    }
    if (receipt.trackingCode) {
      font(13, 700);
      text(`Rastreio: ${receipt.trackingCode}`, left);
      y += 20;
    }
    y -= 6;
  }

  // ----- Itens -----
  divider();
  sectionTitle('Itens');
  for (const item of receipt.items) {
    font(14, 700);
    const total = formatMoney(item.totalCents);
    const titleLines = wrap(itemTitle(item), inner - ctx.measureText(total).width - 16);
    titleLines.forEach((line, i) => {
      text(line, left);
      if (i === 0) text(total, right, 'right');
      y += 20;
    });
    if (item.quantity > 1) {
      font(12, 400);
      text(`${formatMoney(item.unitPriceCents)} cada`, left, 'left', COLORS.muted);
      y += 18;
    }
    y += 6;
  }

  // ----- Totais -----
  divider(10);
  y += 4;
  row('Subtotal', formatMoney(receipt.subtotalCents));
  if (receipt.discountCents > 0) {
    row(
      receipt.discountLabel ?? 'Desconto',
      `- ${formatMoney(receipt.discountCents)}`,
      14,
      400,
      '#047857',
    );
  }
  const shipping = shippingValue(receipt);
  if (shipping) row(receipt.shippingLabel ?? 'Frete', shipping);
  y += 4;
  if (draw) {
    ctx.fillStyle = COLORS.page;
    ctx.beginPath();
    ctx.roundRect(left - 12, y - 6, inner + 24, 46, 12);
    ctx.fill();
  }
  y += 24;
  font(18, 800);
  text('Total', left, 'left', COLORS.text);
  font(22, 800);
  text(formatMoney(receipt.totalCents), right, 'right', COLORS.brand);
  y += 34;

  // ----- Pagamento -----
  const payment = paymentLine(receipt);
  font(13, 400);
  if (payment) {
    row('Pagamento', payment, 13);
  }
  row('Canal', receipt.channel, 13);

  // ----- Rodapé -----
  divider(10);
  font(24, 400, SCRIPT);
  y += 6;
  text('Obrigada pela preferência!', WIDTH / 2, 'center', COLORS.brand);
  y += 28;
  font(13, 700);
  text(`WhatsApp ${store.whatsapp}`, WIDTH / 2, 'center');
  y += 20;
  font(13, 400);
  text(store.site, WIDTH / 2, 'center', COLORS.muted);
  y += 26;
  font(10, 400);
  text(
    `Emitido em ${formatDay(issuedOn)} · Este comprovante não é documento fiscal.`,
    WIDTH / 2,
    'center',
    COLORS.muted,
  );
  y += 4;

  return y + PAD;
}

/** Desenha o comprovante e devolve o canvas (1080px de largura). */
export async function drawReceipt(receipt: Receipt, store: StoreInfo, issuedOn: string) {
  await loadFonts();
  const measure = document.createElement('canvas').getContext('2d')!;
  const height = Math.ceil(layout(measure, receipt, store, false, issuedOn));

  const canvas = document.createElement('canvas');
  canvas.width = WIDTH * SCALE;
  canvas.height = height * SCALE;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(SCALE, SCALE);
  ctx.textBaseline = 'alphabetic';

  // Fundo rosinha + cartão branco com bordas arredondadas
  ctx.fillStyle = COLORS.page;
  ctx.fillRect(0, 0, WIDTH, height);
  const card = { x: PAD - 16, y: PAD - 16, w: WIDTH - (PAD - 16) * 2, h: height - (PAD - 16) * 2 };
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(card.x, card.y, card.w, card.h, 24);
  ctx.clip(); // tudo dentro do cartão respeita as bordas arredondadas
  ctx.fillStyle = COLORS.card;
  ctx.fillRect(card.x, card.y, card.w, card.h);
  ctx.fillStyle = COLORS.brand;
  ctx.fillRect(card.x, card.y, card.w, 8); // faixa rosa no topo
  ctx.restore();

  layout(ctx, receipt, store, true, issuedOn);
  return canvas;
}

export const canvasToBlob = (canvas: HTMLCanvasElement, type: string, quality?: number) =>
  new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('Falha ao gerar a imagem'))),
      type,
      quality,
    ),
  );
