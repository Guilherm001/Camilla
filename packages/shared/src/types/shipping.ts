/** Uma opção de entrega (ex.: Correios PAC, R$ 22,40, de 5 a 8 dias úteis). */
export type ShippingOption = {
  /** Identificador para escolher a opção no checkout (ex.: "me-1") */
  id: string;
  /** Nome do serviço: "PAC", "SEDEX" ou "Frete padrão" */
  name: string;
  /** Transportadora ("Correios"); null no frete padrão da loja */
  carrier: string | null;
  priceCents: number;
  /** Prazo em dias úteis, já com o tempo de preparo da loja; null quando não se sabe */
  days: { min: number; max: number } | null;
  /** A loja paga este frete (frete grátis a partir de um valor) */
  isFree: boolean;
  /** Motoboy/Uber: o valor ainda será informado pela loja (priceCents fica 0) */
  priceToBeAgreed: boolean;
};

/** Resposta de POST /api/shipping/quote: opções da mais barata para a mais cara. */
export type ShippingQuote = {
  cep: string;
  options: ShippingOption[];
  /** A partir deste valor todas as opções são grátis; null quando o frete grátis está desligado */
  freeShippingFromCents: number | null;
};
