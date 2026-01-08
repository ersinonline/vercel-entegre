import { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useNavigate } from 'react-router-dom';
import { TrendingUp, AlertTriangle, Package, DollarSign, ShoppingCart, Plus } from 'lucide-react';
import {
  listSales,
  listExpenses,
  listProducts,
} from '../lib/firestoreRepo';

export default function DashboardPage() {
  const { company } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState({
    todaySales: 0,
    weekSales: 0,
    weekExpenses: 0,
    profit: 0,
    profitMargin: 0,
    criticalStocks: 0,
    topProducts: [] as any[],
  });

  useEffect(() => {
    const fetchStats = async () => {
      if (!company) return;

      const today = new Date();
      const firstDayOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
      const weekAgo = new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000);

      const [salesData, expensesData, productsData] = await Promise.all([
        listSales(company.id),
        listExpenses(company.id),
        listProducts(company.id),
      ]);

      const todaySales = salesData
        .filter((s: any) => {
          const d = s.createdAt?.seconds ? new Date(s.createdAt.seconds * 1000) : new Date(s.createdAt || Date.now());
          return d.toDateString() === today.toDateString();
        })
        .reduce((sum: number, s: any) => sum + (s.total_amount || 0), 0);

      const weekSales = salesData
        .filter((s: any) => {
          const d = s.createdAt?.seconds ? new Date(s.createdAt.seconds * 1000) : new Date(s.createdAt || Date.now());
          return d >= weekAgo;
        })
        .reduce((sum: number, s: any) => sum + (s.total_amount || 0), 0);

      const weekExpenses = expensesData
        .filter((e: any) => {
          const d = e.date ? new Date(e.date) : (e.created_at?.seconds ? new Date(e.created_at.seconds * 1000) : new Date());
          return d >= weekAgo;
        })
        .reduce((sum: number, e: any) => sum + (e.amount || 0), 0);

      // Profit Calculation (This Month)
      // Filter sales for this month
      const monthlySales = salesData.filter((s: any) => {
         const d = s.createdAt?.seconds ? new Date(s.createdAt.seconds * 1000) : new Date(s.createdAt || Date.now());
         return d >= firstDayOfMonth;
      });

      // Sum of profit from sales (Income = Profit)
      // Note: In new logic, 'profit' field in sales document holds the Net Profit
      const monthlyProfitFromSales = monthlySales.reduce((sum: number, s: any) => sum + (s.profit || 0), 0);
      const monthlyRevenue = monthlySales.reduce((sum: number, s: any) => sum + (s.total_amount || 0), 0);

      // Deduct other expenses (Non-product costs) if any
      // For now, we assume 'profit' field in sale is the net profit.
      // If there are general expenses (rent, bills) in expenses table not linked to sales?
      // We should check expenses table.
      // But user said "Satış olduğunda... net kar gelir olarak kaydedilsin".
      // Let's use the 'profit' from sales as the base.
      // If we want to be more precise, we could subtract 'general' expenses.
      // Let's stick to Sales Profit for "Kâr Oranı" context usually implies Sales Margin.
      
      const profit = monthlyProfitFromSales;
      const profitMargin = monthlyRevenue > 0 ? (profit / monthlyRevenue) * 100 : 0;

      const criticalProducts = productsData
        .filter((p: any) => (p.stock || 0) <= (p.min_stock || 0))
        .sort((a: any, b: any) => (a.stock || 0) - (b.stock || 0));

      setStats({
        todaySales,
        weekSales,
        weekExpenses,
        profit,
        profitMargin,
        criticalStocks: criticalProducts.length,
        topProducts: criticalProducts.slice(0, 5),
      });

      // no-op
    };

    fetchStats();
  }, [company]);

  const statCards = [
    {
      label: 'Bugün Satış',
      value: `₺${stats.todaySales.toLocaleString('tr-TR', {
        minimumFractionDigits: 2,
      })}`,
      icon: ShoppingCart,
      color: 'emerald',
    },
    {
      label: 'Haftalık Satış',
      value: `₺${stats.weekSales.toLocaleString('tr-TR', {
        minimumFractionDigits: 2,
      })}`,
      icon: TrendingUp,
      color: 'blue',
    },
    {
      label: 'Haftalık Gider',
      value: `₺${stats.weekExpenses.toLocaleString('tr-TR', {
        minimumFractionDigits: 2,
      })}`,
      icon: DollarSign,
      color: 'red',
    },
    {
      label: 'Bu Ayki Kâr',
      value: `₺${stats.profit.toLocaleString('tr-TR', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })} (%${stats.profitMargin.toFixed(1)})`,
      icon: TrendingUp,
      color: 'blue',
    },
    {
      label: 'Kritik Stok',
      value: stats.criticalStocks.toString(),
      icon: AlertTriangle,
      color: 'orange',
    },
  ];

  const colorMap = {
    emerald: 'from-emerald-50 to-emerald-100 text-emerald-700 border-emerald-200',
    blue: 'from-blue-50 to-blue-100 text-blue-700 border-blue-200',
    red: 'from-red-50 to-red-100 text-red-700 border-red-200',
    orange: 'from-orange-50 to-orange-100 text-orange-700 border-orange-200',
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <h1 className="text-3xl font-bold text-slate-900 mb-8">Anasayfa</h1>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        {statCards.map((card, idx) => {
          const Icon = card.icon;
          const colorClass =
            colorMap[card.color as keyof typeof colorMap];

          return (
            <div
              key={idx}
              className={`bg-gradient-to-br ${colorClass} border rounded-lg p-6`}
            >
              <div className="flex justify-between items-start">
                <div>
                  <p className="text-sm font-medium opacity-75">{card.label}</p>
                  <p className="text-2xl font-bold mt-2">{card.value}</p>
                </div>
                <Icon className="w-8 h-8 opacity-50" />
              </div>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2">
          <div className="bg-white rounded-lg shadow-sm border border-slate-200 p-6">
            <h2 className="text-lg font-semibold text-slate-900 mb-4">
              Hızlı İşlemler
            </h2>

            <div className="grid grid-cols-2 gap-4">
              <button 
                onClick={() => navigate('/pos')}
                className="flex items-center gap-3 px-4 py-3 border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
              >
                <Plus className="w-5 h-5 text-emerald-600" />
                <div className="text-left">
                  <p className="font-semibold text-slate-900 text-sm">Fiziksel Satış</p>
                  <p className="text-xs text-slate-500">Kasa işlemi yap</p>
                </div>
              </button>

              <button 
                onClick={() => navigate('/marketplace-orders')}
                className="flex items-center gap-3 px-4 py-3 border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
              >
                <Plus className="w-5 h-5 text-blue-600" />
                <div className="text-left">
                  <p className="font-semibold text-slate-900 text-sm">Pazaryeri Sipariş</p>
                  <p className="text-xs text-slate-500">Yeni sipariş ekle</p>
                </div>
              </button>

              <button 
                onClick={() => navigate('/expenses')}
                className="flex items-center gap-3 px-4 py-3 border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
              >
                <Plus className="w-5 h-5 text-orange-600" />
                <div className="text-left">
                  <p className="font-semibold text-slate-900 text-sm">Gider Ekle</p>
                  <p className="text-xs text-slate-500">Harcama kaydı</p>
                </div>
              </button>

              <button 
                onClick={() => navigate('/xml-import')}
                className="flex items-center gap-3 px-4 py-3 border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
              >
                <Plus className="w-5 h-5 text-purple-600" />
                <div className="text-left">
                  <p className="font-semibold text-slate-900 text-sm">XML Çek</p>
                  <p className="text-xs text-slate-500">Ürün güncelle</p>
                </div>
              </button>
            </div>
          </div>

          {stats.criticalStocks > 0 && (
            <div className="mt-6 bg-orange-50 border border-orange-200 rounded-lg p-6">
              <div className="flex gap-4">
                <AlertTriangle className="w-6 h-6 text-orange-600 flex-shrink-0" />
                <div>
                  <h3 className="font-semibold text-orange-900">Stok Uyarısı</h3>
                  <p className="text-orange-800 text-sm mt-1">
                    {stats.criticalStocks} ürünün stok seviyesi kritik eşiğin altında
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="bg-white rounded-lg shadow-sm border border-slate-200 p-6">
          <h2 className="text-lg font-semibold text-slate-900 mb-4 flex items-center gap-2">
            <Package className="w-5 h-5" />
            Düşük Stok Ürünleri
          </h2>

          <div className="space-y-3">
            {stats.topProducts.length === 0 ? (
              <p className="text-slate-500 text-sm">Ürün yok</p>
            ) : (
              stats.topProducts.map((product) => (
                <div
                  key={product.id}
                  className="flex justify-between items-center p-3 bg-slate-50 rounded-lg"
                >
                  <div>
                    <p className="font-medium text-slate-900 text-sm">
                      {product.name}
                    </p>
                    <p className="text-xs text-slate-500">
                      Min: {product.min_stock}
                    </p>
                  </div>
                  <span className="text-lg font-bold text-red-600">
                    {product.stock}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
