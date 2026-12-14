import { app } from './app.js';
import { env } from './config/env.js';
import { cancelExpiredOrders } from './modules/orders/orders.cancel.js';

app.listen(env.PORT, () => {
  console.log(`🚀 API rodando em http://localhost:${env.PORT}`);
});

// ----- Tarefa periódica: cancelar pedidos não pagos no prazo -----
// Roda ao iniciar e depois a cada 10 minutos. Se a API tiver mais de uma cópia
// rodando (hospedagem com várias instâncias), não tem problema: cada pedido é
// cancelado uma vez só (ver orders.cancel.ts).

const TEN_MINUTES = 10 * 60 * 1000;
let running = false;

async function runCancelExpired() {
  if (running) return; // a rodada anterior ainda não terminou
  running = true;
  try {
    const canceled = await cancelExpiredOrders();
    if (canceled > 0) console.log(`⏰ ${canceled} pedido(s) cancelado(s) por falta de pagamento`);
  } catch (error) {
    console.error('[pedidos vencidos] erro ao cancelar:', error);
  } finally {
    running = false;
  }
}

void runCancelExpired();
setInterval(() => void runCancelExpired(), TEN_MINUTES).unref();
