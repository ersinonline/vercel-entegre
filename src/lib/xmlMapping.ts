import { sanitizeHtml } from './sanitizeHtml';

type UnifiedProduct = {
  sku: string;
  barcode?: string;
  gtin?: string;
  name: string;
  brand?: string;
  categoryPath?: string;
  descriptionHtml?: string;
  purchasePrice?: number;
  salePrice: number;
  taxRate?: number;
  currency?: string;
  stock?: number;
  minStock?: number;
  source: string;
  externalId?: string;
  images?: string[];
  variants?: any[];
};

function getText(el: Element, tag: string) {
  const child = el.querySelector(tag);
  return child ? child.textContent?.trim() || '' : '';
}

function collectImageFields(el: Element, prefix: string) {
  const imgs: string[] = [];
  Array.from(el.children).forEach((c) => {
    const name = c.tagName.toLowerCase();
    if (name.startsWith(prefix.toLowerCase())) {
      const val = c.textContent?.trim();
      if (val) imgs.push(val);
    }
  });
  return imgs;
}

function parseNumber(v: string | null | undefined) {
  if (!v) return undefined;
  const t = v.replace(',', '.').replace(/[^\d.\-]/g, '');
  const n = parseFloat(t);
  return Number.isFinite(n) ? n : undefined;
}

export function parseXmlToProducts(source: 'yenitoptanci' | 'colezium' | 'hepsicdn', xmlText: string) {
  const parser = new DOMParser();
  const doc = parser.parseFromString(xmlText, 'application/xml');
  const products: UnifiedProduct[] = [];

  if (source === 'yenitoptanci') {
    const candidates = Array.from(doc.querySelectorAll('*')).filter((el) => el.querySelector('StockCode'));
    candidates.forEach((el) => {
      const descriptionRaw = getText(el, 'Description');
      const p: UnifiedProduct = {
        sku: getText(el, 'StockCode'),
        name: getText(el, 'Name'),
        categoryPath: getText(el, 'CategoryBreadCrumb'),
        stock: parseNumber(getText(el, 'StockAmount')),
        currency: getText(el, 'CurrencyCode'),
        brand: getText(el, 'Brand'),
        salePrice: parseNumber(getText(el, 'PriceInclusiveVat')) || 0,
        gtin: getText(el, 'Gtin'),
        taxRate: parseNumber(getText(el, 'VatRate')),
        images: collectImageFields(el, 'Image'),
        descriptionHtml: sanitizeHtml(descriptionRaw),
        externalId: getText(el, 'Id'),
        source: 'yenitoptanci',
      };
      products.push(p);
    });
  }

  if (source === 'colezium') {
    const candidates = Array.from(doc.querySelectorAll('*')).filter((el) => el.querySelector('ProductCode'));
    candidates.forEach((el) => {
      const descriptionRaw = getText(el, 'Description');
      const variantsNode = el.querySelector('Variants');
      const variants: any[] = [];
      if (variantsNode) {
        Array.from(variantsNode.children).forEach((v) => {
          const code = getText(v, 'VariantCode');
          const quantity = parseNumber(getText(v, 'VariantQuantity')) || 0;
          const price = parseNumber(getText(v, 'VariantPrice')) || 0;
          const name = getText(v, 'VariantName') || getText(v, 'VariantValue');
          variants.push({ code, quantity, price, name });
        });
      }
      const p: UnifiedProduct = {
        sku: getText(el, 'ProductCode'),
        barcode: getText(el, 'Barcode'),
        name: getText(el, 'ProductName'),
        descriptionHtml: sanitizeHtml(descriptionRaw),
        stock: parseNumber(getText(el, 'Quantity')),
        salePrice: parseNumber(getText(el, 'Price')) || 0,
        taxRate: parseNumber(getText(el, 'TaxRate')),
        brand: getText(el, 'Brand'),
        currency: getText(el, 'Currency'),
        images: Array.from(el.querySelectorAll('Image')).map((n) => n.textContent?.trim() || '').filter(Boolean),
        categoryPath: getText(el, 'Categories') || getText(el, 'Category'),
        variants,
        source: 'colezium',
      };
      products.push(p);
    });
  }

  if (source === 'hepsicdn') {
    const candidates = Array.from(doc.querySelectorAll('*')).filter((el) => el.querySelector('stock_code'));
    candidates.forEach((el) => {
      const descriptionRaw = getText(el, 'description');
      const images: string[] = [];
      Array.from(el.children).forEach((c) => {
        const name = c.tagName.toLowerCase();
        if (name.startsWith('image_')) {
          const val = c.textContent?.trim();
          if (val) images.push(val);
        }
      });
      const p: UnifiedProduct = {
        sku: getText(el, 'stock_code'),
        barcode: getText(el, 'barcode'),
        name: getText(el, 'title'),
        brand: getText(el, 'brand'),
        stock: parseNumber(getText(el, 'stock')),
        salePrice: parseNumber(getText(el, 'sale_price')) || 0,
        currency: getText(el, 'currency'),
        taxRate: parseNumber(getText(el, 'tax')),
        descriptionHtml: sanitizeHtml(descriptionRaw || ''),
        images,
        categoryPath: getText(el, 'category') + (getText(el, 'main') ? ' > ' + getText(el, 'main') : '') + (getText(el, 'sub') ? ' > ' + getText(el, 'sub') : ''),
        source: 'hepsicdn',
      };
      products.push(p);
    });
  }

  return products;
}

export type { UnifiedProduct };
