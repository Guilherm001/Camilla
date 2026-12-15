import { Router, type Request, type Response } from 'express';
import {
  customerHistoryQuerySchema,
  expenseSchema,
  manualSaleSchema,
  periodListQuerySchema,
  purchaseSchema,
  salesReportQuerySchema,
  storeCustomerListQuerySchema,
  storeCustomerSchema,
  type ExpenseData,
  type ManualSaleData,
  type PurchaseData,
  type StoreCustomerData,
} from '@loja/shared';
import { z } from 'zod';
import { badRequest } from '../../lib/errors.js';
import { validateBody } from '../../middlewares/validate.js';
import * as customers from './store-customers.service.js';
import * as expenses from './expenses.service.js';
import * as manualSales from './manual-sales.service.js';
import * as purchases from './purchases.service.js';
import * as reports from './reports.service.js';

// Tudo aqui fica em /api/admin (login de admin exigido no adminRouter).

type IdParams = Request<{ id: string }>;

/** Lê a query com o schema; inválida vira 400 com a mensagem do primeiro erro. */
function parseQuery<T extends z.ZodType>(schema: T, query: unknown): z.output<T> {
  const result = schema.safeParse(query);
  if (!result.success) throw badRequest(result.error.issues[0]?.message ?? 'Filtro inválido');
  return result.data;
}

// ----- /api/admin/store-customers -----

export const adminStoreCustomersRouter = Router();

adminStoreCustomersRouter.get('/', async (req: Request, res: Response) => {
  res.json(await customers.listStoreCustomers(storeCustomerListQuerySchema.parse(req.query)));
});

/** Busca do formulário de venda: fichas da vendedora + clientes do site */
adminStoreCustomersRouter.get('/options', async (req: Request, res: Response) => {
  const search = z.string().trim().max(100).optional().catch(undefined).parse(req.query.search);
  res.json({ options: await customers.searchCustomerOptions(search) });
});

adminStoreCustomersRouter.post(
  '/',
  validateBody(storeCustomerSchema),
  async (req: Request, res: Response) => {
    res
      .status(201)
      .json({ customer: await customers.createStoreCustomer(req.body as StoreCustomerData) });
  },
);

adminStoreCustomersRouter.put(
  '/:id',
  validateBody(storeCustomerSchema),
  async (req: IdParams, res: Response) => {
    res.json({
      customer: await customers.updateStoreCustomer(req.params.id, req.body as StoreCustomerData),
    });
  },
);

adminStoreCustomersRouter.delete('/:id', async (req: IdParams, res: Response) => {
  await customers.deleteStoreCustomer(req.params.id);
  res.status(204).end();
});

// ----- /api/admin/manual-sales -----

export const adminManualSalesRouter = Router();

adminManualSalesRouter.get('/', async (req: Request, res: Response) => {
  res.json(await manualSales.listManualSales(periodListQuerySchema.parse(req.query)));
});

adminManualSalesRouter.get('/:id', async (req: IdParams, res: Response) => {
  res.json({ sale: await manualSales.getManualSale(req.params.id) });
});

adminManualSalesRouter.post(
  '/',
  validateBody(manualSaleSchema),
  async (req: Request, res: Response) => {
    res.status(201).json({ sale: await manualSales.createManualSale(req.body as ManualSaleData) });
  },
);

adminManualSalesRouter.delete('/:id', async (req: IdParams, res: Response) => {
  await manualSales.deleteManualSale(req.params.id);
  res.status(204).end();
});

// ----- /api/admin/purchases -----

export const adminPurchasesRouter = Router();

adminPurchasesRouter.get('/', async (req: Request, res: Response) => {
  res.json(await purchases.listPurchases(periodListQuerySchema.parse(req.query)));
});

adminPurchasesRouter.post(
  '/',
  validateBody(purchaseSchema),
  async (req: Request, res: Response) => {
    res.status(201).json({ purchase: await purchases.createPurchase(req.body as PurchaseData) });
  },
);

adminPurchasesRouter.delete('/:id', async (req: IdParams, res: Response) => {
  await purchases.deletePurchase(req.params.id);
  res.status(204).end();
});

// ----- /api/admin/expenses -----

export const adminExpensesRouter = Router();

adminExpensesRouter.get('/', async (req: Request, res: Response) => {
  res.json(await expenses.listExpenses(periodListQuerySchema.parse(req.query)));
});

adminExpensesRouter.post('/', validateBody(expenseSchema), async (req: Request, res: Response) => {
  res.status(201).json({ expense: await expenses.createExpense(req.body as ExpenseData) });
});

adminExpensesRouter.put(
  '/:id',
  validateBody(expenseSchema),
  async (req: IdParams, res: Response) => {
    res.json({ expense: await expenses.updateExpense(req.params.id, req.body as ExpenseData) });
  },
);

adminExpensesRouter.delete('/:id', async (req: IdParams, res: Response) => {
  await expenses.deleteExpense(req.params.id);
  res.status(204).end();
});

// ----- /api/admin/reports -----

export const adminReportsRouter = Router();

adminReportsRouter.get('/sales', async (req: Request, res: Response) => {
  res.json({
    report: await reports.buildSalesReport(parseQuery(salesReportQuerySchema, req.query)),
  });
});

adminReportsRouter.get('/customer', async (req: Request, res: Response) => {
  const { kind, id } = parseQuery(customerHistoryQuerySchema, req.query);
  res.json({ history: await reports.customerHistory(kind, id) });
});
