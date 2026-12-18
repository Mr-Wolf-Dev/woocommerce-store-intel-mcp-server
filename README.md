# WooCommerce Store Intel, Plugins & Catalog API + MCP

[![Indexed on TensorBlock MCP Index](https://mcp-index.tensorblock.co/v1/servers/github-mr-wolf-dev-woocommerce-store-intel-mcp-server-fc665f61/badge.svg)](https://www.tensorblock.co/mcp/servers/github-mr-wolf-dev-woocommerce-store-intel-mcp-server-fc665f61)

[![Glama MCP Server](https://glama.ai/mcp/servers/Mr-Wolf-Dev/woocommerce-store-intel-mcp-server/badges/score.svg)](https://glama.ai/mcp/servers/Mr-Wolf-Dev/woocommerce-store-intel-mcp-server)

Find out **what a WooCommerce or WordPress store runs on** and **what it sells**: WordPress and WooCommerce detection, theme slug, 27 detectable plugins and marketing pixels, payment methods, public contact emails, social profiles and product prices from the public **WooCommerce Store API** (`/wp-json/wc/store/v1/products`). Give it a list of domains and get one clean record per store.

It is a **keyless, HTTP-only Apify Actor** (no WooCommerce API keys, no headless browser, < 512 MB RAM) and a **Standby MCP Server** (Streamable HTTP, plus stdio for local use) for Claude Desktop, Cursor and other MCP clients.

- **Apify Store:** `https://apify.com/mr.wolf/woocommerce-store-intel-mcp-server`
- **Standby MCP endpoint:** `https://mr-wolf-1--woocommerce-store-intel-mcp-server.apify.actor/mcp`
- **Source code:** `https://github.com/Mr-Wolf-Dev/woocommerce-store-intel-mcp-server`

---

## What it extracts

- **Platform detection:** `isWordPress` (`/wp-content/`, `/wp-includes/` or `wp-json` in the homepage) and `isWooCommerce` (WooCommerce assets, body class, add-to-cart markup, or a working Store API).
- **Theme and store metadata:** WordPress theme slug, currency, homepage title and meta description.
- **27 plugins and pixels:** WooCommerce, Elementor, Yoast SEO, Rank Math SEO, WP Rocket, LiteSpeed Cache, Klaviyo, Mailchimp for WooCommerce, Omnisend, HubSpot, Stripe for WooCommerce, WooPayments, PayPal Payments, Klarna, Judge.me, Yotpo, Trustpilot, Tidio, Zendesk, Intercom, Contact Form 7, WPForms, WPML, Google Tag Manager / GA4, Meta Pixel, TikTok Pixel, Microsoft Clarity. Each comes with a category (`ecommerce`, `seo`, `payments`, `analytics`, ...).
- **Payment methods:** Stripe, Apple Pay, Google Pay, PayPal, Klarna, Afterpay.
- **Contacts and socials:** up to 10 `mailto:` emails and the first link found for Instagram, TikTok, Facebook, X/Twitter, YouTube and LinkedIn.
- **Catalog and pricing stats:** products from the Store API with price, regular and sale price (converted from minor units), currency, sale and stock flags, categories; plus min/max/average price, on-sale and in-stock counts and the top 5 categories.
- **Per-store error isolation:** every domain is processed on its own. If a store is unreachable (DNS error, timeout) or answers its homepage with HTTP 429/403/5xx or any other non-2xx status, its record has `isWordPress: null` and `isWooCommerce: null` (unknown, never `false`), `httpStatus` and an `error` message, and the other stores are still analyzed. The run succeeds. Stores with an `error` are **not billed**.

## Popular use cases

- **WordPress agencies and plugin vendors:** build lead lists of stores that use (or lack) Elementor, Klaviyo, WP Rocket or a competitor plugin.
- **Competitor research:** compare themes, plugin stacks, payment options and price ranges of up to 5 stores side by side.
- **Price monitoring:** schedule a run to track prices, discounts and stock of a store's catalog.
- **AI agents:** let Claude or Cursor answer "which plugins does this shop use?" or "list in-stock products under 30 EUR" through MCP.

---

## How to use

### As an Apify Actor (batch)

1. Enter one or more store domains or URLs.
2. Choose whether to read the Store API catalog and how many products per store.
3. Run it. Each store becomes one dataset record; export it as JSON, CSV or Excel, or read it from n8n, Make or the Apify API.

Input example:

```json
{
  "domains": ["woo.com"],
  "includeProducts": true,
  "maxProductsPerStore": 100
}
```

Tech-stack only (cheaper, no product events):

```json
{
  "domains": ["woo.com"],
  "includeProducts": false
}
```

### As an MCP server (Standby)

```json
{
  "mcpServers": {
    "woocommerce-store-intel": {
      "url": "https://mr-wolf-1--woocommerce-store-intel-mcp-server.apify.actor/mcp",
      "headers": { "Authorization": "Bearer YOUR_APIFY_API_TOKEN" }
    }
  }
}
```

Exposed MCP tools:

- `analyze_woocommerce_store(domain, includeProducts, maxProducts)`: platform, theme, plugins, payments, contacts and catalog pricing stats. If the store cannot be loaded the tool returns an error result (`isError: true`) with the record's `httpStatus` and `error`, and the call is not charged.
- `extract_woocommerce_products(domain, keyword, category, minPrice, maxPrice, inStockOnly, limit)`: read up to 100 Store API products and filter by keyword (name, SKU, categories), category, price range and stock.
- `compare_woocommerce_stores(domains, maxProductsPerStore)`: compare 1 to 5 stores side by side; each store carries its own `httpStatus` and `error`, so one failing store does not stop the comparison.

Claude Desktop (via `mcp-remote`) and Cursor snippets are in [`docs/integrations/mcp-clients.md`](./docs/integrations/mcp-clients.md). For local development the same tools are available over stdio: `node dist/main.js --stdio`.

---

## Input parameters

| Field                 | Type       | Description                                                                                       | Default       |
| --------------------- | ---------- | ------------------------------------------------------------------------------------------------- | ------------- |
| `domains`             | `string[]` | Store domains or URLs. Protocol, path and duplicates are removed. An empty list produces no data. | `["woo.com"]` |
| `includeProducts`     | `boolean`  | Read `/wp-json/wc/store/v1/products` and compute pricing stats.                                   | `true`        |
| `maxProductsPerStore` | `integer`  | Maximum products read per store (`1`–`100`).                                                      | `50`          |

---

## Output

One record per store. Example (real run, `products` trimmed to one item):

```json
{
  "domain": "woo.com",
  "storeUrl": "https://woocommerce.com/",
  "isWordPress": true,
  "isWooCommerce": true,
  "title": "WooCommerce",
  "metaDescription": "WooCommerce is the open-source ecommerce platform that helps merchants and developers build successful businesses for the long term.",
  "themeSlug": "woo",
  "currency": "USD",
  "plugins": [
    { "name": "WooCommerce", "category": "ecommerce" },
    { "name": "Yoast SEO", "category": "seo" },
    { "name": "WooPayments", "category": "payments" },
    { "name": "Google Tag Manager / GA4", "category": "analytics" }
  ],
  "pluginNames": ["WooCommerce", "Yoast SEO", "WooPayments", "Google Tag Manager / GA4"],
  "paymentMethods": [],
  "emails": [],
  "socialLinks": {
    "facebook": "https://www.facebook.com/woocommerce",
    "instagram": "https://www.instagram.com/woocommerce",
    "linkedin": "https://www.linkedin.com/company/woocommerce/"
  },
  "catalogStatus": "ok",
  "pricingStats": {
    "productCount": 50,
    "minPrice": 0,
    "maxPrice": 149,
    "avgPrice": 55.3,
    "onSaleCount": 0,
    "inStockCount": 50,
    "topCategories": [
      { "name": "WooCommerce extensions", "count": 42 },
      { "name": "Store management", "count": 15 }
    ]
  },
  "products": [
    {
      "id": 18734007049221,
      "name": "Prestivo",
      "slug": "prestivo",
      "sku": null,
      "price": 79,
      "regularPrice": 79,
      "salePrice": 79,
      "currencyCode": "USD",
      "onSale": false,
      "inStock": true,
      "categories": ["WooCommerce themes"],
      "url": "https://woocommerce.com/products/prestivo/",
      "imageUrl": "https://woocommerce.com/wp-content/uploads/2026/11/prestivo-icon.jpg"
    }
  ],
  "httpStatus": 200,
  "error": null,
  "extractedAt": "2026-11-26T16:59:32.963Z"
}
```

A store that could not be loaded still gets a record, for example:

```json
{
  "domain": "blocked-store.example",
  "storeUrl": "https://blocked-store.example/",
  "isWordPress": null,
  "isWooCommerce": null,
  "catalogStatus": "skipped",
  "products": [],
  "httpStatus": 403,
  "error": "HTTP 403: access blocked by the store"
}
```

Network failures have `httpStatus: null` and an `error` that starts with `Network error:`.

### Fields

| Field                          | Description                                                                                                                                       |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `domain`, `storeUrl`           | Normalized input domain and final URL after redirects.                                                                                            |
| `isWordPress`, `isWooCommerce` | Platform detection from the homepage HTML (`isWooCommerce` is also `true` when the Store API answers); `null` when the store could not be loaded. |
| `title`, `metaDescription`     | Homepage `<title>` and meta (or Open Graph) description.                                                                                          |
| `themeSlug`                    | WordPress theme folder name from `/wp-content/themes/<slug>/`, `null` when not visible.                                                           |
| `currency`                     | Currency from the page markup, otherwise from the first product.                                                                                  |
| `plugins`, `pluginNames`       | Detected plugins and pixels with category, and the same list as plain names.                                                                      |
| `paymentMethods`               | Detected payment methods.                                                                                                                         |
| `emails`, `socialLinks`        | `mailto:` emails (max 10) and social profile URLs keyed by network.                                                                               |
| `catalogStatus`                | `ok`, `rate_limited` (HTTP 429), `disabled` (401/403/404 or no JSON list), `skipped` (option off or store failed) or `error`.                     |
| `pricingStats`                 | `productCount`, `minPrice`, `maxPrice`, `avgPrice`, `onSaleCount`, `inStockCount`, `topCategories`.                                               |
| `products`                     | `id`, `name`, `slug`, `sku`, `price`, `regularPrice`, `salePrice`, `currencyCode`, `onSale`, `inStock`, `categories`, `url`, `imageUrl`.          |
| `httpStatus`, `error`          | Homepage HTTP status (`null` on network failure) and the failure reason (`null` on success).                                                      |
| `extractedAt`                  | ISO 8601 timestamp of the analysis.                                                                                                               |

The **Overview** tab of the dataset shows domain, WooCommerce flag, error, theme, currency, plugins, payments and catalog status.

---

## Pricing (Pay-Per-Event)

| Event               | When it is charged                                                                             | FREE tier price | BRONZE   | SILVER   | GOLD and above |
| ------------------- | ---------------------------------------------------------------------------------------------- | --------------- | -------- | -------- | -------------- |
| `apify-actor-start` | Once per run, one event per GB of memory (minimum one).                                        | $0.00005        | $0.00005 | $0.00005 | $0.00005       |
| `store-analyzed`    | Once per store loaded successfully in a batch run. Stores with an `error` are not charged.     | $0.0029         | $0.00261 | $0.00232 | $0.00203       |
| `product-extracted` | Once per product written to the dataset in a batch run.                                        | $0.0005         | $0.00045 | $0.0004  | $0.00035       |
| `mcp-query`         | Once per MCP tool call in Standby mode. A call whose stores all failed to load is not charged. | $0.005          | $0.0045  | $0.004   | $0.0035        |

Higher Apify plans get the store discount automatically: 10% on BRONZE, 20% on SILVER, 30% on GOLD, PLATINUM and DIAMOND. MCP calls are charged only as `mcp-query`, never as `store-analyzed` or `product-extracted`.

Example on the FREE tier: 2 stores with 50 products each = 2 × $0.0029 + 100 × $0.0005 = **$0.0558** (plus the start event). The same 2 stores with `includeProducts: false` cost **$0.0058**.

---

## FAQ

**Do I need WooCommerce REST API keys?**
No. The Actor uses the public, unauthenticated **Store API** that WooCommerce exposes for storefronts (`/wp-json/wc/store/v1/products`), plus the public homepage HTML.

**Why is `catalogStatus` `disabled`?**
The store answered 401/403/404 on the Store API, or returned something other than a product list. This happens when the API is turned off, blocked by a security plugin, or the site is not WooCommerce. The tech-stack fields are still returned.

**Why are prices like `79` and not `7900`?**
The Store API publishes prices in minor units (cents); the Actor divides them by the currency's minor unit, so you get the normal price.

**Why was a plugin I know the store uses not detected?**
Detection matches known asset paths and script patterns in the homepage HTML only. Plugins that leave no trace there, or are not in the list of 27, are not reported.

**Can I use it from n8n or Make?**
Yes. Templates are in [`docs/integrations/n8n-workflow.json`](./docs/integrations/n8n-workflow.json) and [`docs/integrations/make-scenario.json`](./docs/integrations/make-scenario.json).

---

## Limitations

- **One catalog page per store:** the Store API is read once with `per_page` up to 100, without pagination. Larger catalogs return their first 100 products only.
- **Homepage-only detection:** plugins, payments, emails and socials come from the homepage HTML. No other pages are crawled and no JavaScript is executed.
- **Sequential, no proxies:** stores are analyzed one after another with a 15-second timeout per request. Stores behind bot protection answer 403/429 and are reported with an `error`.
- This Actor is an independent tool, not affiliated with or endorsed by WooCommerce, Automattic or WordPress. Use the data in line with each store's terms and applicable law.

---

## Quick REST API call

```bash
curl -X POST "https://api.apify.com/v2/acts/mr.wolf~woocommerce-store-intel-mcp-server/run-sync-get-dataset-items?token=YOUR_APIFY_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"domains": ["woo.com"], "maxProductsPerStore": 20}'
```

## Local development

```bash
npm run typecheck && npm run lint && npm test && npm run build
apify run --purge
```

## Related HTTP-Only MCP Actors by Mr. Wolf

All Actors run HTTP-only (< 512 MB RAM, zero headless browsers) with Pay-Per-Event pricing and Streamable HTTP / Stdio MCP support:

| Actor                                          | Use Case                                                                 | Apify Store                                                             | Source                                                                  |
| ---------------------------------------------- | ------------------------------------------------------------------------ | ----------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| **Technical SEO Audit, Sitemap & Headers**     | SERP pixel widths, Flesch readability, JSON-LD, robots.txt & score 0-100 | [Apify Store](https://apify.com/mr.wolf/seo-audit-mcp-server)           | [GitHub](https://github.com/Mr-Wolf-Dev/seo-audit-mcp-server)           |
| **Substack Newsletter Archive & RSS Intel**    | Archive posts, authors, reactions, comments, paid/free & RSS fallback    | [Apify Store](https://apify.com/mr.wolf/substack-intel-mcp-server)      | [GitHub](https://github.com/Mr-Wolf-Dev/substack-intel-mcp-server)      |
| **Shopify Store Intel, Apps & Catalog**        | Themes, 28+ apps & pixels, BNPL payments, /products.json                 | [Apify Store](https://apify.com/mr.wolf/shopify-store-intel-mcp-server) | [GitHub](https://github.com/Mr-Wolf-Dev/shopify-store-intel-mcp-server) |
| **EU VAT Validator (VIES) & GLEIF LEI Lookup** | GLEIF LEI parent trees, EU VIES VAT, French SIRENE                       | [Apify Store](https://apify.com/mr.wolf/global-kyb-entity-mcp-server)   | [GitHub](https://github.com/Mr-Wolf-Dev/global-kyb-entity-mcp-server)   |
| **FDA Recalls, 510(k) & Clinical Trials**      | openFDA recalls, 510(k) clearances, ClinicalTrials.gov v2                | [Apify Store](https://apify.com/mr.wolf/pharma-regulatory-mcp-server)   | [GitHub](https://github.com/Mr-Wolf-Dev/pharma-regulatory-mcp-server)   |
| **SEC EDGAR Filings & XBRL Financials**        | 10-K, 10-Q, 8-K, Form 4 & US-GAAP XBRL metrics                           | [Apify Store](https://apify.com/mr.wolf/sec-edgar-mcp-server)           | [GitHub](https://github.com/Mr-Wolf-Dev/sec-edgar-mcp-server)           |
| **Tech & Startup Jobs (4 ATS APIs)**           | Greenhouse, Lever, Ashby, SmartRecruiters + hiring signals               | [Apify Store](https://apify.com/mr.wolf/ats-jobs-mcp-server)            | [GitHub](https://github.com/Mr-Wolf-Dev/ats-jobs-mcp-server)            |
| **B2B Domain Intel & Email Verifier**          | DNS/MX/SPF/DMARC deliverability, tech stack & contacts                   | [Apify Store](https://apify.com/mr.wolf/domain-intel-mcp-server)        | [GitHub](https://github.com/Mr-Wolf-Dev/domain-intel-mcp-server)        |
| **EU Public Tenders & Grants (TED Europa)**    | European procurement notices by CPV, country & budget                    | [Apify Store](https://apify.com/mr.wolf/eu-tenders-mcp-server)          | [GitHub](https://github.com/Mr-Wolf-Dev/eu-tenders-mcp-server)          |
| **SAM.gov US Federal Contracts**               | Keyless US federal RFPs, NAICS & contracting officers                    | [Apify Store](https://apify.com/mr.wolf/us-sam-tenders-mcp-server)      | [GitHub](https://github.com/Mr-Wolf-Dev/us-sam-tenders-mcp-server)      |
