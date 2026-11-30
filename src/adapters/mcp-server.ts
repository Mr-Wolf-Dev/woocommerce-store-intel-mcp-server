import type { Server } from 'node:http';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import {
  computeWooPricingStats,
  filterWooProducts,
  normalizeWooProducts,
} from '../domain/woo-analyzer.js';
import { normalizeStoreDomain } from '../domain/woo-schema.js';
import type { WooSource } from '../ports/woo-source.js';
import type { BillingMeter } from '../shared/billing-meter.js';
import { createMcpHttpServer } from '../shared/mcp-http-server.js';
import { analyzeSingleWooStore, type WooBillingEvent } from './apify-actor.js';

export interface McpServerDependencies {
  source: WooSource;
  billing: BillingMeter<WooBillingEvent>;
}

export function createConfiguredMcpServer(deps: McpServerDependencies): McpServer {
  const server = new McpServer({
    name: 'woocommerce-store-intel-mcp-server',
    version: '0.1.0',
  });

  server.registerTool(
    'analyze_woocommerce_store',
    {
      description:
        'Analyze a WooCommerce / WordPress store: detect theme slug, 25+ plugins & pixels, payment methods, contact emails, social links, and Store API pricing stats.',
      inputSchema: {
        domain: z.string().min(1).describe('Store domain or URL'),
        includeProducts: z
          .boolean()
          .optional()
          .describe('Fetch /wp-json/wc/store/v1/products (default true)'),
        maxProducts: z
          .number()
          .int()
          .min(1)
          .max(100)
          .optional()
          .describe('Max products to inspect (default 50)'),
      },
    },
    async ({ domain, includeProducts, maxProducts }) => {
      const normalized = normalizeStoreDomain(domain);
      const intel = await analyzeSingleWooStore(normalized, deps.source, {
        includeProducts: includeProducts ?? true,
        maxProductsPerStore: maxProducts ?? 50,
      });
      // A store that could not be loaded is reported (isError + `error`) but not billed.
      if (intel.error === null) {
        await deps.billing.charge('mcp-query', 1);
      }

      return {
        content: [{ type: 'text', text: JSON.stringify(intel, null, 2) }],
        ...(intel.error === null ? {} : { isError: true }),
      };
    },
  );

  server.registerTool(
    'extract_woocommerce_products',
    {
      description:
        'Extract and filter products from a WooCommerce Store API (/wp-json/wc/store/v1/products) by keyword, category, price range, or stock status.',
      inputSchema: {
        domain: z.string().min(1).describe('WooCommerce store domain or URL'),
        keyword: z.string().optional().describe('Filter keyword in title, SKU, or categories'),
        category: z.string().optional().describe('Filter by category name'),
        minPrice: z.number().min(0).optional().describe('Minimum price'),
        maxPrice: z.number().min(0).optional().describe('Maximum price'),
        inStockOnly: z.boolean().optional().describe('Return only in-stock products'),
        limit: z
          .number()
          .int()
          .min(1)
          .max(100)
          .optional()
          .describe('Max products to fetch (default 50)'),
      },
    },
    async ({ domain, keyword, category, minPrice, maxPrice, inStockOnly, limit }) => {
      const normalized = normalizeStoreDomain(domain);
      const res = await deps.source.fetchStoreProducts(normalized, limit ?? 50);
      const allProducts = normalizeWooProducts(normalized, res.products, limit ?? 50);
      const filtered = filterWooProducts(allProducts, {
        keyword,
        category,
        minPrice,
        maxPrice,
        inStockOnly: inStockOnly ?? false,
      });
      await deps.billing.charge('mcp-query', 1);

      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify(
              {
                domain: normalized,
                catalogStatus: res.status,
                totalFetched: allProducts.length,
                matchedCount: filtered.length,
                pricingStats: computeWooPricingStats(filtered),
                products: filtered,
              },
              null,
              2,
            ),
          },
        ],
      };
    },
  );

  server.registerTool(
    'compare_woocommerce_stores',
    {
      description:
        'Compare up to 5 WooCommerce stores side-by-side on theme, plugins, payment methods, and pricing stats.',
      inputSchema: {
        domains: z.array(z.string().min(1)).min(1).max(5).describe('1-5 WooCommerce store domains'),
        maxProductsPerStore: z
          .number()
          .int()
          .min(1)
          .max(100)
          .optional()
          .describe('Products per store (default 30)'),
      },
    },
    async ({ domains, maxProductsPerStore }) => {
      const normalizedDomains = Array.from(new Set(domains.map(normalizeStoreDomain)));
      const stores = [];
      for (const d of normalizedDomains) {
        const intel = await analyzeSingleWooStore(d, deps.source, {
          includeProducts: true,
          maxProductsPerStore: maxProductsPerStore ?? 30,
        });
        stores.push({
          domain: intel.domain,
          isWooCommerce: intel.isWooCommerce,
          httpStatus: intel.httpStatus,
          error: intel.error,
          themeSlug: intel.themeSlug,
          currency: intel.currency,
          pluginCount: intel.plugins.length,
          pluginNames: intel.pluginNames,
          paymentMethods: intel.paymentMethods,
          catalogStatus: intel.catalogStatus,
          pricingStats: intel.pricingStats,
        });
      }
      if (stores.some((s) => s.error === null)) {
        await deps.billing.charge('mcp-query', 1);
      }

      return {
        content: [
          { type: 'text', text: JSON.stringify({ count: stores.length, stores }, null, 2) },
        ],
      };
    },
  );

  return server;
}

/**
 * Creates a stateless Streamable HTTP MCP server compatible with Apify Standby mode.
 */
export function createWooMcpHttpServer(deps: McpServerDependencies): Server {
  return createMcpHttpServer({
    serviceName: 'woocommerce-store-intel-mcp-server',
    createServer: () => createConfiguredMcpServer(deps),
  });
}
