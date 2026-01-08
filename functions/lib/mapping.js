"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.parseXmlToProducts = parseXmlToProducts;
const fast_xml_parser_1 = require("fast-xml-parser");
function parseXmlToProducts(source, xmlText) {
    const parser = new fast_xml_parser_1.XMLParser({ ignoreAttributes: false });
    const doc = parser.parse(xmlText);
    const products = [];
    const walk = (node, cb) => {
        if (node && typeof node === 'object') {
            cb(node);
            Object.values(node).forEach((v) => walk(v, cb));
        }
    };
    if (source === 'yenitoptanci') {
        walk(doc, (n) => {
            if (n && n.StockCode && n.Name) {
                const images = [];
                Object.keys(n).forEach((k) => {
                    if (k.toLowerCase().startsWith('image') && n[k])
                        images.push(String(n[k]));
                });
                products.push({
                    sku: String(n.StockCode),
                    name: String(n.Name),
                    categoryPath: n.CategoryBreadCrumb ? String(n.CategoryBreadCrumb) : undefined,
                    stock: n.StockAmount ? Number(String(n.StockAmount).replace(',', '.')) : undefined,
                    currency: n.CurrencyCode ? String(n.CurrencyCode) : undefined,
                    brand: n.Brand ? String(n.Brand) : undefined,
                    salePrice: n.PriceInclusiveVat ? Number(String(n.PriceInclusiveVat).replace(',', '.')) : 0,
                    gtin: n.Gtin ? String(n.Gtin) : undefined,
                    taxRate: n.VatRate ? Number(String(n.VatRate).replace(',', '.')) : undefined,
                    images,
                    descriptionHtml: n.Description ? String(n.Description) : undefined,
                    externalId: n.Id ? String(n.Id) : undefined,
                    source: 'yenitoptanci',
                });
            }
        });
    }
    if (source === 'colezium') {
        walk(doc, (n) => {
            if (n && n.ProductCode && n.ProductName) {
                const variants = [];
                if (n.Variants) {
                    const arr = Array.isArray(n.Variants) ? n.Variants : Object.values(n.Variants);
                    arr.forEach((v) => {
                        variants.push({
                            code: v.VariantCode ? String(v.VariantCode) : '',
                            quantity: v.VariantQuantity ? Number(String(v.VariantQuantity).replace(',', '.')) : 0,
                            price: v.VariantPrice ? Number(String(v.VariantPrice).replace(',', '.')) : 0,
                            name: v.VariantName ? String(v.VariantName) : v.VariantValue ? String(v.VariantValue) : '',
                        });
                    });
                }
                const images = [];
                if (n.Image) {
                    const arr = Array.isArray(n.Image) ? n.Image : [n.Image];
                    arr.forEach((im) => images.push(String(im)));
                }
                products.push({
                    sku: String(n.ProductCode),
                    barcode: n.Barcode ? String(n.Barcode) : undefined,
                    name: String(n.ProductName),
                    descriptionHtml: n.Description ? String(n.Description) : undefined,
                    stock: n.Quantity ? Number(String(n.Quantity).replace(',', '.')) : undefined,
                    salePrice: n.Price ? Number(String(n.Price).replace(',', '.')) : 0,
                    taxRate: n.TaxRate ? Number(String(n.TaxRate).replace(',', '.')) : undefined,
                    brand: n.Brand ? String(n.Brand) : undefined,
                    currency: n.Currency ? String(n.Currency) : undefined,
                    images,
                    categoryPath: n.Categories ? String(n.Categories) : n.Category ? String(n.Category) : undefined,
                    variants,
                    source: 'colezium',
                });
            }
        });
    }
    if (source === 'hepsicdn') {
        walk(doc, (n) => {
            if (n && n.stock_code && n.title) {
                const images = [];
                Object.keys(n).forEach((k) => {
                    if (k.toLowerCase().startsWith('image_') && n[k])
                        images.push(String(n[k]));
                });
                products.push({
                    sku: String(n.stock_code),
                    barcode: n.barcode ? String(n.barcode) : undefined,
                    name: String(n.title),
                    brand: n.brand ? String(n.brand) : undefined,
                    stock: n.stock ? Number(String(n.stock).replace(',', '.')) : undefined,
                    salePrice: n.sale_price ? Number(String(n.sale_price).replace(',', '.')) : 0,
                    currency: n.currency ? String(n.currency) : undefined,
                    taxRate: n.tax ? Number(String(n.tax).replace(',', '.')) : undefined,
                    descriptionHtml: n.description ? String(n.description) : undefined,
                    images,
                    categoryPath: n.category ? String(n.category) : undefined,
                    source: 'hepsicdn',
                });
            }
        });
    }
    return products;
}
