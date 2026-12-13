import { useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createCrudHooks } from './createCrudHooks';
import { productHooks } from './washingHooks';
import { deliveryService, productBrandService, stockCountService, stockOrderService, supplierPriceService } from '../services/stock_service';
import { processStepService } from '../services/process_step_service';
import { productStock, stockStart } from '../functions/stock_functions';
import type { ProductStock } from '../functions/stock_functions';
import type { OrderLine, StockOrderMethod } from '../types/stock_interface';

// Brands and packs of products, and what suppliers charge for them (James, 2026-12-13). Small lists, loaded whole.
export const productBrandHooks = createCrudHooks('product-brands', productBrandService);
export const supplierPriceHooks = createCrudHooks('supplier-prices', supplierPriceService);
export const deliveryHooks = createCrudHooks('stock-deliveries', deliveryService);
export const stockCountHooks = createCrudHooks('stock-counts', stockCountService);

// Shopping lists (James, 2026-12-13)
export const stockOrderHooks = {
  ...createCrudHooks('stock-orders', stockOrderService),
  useAddToList() {
    const queryClient = useQueryClient();
    return useMutation({
      mutationFn: ({ supplierId, line, method }: { supplierId: string; line: OrderLine; method: StockOrderMethod }) => stockOrderService.addToList(supplierId, line, method),
      onSuccess: () => queryClient.invalidateQueries({ queryKey: ['stock-orders'] }),
    });
  },
};

// Every product's stock, worked out from the stock takes, deliveries and what washing used (functions/stock_functions).
// Loads the process steps since the earliest start, under 'process-steps' so it refreshes when washing changes.
export function useStock() {
  const products = productHooks.useList();
  const brands = productBrandHooks.useList();
  const counts = stockCountHooks.useList();
  const deliveries = deliveryHooks.useList();

  const ready = Boolean(products.data && brands.data && counts.data && deliveries.data);
  const earliest = useMemo(() => {
    if (!products.data || !counts.data || !deliveries.data) return null;
    const starts = products.data.map((product) => stockStart(product.id, counts.data ?? [], deliveries.data ?? [])).filter((start): start is string => Boolean(start));
    return starts.sort()[0] ?? null;
  }, [products.data, counts.data, deliveries.data]);

  const steps = useQuery({
    queryKey: ['process-steps', 'since', earliest ?? ''],
    queryFn: () => processStepService.getSince(earliest as string),
    enabled: Boolean(earliest),
  });

  const byProduct = useMemo(() => {
    const map = new Map<string, ProductStock>();
    if (!ready || (earliest && !steps.data)) return map;
    for (const product of products.data ?? []) {
      map.set(product.id, productStock(product, brands.data ?? [], counts.data ?? [], deliveries.data ?? [], steps.data ?? []));
    }
    return map;
  }, [ready, earliest, steps.data, products.data, brands.data, counts.data, deliveries.data]);

  const queries = [products, brands, counts, deliveries, steps];
  return {
    byProduct,
    products: products.data ?? [],
    brands: brands.data ?? [],
    counts: counts.data ?? [],
    deliveries: deliveries.data ?? [],
    isLoading: !ready || (Boolean(earliest) && steps.isLoading),
    error: queries.find((query) => query.error)?.error ?? null,
    refetch: () => queries.forEach((query) => query.refetch()),
  };
}
