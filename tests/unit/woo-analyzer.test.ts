import { describe, expect, it } from 'vitest';
import {
  analyzeWooHtml,
  computeWooPricingStats,
  filterWooProducts,
  normalizeWooProducts,
} from '../../src/domain/woo-analyzer.js';
import { normalizeStoreDomain, parseActorInput } from '../../src/domain/woo-schema.js';

describe('woo-schema', () => {
  it('normalizes domains and deduplicates input', () => {
    expect(normalizeStoreDomain('https://Woo.com/shop')).toBe('woo.com');
    const parsed = parseActorInput({ domains: ['woo.com', 'https://WOO.com/'] });
    expect(parsed.domains).toEqual(['woo.com']);
  });
});

describe('woo-analyzer', () => {
  it('detects WordPress/WooCommerce, theme, plugins, payments, and contacts', () => {
    const html = `
      <html>
        <head>
          <title>Demo Woo Store</title>
          <link rel="stylesheet" href="https://demo.com/wp-content/themes/storefront/style.css" />
          <script src="https://demo.com/wp-content/plugins/woocommerce/assets/js/frontend.js"></script>
          <script src="https://static.klaviyo.com/onsite/js/klaviyo.js"></script>
          <script src="https://js.stripe.com/v3/"></script>
          <script src="https://x.klarnacdn.net/kp/lib/v1/api.js"></script>
        </head>
        <body class="home woocommerce">
          <a href="mailto:sales@demowoo.com">Sales</a>
          <a href="https://instagram.com/demowoo">IG</a>
        </body>
      </html>
    `;

    const res = analyzeWooHtml(html);
    expect(res.isWordPress).toBe(true);
    expect(res.isWooCommerce).toBe(true);
    expect(res.themeSlug).toBe('storefront');
    expect(res.plugins.map((p) => p.name)).toEqual(
      expect.arrayContaining(['WooCommerce', 'Klaviyo', 'Stripe for WooCommerce', 'Klarna']),
    );
    expect(res.paymentMethods).toEqual(expect.arrayContaining(['Stripe', 'Klarna']));
    expect(res.emails).toEqual(['sales@demowoo.com']);
    expect(res.socialLinks.instagram).toBe('https://instagram.com/demowoo');
  });

  it('normalizes Store API minor-unit prices, computes stats, and filters products', () => {
    const products = normalizeWooProducts('demowoo.com', [
      {
        id: 1,
        name: 'Espresso Grinder',
        slug: 'espresso-grinder',
        sku: 'EG-01',
        on_sale: true,
        is_in_stock: true,
        prices: { price: '19900', regular_price: '24900', sale_price: '19900', currency_code: 'USD', currency_minor_unit: 2 },
        categories: [{ name: 'Coffee Gear' }],
      },
      {
        id: 2,
        name: 'Paper Filters',
        slug: 'paper-filters',
        on_sale: false,
        is_in_stock: false,
        prices: { price: '1500', regular_price: '1500', currency_code: 'USD', currency_minor_unit: 2 },
        categories: [{ name: 'Accessories' }],
      },
    ]);

    expect(products[0]?.price).toBe(199);
    expect(products[1]?.price).toBe(15);

    const stats = computeWooPricingStats(products);
    expect(stats.minPrice).toBe(15);
    expect(stats.maxPrice).toBe(199);
    expect(stats.avgPrice).toBe(107);
    expect(stats.onSaleCount).toBe(1);

    const filtered = filterWooProducts(products, { keyword: 'grinder', inStockOnly: true });
    expect(filtered).toHaveLength(1);
    expect(filtered[0]?.id).toBe(1);
  });
});
