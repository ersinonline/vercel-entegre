import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  BarChart3, Package, ShoppingCart, DollarSign,
  LogOut, Users, Search
} from 'lucide-react';
import CommandPalette from './CommandPalette';

export default function Navbar() {
  const { company, user, signOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [paletteOpen, setPaletteOpen] = useState(false);

  const handleSignOut = async () => {
    try {
      await signOut();
    } catch (error) {
      console.error('Sign out error:', error);
    }
  };

  const navItems = [
    { path: '/', label: 'Anasayfa', icon: BarChart3 },
    { path: '/sales?tab=pos', label: 'Satışlar', icon: ShoppingCart },
    { path: '/products', label: 'Ürünler', icon: Package },
    { path: '/financials', label: 'Finans', icon: DollarSign },
    { path: '/customers', label: 'Müşteriler', icon: Users },
  ];

  const paletteItems = useMemo(
    () => [
      { id: 'home', label: 'Anasayfa', description: 'Genel özet', href: '/', icon: BarChart3, keywords: ['dashboard'] },
      { id: 'sales', label: 'Satışlar', description: 'POS satışları', href: '/sales?tab=pos', icon: ShoppingCart, keywords: ['pos'] },
      { id: 'marketplace', label: 'Pazaryeri Siparişleri', description: 'Trendyol/Pazarama', href: '/sales?tab=marketplace', icon: ShoppingCart, keywords: ['trendyol', 'pazarama'] },
      { id: 'products', label: 'Ürünler', description: 'Ürün listesi', href: '/products', icon: Package, keywords: ['stok'] },
      { id: 'barcode', label: 'Barkod Yazdır', description: 'Ürün barkodları', href: '/barcode', icon: Package, keywords: ['etiket', 'print'] },
      { id: 'financials', label: 'Finans', description: 'Gelir / gider', href: '/financials', icon: DollarSign, keywords: ['gider', 'gelir'] },
      { id: 'customers', label: 'Müşteriler', description: 'Müşteri listesi', href: '/customers', icon: Users, keywords: ['cari'] },
    ],
    []
  );

  useEffect(() => {
    if (!paletteOpen) return;
    const body = document.body;
    const prev = body.style.overflow;
    body.style.overflow = 'hidden';
    return () => {
      body.style.overflow = prev;
    };
  }, [paletteOpen]);

  return (
    <>
      {/* Desktop Navbar */}
      <nav className="fixed top-0 left-0 right-0 h-16 bg-gradient-to-r from-slate-900 to-slate-800 border-b border-slate-700 z-[100] hidden md:flex">
        <div className="w-full max-w-7xl mx-auto px-6 flex items-center justify-between">
          <div className="flex items-center gap-8 shrink-0">
            <div className="flex flex-col cursor-pointer" onClick={() => navigate('/')}>
              <h1 className="text-white font-bold text-lg">{company?.name || 'SaaS POS'}</h1>
              <p className="text-slate-400 text-xs">{user?.email}</p>
            </div>
          </div>

          <div className="flex items-center justify-center gap-2 flex-1 px-8 overflow-x-auto no-scrollbar">
            {navItems.map(({ path, label, icon: Icon }) => (
              <button
                key={path}
                onClick={() => navigate(path)}
                className={`px-3 py-2 rounded-lg flex items-center gap-2 text-sm transition-colors whitespace-nowrap ${
                  (location.pathname === path.split('?')[0]) || 
                  (path.includes('/sales') && (location.pathname === '/sales' || location.pathname.startsWith('/marketplace-orders')))
                    ? 'bg-emerald-500 text-white'
                    : 'text-slate-300 hover:text-white hover:bg-slate-700'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{label}</span>
              </button>
            ))}
          </div>

          <div className="flex justify-end shrink-0">
            <button
              onClick={() => setPaletteOpen(true)}
              className="flex items-center gap-2 px-4 py-2 rounded-lg text-slate-300 hover:text-white hover:bg-slate-700 transition-colors mr-2"
              title="Ara (Ctrl/⌘ + K)"
            >
              <Search className="w-4 h-4" />
              <span className="text-sm">Ara</span>
              <span className="text-[11px] px-2 py-0.5 rounded bg-slate-700 text-slate-200">⌘K</span>
            </button>
            <button
                onClick={handleSignOut}
                className="flex items-center gap-2 px-4 py-2 rounded-lg text-slate-300 hover:text-white hover:bg-slate-700 transition-colors"
            >
                <LogOut className="w-4 h-4" />
                <span className="text-sm">Çıkış</span>
            </button>
          </div>
        </div>
      </nav>

      {/* Mobile Bottom Navigation */}
      <div className="md:hidden fixed top-0 left-0 right-0 h-16 bg-white border-b border-slate-200 z-50 flex items-center justify-between px-4 shadow-sm">
        <div className="flex flex-col">
            <h1 className="text-slate-900 font-bold text-lg">{company?.name || 'SaaS POS'}</h1>
            <p className="text-slate-500 text-xs">{user?.email}</p>
        </div>
      </div>

      <nav className="fixed bottom-0 left-0 right-0 h-16 bg-white border-t border-slate-200 z-[60] flex md:hidden items-center justify-around px-2 shadow-lg pb-safe">
        {navItems.map(({ path, label, icon: Icon }) => (
          <button
            key={path}
            onClick={() => navigate(path)}
            className={`flex flex-col items-center justify-center w-full h-full space-y-1 ${
              (location.pathname === path.split('?')[0]) || 
              (path.includes('/sales') && (location.pathname === '/sales' || location.pathname.startsWith('/marketplace-orders')))
                ? 'text-emerald-600'
                : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            <Icon className="w-5 h-5" />
            <span className="text-[10px] font-medium">{label}</span>
          </button>
        ))}
        <button
            onClick={handleSignOut}
            className="flex flex-col items-center justify-center w-full h-full space-y-1 text-red-500 hover:text-red-700"
        >
            <LogOut className="w-5 h-5" />
            <span className="text-[10px] font-medium">Çıkış</span>
        </button>
      </nav>
      <CommandPalette open={paletteOpen} setOpen={setPaletteOpen} items={paletteItems} />
    </>
  );
}
