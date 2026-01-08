import { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { Plus, Trash2, TrendingUp, Printer, Eye, X, CreditCard, ShoppingBag, Calendar, Filter, DollarSign } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import {
  listSales,
  deleteSale,
  listSaleItems,
  deleteInvoiceBySaleId,
} from '../lib/firestoreRepo';

export default function OrdersPage() {
  const { company } = useAuth();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<'marketplace' | 'pos'>('marketplace');
  
  const [allOrders, setAllOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [dateFilter, setDateFilter] = useState<'today' | 'week' | 'month' | 'all'>('all');
  
  // Details Modal State
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<any>(null);
  const [selectedOrderItems, setSelectedOrderItems] = useState<any[]>([]);

  useEffect(() => {
    fetchOrders();
  }, [company]);

  const fetchOrders = async () => {
    if (!company) return;
    const data = await listSales(company.id);
    // Sort by date desc
    data.sort((a, b) => ((b as any).createdAt?.seconds || 0) - ((a as any).createdAt?.seconds || 0));
    setAllOrders(data);
    setLoading(false);
  };

  const handleDeleteOrder = async (id: string) => {
    if (!confirm('Siparişi/Satışı silmek istediğinize emin misiniz? (Stok iadesi manuel yapılmalıdır. İlgili fatura otomatik silinecektir.)')) return;
    if (!company) return;
    
    // Cascading deletion: Delete associated invoice first
    await deleteInvoiceBySaleId(company.id, id);
    
    await deleteSale(company.id, id);
    setShowDetailsModal(false);
    fetchOrders();
  };
  
  const handleViewOrder = async (order: any) => {
    if (!company) return;
    setSelectedOrder(order);
    const items = await listSaleItems(company.id, order.id);
    setSelectedOrderItems(items);
    setShowDetailsModal(true);
  };

  const handlePrintOrder = (order: any, items: any[]) => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;

    const isPos = order.sale_type === 'pos';

    const html = `
      <html>
        <head>
          <title>${isPos ? 'Fiş' : 'Sipariş'} #${order.order_number || order.id.slice(0, 8)}</title>
          <style>
            @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap');
            body { font-family: 'Inter', sans-serif; padding: 40px; color: #1f2937; }
            .header { border-bottom: 2px solid #f3f4f6; padding-bottom: 20px; margin-bottom: 30px; }
            .title { font-size: 24px; font-weight: 800; color: #111827; }
            .meta { margin-top: 10px; color: #6b7280; font-size: 14px; }
            table { width: 100%; border-collapse: collapse; margin-bottom: 30px; }
            th { text-align: left; border-bottom: 1px solid #e5e7eb; padding: 12px; background: #f9fafb; font-size: 12px; uppercase; color: #6b7280; }
            td { border-bottom: 1px solid #f3f4f6; padding: 12px; font-size: 14px; }
            .totals { float: right; width: 300px; background: #f9fafb; padding: 20px; border-radius: 8px; }
            .total-row { display: flex; justify-content: space-between; margin-bottom: 8px; font-size: 14px; }
            .grand-total { font-weight: 800; font-size: 18px; border-top: 2px solid #e5e7eb; padding-top: 10px; margin-top: 10px; color: #111827; }
            .badge { background: #f3f4f6; padding: 4px 8px; border-radius: 4px; font-size: 12px; font-weight: 600; }
          </style>
        </head>
        <body>
          <div class="header">
            <div style="display: flex; justify-content: space-between; align-items: start;">
              <div>
                <div class="title">${isPos ? 'SATIŞ FİŞİ' : 'SİPARİŞ DETAYI'}</div>
                <div class="meta">
                  <p><strong>Müşteri:</strong> ${order.customer_name || 'Perakende Müşteri'}</p>
                  ${!isPos ? `<p><strong>Pazaryeri:</strong> <span class="badge">${order.marketplace}</span></p>` : ''}
                </div>
              </div>
              <div style="text-align: right;">
                <p><strong>No:</strong> #${order.order_number || order.id.slice(0, 8)}</p>
                <p><strong>Tarih:</strong> ${new Date((order as any).createdAt?.seconds * 1000).toLocaleDateString('tr-TR')}</p>
              </div>
            </div>
          </div>

          <table>
            <thead>
              <tr>
                <th>Ürün</th>
                <th>SKU</th>
                <th>Adet</th>
                <th>Birim Fiyat</th>
                <th>Toplam</th>
              </tr>
            </thead>
            <tbody>
              ${items.map((item: any) => `
                <tr>
                  <td>${item.product_name}</td>
                  <td>${item.sku || '-'}</td>
                  <td>${item.quantity}</td>
                  <td>₺${item.unit_price.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                  <td>₺${(item.quantity * item.unit_price).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>

          <div class="totals">
            <div class="total-row">
              <span>Ara Toplam:</span>
              <span>₺${(order.subtotal || order.total_amount).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
            </div>
            ${order.shipping_cost > 0 ? `
            <div class="total-row" style="color: #ef4444;">
              <span>Kargo:</span>
              <span>-₺${order.shipping_cost.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
            </div>` : ''}
            ${order.commission_amount > 0 ? `
            <div class="total-row" style="color: #ef4444;">
              <span>Komisyon:</span>
              <span>-₺${order.commission_amount.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
            </div>` : ''}
            <div class="total-row grand-total">
              <span>Toplam:</span>
              <span>₺${(order.total_amount).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
            </div>
          </div>
        </body>
      </html>
    `;

    printWindow.document.write(html);
    printWindow.document.close();
    printWindow.print();
  };

  const formatPrice = (price: number) => `₺${(price || 0).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  // Filter Logic
  const filterOrders = () => {
    let filtered = allOrders.filter(order => {
      // Tab Filter
      if (activeTab === 'marketplace' && order.sale_type !== 'marketplace') return false;
      if (activeTab === 'pos' && order.sale_type !== 'pos') return false;
      
      // Date Filter
      if (dateFilter === 'all') return true;
      
      const date = new Date((order as any).createdAt?.seconds * 1000);
      const now = new Date();
      
      if (dateFilter === 'today') {
        return date.getDate() === now.getDate() && date.getMonth() === now.getMonth() && date.getFullYear() === now.getFullYear();
      }
      
      if (dateFilter === 'week') {
        const oneWeekAgo = new Date(now.setDate(now.getDate() - 7));
        return date >= oneWeekAgo;
      }
      
      if (dateFilter === 'month') {
        return date.getMonth() === now.getMonth() && date.getFullYear() === now.getFullYear();
      }
      
      return true;
    });
    
    return filtered;
  };

  const displayedOrders = filterOrders();

  // Summary Stats
  const stats = displayedOrders.reduce((acc, order) => {
    acc.totalSales += order.total_amount || 0;
    acc.totalProfit += order.profit || 0;
    acc.count += 1;
    return acc;
  }, { totalSales: 0, totalProfit: 0, count: 0 });

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Siparişler & Satışlar</h1>
          <p className="text-slate-500 mt-1">Tüm satış işlemlerinizi buradan yönetebilirsiniz.</p>
        </div>
        {activeTab === 'marketplace' && (
          <button
            onClick={() => navigate('/marketplace-orders/new')}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors shadow-sm"
          >
            <Plus className="w-5 h-5" />
            Yeni Sipariş
          </button>
        )}
      </div>

      {/* Sub Tabs */}
      <div className="flex gap-6 mb-8 border-b border-slate-200 overflow-x-auto">
        <button
          onClick={() => setActiveTab('pos')}
          className={`pb-3 px-2 flex items-center gap-2 text-sm font-medium transition-colors relative whitespace-nowrap ${
            activeTab === 'pos' 
              ? 'text-blue-600 border-b-2 border-blue-600' 
              : 'text-slate-500 hover:text-slate-700'
          }`}
        >
          <CreditCard className="w-4 h-4" />
          Kasa Satışları
        </button>
        <button
          onClick={() => setActiveTab('marketplace')}
          className={`pb-3 px-2 flex items-center gap-2 text-sm font-medium transition-colors relative whitespace-nowrap ${
            activeTab === 'marketplace' 
              ? 'text-blue-600 border-b-2 border-blue-600' 
              : 'text-slate-500 hover:text-slate-700'
          }`}
        >
          <ShoppingBag className="w-4 h-4" />
          Pazaryeri Siparişleri
        </button>
      </div>

      {/* Dashboard & Filters */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 mb-8">
        {/* Stats Cards */}
        <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-100 flex items-center gap-4">
          <div className="p-3 bg-emerald-100 text-emerald-600 rounded-lg">
            <DollarSign className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs text-slate-500 uppercase font-semibold">Toplam Ciro</p>
            <p className="text-xl font-bold text-slate-900">{formatPrice(stats.totalSales)}</p>
          </div>
        </div>
        
        <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-100 flex items-center gap-4">
          <div className="p-3 bg-blue-100 text-blue-600 rounded-lg">
            <TrendingUp className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs text-slate-500 uppercase font-semibold">Toplam Kâr</p>
            <p className="text-xl font-bold text-slate-900">{formatPrice(stats.totalProfit)}</p>
          </div>
        </div>
        
        <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-100 flex items-center gap-4">
          <div className="p-3 bg-purple-100 text-purple-600 rounded-lg">
            <ShoppingBag className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs text-slate-500 uppercase font-semibold">İşlem Adedi</p>
            <p className="text-xl font-bold text-slate-900">{stats.count}</p>
          </div>
        </div>

        {/* Filters */}
        <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-100 flex flex-col justify-center">
           <div className="flex items-center gap-2 mb-2 text-slate-500 text-sm font-medium">
             <Filter className="w-4 h-4" />
             Filtrele
           </div>
           <div className="flex bg-slate-100 p-1 rounded-lg overflow-x-auto">
             <button onClick={() => setDateFilter('today')} className={`flex-1 py-1 px-2 text-xs rounded-md font-medium transition-colors whitespace-nowrap ${dateFilter === 'today' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-900'}`}>Bugün</button>
             <button onClick={() => setDateFilter('week')} className={`flex-1 py-1 px-2 text-xs rounded-md font-medium transition-colors whitespace-nowrap ${dateFilter === 'week' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-900'}`}>Bu Hafta</button>
             <button onClick={() => setDateFilter('month')} className={`flex-1 py-1 px-2 text-xs rounded-md font-medium transition-colors whitespace-nowrap ${dateFilter === 'month' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-900'}`}>Bu Ay</button>
             <button onClick={() => setDateFilter('all')} className={`flex-1 py-1 px-2 text-xs rounded-md font-medium transition-colors whitespace-nowrap ${dateFilter === 'all' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-900'}`}>Tümü</button>
           </div>
        </div>
      </div>

      <div className="grid gap-4">
        {loading ? (
          <div className="flex justify-center py-12">
             <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
          </div>
        ) : displayedOrders.length === 0 ? (
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-12 text-center">
            <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-4">
                <TrendingUp className="w-8 h-8 text-slate-300" />
            </div>
            <h3 className="text-lg font-medium text-slate-900 mb-1">Kayıt Bulunamadı</h3>
            <p className="text-slate-500">Seçilen kriterlere uygun satış veya sipariş bulunmuyor.</p>
          </div>
        ) : (
          displayedOrders.map((order) => (
            <div key={order.id} className="group bg-white rounded-xl shadow-sm border border-slate-200 p-5 hover:shadow-md transition-all cursor-pointer relative overflow-hidden" onClick={() => handleViewOrder(order)}>
              <div className="absolute top-0 left-0 w-1 h-full bg-transparent group-hover:bg-blue-500 transition-colors"></div>
              
              <div className="flex justify-between items-start">
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-3">
                    {activeTab === 'marketplace' ? (
                        <span className={`px-2.5 py-1 text-xs rounded-full font-semibold border ${
                            order.marketplace === 'Trendyol' ? 'bg-orange-50 text-orange-700 border-orange-200' :
                            order.marketplace === 'Hepsiburada' ? 'bg-orange-50 text-orange-800 border-orange-200' : 
                            'bg-slate-100 text-slate-700 border-slate-200'
                        }`}>
                            {order.marketplace}
                        </span>
                    ) : (
                        <span className="px-2.5 py-1 text-xs rounded-full font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            POS / Kasa
                        </span>
                    )}
                    <span className="text-sm font-bold text-slate-900">
                        #{order.order_number || order.id.slice(0, 8)}
                    </span>
                    <span className="flex items-center gap-1 text-xs text-slate-400 font-medium">
                        <Calendar className="w-3 h-3" />
                        {order.createdAt?.seconds ? new Date((order as any).createdAt.seconds * 1000).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) : '-'}
                    </span>
                  </div>
                  
                  <div className="flex flex-col md:flex-row md:items-end justify-between mt-4 gap-4">
                      <div>
                          <p className="text-base font-semibold text-slate-900">
                              {order.customer_name || 'Perakende Müşteri'}
                          </p>
                          <p className="text-xs text-slate-500 mt-1 flex items-center gap-2">
                              <span>{order.items_count || 1} Ürün</span>
                              <span className="w-1 h-1 rounded-full bg-slate-300"></span>
                              <span>{order.payment_method === 'card' ? `Kart (${order.bank_name || 'Banka'})` : 'Nakit'}</span>
                          </p>
                      </div>
                      
                      <div className="flex gap-8 text-right">
                          <div>
                              <p className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold">Tutar</p>
                              <p className="font-bold text-lg text-slate-900">{formatPrice(order.subtotal || order.total_amount)}</p>
                          </div>
                          {activeTab === 'marketplace' && (
                              <>
                                <div className="hidden sm:block">
                                    <p className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold">Komisyon</p>
                                    <p className="font-medium text-red-600">-{formatPrice(order.commission_amount)}</p>
                                </div>
                                <div>
                                    <p className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold">Net Kâr</p>
                                    <p className={`font-bold text-lg ${order.profit > 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                                        {formatPrice(order.profit)}
                                    </p>
                                </div>
                              </>
                          )}
                          {activeTab === 'pos' && (
                               <div>
                                    <p className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold">Kâr</p>
                                    <p className={`font-bold text-lg ${order.profit > 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                                        {formatPrice(order.profit)}
                                    </p>
                               </div>
                          )}
                      </div>
                  </div>
                </div>
                
                <div className="ml-6 flex flex-col gap-2 items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                    <button className="p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors" title="Detayları Gör">
                        <Eye className="w-5 h-5" />
                    </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Details Modal */}
      {showDetailsModal && selectedOrder && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-in fade-in duration-200">
            <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl">
                <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50/50 rounded-t-2xl">
                    <div>
                        <h3 className="text-xl font-bold text-slate-900">
                            {selectedOrder.sale_type === 'pos' ? 'Satış Detayı' : 'Sipariş Detayı'}
                        </h3>
                        <p className="text-sm text-slate-500 mt-1">#{selectedOrder.order_number || selectedOrder.id}</p>
                    </div>
                    <button onClick={() => setShowDetailsModal(false)} className="p-2 hover:bg-slate-100 rounded-full transition-colors"><X className="w-6 h-6 text-slate-400" /></button>
                </div>
                
                <div className="p-6 flex-1 overflow-y-auto">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
                        <div>
                            <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">Müşteri Bilgileri</h4>
                            <div className="bg-slate-50 p-5 rounded-xl space-y-3 border border-slate-100">
                                <div className="flex justify-between text-sm">
                                    <span className="text-slate-500">İsim:</span>
                                    <span className="font-medium text-slate-900">{selectedOrder.customer_name || 'Perakende Müşteri'}</span>
                                </div>
                                {selectedOrder.marketplace && (
                                    <div className="flex justify-between text-sm">
                                        <span className="text-slate-500">Pazaryeri:</span>
                                        <span className="font-medium text-slate-900">{selectedOrder.marketplace}</span>
                                    </div>
                                )}
                                <div className="flex justify-between text-sm">
                                    <span className="text-slate-500">Tarih:</span>
                                    <span className="font-medium text-slate-900">{new Date((selectedOrder as any).createdAt?.seconds * 1000).toLocaleDateString('tr-TR')}</span>
                                </div>
                                <div className="flex justify-between text-sm">
                                    <span className="text-slate-500">Ödeme:</span>
                                    <span className="font-medium text-slate-900">{selectedOrder.payment_method === 'card' ? `Kart (${selectedOrder.bank_name})` : 'Nakit'}</span>
                                </div>
                            </div>
                        </div>
                        <div>
                            <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">Finansal Özet</h4>
                            <div className="bg-slate-50 p-5 rounded-xl space-y-3 border border-slate-100">
                                <div className="flex justify-between text-sm">
                                    <span className="text-slate-500">Ara Toplam</span>
                                    <span className="font-bold text-slate-900">{formatPrice(selectedOrder.subtotal || selectedOrder.total_amount)}</span>
                                </div>
                                {selectedOrder.commission_amount > 0 && (
                                    <div className="flex justify-between text-sm text-red-600">
                                        <span>Komisyon</span>
                                        <span>-{formatPrice(selectedOrder.commission_amount)}</span>
                                    </div>
                                )}
                                {selectedOrder.shipping_cost > 0 && (
                                    <div className="flex justify-between text-sm text-red-600">
                                        <span>Kargo</span>
                                        <span>-{formatPrice(selectedOrder.shipping_cost)}</span>
                                    </div>
                                )}
                                <div className="border-t border-slate-200 pt-3 flex justify-between items-center">
                                    <span className="text-sm font-medium text-slate-900">Net Kâr</span>
                                    <span className="font-bold text-emerald-600 text-lg">{formatPrice(selectedOrder.profit)}</span>
                                </div>
                            </div>
                        </div>
                    </div>

                    <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">Ürün İçeriği</h4>
                    <div className="border border-slate-200 rounded-xl overflow-hidden">
                        <table className="w-full text-sm text-left">
                            <thead className="text-xs text-slate-500 uppercase bg-slate-50 border-b border-slate-200">
                                <tr>
                                    <th className="px-5 py-3 font-semibold">Ürün</th>
                                    <th className="px-5 py-3 font-semibold">Birim Fiyat</th>
                                    <th className="px-5 py-3 font-semibold text-center">Adet</th>
                                    <th className="px-5 py-3 font-semibold text-right">Toplam</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {selectedOrderItems.map((item, idx) => (
                                    <tr key={idx} className="hover:bg-slate-50/50">
                                        <td className="px-5 py-4 font-medium text-slate-900">
                                            {item.product_name}
                                            <div className="text-xs text-slate-400 font-normal mt-0.5">{item.sku || 'SKU Yok'}</div>
                                        </td>
                                        <td className="px-5 py-4 text-slate-600">₺{item.unit_price.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                                        <td className="px-5 py-4 text-center text-slate-600">{item.quantity}</td>
                                        <td className="px-5 py-4 text-right font-bold text-slate-900">₺{(item.quantity * item.unit_price).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>

                <div className="p-6 border-t border-slate-100 flex gap-4 bg-slate-50 rounded-b-2xl">
                    <button 
                        onClick={() => handleDeleteOrder(selectedOrder.id)}
                        className="flex-1 py-3 text-red-600 bg-white border border-red-200 hover:bg-red-50 rounded-xl font-medium flex items-center justify-center gap-2 transition-all shadow-sm hover:shadow"
                    >
                        <Trash2 className="w-5 h-5" />
                        Kaydı Sil
                    </button>
                    <button 
                        onClick={() => handlePrintOrder(selectedOrder, selectedOrderItems)}
                        className="flex-[2] py-3 bg-slate-900 text-white hover:bg-slate-800 rounded-xl font-medium flex items-center justify-center gap-2 transition-all shadow-lg hover:shadow-xl"
                    >
                        <Printer className="w-5 h-5" />
                        Yazdır
                    </button>
                </div>
            </div>
        </div>
      )}
    </div>
  );
}
