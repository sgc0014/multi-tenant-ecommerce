import { router } from "./trpc";
import { productsRouter } from "./routers/products";
import { ordersRouter } from "./routers/orders";
import { customersRouter } from "./routers/customers";
import { couponsRouter } from "./routers/coupons";
import { reviewsRouter } from "./routers/reviews";
import { storeRouter } from "./routers/store";

export const appRouter = router({
  products: productsRouter,
  orders: ordersRouter,
  customers: customersRouter,
  coupons: couponsRouter,
  reviews: reviewsRouter,
  store: storeRouter,
});

export type AppRouter = typeof appRouter;
