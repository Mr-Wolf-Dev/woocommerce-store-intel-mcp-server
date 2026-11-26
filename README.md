# WooCommerce Store Intel, Plugins & Catalog API + MCP

[![Glama MCP Server](https://glama.ai/mcp/servers/Mr-Wolf-Dev/woocommerce-store-intel-mcp-server/badges/score.svg)](https://glama.ai/mcp/servers/Mr-Wolf-Dev/woocommerce-store-intel-mcp-server)

**Keyless, HTTP-only (< 512 MB RAM) Apify Actor & Streamable HTTP / Stdio MCP Server** for WooCommerce & WordPress store intelligence, plugin/pixel detection, and `/wp-json/wc/store/v1/products` pricing analysis.

- **Apify Store:** `https://apify.com/mr.wolf/woocommerce-store-intel-mcp-server`
- **Standby MCP Endpoint:** `https://mr-wolf-1--woocommerce-store-intel-mcp-server.apify.actor/mcp`
- **Source Code:** `https://github.com/Mr-Wolf-Dev/woocommerce-store-intel-mcp-server`

## MCP Tools

- `analyze_woocommerce_store` — Detect WordPress theme, 25+ plugins & pixels, payments, contacts, and catalog pricing stats.
- `extract_woocommerce_products` — Extract and filter `/wp-json/wc/store/v1/products` by keyword, category, price range, or stock.
- `compare_woocommerce_stores` — Compare up to 5 WooCommerce stores side-by-side.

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

---

## Quick REST API Call

```bash
curl -X POST "https://api.apify.com/v2/acts/mr.wolf~woocommerce-store-intel-mcp-server/run-sync-get-dataset-items?token=YOUR_APIFY_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{}'
```

## Related HTTP-Only MCP Actors by Mr. Wolf

All Actors run HTTP-only (< 512 MB RAM, zero headless browsers) with Pay-Per-Event pricing and Streamable HTTP / Stdio MCP support:

| Actor | Use Case | Apify Store | Source |
| --- | --- | --- | --- |
| **Technical SEO Audit, Sitemap & Headers** | SERP pixel widths, Flesch readability, JSON-LD, robots.txt & score 0-100 | [Apify Store](https://apify.com/mr.wolf/seo-audit-mcp-server) | [GitHub](https://github.com/Mr-Wolf-Dev/seo-audit-mcp-server) |
| **Substack Newsletter Archive & RSS Intel** | Archive posts, authors, reactions, comments, paid/free & RSS fallback | [Apify Store](https://apify.com/mr.wolf/substack-intel-mcp-server) | [GitHub](https://github.com/Mr-Wolf-Dev/substack-intel-mcp-server) |
| **Shopify Store Intel, Apps & Catalog** | Themes, 28+ apps & pixels, BNPL payments, /products.json | [Apify Store](https://apify.com/mr.wolf/shopify-store-intel-mcp-server) | [GitHub](https://github.com/Mr-Wolf-Dev/shopify-store-intel-mcp-server) |
| **Global KYB Entity, LEI & EU VAT** | GLEIF LEI parent trees, EU VIES VAT, French SIRENE | [Apify Store](https://apify.com/mr.wolf/global-kyb-entity-mcp-server) | [GitHub](https://github.com/Mr-Wolf-Dev/global-kyb-entity-mcp-server) |
| **FDA Recalls, 510(k) & Clinical Trials** | openFDA recalls, 510(k) clearances, ClinicalTrials.gov v2 | [Apify Store](https://apify.com/mr.wolf/pharma-regulatory-mcp-server) | [GitHub](https://github.com/Mr-Wolf-Dev/pharma-regulatory-mcp-server) |
| **SEC EDGAR Filings & XBRL Financials** | 10-K, 10-Q, 8-K, Form 4 & US-GAAP XBRL metrics | [Apify Store](https://apify.com/mr.wolf/sec-edgar-mcp-server) | [GitHub](https://github.com/Mr-Wolf-Dev/sec-edgar-mcp-server) |
| **Tech & Startup Jobs (4 ATS APIs)** | Greenhouse, Lever, Ashby, SmartRecruiters + hiring signals | [Apify Store](https://apify.com/mr.wolf/ats-jobs-mcp-server) | [GitHub](https://github.com/Mr-Wolf-Dev/ats-jobs-mcp-server) |
| **B2B Domain Intel & Email Verifier** | DNS/MX/SPF/DMARC deliverability, tech stack & contacts | [Apify Store](https://apify.com/mr.wolf/domain-intel-mcp-server) | [GitHub](https://github.com/Mr-Wolf-Dev/domain-intel-mcp-server) |
| **EU Public Tenders & Grants (TED Europa)** | European procurement notices by CPV, country & budget | [Apify Store](https://apify.com/mr.wolf/eu-tenders-mcp-server) | [GitHub](https://github.com/Mr-Wolf-Dev/eu-tenders-mcp-server) |
| **SAM.gov US Federal Contracts** | Keyless US federal RFPs, NAICS & contracting officers | [Apify Store](https://apify.com/mr.wolf/us-sam-tenders-mcp-server) | [GitHub](https://github.com/Mr-Wolf-Dev/us-sam-tenders-mcp-server) |
