import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import ProductsPage from './pages/ProductsPage';
import SalesPage from './pages/SalesPage';
import MarketplaceOrderEntryPage from './pages/MarketplaceOrderEntryPage';
import FinancialsPage from './pages/FinancialsPage';
import XMLImportPage from './pages/XMLImportPage';
import CustomersPage from './pages/CustomersPage';
import BarcodePage from './pages/BarcodePage';
import SettingsPage from './pages/SettingsPage';
import Navbar from './components/Navbar';
import CompanySetupPage from './pages/CompanySetupPage';

function AppContent() {
  const { user, company, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 to-slate-800 flex items-center justify-center">
        <div className="text-white text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-emerald-400 mx-auto mb-4"></div>
          <p>Yükleniyor...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <LoginPage />;
  }

  if (!company) {
    return <CompanySetupPage />;
  }

  return (
    <div className="min-h-screen bg-slate-50 pb-32">
      <Navbar />
      <div className="pt-16">
        <Routes>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/products" element={<ProductsPage />} />
          <Route path="/sales" element={<SalesPage />} />
          <Route path="/financials" element={<FinancialsPage />} />
          <Route path="/customers" element={<CustomersPage />} />
          <Route path="/barcode" element={<BarcodePage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/expenses" element={<Navigate to="/financials" replace />} />
          <Route path="/bank-accounts" element={<Navigate to="/financials" replace />} />
          <Route path="/marketplace-orders/new" element={<MarketplaceOrderEntryPage />} />
          <Route path="/xml-import" element={<XMLImportPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppContent />
      </AuthProvider>
    </BrowserRouter>
  );
}
