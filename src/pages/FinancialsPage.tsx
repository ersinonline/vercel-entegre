import { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { 
  Plus, Trash2, ArrowDown, ArrowUp, DollarSign, CreditCard, 
  ArrowRightLeft, AlertCircle, CheckCircle2, Building2, Wallet, Calendar, Eye, X, Printer
} from 'lucide-react';
import {
  listExpenses,
  insertExpense,
  deleteExpense,
  listIncomes,
  insertIncome,
  deleteIncome,
  listBankAccounts,
  insertBankAccount,
  deleteBankAccount,
  updateBankAccountBalance,
  listBankTransactions,
  insertBankTransaction,
  deleteBankTransaction,
  updateExpense,
  updateIncome,
  getSale,
  listSaleItems
} from '../lib/firestoreRepo';

const EXPENSE_CATEGORIES = ['Kira', 'Kargo', 'Reklam', 'Muhasebe', 'Ürün Alımı', 'Elektrik', 'Su', 'İnternet', 'Personel', 'Vergi', 'Diğer'];
const INCOME_CATEGORIES = ['Satış', 'Hizmet', 'Kira Geliri', 'Faiz', 'Yatırım', 'Diğer'];

export default function FinancialsPage() {
  const { company } = useAuth();
  const [activeTab, setActiveTab] = useState<'transactions' | 'accounts'>('transactions');
  const [loading, setLoading] = useState(true);
  
  // Data
  const [expenses, setExpenses] = useState<any[]>([]);
  const [incomes, setIncomes] = useState<any[]>([]);
  const [bankAccounts, setBankAccounts] = useState<any[]>([]);
  const [transactions, setTransactions] = useState<any[]>([]); // Bank transactions

  // Preview State
  const [previewSale, setPreviewSale] = useState<any>(null);
  const [previewItems, setPreviewItems] = useState<any[]>([]);
  const [showPreview, setShowPreview] = useState(false);

  // Transactions Tab State
  const [txnType, setTxnType] = useState<'income' | 'expense'>('expense');
  const [showTxnForm, setShowTxnForm] = useState(false);
  const [txnFilter, setTxnFilter] = useState<'all' | 'pending' | 'completed'>('all');
  const [dateFrom, setDateFrom] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 30);
    return d.toISOString().split('T')[0];
  });
  const [dateTo, setDateTo] = useState(new Date().toISOString().split('T')[0]);

  // Accounts Tab State
  const [showAccountForm, setShowAccountForm] = useState(false);
  const [selectedAccount, setSelectedAccount] = useState<string>('');
  
  // Forms
  const [txnFormData, setTxnFormData] = useState({
    category: 'Diğer',
    amount: 0,
    date: new Date().toISOString().split('T')[0],
    description: '',
    bankAccountId: '',
  });

  const [accountFormData, setAccountFormData] = useState({
    bankName: '',
    iban: '',
    accountName: '',
    openingBalance: 0,
  });

  useEffect(() => {
    fetchFinancials();
  }, [company]);

  useEffect(() => {
    if (activeTab === 'accounts' && bankAccounts.length > 0 && !selectedAccount) {
      setSelectedAccount(bankAccounts[0].id);
    }
  }, [activeTab, bankAccounts]);

  useEffect(() => {
    if (selectedAccount) {
      fetchBankTransactions(selectedAccount);
    }
  }, [selectedAccount]);

  const fetchFinancials = async () => {
    if (!company) return;
    setLoading(true);
    try {
        const [inc, exp, accs, txns] = await Promise.all([
            listIncomes(company.id),
            listExpenses(company.id),
            listBankAccounts(company.id),
            listBankTransactions(company.id)
        ]);
        setIncomes(inc);
        setExpenses(exp);
        setBankAccounts(accs);
        setTransactions(txns);
    } catch (error) {
        console.error("Error fetching financials:", error);
    } finally {
        setLoading(false);
    }
  };

  const fetchBankTransactions = async (accountId: string) => {
    if (!company) return;
    const data = await listBankTransactions(company.id, accountId);
    setTransactions(data || []);
  };

  const handlePreviewSale = async (saleId: string) => {
    if (!company) return;
    try {
      const sale = await getSale(company.id, saleId);
      const items = await listSaleItems(company.id, saleId);
      if (sale) {
        setPreviewSale(sale);
        setPreviewItems(items);
        setShowPreview(true);
      } else {
        alert('Satış kaydı bulunamadı.');
      }
    } catch (error) {
      console.error('Error fetching sale details:', error);
      alert('Detaylar alınırken hata oluştu.');
    }
  };

  const generateReceiptHtml = (sale: any, items: any[]) => {
    return `
      <html>
        <head>
          <title>Fiş #${sale.id?.slice(0, 8) || ''}</title>
          <style>
            body { font-family: 'Courier New', monospace; padding: 20px; width: 300px; margin: 0 auto; }
            .center { text-align: center; }
            .line { border-bottom: 1px dashed #000; margin: 10px 0; }
            .item { display: flex; justify-content: space-between; margin-bottom: 5px; font-size: 12px; }
            .total { display: flex; justify-content: space-between; font-weight: bold; font-size: 14px; margin-top: 10px; }
            .footer { font-size: 10px; text-align: center; margin-top: 20px; }
          </style>
        </head>
        <body>
          <div class="center">
            <h3>${company?.name || 'SATIŞ FATURASI'}</h3>
            <p style="font-size: 10px;">E-ARŞİV FATURA</p>
            <p>${new Date(sale.date || sale.createdAt?.seconds * 1000 || Date.now()).toLocaleString('tr-TR')}</p>
          </div>
          <div class="line"></div>
          <div style="font-size: 12px; margin-bottom: 10px;">
            <p><strong>Müşteri:</strong> ${sale.customer_name || 'Perakende Müşteri'}</p>
            <p><strong>Sipariş No:</strong> #${sale.order_number || sale.id.slice(0,6)}</p>
          </div>
          <div class="line"></div>
          ${items.map((item: any) => `
            <div class="item">
              <span>${item.product_name} x${item.quantity}</span>
              <span>₺${(item.total_price || item.unit_price * item.quantity).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
            </div>
          `).join('')}
          <div class="line"></div>
          <div class="total">
            <span>TOPLAM</span>
            <span>₺${(sale.total_amount || 0).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
          </div>
          <div class="footer">
            <p>Ödeme: ${sale.payment_method === 'card' ? `Kart` : 'Nakit'}</p>
            <p>Teşekkür ederiz!</p>
          </div>
        </body>
      </html>
    `;
  };

  const handlePrintReceipt = () => {
      if (!previewSale) return;
      const printWindow = window.open('', '_blank');
      if (!printWindow) return;
  
      const html = generateReceiptHtml(previewSale, previewItems);
  
      printWindow.document.write(html);
      printWindow.document.close();
      printWindow.print();
  };

  // --- Transactions Logic ---

  const handleTxnSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!company) return;

    try {
      if (txnType === 'expense') {
        await insertExpense(company.id, {
          company_id: company.id,
          category: txnFormData.category,
          amount: txnFormData.amount,
          description: txnFormData.description,
          expense_date: txnFormData.date,
          bank_account_id: txnFormData.bankAccountId || null,
          date: txnFormData.date,
        });

        if (txnFormData.bankAccountId) {
          await updateAccountBalance(txnFormData.bankAccountId, -txnFormData.amount);
        }
      } else {
        await insertIncome(company.id, {
          company_id: company.id,
          category: txnFormData.category,
          amount: txnFormData.amount,
          description: txnFormData.description,
          income_date: txnFormData.date,
          bank_account_id: txnFormData.bankAccountId || null,
          date: txnFormData.date,
        });

        if (txnFormData.bankAccountId) {
          await updateAccountBalance(txnFormData.bankAccountId, txnFormData.amount);
        }
      }

      setShowTxnForm(false);
      setTxnFormData({
        category: 'Diğer',
        amount: 0,
        date: new Date().toISOString().split('T')[0],
        description: '',
        bankAccountId: '',
      });
      fetchFinancials();
    } catch (error) {
      console.error('Error adding transaction:', error);
    }
  };

  const handleAssignAccount = async (item: any, type: 'income' | 'expense', accountId: string) => {
    if (!company || !accountId) return;
    
    try {
      if (type === 'expense') {
        await updateExpense(company.id, item.id, { bank_account_id: accountId });
        await updateAccountBalance(accountId, -item.amount);
      } else {
        await updateIncome(company.id, item.id, { bank_account_id: accountId });
        await updateAccountBalance(accountId, item.amount);
      }
      fetchFinancials();
    } catch (error) {
      console.error('Error assigning account:', error);
    }
  };

  const updateAccountBalance = async (accountId: string, change: number) => {
    if (!company) return;
    const account = bankAccounts.find(a => a.id === accountId);
    if (account) {
      const newBalance = (account.current_balance || 0) + change;
      await updateBankAccountBalance(company.id, accountId, newBalance);
      
      // Log bank transaction
      await insertBankTransaction(company.id, {
        company_id: company.id,
        account_id: accountId,
        amount: Math.abs(change),
        description: change > 0 ? 'Gelir Ataması' : 'Gider Ataması',
        transaction_type: change > 0 ? 'in' : 'out',
        date: new Date().toISOString().split('T')[0],
      });
    }
  };

  const handleDeleteTxn = async (id: string, type: 'income' | 'expense') => {
    if (!confirm('Silmek istediğinize emin misiniz?')) return;
    if (!company) return;

    if (type === 'expense') {
      await deleteExpense(company.id, id);
    } else {
      await deleteIncome(company.id, id);
    }
    fetchFinancials();
  };

  // --- Accounts Logic ---

  const handleAccountSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!company) return;

    try {
      await insertBankAccount(company.id, {
        company_id: company.id,
        bank_name: accountFormData.bankName,
        iban: accountFormData.iban,
        account_name: accountFormData.accountName,
        opening_balance: accountFormData.openingBalance,
        current_balance: accountFormData.openingBalance,
      });

      setShowAccountForm(false);
      setAccountFormData({ bankName: '', iban: '', accountName: '', openingBalance: 0 });
      fetchFinancials();
    } catch (error) {
      console.error('Error adding account:', error);
    }
  };

  const handleDeleteAccount = async (id: string) => {
    if (!confirm('Hesabı silmek istediğinize emin misiniz?')) return;
    if (!company) return;
    await deleteBankAccount(company.id, id);
    if (selectedAccount === id) setSelectedAccount('');
    fetchFinancials();
  };

  // --- Helpers ---
  const formatPrice = (price: number) => `₺${(price || 0).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const normalizeISODate = (raw: any): string | null => {
    if (!raw) return null;
    if (typeof raw === 'string') return raw;
    if (raw?.seconds) return new Date(raw.seconds * 1000).toISOString().split('T')[0];
    if (raw instanceof Date) return raw.toISOString().split('T')[0];
    return null;
  };

  // --- Filtering ---
  const allTransactions = [
    ...expenses.map(e => ({ ...e, type: 'expense' })),
    ...incomes.map(i => ({ ...i, type: 'income' }))
  ].sort((a, b) => new Date(b.date || b.expense_date || b.income_date).getTime() - new Date(a.date || a.expense_date || a.income_date).getTime());

  const filteredTransactions = allTransactions.filter(t => {
    const rawDate = t.date || t.expense_date || t.income_date;
    let normalized = rawDate as any;
    if (normalized && typeof normalized !== 'string') {
      if (normalized?.seconds) {
        normalized = new Date(normalized.seconds * 1000).toISOString().split('T')[0];
      } else if (normalized instanceof Date) {
        normalized = normalized.toISOString().split('T')[0];
      }
    }
    const inDateRange = normalized >= dateFrom && normalized <= dateTo;
    
    if (!inDateRange) return false;

    if (txnFilter === 'pending') return !t.bank_account_id;
    if (txnFilter === 'completed') return !!t.bank_account_id;
    return true;
  });

  const pendingCount = allTransactions.filter(t => !t.bank_account_id).length;

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
        <h1 className="text-3xl font-bold text-slate-900">Finans Yönetimi</h1>
      </div>

      {/* Main Tabs */}
      <div className="flex gap-1 bg-slate-100 p-1 rounded-xl w-full md:w-fit mb-8 overflow-x-auto">
        <button
          onClick={() => setActiveTab('transactions')}
          className={`flex items-center gap-2 px-6 py-2.5 rounded-lg font-medium text-sm transition-all whitespace-nowrap ${
            activeTab === 'transactions' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'
          }`}
        >
          <ArrowRightLeft className="w-4 h-4" />
          Gelir & Gider
          {pendingCount > 0 && (
            <span className="bg-amber-100 text-amber-700 px-2 py-0.5 rounded-full text-xs ml-1">
              {pendingCount}
            </span>
          )}
        </button>
        <button
          onClick={() => setActiveTab('accounts')}
          className={`flex items-center gap-2 px-6 py-2.5 rounded-lg font-medium text-sm transition-all whitespace-nowrap ${
            activeTab === 'accounts' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'
          }`}
        >
          <Building2 className="w-4 h-4" />
          Banka Hesapları
        </button>
      </div>

      {activeTab === 'transactions' && (
        <div className="space-y-6">
          {/* Controls */}
          <div className="flex flex-col md:flex-row gap-4 items-start md:items-center justify-between bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <div className="flex flex-col md:flex-row gap-4 w-full md:w-auto">
              <div className="flex items-center gap-2 border border-slate-200 rounded-lg px-3 py-2 w-full md:w-auto">
                <Calendar className="w-4 h-4 text-slate-500" />
                <span className="text-xs text-slate-500 whitespace-nowrap">Tarih:</span>
                <input 
                  type="date" 
                  value={dateFrom} 
                  onChange={e => setDateFrom(e.target.value)} 
                  className="text-sm outline-none bg-transparent w-full md:w-auto"
                />
                <span className="text-slate-400">-</span>
                <input 
                  type="date" 
                  value={dateTo} 
                  onChange={e => setDateTo(e.target.value)} 
                  className="text-sm outline-none bg-transparent w-full md:w-auto"
                />
              </div>
              
              <div className="flex bg-slate-100 rounded-lg p-1 overflow-x-auto w-full md:w-auto">
                <button onClick={() => setTxnFilter('all')} className={`flex-1 md:flex-none px-3 py-1.5 text-xs font-medium rounded-md transition-all whitespace-nowrap ${txnFilter === 'all' ? 'bg-white shadow-sm text-slate-900' : 'text-slate-500'}`}>Tümü</button>
                <button onClick={() => setTxnFilter('pending')} className={`flex-1 md:flex-none px-3 py-1.5 text-xs font-medium rounded-md transition-all whitespace-nowrap ${txnFilter === 'pending' ? 'bg-white shadow-sm text-amber-700' : 'text-slate-500'}`}>Atanmayı Bekleyen</button>
                <button onClick={() => setTxnFilter('completed')} className={`flex-1 md:flex-none px-3 py-1.5 text-xs font-medium rounded-md transition-all whitespace-nowrap ${txnFilter === 'completed' ? 'bg-white shadow-sm text-emerald-700' : 'text-slate-500'}`}>Tamamlanan</button>
              </div>
            </div>

            <button
              onClick={() => setShowTxnForm(!showTxnForm)}
              className="w-full md:w-auto flex items-center justify-center gap-2 px-4 py-2 bg-slate-900 text-white rounded-lg hover:bg-slate-800 transition-colors"
            >
              <Plus className="w-4 h-4" />
              Yeni Kayıt
            </button>
          </div>

          {/* Form */}
          {showTxnForm && (
            <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm animate-in slide-in-from-top-2">
              <h3 className="font-semibold text-slate-900 mb-4">Yeni Finansal Kayıt</h3>
              <form onSubmit={handleTxnSubmit} className="space-y-4">
                <div className="flex gap-4 mb-4">
                  <button type="button" onClick={() => setTxnType('expense')} className={`flex-1 py-2 rounded-lg text-sm font-medium border ${txnType === 'expense' ? 'bg-red-50 border-red-200 text-red-700' : 'bg-white border-slate-200 text-slate-600'}`}>Gider</button>
                  <button type="button" onClick={() => setTxnType('income')} className={`flex-1 py-2 rounded-lg text-sm font-medium border ${txnType === 'income' ? 'bg-emerald-50 border-emerald-200 text-emerald-700' : 'bg-white border-slate-200 text-slate-600'}`}>Gelir</button>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="text-xs font-medium text-slate-500 mb-1 block">Kategori</label>
                    <select value={txnFormData.category} onChange={e => setTxnFormData({...txnFormData, category: e.target.value})} className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm outline-none focus:ring-2 focus:ring-blue-500">
                      {(txnType === 'expense' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES).map(c => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-medium text-slate-500 mb-1 block">Tutar</label>
                    <input type="number" step="0.01" value={txnFormData.amount} onChange={e => setTxnFormData({...txnFormData, amount: parseFloat(e.target.value)})} className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm outline-none focus:ring-2 focus:ring-blue-500" required />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-slate-500 mb-1 block">Tarih</label>
                    <input type="date" value={txnFormData.date} onChange={e => setTxnFormData({...txnFormData, date: e.target.value})} className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm outline-none focus:ring-2 focus:ring-blue-500" required />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-medium text-slate-500 mb-1 block">Açıklama</label>
                    <input type="text" value={txnFormData.description} onChange={e => setTxnFormData({...txnFormData, description: e.target.value})} className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm outline-none focus:ring-2 focus:ring-blue-500" />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-slate-500 mb-1 block">Hesap (Opsiyonel)</label>
                    <select value={txnFormData.bankAccountId} onChange={e => setTxnFormData({...txnFormData, bankAccountId: e.target.value})} className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm outline-none focus:ring-2 focus:ring-blue-500">
                      <option value="">Atanmadı (Bekleyen)</option>
                      {bankAccounts.map(acc => <option key={acc.id} value={acc.id}>{acc.bank_name} - {acc.account_name}</option>)}
                    </select>
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button type="button" onClick={() => setShowTxnForm(false)} className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg text-sm">İptal</button>
                  <button type="submit" className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm">Kaydet</button>
                </div>
              </form>
            </div>
          )}

          {/* List */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden overflow-x-auto">
            {loading ? (
              <div className="p-8 text-center text-slate-500">Yükleniyor...</div>
            ) : filteredTransactions.length === 0 ? (
              <div className="p-12 text-center">
                <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-4">
                  <ArrowRightLeft className="w-8 h-8 text-slate-300" />
                </div>
                <p className="text-slate-500">Kayıt bulunamadı</p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 min-w-[600px] sm:min-w-0">
                {filteredTransactions.map((item) => (
                  <div key={item.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50 transition-colors">
                    <div className="flex items-center gap-4">
                      <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${item.type === 'expense' ? 'bg-red-100 text-red-600' : 'bg-emerald-100 text-emerald-600'}`}>
                        {item.type === 'expense' ? <ArrowDown className="w-5 h-5" /> : <ArrowUp className="w-5 h-5" />}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-slate-900">{item.category}</span>
                          <span className="text-xs text-slate-400">
                            • {(() => {
                                  const iso = normalizeISODate(item.date || item.expense_date || item.income_date);
                                  return iso ? new Date(iso).toLocaleDateString('tr-TR') : '-';
                                })()}
                          </span>
                        </div>
                        <p className="text-sm text-slate-500">{item.description || 'Açıklama yok'}</p>
                        {!item.bank_account_id && (
                          <div className="flex items-center gap-1 text-amber-600 text-xs mt-1 font-medium">
                            <AlertCircle className="w-3 h-3" />
                            Atanmayı Bekliyor
                          </div>
                        )}
                        {item.bank_account_id && (
                          <div className="flex items-center gap-1 text-emerald-600 text-xs mt-1 font-medium">
                            <CheckCircle2 className="w-3 h-3" />
                            {bankAccounts.find(a => a.id === item.bank_account_id)?.bank_name || 'Hesaba İşlendi'}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-4 self-end sm:self-auto">
                      <div className="text-right">
                        <p className={`font-bold ${item.type === 'expense' ? 'text-red-600' : 'text-emerald-600'}`}>
                          {item.type === 'expense' ? '-' : '+'}{formatPrice(item.amount)}
                        </p>
                        {!item.bank_account_id && bankAccounts.length > 0 && (
                          <select 
                            className="text-xs border border-slate-200 rounded px-1 py-0.5 mt-1 bg-white"
                            onChange={(e) => handleAssignAccount(item, item.type, e.target.value)}
                            value=""
                          >
                            <option value="" disabled>Hesaba Ata...</option>
                            {bankAccounts.map(acc => (
                              <option key={acc.id} value={acc.id}>{acc.bank_name}</option>
                            ))}
                          </select>
                        )}
                      </div>
                      
                      <div className="flex items-center gap-1">
                          {item.sale_id && (
                              <button 
                                onClick={() => handlePreviewSale(item.sale_id)}
                                className="p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                                title="İşlem Detayı (Fiş)"
                              >
                                <Eye className="w-4 h-4" />
                              </button>
                          )}
                          <button 
                            onClick={() => handleDeleteTxn(item.id, item.type)}
                            className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                            title="Sil"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Preview Modal */}
      {showPreview && previewSale && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-lg p-0 w-full max-w-md h-[80vh] flex flex-col overflow-hidden relative shadow-2xl">
                <div className="flex justify-between items-center p-4 border-b bg-white">
                    <h3 className="font-bold text-slate-900">İşlem Detayı</h3>
                    <button onClick={() => setShowPreview(false)} className="p-1 hover:bg-slate-100 rounded-full text-slate-500">
                        <X className="w-6 h-6" />
                    </button>
                </div>
                <div className="flex-1 bg-slate-500/10 p-4 overflow-hidden flex justify-center items-start">
                    <div className="bg-white shadow-lg w-[320px] h-full overflow-hidden">
                        <iframe 
                            srcDoc={generateReceiptHtml(previewSale, previewItems)}
                            className="w-full h-full border-0"
                            title="Receipt Preview"
                        />
                    </div>
                </div>
                <div className="p-4 border-t bg-white flex gap-3">
                        <button 
                        onClick={() => setShowPreview(false)}
                        className="flex-1 py-2 text-slate-600 hover:bg-slate-100 rounded-lg font-medium"
                    >
                        Kapat
                    </button>
                    <button 
                        onClick={handlePrintReceipt}
                        className="flex-1 py-2 bg-slate-900 text-white rounded-lg hover:bg-slate-800 flex items-center justify-center gap-2 font-bold"
                    >
                        <Printer className="w-4 h-4" />
                        Yazdır
                    </button>
                </div>
            </div>
        </div>
      )}

      {activeTab === 'accounts' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="space-y-6">
            <button
              onClick={() => setShowAccountForm(!showAccountForm)}
              className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition-colors font-medium shadow-sm"
            >
              <Plus className="w-5 h-5" />
              Yeni Hesap Ekle
            </button>

            {showAccountForm && (
              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm animate-in slide-in-from-top-2">
                <form onSubmit={handleAccountSubmit} className="space-y-3">
                  <input type="text" placeholder="Banka Adı (Örn: Garanti)" className="w-full px-3 py-2 border rounded-lg text-sm" value={accountFormData.bankName} onChange={e => setAccountFormData({...accountFormData, bankName: e.target.value})} required />
                  <input type="text" placeholder="Hesap Adı" className="w-full px-3 py-2 border rounded-lg text-sm" value={accountFormData.accountName} onChange={e => setAccountFormData({...accountFormData, accountName: e.target.value})} />
                  <input type="text" placeholder="IBAN" className="w-full px-3 py-2 border rounded-lg text-sm" value={accountFormData.iban} onChange={e => setAccountFormData({...accountFormData, iban: e.target.value})} />
                  <input type="number" placeholder="Açılış Bakiyesi" className="w-full px-3 py-2 border rounded-lg text-sm" value={accountFormData.openingBalance} onChange={e => setAccountFormData({...accountFormData, openingBalance: parseFloat(e.target.value)})} />
                  <button type="submit" className="w-full bg-slate-900 text-white py-2 rounded-lg text-sm hover:bg-slate-800">Kaydet</button>
                </form>
              </div>
            )}

            <div className="space-y-3">
              {bankAccounts.map(acc => (
                <div 
                  key={acc.id} 
                  onClick={() => setSelectedAccount(acc.id)}
                  className={`p-4 rounded-xl border cursor-pointer transition-all ${selectedAccount === acc.id ? 'bg-slate-900 text-white border-slate-900 shadow-md ring-2 ring-offset-2 ring-slate-900' : 'bg-white border-slate-200 hover:border-slate-300 text-slate-900'}`}
                >
                  <div className="flex justify-between items-start mb-2">
                    <div className="flex items-center gap-2">
                      <Building2 className={`w-5 h-5 ${selectedAccount === acc.id ? 'text-slate-300' : 'text-slate-400'}`} />
                      <span className="font-semibold">{acc.bank_name}</span>
                    </div>
                    <button onClick={(e) => { e.stopPropagation(); handleDeleteAccount(acc.id); }} className={`p-1 rounded ${selectedAccount === acc.id ? 'text-slate-400 hover:bg-slate-800' : 'text-slate-400 hover:bg-red-50 hover:text-red-600'}`}>
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="text-2xl font-bold mb-1">{formatPrice(acc.current_balance)}</div>
                  <div className={`text-xs ${selectedAccount === acc.id ? 'text-slate-400' : 'text-slate-500'}`}>{acc.account_name} • {acc.iban}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-2">
            {selectedAccount ? (
              <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden h-full min-h-[500px]">
                <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50">
                  <h3 className="font-semibold text-slate-900 flex items-center gap-2">
                    <Wallet className="w-5 h-5 text-slate-500" />
                    Hesap Hareketleri
                  </h3>
                  <span className="text-sm text-slate-500">
                    {bankAccounts.find(a => a.id === selectedAccount)?.bank_name}
                  </span>
                </div>
                <div className="divide-y divide-slate-100 max-h-[600px] overflow-y-auto">
                  {transactions.length === 0 ? (
                    <div className="p-12 text-center text-slate-500">Bu hesapta henüz işlem yok.</div>
                  ) : (
                    transactions.map(tx => (
                      <div key={tx.id} className="p-4 flex items-center justify-between hover:bg-slate-50">
                        <div className="flex items-center gap-3">
                          <div className={`w-8 h-8 rounded-full flex items-center justify-center ${tx.transaction_type === 'in' ? 'bg-emerald-100 text-emerald-600' : 'bg-red-100 text-red-600'}`}>
                            {tx.transaction_type === 'in' ? <ArrowUp className="w-4 h-4" /> : <ArrowDown className="w-4 h-4" />}
                          </div>
                          <div>
                            <p className="font-medium text-slate-900 text-sm">{tx.description || 'İşlem'}</p>
                            <p className="text-xs text-slate-500">{new Date(tx.date || tx.created_at?.seconds * 1000).toLocaleDateString('tr-TR')}</p>
                          </div>
                        </div>
                        <span className={`font-bold text-sm ${tx.transaction_type === 'in' ? 'text-emerald-600' : 'text-red-600'}`}>
                          {tx.transaction_type === 'in' ? '+' : '-'}{formatPrice(tx.amount)}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            ) : (
              <div className="h-full flex items-center justify-center text-slate-400 bg-slate-50 rounded-xl border border-slate-200 border-dashed">
                <p>İşlemleri görmek için bir hesap seçin</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
