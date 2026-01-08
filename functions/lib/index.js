"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.scheduledImport = exports.importXmlHttp = void 0;
const functions = __importStar(require("firebase-functions"));
const admin = __importStar(require("firebase-admin"));
const node_fetch_1 = __importDefault(require("node-fetch"));
const mapping_1 = require("./mapping");
admin.initializeApp();
const db = admin.firestore();
async function applyImport(companyId, sourceName, feedUrl) {
    const res = await (0, node_fetch_1.default)(feedUrl);
    if (!res.ok)
        throw new Error(`HTTP ${res.status}`);
    const xml = await res.text();
    const parsed = (0, mapping_1.parseXmlToProducts)(sourceName, xml);
    const rulesSnap = await db.collection('companies').doc(companyId).collection('xmlRules').where('sourceId', '==', sourceName).get();
    let rule = { multiplier: 2, addition: 90, updateStock: true, updatePrice: true, addNew: false };
    if (!rulesSnap.empty) {
        const data = rulesSnap.docs[0].data();
        rule = {
            multiplier: data.multiplier ?? 2,
            addition: data.addition ?? 90,
            updateStock: data.updateStock ?? true,
            updatePrice: data.updatePrice ?? true,
            addNew: data.addNew ?? false,
        };
    }
    let added = 0;
    let updated = 0;
    for (const p of parsed) {
        const base = p.salePrice || 0;
        const computedSale = Math.max(0, base * rule.multiplier + rule.addition);
        const col = db.collection('companies').doc(companyId).collection('products');
        let existing = null;
        if (p.sku) {
            const q = await col.where('sku', '==', p.sku).limit(1).get();
            if (!q.empty)
                existing = q;
        }
        if (!existing && p.barcode) {
            const q = await col.where('barcode', '==', p.barcode).limit(1).get();
            if (!q.empty)
                existing = q;
        }
        if (!existing && p.gtin) {
            const q = await col.where('gtin', '==', p.gtin).limit(1).get();
            if (!q.empty)
                existing = q;
        }
        if (existing) {
            const ref = existing.docs[0].ref;
            const payload = {};
            if (rule.updatePrice) {
                payload.sale_price = computedSale;
                payload.purchase_price = base;
            }
            if (rule.updateStock && p.stock !== undefined)
                payload.stock = p.stock;
            await ref.update(payload);
            updated += 1;
        }
        else if (rule.addNew) {
            await col.add({
                sku: p.sku || '',
                barcode: p.barcode || '',
                gtin: p.gtin || '',
                name: p.name || 'İsimsiz Ürün',
                brand: p.brand || '',
                category: p.categoryPath || '',
                description_html: p.descriptionHtml || '',
                purchase_price: base,
                sale_price: computedSale,
                tax_rate: p.taxRate || 0,
                currency: p.currency || 'TRY',
                stock: p.stock || 0,
                min_stock: p.minStock || 0,
                source: sourceName,
                external_id: p.externalId || '',
                images: p.images || [],
                variants: p.variants || [],
                createdAt: admin.firestore.FieldValue.serverTimestamp(),
                updatedAt: admin.firestore.FieldValue.serverTimestamp(),
            });
            added += 1;
        }
    }
    await db.collection('companies').doc(companyId).collection('xmlImports').add({
        source_name: sourceName,
        import_status: 'completed',
        products_added: added,
        products_updated: updated,
        import_date: admin.firestore.FieldValue.serverTimestamp(),
    });
    const srcCol = db.collection('companies').doc(companyId).collection('xmlSources');
    const srcSnap = await srcCol.where('source_type', '==', sourceName).limit(1).get();
    if (!srcSnap.empty) {
        await srcSnap.docs[0].ref.update({
            last_import_at: admin.firestore.FieldValue.serverTimestamp(),
            last_summary: { found: parsed.length, added, updated, remaining: Math.max(0, parsed.length - added - updated) },
        });
    }
}
exports.importXmlHttp = functions.https.onRequest(async (req, res) => {
    res.set('Access-Control-Allow-Origin', '*');
    res.set('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
    res.set('Access-Control-Allow-Headers', 'Content-Type');
    if (req.method === 'OPTIONS') {
        res.status(204).send('');
        return;
    }
    const companyId = req.query.companyId;
    const source = req.query.source;
    const feedUrl = req.query.feedUrl;
    if (!companyId || !source || !feedUrl) {
        res.status(400).send('Missing params');
        return;
    }
    try {
        await applyImport(companyId, source, feedUrl);
        res.status(200).send('ok');
    }
    catch (e) {
        res.status(500).send(String(e?.message || e));
    }
});
exports.scheduledImport = functions.pubsub.schedule('every 60 minutes').onRun(async () => {
    const companies = await db.collection('companies').get();
    for (const company of companies.docs) {
        const companyId = company.id;
        const sources = await db.collection('companies').doc(companyId).collection('xmlSources').get();
        for (const s of sources.docs) {
            const x = s.data();
            if (x.feed_url && x.source_type) {
                try {
                    await applyImport(companyId, x.source_type, x.feed_url);
                }
                catch { }
            }
        }
    }
    return null;
});
