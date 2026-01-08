import { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { Plus, Trash2, CreditCard, TrendingDown, TrendingUp, ArrowRightLeft } from 'lucide-react';
import {
  listBankAccounts,
  listBankTransactions,
  insertBankAccount,
  deleteBankAccount,
  insertBankTransaction,
  updateBankAccountBalance,
} from '../lib/firestoreRepo';

export default function BankAccountsPage() {
  const { company } = useAuth();
  const [accounts, setAccounts] = useState<any[]>([]);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Account Form State
  const [showAccountForm, setShowAccountForm] = useState(false);
  const [selectedAccount, setSelectedAccount] = useState<string>('');
  const [accountFormData, setAccountFormData] = useState({
    bankName: '',
    iban: '',
    accountName: '',
    openingBalance: 0,
  });

  // Transaction Form State
  const [showTransactionForm, setShowTransactionForm] = useState(false);
  const [transactionType, setTransactionType] = useState<'in' | 'out'>('in');
  const [txData, setTxData] = useState({
    amount: 0,
    description: '',
    date: new Date().toISOString().split('T')[0],
  });

  useEffect(() => {
    fetchAccounts();
  }, [company]);

  useEffect(() => {
    if (selectedAccount) {
      fetchTransactions(selectedAccount);
    }
  }, [selectedAccount]);

  const fetchAccounts = async () => {
    if (!company) return;
    const data = await listBankAccounts(company.id);
    setAccounts(data || []);
    setLoading(false);
    if (data && data.length > 0 && !selectedAccount) {
      setSelectedAccount(data[0].id);
    }
  };

  const fetchTransactions = async (accountId: string) => {
    if (!company) return;
    const data = await listBankTransactions(company.id, accountId);
    setTransactions(data || []);
  };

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
      setAccountFormData({
        bankName: '',
        iban: '',
        accountName: '',
        openingBalance: 0,
      });
      fetchAccounts();
    } catch (error) {
      console.error('Hesap eklenirken hata:', error);
    }
  };

  const handleTransactionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!company || !selectedAccount) return;

    try {
      // 1. Insert Transaction Record
      await insertBankTransaction(company.id, {
        company_id: company.id,
        account_id: selectedAccount,
        amount: txData.amount,
        description: txData.description,
        transaction_type: transactionType,
        date: txData.date,
      });

      // 2. Update Account Balance
      const account = accounts.find(a => a.id === selectedAccount);
      if (account) {
        const newBalance = transactionType === 'in' 
          ? (account.current_balance || 0) + txData.amount 
          : (account.current_balance || 0) - txData.amount;
        
        await updateBankAccountBalance(company.id, selectedAccount, newBalance);
      }

      setShowTransactionForm(false);
      setTxData({ amount: 0, description: '', date: new Date().toISOString().split('T')[0] });
      fetchAccounts(); // Refresh balance
      fetchTransactions(selectedAccount); // Refresh list
    } catch (error) {
      console.error('İşlem hatası:', error);
    }
  };

  const handleDeleteAccount = async (id: string) => {
    if (!confirm('Hesabı silmek istediğinize emin misiniz?')) return;
    if (!company) return;
    await deleteBankAccount(company.id, id);
    fetchAccounts();
    if (selectedAccount === id) setSelectedAccount('');
  };

  const formatPrice = (price: number) => `₺${price.toLocaleString('tr-TR', { minimumFractionDigits: 2 })}`;

  const currentAccount = accounts.find((a) => a.id === selectedAccount);
  const accountBalance = currentAccount?.current_balance || 0;

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <div className="flex justify-between items-center mb-8">
        <h1 className="text-3xl font-bold text-slate-900">Banka Hesapları</h1>
        <button
          onClick={() => setShowAccountForm(!showAccountForm)}
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
        >
          <Plus className="w-5 h-5" />
          Hesap Ekle
        </button>
      </div>

      {showAccountForm && (
        <div className="bg-white rounded-lg shadow-sm border border-slate-200 p-6 mb-8">
          <h2 className="text-lg font-semibold text-slate-900 mb-6">Yeni Banka Hesabı</h2>
          <form onSubmit={handleAccountSubmit} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Banka Adı</label>
                <input
                  type="text"
                  value={accountFormData.bankName}
                  onChange={(e) => setAccountFormData({ ...accountFormData, bankName: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  required
                  placeholder="Örn: Garanti BBVA"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Hesap Adı</label>
                <input
                  type="text"
                  value={accountFormData.accountName}
                  onChange={(e) => setAccountFormData({ ...accountFormData, accountName: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="Örn: Şirket Ana Hesap"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">IBAN</label>
                <input
                  type="text"
                  value={accountFormData.iban}
                  onChange={(e) => setAccountFormData({ ...accountFormData, iban: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="TR..."
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Açılış Bakiyesi</label>
                <input
                  type="number"
                  step="0.01"
                  value={accountFormData.openingBalance}
                  onChange={(e) => setAccountFormData({ ...accountFormData, openingBalance: parseFloat(e.target.value) })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            <div className="flex gap-3 justify-end pt-4">
              <button
                type="button"
                onClick={() => setShowAccountForm(false)}
                className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
              >
                İptal
              </button>
              <button
                type="submit"
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
              >
                Hesabı Kaydet
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 mb-4">Hesaplarım</h2>
          <div className="space-y-2">
            {loading ? (
              <p className="text-slate-500 text-sm">Yükleniyor...</p>
            ) : accounts.length === 0 ? (
              <p className="text-slate-500 text-sm">Hesap bulunamadı</p>
            ) : (
              accounts.map((account) => (
                <div
                  key={account.id}
                  onClick={() => {
                      setSelectedAccount(account.id);
                      setShowTransactionForm(false);
                  }}
                  className={`p-4 rounded-lg border cursor-pointer transition-colors ${
                    selectedAccount === account.id
                      ? 'bg-blue-50 border-blue-300'
                      : 'bg-white border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="flex justify-between items-start">
                    <div>
                      <p className="font-semibold text-slate-900 text-sm">{account.bank_name}</p>
                      {account.account_name && (
                        <p className="text-xs text-slate-500">{account.account_name}</p>
                      )}
                      {account.iban && (
                        <p className="text-xs text-slate-500 mt-1">IBAN: {account.iban.slice(-4)}</p>
                      )}
                    </div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteAccount(account.id);
                      }}
                      className="p-1 text-red-600 hover:bg-red-50 rounded transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <p className="text-sm font-semibold text-slate-900 mt-2">
                    {formatPrice(account.current_balance)}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="lg:col-span-2">
          {currentAccount ? (
            <>
              <div className="bg-white rounded-lg shadow-sm border border-slate-200 p-6 mb-6">
                <div className="flex justify-between items-start mb-4">
                    <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
                    <CreditCard className="w-5 h-5" />
                    {currentAccount.bank_name} - {currentAccount.account_name}
                    </h2>
                    <button 
                        onClick={() => setShowTransactionForm(!showTransactionForm)}
                        className="text-sm bg-slate-900 text-white px-3 py-1.5 rounded-md hover:bg-slate-800 transition-colors flex items-center gap-2"
                    >
                        <ArrowRightLeft className="w-4 h-4" />
                        İşlem Ekle
                    </button>
                </div>
                
                {showTransactionForm && (
                    <div className="bg-slate-50 p-4 rounded-lg border border-slate-200 mb-6">
                        <form onSubmit={handleTransactionSubmit} className="space-y-4">
                            <div className="flex gap-4">
                                <button 
                                    type="button"
                                    onClick={() => setTransactionType('in')}
                                    className={`flex-1 py-2 rounded-md text-sm font-medium transition-colors ${transactionType === 'in' ? 'bg-emerald-100 text-emerald-700 border border-emerald-200' : 'bg-white border border-slate-200 text-slate-600'}`}
                                >
                                    Para Girişi
                                </button>
                                <button 
                                    type="button"
                                    onClick={() => setTransactionType('out')}
                                    className={`flex-1 py-2 rounded-md text-sm font-medium transition-colors ${transactionType === 'out' ? 'bg-red-100 text-red-700 border border-red-200' : 'bg-white border border-slate-200 text-slate-600'}`}
                                >
                                    Para Çıkışı
                                </button>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="text-xs font-medium text-slate-600 mb-1 block">Tutar</label>
                                    <input 
                                        type="number" 
                                        step="0.01"
                                        value={txData.amount}
                                        onChange={(e) => setTxData({...txData, amount: parseFloat(e.target.value)})}
                                        className="w-full px-3 py-2 border border-slate-300 rounded-md text-sm"
                                        required
                                    />
                                </div>
                                <div>
                                    <label className="text-xs font-medium text-slate-600 mb-1 block">Tarih</label>
                                    <input 
                                        type="date" 
                                        value={txData.date}
                                        onChange={(e) => setTxData({...txData, date: e.target.value})}
                                        className="w-full px-3 py-2 border border-slate-300 rounded-md text-sm"
                                        required
                                    />
                                </div>
                            </div>
                            <div>
                                <label className="text-xs font-medium text-slate-600 mb-1 block">Açıklama</label>
                                <input 
                                    type="text" 
                                    value={txData.description}
                                    onChange={(e) => setTxData({...txData, description: e.target.value})}
                                    className="w-full px-3 py-2 border border-slate-300 rounded-md text-sm"
                                    placeholder="Örn: Havale, Ödeme..."
                                />
                            </div>
                            <div className="flex justify-end gap-2">
                                <button 
                                    type="button" 
                                    onClick={() => setShowTransactionForm(false)}
                                    className="px-3 py-1.5 text-slate-600 hover:bg-slate-200 rounded text-sm"
                                >
                                    Vazgeç
                                </button>
                                <button 
                                    type="submit" 
                                    className="px-3 py-1.5 bg-slate-900 text-white rounded text-sm hover:bg-slate-800"
                                >
                                    Kaydet
                                </button>
                            </div>
                        </form>
                    </div>
                )}

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-xs text-slate-600 mb-1">Mevcut Bakiye</p>
                    <p className="text-2xl font-bold text-slate-900">
                      {formatPrice(accountBalance)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-600 mb-1">IBAN</p>
                    <p className="text-sm font-mono text-slate-900">{currentAccount.iban || '-'}</p>
                  </div>
                </div>
              </div>

              <h3 className="text-lg font-semibold text-slate-900 mb-4">İşlem Geçmişi</h3>
              <div className="space-y-2 max-h-96 overflow-y-auto">
                {transactions.length === 0 ? (
                  <div className="bg-white rounded-lg shadow-sm border border-slate-200 p-6 text-center">
                    <p className="text-slate-600 text-sm">İşlem bulunamadı</p>
                  </div>
                ) : (
                  transactions.map((tx) => (
                    <div key={tx.id} className="bg-white rounded-lg shadow-sm border border-slate-200 p-3 flex justify-between items-center">
                      <div className="flex items-center gap-3 flex-1">
                        {tx.transaction_type === 'in' ? (
                          <TrendingUp className="w-5 h-5 text-emerald-600" />
                        ) : (
                          <TrendingDown className="w-5 h-5 text-red-600" />
                        )}
                        <div>
                          <p className="text-sm font-medium text-slate-900">{tx.description || 'İşlem'}</p>
                          <p className="text-xs text-slate-500">
                            {tx.created_at?.seconds ? new Date(tx.created_at.seconds * 1000).toLocaleDateString('tr-TR') : 
                             tx.date ? new Date(tx.date).toLocaleDateString('tr-TR') : '-'}
                          </p>
                        </div>
                      </div>
                      <p
                        className={`text-sm font-bold ${
                          tx.transaction_type === 'in' ? 'text-emerald-600' : 'text-red-600'
                        }`}
                      >
                        {tx.transaction_type === 'in' ? '+' : '-'}{formatPrice(tx.amount)}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </>
          ) : (
            <div className="bg-white rounded-lg shadow-sm border border-slate-200 p-8 text-center">
              <CreditCard className="w-12 h-12 text-slate-300 mx-auto mb-3" />
              <p className="text-slate-600">Hesap seçiniz</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}