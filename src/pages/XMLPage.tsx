import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { listProducts } from '../lib/firestoreRepo';
import { Database, Download, RefreshCw, ArrowRight } from 'lucide-react';
import type { Product } from '../types';

function escapeXml(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function buildProductsXml(products: Product[]) {
  const lines: string[] = [];
  lines.push('<?xml version="1.0" encoding="UTF-8"?>');
  lines.push('<products>');
  for (const p of products) {
    lines.push('  <product>');
    lines.push(`    <name>${escapeXml(p.name)}</name>`);
    lines.push(`    <sku>${escapeXml(p.sku || '')}</sku>`);
    lines.push(`    <barcode>${escapeXml(p.barcode || '')}</barcode>`);
    lines.push(`    <category>${escapeXml(p.category || '')}</category>`);
    lines.push(`    <sale_price>${Number(p.sale_price || 0)}</sale_price>`);
    lines.push(`    <purchase_price>${Number(p.purchase_price || 0)}</purchase_price>`);
    lines.push(`    <stock>${Number(p.stock || 0)}</stock>`);
    lines.push('  </product>');
  }
  lines.push('</products>');
  return lines.join('\n');
}

export default function XMLPage() {
  const { company } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [products, setProducts] = useState<Product[]>([]);
  const [error, setError] = useState('');

  const xml = useMemo(() => buildProductsXml(products), [products]);

  const fetchProducts = async () => {
    if (!company) return;
    setLoading(true);
    setError('');
    try {
      const data = await listProducts(company.id);
      setProducts(data as Product[]);
    } catch (e: any) {
      setError(e?.message || 'Ürünler çekilirken hata oluştu.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProducts();
  }, [company]);

  const downloadXml = () => {
    const blob = new Blob([xml], { type: 'application/xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `products-${new Date().toISOString().slice(0, 10)}.xml`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">XML</h1>
          <p className="text-slate-500 text-sm">Ürün XML’i indir veya XML içe aktar.</p>
        </div>
        <div className="flex flex-wrap gap-2 w-full md:w-auto">
          <button
            onClick={fetchProducts}
            className="flex-1 md:flex-none items-center justify-center gap-2 px-4 py-2 bg-white border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 transition-colors flex whitespace-nowrap"
            disabled={loading}
          >
            <RefreshCw className={`w-5 h-5 ${loading ? 'animate-spin' : ''}`} />
            Yenile
          </button>
          <button
            onClick={downloadXml}
            className="flex-1 md:flex-none items-center justify-center gap-2 px-4 py-2 bg-slate-900 text-white rounded-lg hover:bg-slate-800 transition-colors flex whitespace-nowrap"
            disabled={products.length === 0}
          >
            <Download className="w-5 h-5" />
            XML İndir
          </button>
        </div>
      </div>

      {error ? (
        <div className="mb-6 p-4 bg-red-50 border border-red-200 text-red-700 rounded-lg">{error}</div>
      ) : null}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Database className="w-5 h-5 text-slate-700" />
              <span className="font-semibold text-slate-900">Ürün XML Çıktısı</span>
            </div>
            <span className="text-xs text-slate-500">{products.length} ürün</span>
          </div>
          <div className="p-4">
            <textarea
              value={xml}
              readOnly
              className="w-full h-[420px] font-mono text-xs bg-slate-50 border border-slate-200 rounded-lg p-3 text-slate-800"
            />
          </div>
        </div>

        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <h2 className="text-lg font-semibold text-slate-900 mb-2">XML İçe Aktar</h2>
            <p className="text-sm text-slate-600 mb-4">
              Dış kaynaklardan XML alıp ürünlerinizi içe aktarabilirsiniz.
            </p>
            <button
              onClick={() => navigate('/xml-import')}
              className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-colors"
            >
              XML İçe Aktar Sayfasına Git
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <h2 className="text-lg font-semibold text-slate-900 mb-2">Ürünler</h2>
            <p className="text-sm text-slate-600 mb-4">
              Ürünleri düzenlemek ve barkod yazdırmak için Ürünler sayfasını kullanın.
            </p>
            <button
              onClick={() => navigate('/products')}
              className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-slate-100 text-slate-800 rounded-lg hover:bg-slate-200 transition-colors"
            >
              Ürünlere Git
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

