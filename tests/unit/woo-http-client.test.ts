import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { WooHttpClient } from '../../src/adapters/woo-http-client.js';

const server = setupServer();

describe('WooHttpClient', () => {
  beforeAll(() => server.listen());
  afterEach(() => server.resetHandlers());
  afterAll(() => server.close());

  it('fetches homepage and Store API products and handles 404/429 gracefully', async () => {
    server.use(
      http.get('https://woo-demo.com/', () =>
        HttpResponse.html('<html><title>Woo Demo</title><link href="/wp-content/themes/astra/style.css" /></html>'),
      ),
      http.get('https://woo-demo.com/wp-json/wc/store/v1/products', () =>
        HttpResponse.json([{ id: 1, name: 'Coffee Mug', prices: { price: '2500', currency_minor_unit: 2 } }]),
      ),
      http.get('https://blocked-woo.com/wp-json/wc/store/v1/products', () =>
        HttpResponse.text('Too Many Requests', { status: 429 }),
      ),
    );

    const client = new WooHttpClient();
    const home = await client.fetchStoreHomepage('woo-demo.com');
    const prods = await client.fetchStoreProducts('woo-demo.com', 10);
    const blocked = await client.fetchStoreProducts('blocked-woo.com', 10);

    expect(home.statusCode).toBe(200);
    expect(prods.status).toBe('ok');
    expect(prods.products).toHaveLength(1);
    expect(blocked).toEqual({ status: 'rate_limited', products: [] });
  });
});
