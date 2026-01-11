import { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useNavigate } from 'react-router-dom';
import { listCustomers, insertCustomer, updateCustomer, deleteCustomer } from '../lib/firestoreRepo';
import { Plus, Search, Edit2, Trash2, Phone, Mail, User } from 'lucide-react';

export default function CustomersPage() {
  const { company } = useAuth();
  const navigate = useNavigate();
  const [customers, setCustomers] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  
  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    email: '',
    address: '',
    tax_office: '',
    tax_number: '',
    notes: ''
  });

  useEffect(() => {
    fetchCustomers();
  }, [company]);

  const fetchCustomers = async () => {
    if (!company) return;
    setLoading(true);
    try {
      const data = await listCustomers(company.id);
      setCustomers(data);
    } catch (error) {
      console.error('Error fetching customers:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!company) return;

    try {
      if (editingId) {
        await updateCustomer(company.id, editingId, formData);
      } else {
        await insertCustomer(company.id, formData);
      }
      setShowForm(false);
      setEditingId(null);
      setFormData({ name: '', phone: '', email: '', address: '', tax_office: '', tax_number: '', notes: '' });
      fetchCustomers();
    } catch (error) {
      console.error('Error saving customer:', error);
      alert('Kaydedilirken hata oluştu.');
    }
  };

  const handleEdit = (customer: any) => {
    setFormData({
      name: customer.name || '',
      phone: customer.phone || '',
      email: customer.email || '',
      address: customer.address || '',
      tax_office: customer.tax_office || '',
      tax_number: customer.tax_number || '',
      notes: customer.notes || ''
    });
    setEditingId(customer.id);
    setShowForm(true);
    // Scroll to top
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = async (id: string) => {
    if (!company || !confirm('Bu müşteriyi silmek istediğinize emin misiniz?')) return;
    try {
      await deleteCustomer(company.id, id);
      fetchCustomers();
    } catch (error) {
      console.error('Error deleting customer:', error);
      alert('Silinirken hata oluştu.');
    }
  };

  const filteredCustomers = customers.filter(c => 
    c.name.toLowerCase().includes(search.toLowerCase()) ||
    c.phone?.includes(search) ||
    c.email?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 pb-24">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
        <h1 className="text-3xl font-bold text-slate-900">Müşteriler & Cari Hesap</h1>
        <button
          onClick={() => {
            setEditingId(null);
            setFormData({ name: '', phone: '', email: '', address: '', tax_office: '', tax_number: '', notes: '' });
            setShowForm(!showForm);
          }}
          className="flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-colors"
        >
          <Plus className="w-5 h-5" />
          {showForm ? 'İptal' : 'Yeni Müşteri'}
        </button>
      </div>

      {showForm && (
        <div className="bg-white rounded-lg shadow-sm border border-slate-200 p-6 mb-8">
          <h2 className="text-lg font-semibold mb-4">{editingId ? 'Müşteri Düzenle' : 'Yeni Müşteri Ekle'}</h2>
          <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Ad Soyad / Firma Adı *</label>
              <input
                type="text"
                required
                value={formData.name}
                onChange={e => setFormData({...formData, name: e.target.value})}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Telefon</label>
              <input
                type="tel"
                value={formData.phone}
                onChange={e => setFormData({...formData, phone: e.target.value})}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">E-posta</label>
              <input
                type="email"
                value={formData.email}
                onChange={e => setFormData({...formData, email: e.target.value})}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Vergi Dairesi</label>
              <input
                type="text"
                value={formData.tax_office}
                onChange={e => setFormData({...formData, tax_office: e.target.value})}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Vergi No / TC</label>
              <input
                type="text"
                value={formData.tax_number}
                onChange={e => setFormData({...formData, tax_number: e.target.value})}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-slate-700 mb-1">Adres</label>
              <textarea
                rows={2}
                value={formData.address}
                onChange={e => setFormData({...formData, address: e.target.value})}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-slate-700 mb-1">Notlar</label>
              <textarea
                rows={2}
                value={formData.notes}
                onChange={e => setFormData({...formData, notes: e.target.value})}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            <div className="md:col-span-2 flex justify-end gap-2 mt-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="px-4 py-2 text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200"
              >
                Vazgeç
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-white bg-emerald-600 rounded-lg hover:bg-emerald-700"
              >
                Kaydet
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="bg-white rounded-lg shadow-sm border border-slate-200 overflow-hidden">
        <div className="p-4 border-b border-slate-200 bg-slate-50">
          <div className="relative max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-5 h-5" />
            <input
              type="text"
              placeholder="Müşteri ara..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-600 font-medium border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">Müşteri</th>
                <th className="px-4 py-3">İletişim</th>
                <th className="px-4 py-3">Bakiye</th>
                <th className="px-4 py-3 text-right">İşlemler</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                    <td colSpan={4} className="px-4 py-8">
                        <div className="flex flex-col gap-4">
                             {[1,2,3].map(i => (
                                 <div key={i} className="flex items-center gap-4 animate-pulse">
                                     <div className="w-10 h-10 rounded-full bg-slate-200"></div>
                                     <div className="flex-1 space-y-2">
                                         <div className="h-4 bg-slate-200 rounded w-1/4"></div>
                                         <div className="h-3 bg-slate-200 rounded w-1/3"></div>
                                     </div>
                                 </div>
                             ))}
                        </div>
                    </td>
                </tr>
              ) : filteredCustomers.length === 0 ? (
                <tr>
                    <td colSpan={4} className="px-4 py-12 text-center text-slate-500">
                        <div className="flex flex-col items-center justify-center">
                            <User className="w-12 h-12 text-slate-300 mb-2" />
                            <p className="font-medium">Müşteri Bulunamadı</p>
                            <p className="text-sm text-slate-400">Aradığınız kriterlere uygun müşteri yok veya listeniz boş.</p>
                        </div>
                    </td>
                </tr>
              ) : (
                filteredCustomers.map((customer) => (
                  <tr
                    key={customer.id}
                    className="hover:bg-slate-50 cursor-pointer"
                    onClick={() => navigate(`/customers/${customer.id}`)}
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center text-slate-500">
                          <User className="w-5 h-5" />
                        </div>
                        <div>
                          <p className="font-medium text-slate-900">{customer.name}</p>
                          <p className="text-xs text-slate-500">{customer.tax_number ? `VN: ${customer.tax_number}` : ''}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="space-y-1">
                        {customer.phone && (
                          <div className="flex items-center gap-2 text-slate-600">
                            <Phone className="w-3 h-3" />
                            <span>{customer.phone}</span>
                          </div>
                        )}
                        {customer.email && (
                          <div className="flex items-center gap-2 text-slate-600">
                            <Mail className="w-3 h-3" />
                            <span>{customer.email}</span>
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`font-bold ${
                        (customer.balance || 0) > 0 ? 'text-red-600' : 
                        (customer.balance || 0) < 0 ? 'text-emerald-600' : 'text-slate-600'
                      }`}>
                        ₺{(Math.abs(customer.balance || 0)).toLocaleString('tr-TR', { minimumFractionDigits: 2 })}
                        <span className="text-xs font-normal ml-1">
                          {(customer.balance || 0) > 0 ? '(Borçlu)' : (customer.balance || 0) < 0 ? '(Alacaklı)' : '-'}
                        </span>
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex justify-end gap-2">
                        <button 
                          onClick={(e) => { e.stopPropagation(); handleEdit(customer); }}
                          className="p-2 text-slate-500 hover:bg-slate-100 rounded-lg transition-colors"
                          title="Düzenle"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button 
                          onClick={(e) => { e.stopPropagation(); handleDelete(customer.id); }}
                          className="p-2 text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                          title="Sil"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
