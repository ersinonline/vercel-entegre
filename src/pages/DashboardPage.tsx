import { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { listSales, listExpenses, listProducts } from '../lib/firestoreRepo';
import { 
  TrendingUp, TrendingDown, DollarSign, Package, AlertTriangle, 
  ArrowUpRight, ArrowDownRight, CreditCard, ShoppingBag 
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export default function DashboardPage() {
  const { company } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    todaySales: 0,
    monthSales: 0,
    totalProfit: 0, // Simplified (Sales - Expenses)
    criticalStock: 0,
    todayTxCount: 0
  });
  const [recentSales, setRecentSales] = useState<any[]>([]);

  useEffect(() => {
    const fetchData = async () => {
      if (!company) return;
      
      try {
        const [sales, expenses, products] = await Promise.all([
          listSales(company.id),
          listExpenses(company.id),
          listProducts(company.id)
        ]);

        const todayStr = new Date().toISOString().split('T')[0];
        const currentMonth = new Date().getMonth();

        // 1. Sales Stats
        let todayTotal = 0;
        let todayCount = 0;
        let monthTotal = 0;
        let grandTotalSales = 0;

        sales.forEach((s: any) => {
           // Parse date (createdAt might be timestamp or string)
           let dateStr = '';
           let dateObj = null;
           
           if (s.createdAt?.seconds) {
             dateObj = new Date(s.createdAt.seconds * 1000);
           } else if (typeof s.createdAt === 'string') {
             dateObj = new Date(s.createdAt);
           }

           if (dateObj) {
             dateStr = dateObj.toISOString().split('T')[0];
             if (dateStr === todayStr) {
               todayTotal += (s.total_amount || 0);
               todayCount++;
             }
             if (dateObj.getMonth() === currentMonth) {
               monthTotal += (s.total_amount || 0);
             }
             grandTotalSales += (s.total_amount || 0);
           }
        });

        // 2. Expenses Stats (for simplified profit)
        let totalExpenses = 0;
        expenses.forEach((e: any) => {
          totalExpenses += Number(e.amount || 0);
        });

        // 3. Stock Stats
        let critical = 0;
        (products as any[]).forEach(p => {
          if ((p.stock || 0) <= (p.min_stock || 0)) {
            critical++;
          }
        });

        setStats({
          todaySales: todayTotal,
          monthSales: monthTotal,
          totalProfit: grandTotalSales - totalExpenses, // Very rough cash flow
          criticalStock: critical,
          todayTxCount: todayCount
        });

        setRecentSales(sales.slice(0, 5));

      } catch (error) {
        console.error("Dashboard fetch error:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [company]);

  if (loading) {
    return (
        <div className="max-w-7xl mx-auto px-4 py-8">
            <div className="mb-8 animate-pulse">
                <div className="h-8 bg-slate-200 rounded w-1/4 mb-2"></div>
                <div className="h-4 bg-slate-200 rounded w-1/3"></div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
                {[1,2,3,4].map(i => (
                    <div key={i} className="bg-white p-6 rounded-xl border border-slate-200 h-32 animate-pulse">
                        <div className="flex justify-between">
                            <div className="w-1/2 h-4 bg-slate-200 rounded"></div>
                            <div className="w-8 h-8 bg-slate-200 rounded"></div>
                        </div>
                        <div className="w-3/4 h-8 bg-slate-200 rounded mt-4"></div>
                    </div>
                ))}
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                 <div className="lg:col-span-2 h-64 bg-slate-100 rounded-xl animate-pulse"></div>
                 <div className="h-64 bg-slate-100 rounded-xl animate-pulse"></div>
            </div>
        </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 pb-24">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-slate-900">Genel Bakış</h1>
        <p className="text-slate-500">Hoşgeldiniz, işletmenizin durumu aşağıdadır.</p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        
        {/* Today Sales */}
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm flex flex-col justify-between">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-slate-500 text-sm font-medium">Bugünkü Satış</p>
              <h3 className="text-2xl font-bold text-slate-900 mt-1">
                ₺{stats.todaySales.toLocaleString('tr-TR', { minimumFractionDigits: 2 })}
              </h3>
            </div>
            <div className="p-2 bg-blue-50 rounded-lg text-blue-600">
              <TrendingUp className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-4 flex items-center text-sm text-slate-500">
            <ShoppingBag className="w-4 h-4 mr-1" />
            {stats.todayTxCount} işlem
          </div>
        </div>

        {/* Monthly Sales */}
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm flex flex-col justify-between">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-slate-500 text-sm font-medium">Bu Ay Satış</p>
              <h3 className="text-2xl font-bold text-slate-900 mt-1">
                ₺{stats.monthSales.toLocaleString('tr-TR', { minimumFractionDigits: 2 })}
              </h3>
            </div>
            <div className="p-2 bg-emerald-50 rounded-lg text-emerald-600">
              <DollarSign className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-4 flex items-center text-sm text-emerald-600">
            <ArrowUpRight className="w-4 h-4 mr-1" />
            Aktif
          </div>
        </div>

        {/* Cash Flow / Profit */}
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm flex flex-col justify-between">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-slate-500 text-sm font-medium">Net Nakit Akışı</p>
              <h3 className={`text-2xl font-bold mt-1 ${stats.totalProfit >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                {stats.totalProfit >= 0 ? '+' : ''}₺{stats.totalProfit.toLocaleString('tr-TR', { minimumFractionDigits: 2 })}
              </h3>
            </div>
            <div className="p-2 bg-purple-50 rounded-lg text-purple-600">
              <CreditCard className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-4 text-xs text-slate-400">
            (Toplam Satış - Toplam Gider)
          </div>
        </div>

        {/* Critical Stock */}
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm flex flex-col justify-between cursor-pointer hover:border-red-300 transition-colors" onClick={() => navigate('/products?filter=stock')}>
          <div className="flex justify-between items-start">
            <div>
              <p className="text-slate-500 text-sm font-medium">Kritik Stok</p>
              <h3 className="text-2xl font-bold text-red-600 mt-1">
                {stats.criticalStock}
              </h3>
            </div>
            <div className="p-2 bg-red-50 rounded-lg text-red-600">
              <AlertTriangle className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-4 text-sm text-red-600 font-medium">
            Ürün tükenmek üzere!
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Recent Transactions */}
        <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-6 border-b border-slate-100 flex justify-between items-center">
            <h2 className="font-bold text-slate-900">Son İşlemler</h2>
            <button onClick={() => navigate('/sales')} className="text-sm text-blue-600 hover:text-blue-700 font-medium">Tümünü Gör</button>
          </div>
          <div className="divide-y divide-slate-100">
            {recentSales.length === 0 ? (
              <p className="p-6 text-slate-500 text-sm">Henüz işlem yok.</p>
            ) : (
              recentSales.map((sale) => (
                <div key={sale.id} className="p-4 flex items-center justify-between hover:bg-slate-50 transition-colors">
                   <div className="flex items-center gap-3">
                     <div className="w-10 h-10 rounded-full bg-blue-50 flex items-center justify-center text-blue-600">
                       <ShoppingBag className="w-5 h-5" />
                     </div>
                     <div>
                       <p className="text-sm font-medium text-slate-900">Sipariş #{sale.order_number || sale.id.slice(0,6)}</p>
                       <p className="text-xs text-slate-500">
                         {sale.customer_name || 'Misafir'} • {sale.payment_method === 'cash' ? 'Nakit' : 'Kredi Kartı'}
                       </p>
                     </div>
                   </div>
                   <div className="text-right">
                     <p className="font-bold text-slate-900">₺{sale.total_amount?.toLocaleString('tr-TR')}</p>
                     <p className="text-xs text-slate-400">
                        {sale.createdAt?.seconds ? new Date(sale.createdAt.seconds * 1000).toLocaleTimeString('tr-TR', {hour:'2-digit', minute:'2-digit'}) : '-'}
                     </p>
                   </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Quick Actions */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 h-fit">
          <h2 className="font-bold text-slate-900 mb-4">Hızlı İşlemler</h2>
          <div className="space-y-3">
            <button onClick={() => navigate('/sales?tab=pos')} className="w-full flex items-center gap-3 p-3 rounded-lg border border-slate-200 hover:border-blue-500 hover:bg-blue-50 transition-all group text-left">
              <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center group-hover:bg-blue-600 group-hover:text-white transition-colors">
                <ShoppingBag className="w-4 h-4" />
              </div>
              <span className="text-sm font-medium text-slate-700 group-hover:text-blue-700">Yeni Satış Yap</span>
            </button>
            <button onClick={() => navigate('/products')} className="w-full flex items-center gap-3 p-3 rounded-lg border border-slate-200 hover:border-emerald-500 hover:bg-emerald-50 transition-all group text-left">
              <div className="w-8 h-8 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center group-hover:bg-emerald-600 group-hover:text-white transition-colors">
                <Package className="w-4 h-4" />
              </div>
              <span className="text-sm font-medium text-slate-700 group-hover:text-emerald-700">Ürün Ekle / Düzenle</span>
            </button>
            <button onClick={() => navigate('/financials')} className="w-full flex items-center gap-3 p-3 rounded-lg border border-slate-200 hover:border-purple-500 hover:bg-purple-50 transition-all group text-left">
              <div className="w-8 h-8 rounded-full bg-purple-100 text-purple-600 flex items-center justify-center group-hover:bg-purple-600 group-hover:text-white transition-colors">
                <DollarSign className="w-4 h-4" />
              </div>
              <span className="text-sm font-medium text-slate-700 group-hover:text-purple-700">Gider Ekle</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
