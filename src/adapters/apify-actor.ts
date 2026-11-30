import { Actor } from 'apify';
import {
  analyzeWooHtml,
  computeWooPricingStats,
  normalizeWooProducts,
} from '../domain/woo-analyzer.js';
import { parseActorInput, type ActorInput, type WooStoreIntel } from '../domain/woo-schema.js';
import type { WooSource } from '../ports/woo-source.js';
import type { BillingMeter } from '../shared/billing-meter.js';

export type WooBillingEvent = 'store-analyzed' | 'product-extracted' | 'mcp-query';

export interface ExtractionDependencies {
  source: WooSource;
  billing: BillingMeter<WooBillingEvent>;
  pushData: (items: WooStoreIntel[]) => Promise<void>;
}

function errorMessage(err: unknown): string {
  if (err instanceof Error) {
    const code = (err as { code?: unknown }).code;
    return typeof code === 'string' && !err.message.includes(code)
      ? `${code}: ${err.message}`
      : err.message;
  }
  return String(err);
}

function describeHttpFailure(status: number): string {
  if (status === 429) return 'HTTP 429: rate limited by the store, try again later';
  if (status === 401 || status === 403) return `HTTP ${status}: access blocked by the store`;
  if (status >= 500) return `HTTP ${status}: store server error`;
  return `HTTP ${status}: homepage not available`;
}

/** Record for a store that could not be loaded: platform detection is unknown, not negative. */
function buildFailedIntel(
  domain: string,
  httpStatus: number | null,
  error: string,
  storeUrl?: string,
): WooStoreIntel {
  return {
    domain,
    storeUrl: storeUrl || `https://${domain}/`,
    isWordPress: null,
    isWooCommerce: null,
    title: null,
    metaDescription: null,
    themeSlug: null,
    currency: null,
    plugins: [],
    pluginNames: [],
    paymentMethods: [],
    emails: [],
    socialLinks: {},
    catalogStatus: 'skipped',
    pricingStats: computeWooPricingStats([]),
    products: [],
    httpStatus,
    error,
    extractedAt: new Date().toISOString(),
  };
}

/**
 * Analyzes a single WooCommerce store domain (WordPress theme/plugins + Store API catalog).
 */
export async function analyzeSingleWooStore(
  domain: string,
  source: WooSource,
  options: Pick<ActorInput, 'includeProducts' | 'maxProductsPerStore'>,
): Promise<WooStoreIntel> {
  let homepage;
  try {
    homepage = await source.fetchStoreHomepage(domain);
  } catch (err) {
    return buildFailedIntel(domain, null, `Network error: ${errorMessage(err)}`);
  }
  if (homepage.statusCode < 200 || homepage.statusCode >= 300) {
    return buildFailedIntel(
      domain,
      homepage.statusCode,
      describeHttpFailure(homepage.statusCode),
      homepage.finalUrl,
    );
  }
  const htmlAnalysis = analyzeWooHtml(homepage.html);

  const productsResult = options.includeProducts
    ? await source.fetchStoreProducts(domain, options.maxProductsPerStore)
    : { status: 'skipped' as const, products: [] };

  const products = normalizeWooProducts(
    domain,
    productsResult.products,
    options.maxProductsPerStore,
  );
  const pricingStats = computeWooPricingStats(products);

  return {
    domain,
    storeUrl: homepage.finalUrl,
    isWordPress: htmlAnalysis.isWordPress,
    isWooCommerce: htmlAnalysis.isWooCommerce || productsResult.status === 'ok',
    title: htmlAnalysis.title,
    metaDescription: htmlAnalysis.metaDescription,
    themeSlug: htmlAnalysis.themeSlug,
    currency: htmlAnalysis.currency ?? products[0]?.currencyCode ?? null,
    plugins: htmlAnalysis.plugins,
    pluginNames: htmlAnalysis.plugins.map((p) => p.name),
    paymentMethods: htmlAnalysis.paymentMethods,
    emails: htmlAnalysis.emails,
    socialLinks: htmlAnalysis.socialLinks,
    catalogStatus: productsResult.status,
    pricingStats,
    products,
    httpStatus: homepage.statusCode,
    error: null,
    extractedAt: new Date().toISOString(),
  };
}

/**
 * Validates input, analyzes each WooCommerce store, pushes to dataset, and charges PPE events.
 */
export async function runWooStoreExtraction(
  rawInput: unknown,
  deps: ExtractionDependencies,
): Promise<WooStoreIntel[]> {
  const input = parseActorInput(rawInput);
  if (input.domains.length === 0) {
    return [];
  }

  const results: WooStoreIntel[] = [];
  let totalProducts = 0;

  for (const domain of input.domains) {
    const intel = await analyzeSingleWooStore(domain, deps.source, input);
    results.push(intel);
    totalProducts += intel.products.length;
  }

  if (results.length > 0) {
    await deps.pushData(results);
  }
  // Stores that failed to load are pushed (with `error`) but never billed.
  const analyzedCount = results.filter((r) => r.error === null).length;
  if (analyzedCount > 0) {
    await deps.billing.charge('store-analyzed', analyzedCount);
  }
  if (totalProducts > 0) {
    await deps.billing.charge('product-extracted', totalProducts);
  }

  return results;
}

/**
 * Runs the standard batch Apify Actor extraction mode.
 */
export async function runActorBatch(
  source: WooSource,
  billing: BillingMeter<WooBillingEvent>,
): Promise<void> {
  const input = await Actor.getInput();
  await runWooStoreExtraction(input, {
    source,
    billing,
    pushData: async (items) => {
      await Actor.pushData(items);
    },
  });
}
