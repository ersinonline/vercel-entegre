import { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { LogOut } from 'lucide-react';

export default function CompanySetupPage() {
  const { user, createCompany, signOut } = useAuth();
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    try {
      await createCompany(name.trim());
    } catch (err) {
      console.error('Company create error', err);
      alert('Şirket oluşturulamadı');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 to-slate-800 flex items-center justify-center px-4">
      <div className="w-full max-w-md bg-white rounded-xl shadow-lg p-6">
        <div className="mb-4">
          <h1 className="text-xl font-semibold text-slate-900">Şirket Oluştur</h1>
          <p className="text-slate-600 text-sm mt-1">
            {user?.email} kullanıcısı için şirket bilgisi bulunamadı. Lütfen bir şirket adı girin.
          </p>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Şirket Adı</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
              placeholder="Örn: ABC Ticaret Ltd."
              required
            />
          </div>
          <button
            type="submit"
            disabled={busy || !name.trim()}
            className="w-full px-4 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 disabled:bg-slate-300 transition-colors"
          >
            {busy ? 'Oluşturuluyor...' : 'Şirketi Oluştur'}
          </button>
        </form>
        <button
          onClick={signOut}
          className="mt-4 w-full px-4 py-2 bg-slate-100 text-slate-700 rounded-lg hover:bg-slate-200 transition-colors flex items-center justify-center gap-2"
        >
          <LogOut className="w-4 h-4" />
          Çıkış Yap
        </button>
      </div>
    </div>
  );
}
