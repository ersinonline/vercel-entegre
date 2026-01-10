import { useState, useEffect } from 'react';
import POSPage from './POSPage';
import OrdersPage from './OrdersPage';
import InvoicesPage from './InvoicesPage';
import ReturnsPage from './ReturnsPage';
import MarketplaceOrdersPage from './MarketplaceOrdersPage';
import { ShoppingCart, Package, FileText, RotateCcw, Globe } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';

export default function SalesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState(searchParams.get('tab') || 'pos');

  useEffect(() => {
    const tab = searchParams.get('tab');
    if (tab) setActiveTab(tab);
  }, [searchParams]);

  const handleTabChange = (tab: string) => {
    setActiveTab(tab);
    setSearchParams({ tab });
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 pb-24">
      {/* Tabs */}
      <div className="flex bg-white rounded-lg p-1 shadow-sm border border-slate-200 mb-6 w-full md:w-fit mx-auto overflow-x-auto">
        <button
          onClick={() => handleTabChange('pos')}
          className={`flex items-center gap-2 px-6 py-2.5 rounded-md font-medium text-sm transition-all whitespace-nowrap ${
            activeTab === 'pos'
              ? 'bg-slate-900 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          <ShoppingCart className="w-4 h-4" />
          Kasa
        </button>
        <button
          onClick={() => handleTabChange('marketplace')}
          className={`flex items-center gap-2 px-6 py-2.5 rounded-md font-medium text-sm transition-all whitespace-nowrap ${
            activeTab === 'marketplace'
              ? 'bg-slate-900 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          <Globe className="w-4 h-4" />
          Pazaryeri
        </button>
        <button
          onClick={() => handleTabChange('orders')}
          className={`flex items-center gap-2 px-6 py-2.5 rounded-md font-medium text-sm transition-all whitespace-nowrap ${
            activeTab === 'orders'
              ? 'bg-slate-900 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          <Package className="w-4 h-4" />
          Siparişler
        </button>
        <button
          onClick={() => handleTabChange('invoices')}
          className={`flex items-center gap-2 px-6 py-2.5 rounded-md font-medium text-sm transition-all whitespace-nowrap ${
            activeTab === 'invoices'
              ? 'bg-slate-900 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          <FileText className="w-4 h-4" />
          Faturalar
        </button>
        <button
          onClick={() => handleTabChange('returns')}
          className={`flex items-center gap-2 px-6 py-2.5 rounded-md font-medium text-sm transition-all whitespace-nowrap ${
            activeTab === 'returns'
              ? 'bg-slate-900 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          <RotateCcw className="w-4 h-4" />
          İade
        </button>
      </div>

      {/* Content */}
      <div className="bg-slate-50 rounded-xl min-h-[600px]">
        {activeTab === 'pos' && <POSPage />}
        {activeTab === 'marketplace' && <MarketplaceOrdersPage />}
        {activeTab === 'orders' && <OrdersPage />}
        {activeTab === 'invoices' && <InvoicesPage />}
        {activeTab === 'returns' && <ReturnsPage />}
      </div>
    </div>
  );
}