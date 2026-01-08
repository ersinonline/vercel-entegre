import { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { Plus, Trash2, TrendingUp, Printer, Eye, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import {
  listSales,
  deleteSale,
  listSaleItems,
} from '../lib/firestoreRepo';

export default function MarketplaceOrdersPage() {
  const { company } = useAuth();
  const navigate = useNavigate();
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  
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
    const marketplaceOrders = data.filter((s: any) => s.sale_type === 'marketplace');
    setOrders(marketplaceOrders);
    setLoading(false);
  };

  const handleDeleteOrder = async (id: string) => {
    if (!confirm('Siparişi silmek istediğinize emin misiniz? (Stok iadesi manuel yapılmalıdır)')) return;
    if (!company) return;
    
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

    const html = `
      <html>
        <head>
          <title>Sipariş #${order.order_number}</title>
          <style>
            body { font-family: sans-serif; padding: 40px; }
            .header { border-bottom: 2px solid #eee; padding-bottom: 20px; margin-bottom: 30px; }
            .title { font-size: 24px; font-weight: bold; color: #333; }
            .meta { margin-top: 10px; color: #666; font-size: 14px; }
            table { width: 100%; border-collapse: collapse; margin-bottom: 30px; }
            th { text-align: left; border-bottom: 1px solid #ddd; padding: 10px; background: #f9f9f9; }
            td { border-bottom: 1px solid #eee; padding: 10px; }
            .totals { float: right; width: 300px; }
            .total-row { display: flex; justify-content: space-between; margin-bottom: 5px; }
            .grand-total { font-weight: bold; font-size: 18px; border-top: 2px solid #333; padding-top: 10px; margin-top: 10px; }
            .badge { background: #eee; padding: 4px 8px; border-radius: 4px; font-size: 12px; font-weight: bold; }
          </style>
        </head>
        <body>
          <div class="header">
            <div style="display: flex; justify-content: space-between; align-items: start;">
              <div>
                <div class="title">SİPARİŞ DETAYI</div>
                <div class="meta">
                  <p><strong>Müşteri:</strong> ${order.customer_name}</p>
                  <p><strong>Pazaryeri:</strong> <span class="badge">${order.marketplace}</span></p>
                </div>
              </div>
              <div style="text-align: right;">
                <p><strong>Sipariş No:</strong> #${order.order_number}</p>
                <p><strong>Tarih:</strong> ${new Date(order.createdAt?.seconds * 1000).toLocaleDateString('tr-TR')}</p>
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
                  <td>₺${item.unit_price.toLocaleString('tr-TR')}</td>
                  <td>₺${(item.quantity * item.unit_price).toLocaleString('tr-TR')}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>

          <div class="totals">
            <div class="total-row">
              <span>Ara Toplam:</span>
              <span>₺${(order.subtotal || order.total_amount).toLocaleString('tr-TR', { minimumFractionDigits: 2 })}</span>
            </div>
            ${order.shipping_cost > 0 ? `
            <div class="total-row" style="color: #666;">
              <span>Kargo:</span>
              <span>-₺${order.shipping_cost.toLocaleString('tr-TR', { minimumFractionDigits: 2 })}</span>
            </div>` : ''}
            ${order.commission_amount > 0 ? `
            <div class="total-row" style="color: #666;">
              <span>Komisyon:</span>
              <span>-₺${order.commission_amount.toLocaleString('tr-TR', { minimumFractionDigits: 2 })}</span>
            </div>` : ''}
            <div class="total-row grand-total">
              <span>Net Hakediş:</span>
              <span>₺${(order.total_amount).toLocaleString('tr-TR', { minimumFractionDigits: 2 })}</span>
            </div>
          </div>
        </body>
      </html>
    `;

    printWindow.document.write(html);
    printWindow.document.close();
    printWindow.print();
  };

  const formatPrice = (price: number) => `₺${(price || 0).toLocaleString('tr-TR', { minimumFractionDigits: 2 })}`;

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <div className="flex justify-between items-center mb-8">
        <h1 className="text-3xl font-bold text-slate-900">Pazaryeri Siparişleri</h1>
        <button
          onClick={() => navigate('/marketplace-orders/new')}
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
        >
          <Plus className="w-5 h-5" />
          Yeni Sipariş
        </button>
      </div>

      <div className="grid gap-4">
        {loading ? (
          <p className="text-slate-500">Yükleniyor...</p>
        ) : orders.length === 0 ? (
          <div className="bg-white rounded-lg shadow-sm border border-slate-200 p-8 text-center">
            <TrendingUp className="w-12 h-12 text-slate-300 mx-auto mb-3" />
            <p className="text-slate-600">Henüz pazaryeri siparişi eklenmemiş</p>
          </div>
        ) : (
          orders.map((order) => (
            <div key={order.id} className="bg-white rounded-lg shadow-sm border border-slate-200 p-4 hover:shadow-md transition-shadow cursor-pointer" onClick={() => handleViewOrder(order)}>
              <div className="flex justify-between items-start">
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-2">
                    <span className={`px-2 py-1 text-xs rounded font-medium ${
                        order.marketplace === 'Trendyol' ? 'bg-orange-100 text-orange-700' :
                        order.marketplace === 'Hepsiburada' ? 'bg-orange-100 text-orange-800' : 
                        'bg-slate-100 text-slate-700'
                    }`}>
                        {order.marketplace}
                    </span>
                    <span className="text-sm font-semibold text-slate-900">#{order.order_number}</span>
                    <span className="text-xs text-slate-400">
                        {order.createdAt?.seconds ? new Date(order.createdAt.seconds * 1000).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) : '-'}
                    </span>
                  </div>
                  
                  <div className="flex justify-between items-end mt-4">
                      <div>
                          <p className="text-sm font-medium text-slate-900">{order.customer_name}</p>
                          <p className="text-xs text-slate-500">{order.items_count || 1} Ürün</p>
                      </div>
                      
                      <div className="flex gap-8 text-right">
                          <div>
                              <p className="text-[10px] text-slate-500 uppercase tracking-wider">Ciro</p>
                              <p className="font-bold text-slate-900">{formatPrice(order.subtotal || order.total_amount)}</p>
                          </div>
                          <div>
                              <p className="text-[10px] text-slate-500 uppercase tracking-wider">Komisyon</p>
                              <p className="font-medium text-red-600">-{formatPrice(order.commission_amount)}</p>
                          </div>
                          <div>
                              <p className="text-[10px] text-slate-500 uppercase tracking-wider">Net Kâr</p>
                              <p className={`font-bold ${order.profit > 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                                  {formatPrice(order.profit)}
                              </p>
                          </div>
                      </div>
                  </div>
                </div>
                
                <div className="ml-4 flex flex-col gap-2 items-center justify-center">
                    <button className="p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors">
                        <Eye className="w-4 h-4" />
                    </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Details Modal */}
      {showDetailsModal && selectedOrder && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-lg w-full max-w-2xl max-h-[90vh] flex flex-col">
                <div className="p-6 border-b border-slate-100 flex justify-between items-center">
                    <div>
                        <h3 className="text-xl font-bold text-slate-900">Sipariş Detayı</h3>
                        <p className="text-sm text-slate-500">#{selectedOrder.order_number}</p>
                    </div>
                    <button onClick={() => setShowDetailsModal(false)}><X className="w-6 h-6 text-slate-400" /></button>
                </div>
                
                <div className="p-6 flex-1 overflow-y-auto">
                    <div className="grid grid-cols-2 gap-6 mb-8">
                        <div>
                            <h4 className="text-sm font-semibold text-slate-900 mb-2">Müşteri Bilgileri</h4>
                            <div className="bg-slate-50 p-4 rounded-lg space-y-2">
                                <p className="text-sm"><span className="text-slate-500">İsim:</span> <span className="font-medium">{selectedOrder.customer_name}</span></p>
                                <p className="text-sm"><span className="text-slate-500">Pazaryeri:</span> <span className="font-medium">{selectedOrder.marketplace}</span></p>
                                <p className="text-sm"><span className="text-slate-500">Tarih:</span> <span className="font-medium">{new Date(selectedOrder.createdAt?.seconds * 1000).toLocaleDateString('tr-TR')}</span></p>
                            </div>
                        </div>
                        <div>
                            <h4 className="text-sm font-semibold text-slate-900 mb-2">Finansal Özet</h4>
                            <div className="bg-slate-50 p-4 rounded-lg space-y-2">
                                <div className="flex justify-between text-sm">
                                    <span className="text-slate-500">Ciro</span>
                                    <span className="font-bold">{formatPrice(selectedOrder.subtotal || selectedOrder.total_amount)}</span>
                                </div>
                                <div className="flex justify-between text-sm text-red-600">
                                    <span>Komisyon</span>
                                    <span>-{formatPrice(selectedOrder.commission_amount)}</span>
                                </div>
                                <div className="flex justify-between text-sm text-red-600">
                                    <span>Kargo</span>
                                    <span>-{formatPrice(selectedOrder.shipping_cost)}</span>
                                </div>
                                <div className="border-t border-slate-200 pt-2 flex justify-between font-bold text-emerald-600">
                                    <span>Net Kâr</span>
                                    <span>{formatPrice(selectedOrder.profit)}</span>
                                </div>
                            </div>
                        </div>
                    </div>

                    <h4 className="text-sm font-semibold text-slate-900 mb-4">Sipariş İçeriği</h4>
                    <table className="w-full text-sm text-left">
                        <thead className="text-xs text-slate-500 uppercase bg-slate-50">
                            <tr>
                                <th className="px-4 py-3 rounded-l-lg">Ürün</th>
                                <th className="px-4 py-3">Birim Fiyat</th>
                                <th className="px-4 py-3">Adet</th>
                                <th className="px-4 py-3 rounded-r-lg text-right">Toplam</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {selectedOrderItems.map((item, idx) => (
                                <tr key={idx}>
                                    <td className="px-4 py-3 font-medium text-slate-900">{item.product_name} <br/><span className="text-xs text-slate-400 font-normal">{item.sku}</span></td>
                                    <td className="px-4 py-3">₺{item.unit_price}</td>
                                    <td className="px-4 py-3">{item.quantity}</td>
                                    <td className="px-4 py-3 text-right font-medium">₺{(item.quantity * item.unit_price).toLocaleString('tr-TR')}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                <div className="p-6 border-t border-slate-100 flex gap-4 bg-slate-50 rounded-b-lg">
                    <button 
                        onClick={() => handleDeleteOrder(selectedOrder.id)}
                        className="flex-1 py-2.5 text-red-600 bg-white border border-red-200 hover:bg-red-50 rounded-lg font-medium flex items-center justify-center gap-2 transition-colors"
                    >
                        <Trash2 className="w-5 h-5" />
                        Siparişi Sil
                    </button>
                    <button 
                        onClick={() => handlePrintOrder(selectedOrder, selectedOrderItems)}
                        className="flex-[2] py-2.5 bg-slate-900 text-white hover:bg-slate-800 rounded-lg font-medium flex items-center justify-center gap-2 transition-colors"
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