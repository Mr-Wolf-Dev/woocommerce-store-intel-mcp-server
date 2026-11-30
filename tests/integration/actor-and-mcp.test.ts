import type { AddressInfo } from 'node:net';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  runWooStoreExtraction,
  type WooBillingEvent,
} from '../../src/adapters/apify-actor.js';
import { createWooMcpHttpServer } from '../../src/adapters/mcp-server.js';
import type { WooSource } from '../../src/ports/woo-source.js';
import type { BillingMeter } from '../../src/shared/billing-meter.js';

const fakeSource: WooSource = {
  async fetchStoreHomepage(domain) {
    return {
      domain,
      finalUrl: `https://${domain}/`,
      statusCode: 200,
      html: '<html><title>Woo Store</title><script src="/wp-content/plugins/woocommerce/app.js"></script><link href="/wp-content/themes/astra/style.css" /></html>',
    };
  },
  async fetchStoreProducts() {
    return {
      status: 'ok',
      products: [
        {
          id: 1,
          name: 'Woo Hoodie',
          slug: 'woo-hoodie',
          on_sale: false,
          is_in_stock: true,
          prices: { price: '5900', regular_price: '5900', currency_code: 'USD', currency_minor_unit: 2 },
          categories: [{ name: 'Apparel' }],
        },
      ],
    };
  },
};

describe('WooCommerce Actor & Streamable HTTP MCP Server', () => {
  const charges: Array<{ eventName: WooBillingEvent; count: number }> = [];
  const billing: BillingMeter<WooBillingEvent> = {
    async charge(eventName, count = 1) {
      charges.push({ eventName, count });
    },
  };

  let baseUrl = '';
  let closeServer: () => Promise<void>;

  beforeAll(async () => {
    const server = createWooMcpHttpServer({ source: fakeSource, billing });
    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', () => {
        const addr = server.address() as AddressInfo;
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
    closeServer = () =>
      new Promise<void>((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      });
  });

  afterAll(async () => {
    await closeServer();
  });

  it('runs batch WooCommerce extraction and charges store-analyzed + product-extracted', async () => {
    charges.length = 0;
    const pushed: unknown[] = [];

    const results = await runWooStoreExtraction(
      { domains: ['woo.com'] },
      { source: fakeSource, billing, pushData: async (items) => void pushed.push(...items) },
    );

    expect(results).toHaveLength(1);
    expect(pushed).toHaveLength(1);
    expect(results[0]?.themeSlug).toBe('astra');
    expect(charges).toEqual([
      { eventName: 'store-analyzed', count: 1 },
      { eventName: 'product-extracted', count: 1 },
    ]);
  });

  it('serves /mcp/.well-known/glama.json and all 3 WooCommerce MCP tools', async () => {
    charges.length = 0;
    delete process.env.GLAMA_CLAIM_TOKEN;
    const glamaMissing = await fetch(`${baseUrl}/mcp/.well-known/glama.json`);
    expect(glamaMissing.status).toBe(404);
    process.env.GLAMA_CLAIM_TOKEN = 'glama_claim_test';
    const glamaRes = await fetch(`${baseUrl}/mcp/.well-known/glama.json`);
    delete process.env.GLAMA_CLAIM_TOKEN;
    expect(glamaRes.status).toBe(200);
    expect(await glamaRes.json()).toMatchObject({ claim: 'glama_claim_test' });

    const client = new Client({ name: 'test-client', version: '1.0.0' });
    const transport = new StreamableHTTPClientTransport(new URL(`${baseUrl}/mcp`));
    await client.connect(transport);

    const { tools } = await client.listTools();
    expect(tools.map((t) => t.name)).toEqual([
      'analyze_woocommerce_store',
      'extract_woocommerce_products',
      'compare_woocommerce_stores',
    ]);

    const r1 = await client.callTool({ name: 'analyze_woocommerce_store', arguments: { domain: 'woo.com' } });
    expect(JSON.parse((r1.content as Array<{ type: string; text: string }>)[0]?.text ?? '{}').isWooCommerce).toBe(true);

    const r2 = await client.callTool({ name: 'extract_woocommerce_products', arguments: { domain: 'woo.com', keyword: 'hoodie' } });
    expect(JSON.parse((r2.content as Array<{ type: string; text: string }>)[0]?.text ?? '{}').matchedCount).toBe(1);

    const r3 = await client.callTool({ name: 'compare_woocommerce_stores', arguments: { domains: ['woo.com', 'demo.com'] } });
    expect(JSON.parse((r3.content as Array<{ type: string; text: string }>)[0]?.text ?? '{}').count).toBe(2);

    expect(charges).toEqual([
      { eventName: 'mcp-query', count: 1 },
      { eventName: 'mcp-query', count: 1 },
      { eventName: 'mcp-query', count: 1 },
    ]);

    await transport.close();
  });
});
