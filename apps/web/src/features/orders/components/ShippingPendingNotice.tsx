import type { OrderDetail } from '@loja/shared';
import { Alert } from '../../../components/ui/Alert';
import { isWaitingShipping } from './ShippingPendingBadge';

/**
 * Aviso para a cliente quando ela escolheu motoboy/Uber e a loja ainda não
 * informou o valor da corrida. Some sozinho quando o frete é informado.
 */
export function ShippingPendingNotice({ order }: { order: OrderDetail }) {
  if (!isWaitingShipping(order)) return null;
  return (
    <Alert variant="info">
      <strong>Falta o valor da entrega.</strong> A loja vai calcular a corrida do motoboy até o seu
      endereço e informar o frete aqui. Depois disso, o total é atualizado e você já pode pagar.
    </Alert>
  );
}
