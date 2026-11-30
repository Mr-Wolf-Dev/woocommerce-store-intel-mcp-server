import { z } from 'zod';

/**
 * Normalizes a WooCommerce store URL or domain into a clean lowercase hostname.
 */
export function normalizeStoreDomain(raw: string): string {
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) {
    throw new Error('Store domain cannot be empty.');
  }
  const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  const parsed = new URL(withProto);
  const hostname = parsed.hostname.replace(/\.+$/, '');
  if (!hostname || !hostname.includes('.')) {
    throw new Error(`Invalid store domain: "${raw}"`);
  }
  return hostname;
}

export const ActorInputSchema = z.object({
  domains: z
    .array(z.string().min(1))
    .default([])
    .transform((list) => Array.from(new Set(list.map(normalizeStoreDomain)))),
  includeProducts: z.boolean().default(true),
  maxProductsPerStore: z.number().int().min(1).max(100).default(50),
});

export type ActorInput = z.infer<typeof ActorInputSchema>;

export function parseActorInput(raw: unknown): ActorInput {
  return ActorInputSchema.parse(raw ?? {});
}

export interface WooPluginDetection {
  name: string;
  category: string;
}

export interface WooProduct {
  id: number;
  name: string;
  slug: string;
  sku: string | null;
  price: number | null;
  regularPrice: number | null;
  salePrice: number | null;
  currencyCode: string | null;
  onSale: boolean;
  inStock: boolean;
  categories: string[];
  url: string;
  imageUrl: string | null;
}

export interface WooPricingStats {
  productCount: number;
  minPrice: number | null;
  maxPrice: number | null;
  avgPrice: number | null;
  onSaleCount: number;
  inStockCount: number;
  topCategories: Array<{ name: string; count: number }>;
}

export type WooCatalogStatus = 'ok' | 'rate_limited' | 'disabled' | 'skipped' | 'error';

export interface WooStoreIntel {
  domain: string;
  storeUrl: string;
  /** null = unknown (store could not be loaded, see `error`). */
  isWordPress: boolean | null;
  /** null = unknown (store could not be loaded, see `error`). */
  isWooCommerce: boolean | null;
  title: string | null;
  metaDescription: string | null;
  themeSlug: string | null;
  currency: string | null;
  plugins: WooPluginDetection[];
  pluginNames: string[];
  paymentMethods: string[];
  emails: string[];
  socialLinks: Record<string, string>;
  catalogStatus: WooCatalogStatus;
  pricingStats: WooPricingStats;
  products: WooProduct[];
  /** HTTP status of the homepage fetch, null on network failure. */
  httpStatus: number | null;
  /** null on success; otherwise why the store could not be analyzed. */
  error: string | null;
  extractedAt: string;
}

export interface WooProductFilter {
  keyword?: string;
  category?: string;
  minPrice?: number;
  maxPrice?: number;
  inStockOnly?: boolean;
}
