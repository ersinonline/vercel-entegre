import { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { doc, updateDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Save, AlertCircle, CheckCircle } from 'lucide-react';

export default function SettingsPage() {
  const { company } = useAuth();
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState('');
  
  const [trendyol, setTrendyol] = useState({
    supplierId: '',
    apiKey: '',
    apiSecret: '',
  });
  const [pazarama, setPazarama] = useState({
    apiKey: '',
    secretKey: '',
    supplierId: '',
  });

  useEffect(() => {
    if (company) {
      setTrendyol({
        supplierId: (company as any).trendyol_supplier_id || '',
        apiKey: (company as any).trendyol_api_key || '',
        apiSecret: (company as any).trendyol_api_secret || '',
      });
      setPazarama({
        apiKey: (company as any).pazarama_client_id || '',
        secretKey: (company as any).pazarama_client_secret || '',
        supplierId: (company as any).pazarama_supplier_id || '',
      });
    }
  }, [company]);

  const handleSaveTrendyol = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!company) return;
    setLoading(true);
    setSuccess('');

    try {
      const companyRef = doc(db, 'companies', company.id);
      await updateDoc(companyRef, {
        trendyol_supplier_id: trendyol.supplierId,
        trendyol_api_key: trendyol.apiKey,
        trendyol_api_secret: trendyol.apiSecret,
      });
      setSuccess('Trendyol ayarları kaydedildi.');
    } catch (error) {
      console.error('Error saving trendyol settings:', error);
      alert('Trendyol ayarları kaydedilirken hata oluştu.');
    } finally {
      setLoading(false);
    }
  };

  const handleSavePazarama = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!company) return;
    setLoading(true);
    setSuccess('');

    try {
      const companyRef = doc(db, 'companies', company.id);
      await updateDoc(companyRef, {
        pazarama_base_url: 'https://isortagimapi.pazarama.com',
        pazarama_client_id: pazarama.apiKey,
        pazarama_client_secret: pazarama.secretKey,
        pazarama_supplier_id: pazarama.supplierId,
      });
      setSuccess('Pazarama ayarları kaydedildi.');
    } catch (error) {
      console.error('Error saving pazarama settings:', error);
      alert('Pazarama ayarları kaydedilirken hata oluştu.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <h1 className="text-3xl font-bold text-slate-900 mb-8">Ayarlar</h1>

      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
        <h2 className="text-lg font-semibold text-slate-900 mb-4 border-b pb-2">Trendyol Entegrasyonu</h2>
        
        {success && (
          <div className="mb-4 p-3 bg-emerald-50 text-emerald-700 rounded-lg flex items-center gap-2">
            <CheckCircle className="w-5 h-5" />
            {success}
          </div>
        )}

        <div className="bg-blue-50 border border-blue-100 p-4 rounded-lg mb-6 text-sm text-blue-800 flex items-start gap-2">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <p>
            Trendyol Satıcı Paneli {'>'} Hesap Bilgilerim {'>'} Entegrasyon Bilgileri sayfasından bu bilgilere ulaşabilirsiniz.
          </p>
        </div>

        <form onSubmit={handleSaveTrendyol} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Satıcı ID (Supplier ID)</label>
            <input
              type="text"
              value={trendyol.supplierId}
              onChange={(e) => setTrendyol({ ...trendyol, supplierId: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
              placeholder="Örn: 123456"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">API Key</label>
            <input
              type="text"
              value={trendyol.apiKey}
              onChange={(e) => setTrendyol({ ...trendyol, apiKey: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">API Secret</label>
            <input
              type="password"
              value={trendyol.apiSecret}
              onChange={(e) => setTrendyol({ ...trendyol, apiSecret: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div className="pt-4 flex justify-end">
            <button
              type="submit"
              disabled={loading}
              className="flex items-center gap-2 px-6 py-2 bg-slate-900 text-white rounded-lg hover:bg-slate-800 disabled:opacity-50 transition-colors"
            >
              <Save className="w-4 h-4" />
              {loading ? 'Kaydediliyor...' : 'Kaydet'}
            </button>
          </div>
        </form>
      </div>
      
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 mt-8">
        <h2 className="text-lg font-semibold text-slate-900 mb-4 border-b pb-2">Pazarama Entegrasyonu</h2>
        <div className="bg-blue-50 border border-blue-100 p-4 rounded-lg mb-6 text-sm text-blue-800 flex items-start gap-2">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <div className="space-y-1">
            <p className="font-semibold">Bilgilendirme:</p>
            <p>
              Pazarama panelinden aldığınız <strong>API Key</strong> ve <strong>API Secret</strong> bilgilerini giriniz. (Teknik olarak Client ID ve Client Secret alanlarına karşılık gelir).
            </p>
            <p>
              Base URL sistem tarafından otomatik tanımlanmıştır (https://isortagimapi.pazarama.com).
            </p>
          </div>
        </div>
        <form onSubmit={handleSavePazarama} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Satıcı ID (Supplier ID)</label>
            <input
              type="text"
              value={pazarama.supplierId}
              onChange={(e) => setPazarama({ ...pazarama, supplierId: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
              placeholder="Örn: 12345"
            />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">API Key (Client ID)</label>
              <input
                type="text"
                value={pazarama.apiKey}
                onChange={(e) => setPazarama({ ...pazarama, apiKey: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                placeholder="x-x-x-x-x"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">API Secret (Client Secret)</label>
              <input
                type="password"
                value={pazarama.secretKey}
                onChange={(e) => setPazarama({ ...pazarama, secretKey: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                placeholder="****************"
              />
            </div>
          </div>
          
          <div className="pt-4 flex justify-end">
            <button
              type="submit"
              disabled={loading}
              className="flex items-center gap-2 px-6 py-2 bg-slate-900 text-white rounded-lg hover:bg-slate-800 disabled:opacity-50 transition-colors"
            >
              <Save className="w-4 h-4" />
              {loading ? 'Kaydediliyor...' : 'Kaydet'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
