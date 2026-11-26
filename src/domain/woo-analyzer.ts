import * as cheerio from 'cheerio';
import type {
  WooPluginDetection,
  WooPricingStats,
  WooProduct,
  WooProductFilter,
} from './woo-schema.js';

interface PluginSignature {
  name: string;
  category: string;
  patterns: RegExp[];
}

const WOO_PLUGIN_SIGNATURES: PluginSignature[] = [
  { name: 'WooCommerce', category: 'ecommerce', patterns: [/\/wp-content\/plugins\/woocommerce\//i, /woocommerce-js/i] },
  { name: 'Elementor', category: 'page_builder', patterns: [/\/wp-content\/plugins\/elementor/i] },
  { name: 'Yoast SEO', category: 'seo', patterns: [/yoast-schema-graph/i, /wordpress-seo/i] },
  { name: 'Rank Math SEO', category: 'seo', patterns: [/rank-math/i] },
  { name: 'WP Rocket', category: 'performance', patterns: [/wp-rocket/i] },
  { name: 'LiteSpeed Cache', category: 'performance', patterns: [/litespeed/i] },
  { name: 'Klaviyo', category: 'email_marketing', patterns: [/static\.klaviyo\.com/i, /klaviyo/i] },
  { name: 'Mailchimp for WooCommerce', category: 'email_marketing', patterns: [/mailchimp-for-woocommerce/i, /chimpstatic\.com/i] },
  { name: 'Omnisend', category: 'email_marketing', patterns: [/omnisnippet1\.com/i, /omnisend/i] },
  { name: 'HubSpot', category: 'crm', patterns: [/js\.hs-scripts\.com/i, /hubspot/i] },
  { name: 'Stripe for WooCommerce', category: 'payments', patterns: [/js\.stripe\.com/i, /woocommerce-gateway-stripe/i] },
  { name: 'WooPayments', category: 'payments', patterns: [/woocommerce-payments/i] },
  { name: 'PayPal Payments', category: 'payments', patterns: [/woocommerce-paypal-payments/i, /paypal\.com\/sdk/i] },
  { name: 'Klarna', category: 'bnpl', patterns: [/x\.klarnacdn\.net/i, /klarna-payments-for-woocommerce/i] },
  { name: 'Judge.me', category: 'reviews', patterns: [/cdn\.judge\.me/i] },
  { name: 'Yotpo', category: 'reviews', patterns: [/staticw2\.yotpo\.com/i] },
  { name: 'Trustpilot', category: 'reviews', patterns: [/widget\.trustpilot\.com/i] },
  { name: 'Tidio', category: 'support', patterns: [/code\.tidio\.co/i] },
  { name: 'Zendesk', category: 'support', patterns: [/static\.zdassets\.com/i] },
  { name: 'Intercom', category: 'support', patterns: [/widget\.intercom\.io/i] },
  { name: 'Contact Form 7', category: 'forms', patterns: [/contact-form-7/i] },
  { name: 'WPForms', category: 'forms', patterns: [/wpforms/i] },
  { name: 'WPML', category: 'i18n', patterns: [/sitepress-multilingual-cms/i] },
  { name: 'Google Tag Manager / GA4', category: 'analytics', patterns: [/googletagmanager\.com\/(gtm|gtag)\.js/i] },
  { name: 'Meta Pixel', category: 'ads_pixel', patterns: [/connect\.facebook\.net\/.*\/fbevents\.js/i, /fbq\(['"]init['"]/i] },
  { name: 'TikTok Pixel', category: 'ads_pixel', patterns: [/analytics\.tiktok\.com/i] },
  { name: 'Microsoft Clarity', category: 'analytics', patterns: [/clarity\.ms\/tag/i] },
];

const PAYMENT_PATTERNS: Array<{ name: string; pattern: RegExp }> = [
  { name: 'Stripe', pattern: /js\.stripe\.com|woocommerce-gateway-stripe/i },
  { name: 'Apple Pay', pattern: /apple-pay|ApplePaySession/i },
  { name: 'Google Pay', pattern: /google-pay|pay\.google\.com/i },
  { name: 'PayPal', pattern: /paypal\.com\/sdk|woocommerce-paypal/i },
  { name: 'Klarna', pattern: /klarna/i },
  { name: 'Afterpay', pattern: /afterpay/i },
];

const SOCIAL_PATTERNS: Array<{ key: string; pattern: RegExp }> = [
  { key: 'instagram', pattern: /^https?:\/\/(www\.)?instagram\.com\//i },
  { key: 'tiktok', pattern: /^https?:\/\/(www\.)?tiktok\.com\//i },
  { key: 'facebook', pattern: /^https?:\/\/(www\.)?facebook\.com\//i },
  { key: 'twitter', pattern: /^https?:\/\/(www\.)?(twitter\.com|x\.com)\//i },
  { key: 'youtube', pattern: /^https?:\/\/(www\.)?youtube\.com\//i },
  { key: 'linkedin', pattern: /^https?:\/\/(www\.)?linkedin\.com\//i },
];

export interface HtmlWooAnalysis {
  isWordPress: boolean;
  isWooCommerce: boolean;
  title: string | null;
  metaDescription: string | null;
  themeSlug: string | null;
  currency: string | null;
  plugins: WooPluginDetection[];
  paymentMethods: string[];
  emails: string[];
  socialLinks: Record<string, string>;
}

/**
 * Extracts WordPress/WooCommerce markers, theme slug, plugins, pixels, payments, and contacts from HTML.
 */
export function analyzeWooHtml(html: string): HtmlWooAnalysis {
  const $ = cheerio.load(html);
  const title = $('title').first().text().trim() || null;
  const metaDescription =
    $('meta[name="description"]').attr('content')?.trim() ||
    $('meta[property="og:description"]').attr('content')?.trim() ||
    null;

  const isWordPress = /\/wp-content\/|\/wp-includes\/|wp-json/i.test(html);
  const isWooCommerce =
    /\/wp-content\/plugins\/woocommerce/i.test(html) ||
    /\bwoocommerce\b/i.test($('body').attr('class') ?? '') ||
    /wc-add-to-cart/i.test(html);

  const themeMatch = html.match(/\/wp-content\/themes\/([a-zA-Z0-9_-]+)\//i);
  const themeSlug = themeMatch?.[1] ?? null;

  const currencyMatch =
    html.match(/"currency_code"\s*:\s*"([A-Z]{3})"/i) ||
    html.match(/"priceCurrency"\s*:\s*"([A-Z]{3})"/i);
  const currency = currencyMatch?.[1]?.toUpperCase() ?? null;

  const plugins: WooPluginDetection[] = [];
  for (const sig of WOO_PLUGIN_SIGNATURES) {
    if (sig.patterns.some((p) => p.test(html))) {
      plugins.push({ name: sig.name, category: sig.category });
    }
  }

  const paymentMethods = PAYMENT_PATTERNS.filter((p) => p.pattern.test(html)).map((p) => p.name);

  const socialLinks: Record<string, string> = {};
  $('a[href]').each((_, el) => {
    const href = $(el).attr('href')?.trim();
    if (!href) return;
    for (const s of SOCIAL_PATTERNS) {
      if (!socialLinks[s.key] && s.pattern.test(href)) {
        socialLinks[s.key] = href;
      }
    }
  });

  const emailSet = new Set<string>();
  $('a[href^="mailto:"]').each((_, el) => {
    const raw = $(el).attr('href')?.replace(/^mailto:/i, '').split('?')[0]?.trim().toLowerCase();
    if (raw && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw)) {
      emailSet.add(raw);
    }
  });

  return {
    isWordPress,
    isWooCommerce,
    title,
    metaDescription,
    themeSlug,
    currency,
    plugins,
    paymentMethods,
    emails: Array.from(emailSet).slice(0, 10),
    socialLinks,
  };
}

export interface RawWooStoreProduct {
  id: number;
  name?: string;
  slug?: string;
  sku?: string;
  permalink?: string;
  on_sale?: boolean;
  is_in_stock?: boolean;
  prices?: {
    price?: string;
    regular_price?: string;
    sale_price?: string;
    currency_code?: string;
    currency_minor_unit?: number;
  };
  categories?: Array<{ name?: string }>;
  images?: Array<{ src?: string }>;
}

function parseMinorPrice(raw: string | undefined, minorUnit = 2): number | null {
  if (!raw) return null;
  const num = Number.parseFloat(raw);
  if (!Number.isFinite(num)) return null;
  const divisor = 10 ** minorUnit;
  return Number((num / divisor).toFixed(minorUnit));
}

/**
 * Normalizes `/wp-json/wc/store/v1/products` items into WooProduct records.
 */
export function normalizeWooProducts(
  domain: string,
  rawProducts: RawWooStoreProduct[],
  limit = 100,
): WooProduct[] {
  return rawProducts.slice(0, limit).map((raw) => {
    const minorUnit =
      typeof raw.prices?.currency_minor_unit === 'number' ? raw.prices.currency_minor_unit : 2;
    const slug = raw.slug ?? String(raw.id);

    return {
      id: raw.id,
      name: raw.name?.trim() || slug,
      slug,
      sku: raw.sku?.trim() || null,
      price: parseMinorPrice(raw.prices?.price, minorUnit),
      regularPrice: parseMinorPrice(raw.prices?.regular_price, minorUnit),
      salePrice: parseMinorPrice(raw.prices?.sale_price, minorUnit),
      currencyCode: raw.prices?.currency_code ?? null,
      onSale: raw.on_sale === true,
      inStock: raw.is_in_stock !== false,
      categories: (raw.categories ?? []).map((c) => c.name?.trim()).filter((v): v is string => Boolean(v)),
      url: raw.permalink ?? `https://${domain}/product/${slug}`,
      imageUrl: raw.images?.[0]?.src ?? null,
    };
  });
}

/**
 * Computes aggregate pricing and category distribution stats for WooCommerce products.
 */
export function computeWooPricingStats(products: WooProduct[]): WooPricingStats {
  const prices = products.map((p) => p.price).filter((p): p is number => p !== null);
  const sum = prices.reduce((acc, p) => acc + p, 0);
  const catCounts = new Map<string, number>();
  for (const p of products) {
    for (const c of p.categories) {
      catCounts.set(c, (catCounts.get(c) ?? 0) + 1);
    }
  }

  return {
    productCount: products.length,
    minPrice: prices.length > 0 ? Math.min(...prices) : null,
    maxPrice: prices.length > 0 ? Math.max(...prices) : null,
    avgPrice: prices.length > 0 ? Number((sum / prices.length).toFixed(2)) : null,
    onSaleCount: products.filter((p) => p.onSale).length,
    inStockCount: products.filter((p) => p.inStock).length,
    topCategories: Array.from(catCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([name, count]) => ({ name, count })),
  };
}

/**
 * Filters WooCommerce products by keyword, category, price range, and stock status.
 */
export function filterWooProducts(
  products: WooProduct[],
  filter: WooProductFilter,
): WooProduct[] {
  const kw = filter.keyword?.trim().toLowerCase();
  const cat = filter.category?.trim().toLowerCase();

  return products.filter((p) => {
    if (filter.inStockOnly && !p.inStock) return false;
    if (cat && !p.categories.some((c) => c.toLowerCase().includes(cat))) return false;
    if (filter.minPrice !== undefined && (p.price === null || p.price < filter.minPrice)) {
      return false;
    }
    if (filter.maxPrice !== undefined && (p.price === null || p.price > filter.maxPrice)) {
      return false;
    }
    if (kw) {
      const hay = `${p.name} ${p.sku ?? ''} ${p.categories.join(' ')}`.toLowerCase();
      if (!hay.includes(kw)) return false;
    }
    return true;
  });
}
