import { gotScraping } from 'got-scraping';
import type { RawWooStoreProduct } from '../domain/woo-analyzer.js';
import type { WooCatalogStatus } from '../domain/woo-schema.js';
import type {
  WooHomepageFetchResult,
  WooProductsFetchResult,
  WooSource,
} from '../ports/woo-source.js';

function mapStatus(statusCode: number): WooCatalogStatus {
  if (statusCode === 429) return 'rate_limited';
  if (statusCode === 401 || statusCode === 403 || statusCode === 404) return 'disabled';
  return 'error';
}

/**
 * HTTP-only WooCommerce client using got-scraping and public Store API `/wp-json/wc/store/v1/products`.
 */
export class WooHttpClient implements WooSource {
  async fetchStoreHomepage(domain: string): Promise<WooHomepageFetchResult> {
    const url = `https://${domain}/`;
    const res = await gotScraping({
      url,
      http2: false,
      timeout: { request: 15000 },
      throwHttpErrors: false,
      headers: {
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      },
    });
    return {
      domain,
      finalUrl: res.url || url,
      html: res.body ?? '',
      statusCode: res.statusCode,
    };
  }

  async fetchStoreProducts(domain: string, limit: number): Promise<WooProductsFetchResult> {
    const perPage = Math.max(1, Math.min(100, limit));
    const url = `https://${domain}/wp-json/wc/store/v1/products?per_page=${perPage}`;

    try {
      const res = await gotScraping({
        url,
        http2: false,
        timeout: { request: 15000 },
        throwHttpErrors: false,
        headers: { Accept: 'application/json' },
      });

      if (res.statusCode < 200 || res.statusCode >= 300) {
        return { status: mapStatus(res.statusCode), products: [] };
      }

      const parsed = JSON.parse(res.body) as unknown;
      if (!Array.isArray(parsed)) {
        return { status: 'disabled', products: [] };
      }
      return { status: 'ok', products: parsed as RawWooStoreProduct[] };
    } catch {
      return { status: 'error', products: [] };
    }
  }
}
