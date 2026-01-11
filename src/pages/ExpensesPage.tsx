import { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { Plus, Trash2, ArrowDown, ArrowUp, DollarSign, CreditCard } from 'lucide-react';
import {
  listExpenses,
  insertExpense,
  deleteExpense,
  listIncomes,
  insertIncome,
  deleteIncome,
  listBankAccounts,
  updateBankAccountBalance,
} from '../lib/firestoreRepo';

const EXPENSE_CATEGORIES = ['Kira', 'Kargo', 'Reklam', 'Muhasebe', 'Ürün Alımı', 'Elektrik', 'Su', 'İnternet', 'Personel', 'Vergi', 'Diğer'];
const INCOME_CATEGORIES = ['Satış', 'Hizmet', 'Kira Geliri', 'Faiz', 'Yatırım', 'Diğer'];

interface TransactionItem {
  id?: string;
  category: string;
  amount: number;
  date: string;
  description?: string;
  bankAccountId?: string;
}

export default function ExpensesPage() {
  const { company } = useAuth();
  const [expenses, setExpenses] = useState<any[]>([]);
  const [incomes, setIncomes] = useState<any[]>([]);
  const [bankAccounts, setBankAccounts] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<'expenses' | 'incomes'>('expenses');
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [dateFrom, setDateFrom] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 30);
    return d.toISOString().split('T')[0];
  });
  const [dateTo, setDateTo] = useState(new Date().toISOString().split('T')[0]);

  const [formData, setFormData] = useState<TransactionItem>({
    category: 'Kargo',
    amount: 0,
    date: new Date().toISOString().split('T')[0],
    description: '',
    bankAccountId: '',
  });

  useEffect(() => {
    fetchData();
  }, [company]);

  const fetchData = async () => {
    if (!company) return;
    setLoading(true);

    const [expensesRes, incomesRes, bankRes] = await Promise.all([
      listExpenses(company.id),
      listIncomes(company.id),
      listBankAccounts(company.id),
    ]);

    setExpenses(expensesRes);
    setIncomes(incomesRes);
    setBankAccounts(bankRes);
    setLoading(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!company) return;

    try {
      if (activeTab === 'expenses') {
        await insertExpense(company.id, {
          company_id: company.id,
          category: formData.category,
          amount: formData.amount,
          description: formData.description,
          expense_date: formData.date,
          bank_account_id: formData.bankAccountId || null,
          date: formData.date,
        });

        // Update Bank Balance (Decrease)
        if (formData.bankAccountId) {
          const account = bankAccounts.find(a => a.id === formData.bankAccountId);
          if (account) {
            const newBalance = (account.current_balance || 0) - formData.amount;
            await updateBankAccountBalance(company.id, formData.bankAccountId, newBalance);
          }
        }

      } else {
        await insertIncome(company.id, {
          company_id: company.id,
          category: formData.category,
          amount: formData.amount,
          description: formData.description,
          income_date: formData.date,
          bank_account_id: formData.bankAccountId || null,
          date: formData.date,
        });

        // Update Bank Balance (Increase)
        if (formData.bankAccountId) {
          const account = bankAccounts.find(a => a.id === formData.bankAccountId);
          if (account) {
            const newBalance = (account.current_balance || 0) + formData.amount;
            await updateBankAccountBalance(company.id, formData.bankAccountId, newBalance);
          }
        }
      }

      setShowForm(false);
      setFormData({
        category: activeTab === 'expenses' ? 'Kargo' : 'Satış',
        amount: 0,
        date: new Date().toISOString().split('T')[0],
        description: '',
        bankAccountId: '',
      });
      fetchData();
    } catch (error) {
      console.error('İşlem eklenirken hata:', error);
    }
  };

  const handleDelete = async (id: string, type: 'expense' | 'income') => {
    if (!confirm('Silmek istediğinize emin misiniz? (Banka bakiyesi geri alınmaz, manuel düzeltin)')) return;
    if (!company) return;

    if (type === 'expense') {
      await deleteExpense(company.id, id);
    } else {
      await deleteIncome(company.id, id);
    }
    fetchData();
  };

  const formatPrice = (price: number) => `₺${price.toLocaleString('tr-TR', { minimumFractionDigits: 2 })}`;

  const filteredExpenses = expenses.filter(e => {
    const d = e.expense_date || e.date;
    return d >= dateFrom && d <= dateTo;
  });

  const filteredIncomes = incomes.filter(i => {
    const d = i.income_date || i.date;
    return d >= dateFrom && d <= dateTo;
  });

  const items = activeTab === 'expenses' ? filteredExpenses : filteredIncomes;
  const categories = activeTab === 'expenses' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;
  const totalAmount = items.reduce((sum, item) => sum + item.amount, 0);

  // Category breakdown for chart
  const breakdown = items.reduce((acc, item) => {
    acc[item.category] = (acc[item.category] || 0) + item.amount;
    return acc;
  }, {} as Record<string, number>);
  
  const sortedBreakdown = (Object.entries(breakdown) as Array<[string, number]>).sort((a, b) => b[1] - a[1]);

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <div className="flex justify-between items-center mb-8">
        <h1 className="text-3xl font-bold text-slate-900">Gelir & Gider</h1>
        <button
          onClick={() => setShowForm(!showForm)}
          className={`flex items-center gap-2 px-4 py-2 text-white rounded-lg transition-colors ${
            activeTab === 'expenses' ? 'bg-red-600 hover:bg-red-700' : 'bg-emerald-600 hover:bg-emerald-700'
          }`}
        >
          <Plus className="w-5 h-5" />
          {activeTab === 'expenses' ? 'Gider Ekle' : 'Gelir Ekle'}
        </button>
      </div>

      <div className="flex gap-4 mb-8">
        <div className="flex-1">
          <label className="block text-sm font-medium text-slate-700 mb-1">Başlangıç Tarihi</label>
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <div className="flex-1">
          <label className="block text-sm font-medium text-slate-700 mb-1">Bitiş Tarihi</label>
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
      </div>

      <div className="flex gap-4 mb-8">
        <button
          onClick={() => setActiveTab('expenses')}
          className={`flex items-center gap-2 px-6 py-3 rounded-lg font-medium transition-colors border ${
            activeTab === 'expenses'
              ? 'bg-red-50 text-red-700 border-red-200'
              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
          }`}
        >
          <ArrowDown className="w-5 h-5" />
          Giderler
        </button>
        <button
          onClick={() => setActiveTab('incomes')}
          className={`flex items-center gap-2 px-6 py-3 rounded-lg font-medium transition-colors border ${
            activeTab === 'incomes'
              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
          }`}
        >
          <ArrowUp className="w-5 h-5" />
          Gelirler
        </button>
      </div>

      {showForm && (
        <div className="bg-white rounded-lg shadow-sm border border-slate-200 p-6 mb-8">
          <h2 className="text-lg font-semibold text-slate-900 mb-6">
            {activeTab === 'expenses' ? 'Yeni Gider' : 'Yeni Gelir'}
          </h2>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Kategori</label>
                <select
                  value={formData.category}
                  onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {categories.map((cat) => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Tutar</label>
                <input
                  type="number"
                  step="0.01"
                  value={formData.amount}
                  onChange={(e) => setFormData({ ...formData, amount: parseFloat(e.target.value) })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Tarih</label>
                <input
                  type="date"
                  value={formData.date}
                  onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Açıklama</label>
              <textarea
                value={formData.description || ''}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                rows={2}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Banka Hesabı (Opsiyonel - Bakiye Güncellenir)</label>
              <div className="relative">
                <select
                  value={formData.bankAccountId || ''}
                  onChange={(e) => setFormData({ ...formData, bankAccountId: e.target.value })}
                  className="w-full pl-10 pr-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 appearance-none"
                >
                  <option value="">Seçim yapınız...</option>
                  {bankAccounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.bank_name} - {acc.account_name} ({formatPrice(acc.current_balance)})
                    </option>
                  ))}
                </select>
                <CreditCard className="w-5 h-5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              </div>
            </div>

            <div className="flex gap-3 justify-end pt-4">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
              >
                İptal
              </button>
              <button
                type="submit"
                className={`px-4 py-2 text-white rounded-lg transition-colors ${activeTab === 'expenses' ? 'bg-red-600 hover:bg-red-700' : 'bg-emerald-600 hover:bg-emerald-700'}`}
              >
                Kaydet
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2">
          <div className="bg-white rounded-lg shadow-sm border border-slate-200 overflow-hidden">
            <div className="p-4 bg-slate-50 border-b border-slate-200 flex justify-between items-center">
              <h3 className="font-semibold text-slate-900">İşlem Listesi</h3>
              <span className="text-sm text-slate-500">{items.length} Kayıt</span>
            </div>
            <div className="divide-y divide-slate-100">
              {loading ? (
                <div className="p-8 text-center text-slate-500">Yükleniyor...</div>
              ) : items.length === 0 ? (
                <div className="p-8 text-center text-slate-500">Bu tarih aralığında kayıt bulunamadı</div>
              ) : (
                items.map((item) => (
                  <div key={item.id} className="p-4 flex justify-between items-center hover:bg-slate-50 transition-colors">
                    <div className="flex items-center gap-4">
                      <div className={`w-10 h-10 rounded-full flex items-center justify-center ${activeTab === 'expenses' ? 'bg-red-100 text-red-600' : 'bg-emerald-100 text-emerald-600'}`}>
                        <DollarSign className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="font-medium text-slate-900">{item.category}</p>
                        <p className="text-xs text-slate-500">
                          {new Date(activeTab === 'expenses' ? (item.expense_date || item.date) : (item.income_date || item.date)).toLocaleDateString('tr-TR')}
                          {item.description && ` • ${item.description}`}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-4">
                      <p className={`font-bold ${activeTab === 'expenses' ? 'text-red-600' : 'text-emerald-600'}`}>
                        {formatPrice(item.amount)}
                      </p>
                      <button
                        onClick={() => handleDelete(item.id, activeTab === 'expenses' ? 'expense' : 'income')}
                        className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        <div>
          <div className="bg-white rounded-lg shadow-sm border border-slate-200 p-6 mb-6">
            <h3 className="font-semibold text-slate-900 mb-2">Toplam {activeTab === 'expenses' ? 'Gider' : 'Gelir'}</h3>
            <p className={`text-3xl font-bold ${activeTab === 'expenses' ? 'text-red-600' : 'text-emerald-600'}`}>
              {formatPrice(totalAmount)}
            </p>
            <p className="text-xs text-slate-500 mt-1">Seçili tarih aralığı için</p>
          </div>

          <div className="bg-white rounded-lg shadow-sm border border-slate-200 p-6">
            <h3 className="font-semibold text-slate-900 mb-4">Kategori Dağılımı</h3>
            <div className="space-y-4">
              {sortedBreakdown.map(([cat, amount]) => {
                const percent = totalAmount > 0 ? (amount / totalAmount) * 100 : 0;
                return (
                  <div key={cat}>
                    <div className="flex justify-between text-sm mb-1">
                      <span className="text-slate-700">{cat}</span>
                      <span className="font-medium text-slate-900">{formatPrice(amount)}</span>
                    </div>
                    <div className="w-full bg-slate-100 rounded-full h-2">
                      <div
                        className={`h-2 rounded-full ${activeTab === 'expenses' ? 'bg-red-500' : 'bg-emerald-500'}`}
                        style={{ width: `${percent}%` }}
                      ></div>
                    </div>
                  </div>
                );
              })}
              {sortedBreakdown.length === 0 && (
                <p className="text-sm text-slate-500">Veri yok</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
