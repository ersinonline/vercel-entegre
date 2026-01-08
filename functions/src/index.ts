import * as functions from 'firebase-functions';
import * as admin from 'firebase-admin';
import fetch from 'node-fetch';
import { parseXmlToProducts } from './mapping';

admin.initializeApp();
const db = admin.firestore();

async function applyImport(companyId: string, sourceName: string, feedUrl: string) {
  const res = await fetch(feedUrl);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const xml = await res.text();
  const parsed = parseXmlToProducts(sourceName as any, xml);

  const rulesSnap = await db.collection('companies').doc(companyId).collection('xmlRules').where('sourceId', '==', sourceName).get();
  let rule = { multiplier: 2, addition: 90, updateStock: true, updatePrice: true, addNew: false };
  if (!rulesSnap.empty) {
    const data = rulesSnap.docs[0].data() as any;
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
    let existing: admin.firestore.QuerySnapshot | null = null;
    if (p.sku) {
      const q = await col.where('sku', '==', p.sku).limit(1).get();
      if (!q.empty) existing = q;
    }
    if (!existing && p.barcode) {
      const q = await col.where('barcode', '==', p.barcode).limit(1).get();
      if (!q.empty) existing = q;
    }
    if (!existing && p.gtin) {
      const q = await col.where('gtin', '==', p.gtin).limit(1).get();
      if (!q.empty) existing = q;
    }

    if (existing) {
      const ref = existing.docs[0].ref;
      const payload: any = {};
      if (rule.updatePrice) {
        payload.sale_price = computedSale;
        payload.purchase_price = base;
      }
      if (rule.updateStock && p.stock !== undefined) payload.stock = p.stock;
      await ref.update(payload);
      updated += 1;
    } else if (rule.addNew) {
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

export const importXmlHttp = functions.https.onRequest(async (req, res) => {
  res.set('Access-Control-Allow-Origin', '*');
  res.set('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  res.set('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') {
    res.status(204).send('');
    return;
  }
  const companyId = req.query.companyId as string;
  const source = req.query.source as string;
  const feedUrl = req.query.feedUrl as string;
  if (!companyId || !source || !feedUrl) {
    res.status(400).send('Missing params');
    return;
  }
  try {
    await applyImport(companyId, source, feedUrl);
    res.status(200).send('ok');
  } catch (e: any) {
    res.status(500).send(String(e?.message || e));
  }
});

export const scheduledImport = functions.pubsub.schedule('every 60 minutes').onRun(async () => {
  const companies = await db.collection('companies').get();
  for (const company of companies.docs) {
    const companyId = company.id;
    const sources = await db.collection('companies').doc(companyId).collection('xmlSources').get();
    for (const s of sources.docs) {
      const x = s.data() as any;
      if (x.feed_url && x.source_type) {
        try {
          await applyImport(companyId, x.source_type, x.feed_url);
        } catch {}
      }
    }
  }
  return null;
});
