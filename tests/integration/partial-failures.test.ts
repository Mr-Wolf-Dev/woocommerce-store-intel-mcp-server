import type { AddressInfo } from 'node:net';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { http, HttpResponse, passthrough } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { runWooStoreExtraction, type WooBillingEvent } from '../../src/adapters/apify-actor.js';
import { createWooMcpHttpServer } from '../../src/adapters/mcp-server.js';
import { WooHttpClient } from '../../src/adapters/woo-http-client.js';
import type { WooStoreIntel } from '../../src/domain/woo-schema.js';
import type { BillingMeter } from '../../src/shared/billing-meter.js';

const server = setupServer();
const source = new WooHttpClient();

const OK_HTML =
  '<html><head><title>Good Woo</title><link href="/wp-content/themes/astra/style.css" />' +
  '<script src="/wp-content/plugins/woocommerce/app.js"></script></head></html>';

function useHandlers(): void {
  server.use(
    http.all('http://127.0.0.1:*/*', () => passthrough()),
    http.get('https://down-woo.com/', () => HttpResponse.error()),
    http.get('https://limited-woo.com/', () => HttpResponse.text('slow down', { status: 429 })),
    http.get('https://blocked-woo.com/', () =>
      HttpResponse.html(
        '<html><title>Just a moment</title><body class="wp-content">cf</body></html>',
        {
          status: 403,
        },
      ),
    ),
    http.get('https://broken-woo.com/', () => HttpResponse.text('boom', { status: 503 })),
    http.get('https://good-woo.com/', () => HttpResponse.html(OK_HTML)),
    http.get('https://good-woo.com/wp-json/wc/store/v1/products', () =>
      HttpResponse.json([
        {
          id: 1,
          name: 'Mug',
          slug: 'mug',
          prices: {
            price: '2500',
            regular_price: '2500',
            currency_code: 'EUR',
            currency_minor_unit: 2,
          },
        },
      ]),
    ),
  );
}

function recordingBilling(): {
  billing: BillingMeter<WooBillingEvent>;
  charges: Array<{ eventName: WooBillingEvent; count: number }>;
} {
  const charges: Array<{ eventName: WooBillingEvent; count: number }> = [];
  return {
    charges,
    billing: {
      async charge(eventName, count = 1) {
        charges.push({ eventName, count });
      },
    },
  };
}

describe('per-domain failure isolation', () => {
  beforeAll(() => server.listen());
  afterEach(() => server.resetHandlers());
  afterAll(() => server.close());

  it('batch: one network error + one 429 + one OK -> 3 records, OK complete, billing only for OK', async () => {
    useHandlers();
    const { billing, charges } = recordingBilling();
    const pushed: WooStoreIntel[] = [];

    const results = await runWooStoreExtraction(
      { domains: ['down-woo.com', 'limited-woo.com', 'good-woo.com'] },
      { source, billing, pushData: async (items) => void pushed.push(...items) },
    );

    expect(results).toHaveLength(3);
    expect(pushed).toHaveLength(3);
    const [down, limited, good] = results as [WooStoreIntel, WooStoreIntel, WooStoreIntel];

    expect(down.domain).toBe('down-woo.com');
    expect(down.isWooCommerce).toBeNull();
    expect(down.isWordPress).toBeNull();
    expect(down.httpStatus).toBeNull();
    expect(down.error).toMatch(/network error/i);
    expect(down.catalogStatus).toBe('skipped');
    expect(down.products).toEqual([]);

    expect(limited.isWooCommerce).toBeNull();
    expect(limited.httpStatus).toBe(429);
    expect(limited.error).toMatch(/429|rate/i);

    expect(good.isWooCommerce).toBe(true);
    expect(good.isWordPress).toBe(true);
    expect(good.httpStatus).toBe(200);
    expect(good.error).toBeNull();
    expect(good.themeSlug).toBe('astra');
    expect(good.catalogStatus).toBe('ok');
    expect(good.products).toHaveLength(1);

    expect(charges).toEqual([
      { eventName: 'store-analyzed', count: 1 },
      { eventName: 'product-extracted', count: 1 },
    ]);
  });

  it('403 and 5xx homepages are not analyzed as normal pages and are not charged', async () => {
    useHandlers();
    const { billing, charges } = recordingBilling();
    const results = await runWooStoreExtraction(
      { domains: ['blocked-woo.com', 'broken-woo.com'], includeProducts: false },
      { source, billing, pushData: async () => {} },
    );
    expect(results.map((r) => [r.isWordPress, r.isWooCommerce, r.httpStatus])).toEqual([
      [null, null, 403],
      [null, null, 503],
    ]);
    expect(results[0]?.title).toBeNull();
    expect(results.every((r) => r.error)).toBe(true);
    expect(charges).toEqual([]);
  });

  it('no charge at all when every store fails', async () => {
    useHandlers();
    const { billing, charges } = recordingBilling();
    const results = await runWooStoreExtraction(
      { domains: ['down-woo.com'] },
      { source, billing, pushData: async () => {} },
    );
    expect(results).toHaveLength(1);
    expect(charges).toEqual([]);
  });

  it('MCP tools: failing store returns a clear error result without crashing or charging', async () => {
    useHandlers();
    const { billing, charges } = recordingBilling();
    const mcp = createWooMcpHttpServer({ source, billing });
    await new Promise<void>((r) => mcp.listen(0, '127.0.0.1', () => r()));
    const base = `http://127.0.0.1:${(mcp.address() as AddressInfo).port}`;
    const client = new Client({ name: 't', version: '1' });
    const transport = new StreamableHTTPClientTransport(new URL(`${base}/mcp`));
    await client.connect(transport);

    const single = await client.callTool({
      name: 'analyze_woocommerce_store',
      arguments: { domain: 'down-woo.com' },
    });
    expect(single.isError).toBe(true);
    const singleJson = JSON.parse((single.content as Array<{ text: string }>)[0]?.text ?? '{}');
    expect(singleJson).toMatchObject({
      domain: 'down-woo.com',
      isWooCommerce: null,
      httpStatus: null,
    });
    expect(singleJson.error).toMatch(/network error/i);
    expect(charges).toEqual([]);

    const res = await client.callTool({
      name: 'compare_woocommerce_stores',
      arguments: { domains: ['down-woo.com', 'limited-woo.com', 'good-woo.com'] },
    });
    const json = JSON.parse((res.content as Array<{ text: string }>)[0]?.text ?? '{}');
    expect(json.count).toBe(3);
    expect(json.stores[0]).toMatchObject({ domain: 'down-woo.com', isWooCommerce: null });
    expect(json.stores[0].error).toBeTruthy();
    expect(json.stores[1]).toMatchObject({ isWooCommerce: null, httpStatus: 429 });
    expect(json.stores[2]).toMatchObject({
      domain: 'good-woo.com',
      isWooCommerce: true,
      error: null,
    });
    expect(charges).toEqual([{ eventName: 'mcp-query', count: 1 }]);

    await transport.close();
    await new Promise<void>((r) => mcp.close(() => r()));
  });
});
