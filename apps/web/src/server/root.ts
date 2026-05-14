import { router } from "./trpc";
import { productsRouter } from "./routers/products";
import { ordersRouter } from "./routers/orders";
import { customersRouter } from "./routers/customers";
import { storeRouter } from "./routers/store";
import { analyticsRouter } from "./routers/analytics";
import { checkoutRouter } from "./routers/checkout";
import { tenantRouter } from "./routers/tenant";

export const appRouter = router({
  products: productsRouter,
  orders: ordersRouter,
  customers: customersRouter,
  store: storeRouter,
  analytics: analyticsRouter,
  checkout: checkoutRouter,
  tenant: tenantRouter,
});

export type AppRouter = typeof appRouter;
