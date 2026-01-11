import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { getCustomer, listInvoicesByCustomerId, listInvoicesByCustomerNameKey, listSalesByCustomerId, listSalesByCustomerNameKey } from '../lib/firestoreRepo';
import { ArrowLeft, FileText, Receipt, ShoppingCart, User } from 'lucide-react';

export default function CustomerDetailPage() {
  const { company } = useAuth();
  const navigate = useNavigate();
  const { customerId } = useParams();
  const [loading, setLoading] = useState(true);
  const [customer, setCustomer] = useState<any>(null);
  const [sales, setSales] = useState<any[]>([]);
  const [invoices, setInvoices] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<'sales' | 'invoices'>('sales');
  const [error, setError] = useState('');

  useEffect(() => {
    const run = async () => {
      if (!company || !customerId) return;
      setLoading(true);
      setError('');
      try {
        const c = await getCustomer(company.id, customerId);
        if (!c) {
          setCustomer(null);
          setSales([]);
          setInvoices([]);
          setError('Müşteri bulunamadı.');
          return;
        }
        setCustomer(c);
        const nameKey = (c as any).name_key || '';
        const [salesById, invoicesById] = await Promise.all([
          listSalesByCustomerId(company.id, customerId),
          listInvoicesByCustomerId(company.id, customerId),
        ]);
        let mergedSales: any[] = salesById as any[];
        let mergedInvoices: any[] = invoicesById as any[];
        if (nameKey) {
          const [salesByKey, invoicesByKey] = await Promise.all([
            listSalesByCustomerNameKey(company.id, nameKey),
            listInvoicesByCustomerNameKey(company.id, nameKey),
          ]);
          const saleIds = new Set(mergedSales.map((s) => s.id));
          for (const s of salesByKey) if (!saleIds.has(s.id)) mergedSales.push(s);
          mergedSales = mergedSales.sort((a: any, b: any) => {
            const da = a.createdAt?.seconds ? a.createdAt.seconds * 1000 : (a.date ? new Date(a.date).getTime() : 0);
            const db = b.createdAt?.seconds ? b.createdAt.seconds * 1000 : (b.date ? new Date(b.date).getTime() : 0);
            return db - da;
          });

          const invoiceIds = new Set(mergedInvoices.map((i) => i.id));
          for (const i of invoicesByKey) if (!invoiceIds.has(i.id)) mergedInvoices.push(i);
          mergedInvoices = mergedInvoices.sort((a: any, b: any) => {
            const da = a.created_at?.seconds ? a.created_at.seconds * 1000 : (a.invoice_date ? new Date(a.invoice_date).getTime() : 0);
            const db = b.created_at?.seconds ? b.created_at.seconds * 1000 : (b.invoice_date ? new Date(b.invoice_date).getTime() : 0);
            return db - da;
          });
        }
        setSales(mergedSales);
        setInvoices(mergedInvoices);
      } catch (e: any) {
        setError(e?.message || 'Müşteri detayları yüklenemedi.');
      } finally {
        setLoading(false);
      }
    };
    run();
  }, [company, customerId]);

  const stats = useMemo(() => {
    const totalSales = sales.reduce((sum, s) => sum + (Number(s.total_amount) || 0), 0);
    const totalInvoices = invoices.length;
    const lastSale = sales[0];
    const lastInvoice = invoices[0];
    const lastActivityMs = Math.max(
      lastSale?.createdAt?.seconds ? lastSale.createdAt.seconds * 1000 : (lastSale?.date ? new Date(lastSale.date).getTime() : 0),
      lastInvoice?.created_at?.seconds ? lastInvoice.created_at.seconds * 1000 : (lastInvoice?.invoice_date ? new Date(lastInvoice.invoice_date).getTime() : 0),
    );
    return { totalSales, totalInvoices, lastActivityMs };
  }, [invoices, sales]);

  if (!company) return null;

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <div className="flex items-center justify-between gap-3 mb-6">
        <button
          onClick={() => navigate('/customers')}
          className="flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700"
        >
          <ArrowLeft className="w-4 h-4" />
          Geri
        </button>
      </div>

      {error ? (
        <div className="mb-6 p-4 bg-red-50 border border-red-200 text-red-700 rounded-lg">{error}</div>
      ) : null}

      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="p-6 border-b border-slate-200 flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-slate-100 flex items-center justify-center text-slate-600">
              <User className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-slate-900">{customer?.name || 'Müşteri'}</h1>
              <p className="text-sm text-slate-500">
                {(customer?.phone || customer?.email) ? [customer?.phone, customer?.email].filter(Boolean).join(' • ') : 'İletişim bilgisi yok'}
              </p>
            </div>
          </div>
          <div className="text-right">
            <div className="text-xs text-slate-500">Bakiye</div>
            <div className="text-xl font-bold text-slate-900">
              ₺{Math.abs(Number(customer?.balance || 0)).toLocaleString('tr-TR', { minimumFractionDigits: 2 })}
            </div>
            <div className="text-xs text-slate-500">
              {(Number(customer?.balance || 0) > 0) ? 'Borçlu' : (Number(customer?.balance || 0) < 0) ? 'Alacaklı' : '-'}
            </div>
          </div>
        </div>

        <div className="p-6 grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="border border-slate-200 rounded-xl p-4">
            <div className="flex items-center justify-between">
              <div className="text-sm text-slate-600">Toplam Satış</div>
              <ShoppingCart className="w-4 h-4 text-slate-400" />
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900">
              ₺{stats.totalSales.toLocaleString('tr-TR', { minimumFractionDigits: 2 })}
            </div>
          </div>
          <div className="border border-slate-200 rounded-xl p-4">
            <div className="flex items-center justify-between">
              <div className="text-sm text-slate-600">Fatura</div>
              <FileText className="w-4 h-4 text-slate-400" />
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900">{stats.totalInvoices}</div>
          </div>
          <div className="border border-slate-200 rounded-xl p-4">
            <div className="flex items-center justify-between">
              <div className="text-sm text-slate-600">Son Hareket</div>
              <Receipt className="w-4 h-4 text-slate-400" />
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900">
              {stats.lastActivityMs ? new Date(stats.lastActivityMs).toLocaleDateString('tr-TR') : '-'}
            </div>
          </div>
        </div>

        <div className="px-6">
          <div className="flex gap-4 border-b border-slate-200">
            <button
              onClick={() => setActiveTab('sales')}
              className={`pb-3 px-3 text-sm font-medium transition-colors ${
                activeTab === 'sales' ? 'text-slate-900 border-b-2 border-slate-900' : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              Siparişler ({sales.length})
            </button>
            <button
              onClick={() => setActiveTab('invoices')}
              className={`pb-3 px-3 text-sm font-medium transition-colors ${
                activeTab === 'invoices' ? 'text-slate-900 border-b-2 border-slate-900' : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              Faturalar ({invoices.length})
            </button>
          </div>
        </div>

        <div className="p-6">
          {loading ? (
            <div className="text-slate-500">Yükleniyor…</div>
          ) : activeTab === 'sales' ? (
            sales.length === 0 ? (
              <div className="text-slate-500">Sipariş bulunamadı.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="text-left text-slate-600 border-b border-slate-200">
                    <tr>
                      <th className="py-2 pr-4">Tarih</th>
                      <th className="py-2 pr-4">Platform</th>
                      <th className="py-2 pr-4">Sipariş No</th>
                      <th className="py-2 pr-4 text-right">Tutar</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {sales.slice(0, 50).map((s) => (
                      <tr key={s.id} className="hover:bg-slate-50">
                        <td className="py-2 pr-4 text-slate-700">
                          {s.date ? new Date(s.date).toLocaleString('tr-TR') : (s.createdAt?.seconds ? new Date(s.createdAt.seconds * 1000).toLocaleString('tr-TR') : '-')}
                        </td>
                        <td className="py-2 pr-4 text-slate-700">{s.marketplace || s.platform || '-'}</td>
                        <td className="py-2 pr-4 text-slate-700">{s.platform_order_id || s.order_number || '-'}</td>
                        <td className="py-2 pr-4 text-right font-semibold text-slate-900">
                          ₺{Number(s.total_amount || 0).toLocaleString('tr-TR', { minimumFractionDigits: 2 })}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {sales.length > 50 ? <div className="mt-3 text-xs text-slate-500">İlk 50 kayıt gösteriliyor.</div> : null}
              </div>
            )
          ) : invoices.length === 0 ? (
            <div className="text-slate-500">Fatura bulunamadı.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="py-2 pr-4">Tarih</th>
                    <th className="py-2 pr-4">Fatura No</th>
                    <th className="py-2 pr-4">Pazaryeri</th>
                    <th className="py-2 pr-4 text-right">Tutar</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {invoices.slice(0, 50).map((inv) => (
                    <tr key={inv.id} className="hover:bg-slate-50">
                      <td className="py-2 pr-4 text-slate-700">{inv.invoice_date ? new Date(inv.invoice_date).toLocaleDateString('tr-TR') : '-'}</td>
                      <td className="py-2 pr-4 text-slate-700">{inv.invoice_number || '-'}</td>
                      <td className="py-2 pr-4 text-slate-700">{inv.marketplace || '-'}</td>
                      <td className="py-2 pr-4 text-right font-semibold text-slate-900">
                        ₺{Number(inv.total_amount || 0).toLocaleString('tr-TR', { minimumFractionDigits: 2 })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {invoices.length > 50 ? <div className="mt-3 text-xs text-slate-500">İlk 50 kayıt gösteriliyor.</div> : null}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
