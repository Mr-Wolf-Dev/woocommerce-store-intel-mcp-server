import type { RawWooStoreProduct } from '../domain/woo-analyzer.js';
import type { WooCatalogStatus } from '../domain/woo-schema.js';

export interface WooHomepageFetchResult {
  domain: string;
  finalUrl: string;
  html: string;
  statusCode: number;
}

export interface WooProductsFetchResult {
  status: WooCatalogStatus;
  products: RawWooStoreProduct[];
}

export interface WooSource {
  fetchStoreHomepage(domain: string): Promise<WooHomepageFetchResult>;
  fetchStoreProducts(domain: string, limit: number): Promise<WooProductsFetchResult>;
}
