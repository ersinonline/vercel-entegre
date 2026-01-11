import { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { listInvoices, insertInvoice, deleteInvoice, updateInvoice } from '../lib/firestoreRepo';
import { uploadInvoiceFile, deleteInvoiceFile } from '../lib/storageRepo';
import { Plus, Trash2, Download, FileText, Printer, Check, X, Filter, DollarSign, Calendar } from 'lucide-react';

export default function InvoicesPage() {
  const { company } = useAuth();
  const [invoices, setInvoices] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'processed' | 'pending'>('all');
  const [pendingUploads, setPendingUploads] = useState<Record<string, File | null>>({});
  
  const [uploadingIds, setUploadingIds] = useState<Record<string, boolean>>({});

  // Invoice Builder State
  const [formData, setFormData] = useState({
    invoiceNumber: '',
    invoiceDate: new Date().toISOString().split('T')[0],
    customerName: '',
    customerAddress: '',
    items: [{ description: '', quantity: 1, unitPrice: 0, taxRate: 18 }],
    notes: '',
  });

  const [uploadFile, setUploadFile] = useState<File | null>(null);

  useEffect(() => {
    fetchInvoices();
  }, [company]);

  const fetchInvoices = async () => {
    if (!company) return;
    const data = await listInvoices(company.id);
    // Sort by date desc
    data.sort((a, b) => new Date((b as any).invoice_date).getTime() - new Date((a as any).invoice_date).getTime());
    setInvoices(data || []);
    setLoading(false);
  };

  const toggleProcessed = async (invoice: any) => {
      if (!company) return;
      const newStatus = invoice.status === 'processed' ? 'pending' : 'processed';
      await updateInvoice(company.id, invoice.id, { status: newStatus });
      
      // Local update
      setInvoices(invoices.map(inv => inv.id === invoice.id ? { ...inv, status: newStatus } : inv));
  };

  const handleAddItem = () => {
    setFormData({
      ...formData,
      items: [...formData.items, { description: '', quantity: 1, unitPrice: 0, taxRate: 18 }],
    });
  };

  const handleItemChange = (index: number, field: string, value: any) => {
    const newItems = [...formData.items];
    newItems[index] = { ...newItems[index], [field]: value };
    setFormData({ ...formData, items: newItems });
  };

  const handleRemoveItem = (index: number) => {
    setFormData({
      ...formData,
      items: formData.items.filter((_, i) => i !== index),
    });
  };

  const calculateTotals = () => {
    let subtotal = 0;
    let taxTotal = 0;
    formData.items.forEach(item => {
      const lineTotal = item.quantity * item.unitPrice;
      subtotal += lineTotal;
      taxTotal += lineTotal * (item.taxRate / 100);
    });
    return { subtotal, taxTotal, total: subtotal + taxTotal };
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!company) return;

    try {
      let fileUrl = null;
      let filePath = null;

      if (uploadFile) {
        const uploaded = await uploadInvoiceFile(company.id, uploadFile);
        filePath = uploaded.path;
        fileUrl = uploaded.url;
      }

      const totals = calculateTotals();

      await insertInvoice(company.id, {
        invoice_number: formData.invoiceNumber,
        invoice_date: formData.invoiceDate,
        customer_name: formData.customerName,
        customer_address: formData.customerAddress,
        items: formData.items,
        subtotal: totals.subtotal,
        tax_total: totals.taxTotal,
        total_amount: totals.total,
        notes: formData.notes,
        file_url: fileUrl,
        file_path: filePath,
        status: 'pending', // Default status
      });

      setShowForm(false);
      setUploadFile(null);
      setFormData({
        invoiceNumber: '',
        invoiceDate: new Date().toISOString().split('T')[0],
        customerName: '',
        customerAddress: '',
        items: [{ description: '', quantity: 1, unitPrice: 0, taxRate: 18 }],
        notes: '',
      });
      fetchInvoices();
    } catch (error) {
      console.error('Fatura eklenirken hata:', error);
    }
  };

  const handleDelete = async (id: string, filePath: string | null) => {
    if (!confirm('Faturayı silmek istediğinize emin misiniz?')) return;

    if (filePath) {
      await deleteInvoiceFile(filePath);
    }

    if (!company) return;
    await deleteInvoice(company.id, id);
    fetchInvoices();
  };

  const handlePrint = (invoice: any) => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;

    const html = `
      <html>
        <head>
          <title>Fatura #${invoice.invoice_number}</title>
          <style>
            @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap');
            
            body { 
                font-family: 'Inter', sans-serif; 
                padding: 40px; 
                color: #1f2937; 
                max-width: 800px; 
                margin: 0 auto; 
                line-height: 1.5;
            }
            .header { 
                display: flex; 
                justify-content: space-between; 
                margin-bottom: 40px; 
                padding-bottom: 20px;
                border-bottom: 1px solid #e5e7eb;
            }
            .logo { 
                font-size: 24px; 
                font-weight: 800; 
                color: #111827; 
                margin-bottom: 8px; 
                letter-spacing: -0.5px;
            }
            .company-info { 
                color: #6b7280; 
                font-size: 13px; 
            }
            .invoice-badge {
                background: #f3f4f6;
                color: #374151;
                padding: 4px 12px;
                border-radius: 9999px;
                font-size: 12px;
                font-weight: 600;
                display: inline-block;
                margin-bottom: 10px;
                text-transform: uppercase;
                letter-spacing: 0.5px;
            }
            .invoice-title { 
                font-size: 32px; 
                color: #111827; 
                font-weight: 700; 
                text-align: right; 
                line-height: 1;
                margin-bottom: 5px;
            }
            .meta { 
                text-align: right; 
                margin-top: 15px; 
            }
            .meta-item { 
                margin-bottom: 4px; 
                font-size: 14px;
            }
            .bill-to-section {
                margin-bottom: 40px;
                background: #f9fafb;
                padding: 20px;
                border-radius: 8px;
                border: 1px solid #f3f4f6;
            }
            .bill-to-label {
                font-size: 11px;
                color: #9ca3af;
                text-transform: uppercase;
                letter-spacing: 1px;
                font-weight: 600;
                margin-bottom: 8px;
            }
            .bill-to-name {
                font-size: 16px;
                font-weight: 600;
                color: #111827;
                margin-bottom: 4px;
            }
            .bill-to-address {
                font-size: 14px;
                color: #4b5563;
            }
            table { 
                width: 100%; 
                border-collapse: separate; 
                border-spacing: 0; 
                margin-bottom: 30px; 
            }
            th { 
                text-align: left; 
                padding: 12px 16px; 
                background: #f9fafb; 
                border-bottom: 1px solid #e5e7eb;
                border-top: 1px solid #e5e7eb;
                font-size: 11px; 
                uppercase; 
                color: #6b7280; 
                font-weight: 600;
                letter-spacing: 0.5px;
            }
            td { 
                padding: 16px; 
                border-bottom: 1px solid #f3f4f6; 
                font-size: 14px; 
                color: #374151;
            }
            tr:last-child td {
                border-bottom: none;
            }
            .totals { 
                float: right; 
                width: 300px; 
                background: #f9fafb;
                padding: 20px;
                border-radius: 8px;
            }
            .total-row { 
                display: flex; 
                justify-content: space-between; 
                padding: 6px 0; 
                font-size: 14px; 
                color: #4b5563;
            }
            .grand-total { 
                font-weight: 700; 
                font-size: 18px; 
                border-top: 1px solid #e5e7eb; 
                margin-top: 10px; 
                padding-top: 10px; 
                color: #111827;
            }
            .footer { 
                margin-top: 80px; 
                padding-top: 20px; 
                border-top: 1px solid #e5e7eb; 
                font-size: 12px; 
                color: #9ca3af; 
                text-align: center; 
            }
            .notes {
                margin-top: 30px;
                padding: 15px;
                border-left: 3px solid #e5e7eb;
                font-size: 13px;
                color: #6b7280;
                font-style: italic;
            }
          </style>
        </head>
        <body>
          <div class="header">
            <div>
              <div class="logo">${company?.name || 'FİRMA ADI'}</div>
              <div class="company-info">
                ${(company as any)?.address || 'Adres Bilgisi'}<br>
                ${(company as any)?.phone || 'Telefon'}<br>
                ${(company as any)?.email || 'Email'}
              </div>
            </div>
            <div>
              <div style="text-align: right;">
                <span class="invoice-badge">RESMİ BELGE</span>
                <div class="invoice-title">FATURA</div>
              </div>
              <div class="meta">
                <div class="meta-item"><span style="color: #9ca3af;">No:</span> <strong>#${invoice.invoice_number}</strong></div>
                <div class="meta-item"><span style="color: #9ca3af;">Tarih:</span> <strong>${new Date(invoice.invoice_date).toLocaleDateString('tr-TR')}</strong></div>
              </div>
            </div>
          </div>

          <div class="bill-to-section">
            <div class="bill-to-label">SAYIN</div>
            <div class="bill-to-name">${invoice.customer_name || 'Müşteri'}</div>
            <div class="bill-to-address">
                ${invoice.customer_address || ''}<br>
                ${invoice.customer_email || ''}
            </div>
          </div>

          <table>
            <thead>
              <tr>
                <th style="width: 45%">Açıklama</th>
                <th style="width: 15%; text-align: center;">Miktar</th>
                <th style="width: 15%; text-align: right;">Birim Fiyat</th>
                <th style="width: 10%; text-align: right;">KDV</th>
                <th style="width: 15%; text-align: right;">Tutar</th>
              </tr>
            </thead>
            <tbody>
              ${(invoice.items || []).map((item: any) => `
                <tr>
                  <td>
                    <div style="font-weight: 500; color: #111827;">${item.description}</div>
                    ${item.sku ? `<div style="font-size: 12px; color: #9ca3af; margin-top: 2px;">SKU: ${item.sku}</div>` : ''}
                  </td>
                  <td style="text-align: center;">${item.quantity}</td>
                  <td style="text-align: right;">₺${(item.unitPrice || 0).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                  <td style="text-align: right;">%${item.taxRate || 0}</td>
                  <td style="text-align: right; font-weight: 500;">₺${((item.quantity || 0) * (item.unitPrice || 0)).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>

          <div class="totals">
            <div class="total-row">
              <span>Ara Toplam</span>
              <span>₺${(invoice.subtotal || 0).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
            </div>
            <div class="total-row">
              <span>KDV Toplam</span>
              <span>₺${(invoice.tax_total || 0).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
            </div>
            <div class="total-row grand-total">
              <span>GENEL TOPLAM</span>
              <span>₺${(invoice.total_amount || 0).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
            </div>
          </div>

          <div style="clear: both;"></div>

          ${invoice.notes ? `<div class="notes"><strong>Notlar:</strong> ${invoice.notes}</div>` : ''}
          
          <div class="footer">
            Bu belge bilgisayar ortamında oluşturulmuştur ve ıslak imza gerektirmez.<br>
            © ${new Date().getFullYear()} ${company?.name || 'Şirket Adı'}. Tüm hakları saklıdır.
          </div>
        </body>
      </html>
    `;

    printWindow.document.write(html);
    printWindow.document.close();
    printWindow.print();
  };

  const handleFileUpload = async (invoice: any) => {
    if (!company) return;
    const file = pendingUploads[invoice.id];
    if (!file) return;

    try {
      setUploadingIds(prev => ({ ...prev, [invoice.id]: true }));
      const uploaded = await uploadInvoiceFile(company.id, file);
      
      const updateData = { 
        file_url: uploaded.url, 
        file_path: uploaded.path, 
        status: 'processed' 
      };

      await updateInvoice(company.id, invoice.id, updateData);
      
      // Optimistic update
      setInvoices(prev => prev.map(inv => 
        inv.id === invoice.id 
          ? { ...inv, ...updateData } 
          : inv
      ));

      setPendingUploads(prev => ({ ...prev, [invoice.id]: null }));
    } catch (error) {
      console.error('Upload error:', error);
      alert('Dosya yüklenirken bir hata oluştu.');
    } finally {
      setUploadingIds(prev => ({ ...prev, [invoice.id]: false }));
    }
  };

  const filteredInvoices = (invoices as any[]).filter((inv) => {
    // Text search
    const matchesSearch = inv.invoice_number.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          (inv.customer_name && inv.customer_name.toLowerCase().includes(searchTerm.toLowerCase()));
    
    // Status Filter
    if (statusFilter === 'all') return matchesSearch;
    return matchesSearch && inv.status === statusFilter;
  });

  const { subtotal, taxTotal, total } = calculateTotals();

  // Stats
  const stats = filteredInvoices.reduce((acc, inv) => {
      acc.total += getInvoiceTotal(inv);
      acc.tax += inv.tax_total || 0;
      acc.count += 1;
      return acc;
  }, { total: 0, tax: 0, count: 0 });

  function isMarketplace(invoice: any) {
    if (invoice.marketplace) return true;
    if (invoice.notes && invoice.notes.startsWith('Pazaryeri:')) return true;
    return false;
  }

  function getInvoiceTotal(invoice: any) {
    const totalAmount = Number(invoice.total_amount) || 0;
    if (!isMarketplace(invoice)) return totalAmount;

    const subtotal = Number(invoice.subtotal) || 0;
    const taxTotal = Number(invoice.tax_total) || 0;
    const fromFields = subtotal + taxTotal;

    const fromItems =
      invoice.items && invoice.items.length > 0
        ? invoice.items.reduce((sum: number, item: any) => {
            return sum + (Number(item.unitPrice) || 0) * (Number(item.quantity) || 0);
          }, 0)
        : 0;

    const candidates = [totalAmount, fromFields, fromItems].filter((n) => Number.isFinite(n) && n > 0);
    return candidates.length > 0 ? Math.max(...candidates) : 0;
  }

  return (
    <div className="max-w-7xl mx.auto px-4 py-8">
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Faturalar</h1>
          <p className="text-slate-500 mt-1">Fatura ve fiş kayıtlarını buradan takip edebilirsiniz.</p>
        </div>
        <button
          onClick={() => setShowForm(!showForm)}
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors shadow-sm"
        >
          <Plus className="w-5 h-5" />
          Fatura Oluştur
        </button>
      </div>

      {/* Dashboard & Filters */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 mb-8">
        {/* Stats Cards */}
        <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-200 flex items-center gap-4 transition-transform hover:scale-[1.02]">
          <div className="p-3 bg-blue-50 text-blue-600 rounded-xl">
            <DollarSign className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs text-slate-500 uppercase font-bold tracking-wider">Toplam Tutar</p>
            <p className="text-2xl font-bold text-slate-900 mt-0.5">₺{stats.total.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
          </div>
        </div>
        
        <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-200 flex items-center gap-4 transition-transform hover:scale-[1.02]">
          <div className="p-3 bg-amber-50 text-amber-600 rounded-xl">
            <FileText className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs text-slate-500 uppercase font-bold tracking-wider">KDV Toplamı</p>
            <p className="text-2xl font-bold text-slate-900 mt-0.5">₺{stats.tax.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
          </div>
        </div>
        
        <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-200 flex items-center gap-4 transition-transform hover:scale-[1.02]">
          <div className="p-3 bg-indigo-50 text-indigo-600 rounded-xl">
            <Check className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs text-slate-500 uppercase font-bold tracking-wider">Belge Sayısı</p>
            <p className="text-2xl font-bold text-slate-900 mt-0.5">{stats.count}</p>
          </div>
        </div>

        {/* Filters */}
        <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-200 flex flex-col justify-center">
           <div className="flex items-center gap-2 mb-3 text-slate-500 text-xs font-bold tracking-wider uppercase">
             <Filter className="w-4 h-4" />
             Durum Filtresi
           </div>
           <div className="flex bg-slate-100 p-1.5 rounded-xl">
             <button onClick={() => setStatusFilter('all')} className={`flex-1 py-2 px-3 text-xs rounded-lg font-semibold transition-all shadow-sm ${statusFilter === 'all' ? 'bg-white text-slate-900 ring-1 ring-black/5' : 'text-slate-500 hover:text-slate-900 shadow-none'}`}>Tümü</button>
             <button onClick={() => setStatusFilter('processed')} className={`flex-1 py-2 px-3 text-xs rounded-lg font-semibold transition-all shadow-sm ${statusFilter === 'processed' ? 'bg-white text-emerald-700 ring-1 ring-black/5' : 'text-slate-500 hover:text-slate-900 shadow-none'}`}>İşlenen</button>
             <button onClick={() => setStatusFilter('pending')} className={`flex-1 py-2 px-3 text-xs rounded-lg font-semibold transition-all shadow-sm ${statusFilter === 'pending' ? 'bg-white text-amber-700 ring-1 ring-black/5' : 'text-slate-500 hover:text-slate-900 shadow-none'}`}>Bekleyen</button>
           </div>
        </div>
      </div>

      {showForm && (
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 mb-8 animate-in slide-in-from-top-4 duration-200">
          <h2 className="text-lg font-semibold text-slate-900 mb-6">Yeni Fatura</h2>
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Header Info */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Fatura No</label>
                <input
                  type="text"
                  value={formData.invoiceNumber}
                  onChange={(e) => setFormData({ ...formData, invoiceNumber: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Tarih</label>
                <input
                  type="date"
                  value={formData.invoiceDate}
                  onChange={(e) => setFormData({ ...formData, invoiceDate: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Müşteri Adı</label>
                <input
                  type="text"
                  value={formData.customerName}
                  onChange={(e) => setFormData({ ...formData, customerName: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Adres</label>
              <textarea
                value={formData.customerAddress}
                onChange={(e) => setFormData({ ...formData, customerAddress: e.target.value })}
                rows={2}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {/* Items */}
            <div>
              <h3 className="font-medium text-slate-900 mb-2">Hizmet / Ürünler</h3>
              <div className="space-y-2">
                {formData.items.map((item, idx) => (
                  <div key={idx} className="flex gap-2 items-end">
                    <div className="flex-[3]">
                      <input
                        type="text"
                        placeholder="Açıklama"
                        value={item.description}
                        onChange={(e) => handleItemChange(idx, 'description', e.target.value)}
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                      />
                    </div>
                    <div className="w-20">
                      <input
                        type="number"
                        placeholder="Miktar"
                        value={item.quantity}
                        onChange={(e) => handleItemChange(idx, 'quantity', parseFloat(e.target.value))}
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                      />
                    </div>
                    <div className="w-24">
                      <input
                        type="number"
                        placeholder="Birim F."
                        value={item.unitPrice}
                        onChange={(e) => handleItemChange(idx, 'unitPrice', parseFloat(e.target.value))}
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                      />
                    </div>
                    <div className="w-20">
                      <input
                        type="number"
                        placeholder="KDV"
                        value={item.taxRate}
                        onChange={(e) => handleItemChange(idx, 'taxRate', parseFloat(e.target.value))}
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveItem(idx)}
                      className="p-2 text-red-600 hover:bg-red-50 rounded-lg"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={handleAddItem}
                className="mt-2 text-sm text-blue-600 hover:text-blue-700 font-medium"
              >
                + Satır Ekle
              </button>
            </div>

            {/* Totals */}
            <div className="flex justify-end">
              <div className="w-64 space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-slate-600">Ara Toplam</span>
                  <span>₺{subtotal.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-slate-600">KDV Toplam</span>
                  <span>₺{taxTotal.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                </div>
                <div className="flex justify-between font-bold text-lg border-t pt-2">
                  <span>Genel Toplam</span>
                  <span>₺{total.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                </div>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Notlar</label>
              <textarea
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                rows={2}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Ek Dosya (Opsiyonel)</label>
              <input
                type="file"
                accept="image/*,.pdf"
                onChange={(e) => setUploadFile(e.target.files?.[0] || null)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="flex gap-3 justify-end pt-4 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
              >
                İptal
              </button>
              <button
                type="submit"
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
              >
                Faturayı Kaydet
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="mb-6">
        <div className="relative">
            <input
            type="text"
            placeholder="Fatura no veya müşteri adı ara..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full px-4 py-3 pl-11 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-sm"
            />
            <div className="absolute left-4 top-3.5 text-slate-400">
                <FileText className="w-5 h-5" />
            </div>
        </div>
      </div>

      <div className="space-y-3">
        {loading ? (
          <p className="text-slate-500 text-center py-8">Yükleniyor...</p>
        ) : filteredInvoices.length === 0 ? (
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-12 text-center">
            <FileText className="w-12 h-12 text-slate-300 mx-auto mb-3" />
            <p className="text-slate-600">Fatura bulunamadı</p>
          </div>
        ) : (
          filteredInvoices.map((invoice) => (
            <div key={invoice.id} className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden hover:shadow-md transition-all duration-200 group">
              {/* Card Header & Main Info */}
              <div className="p-5 flex flex-col md:flex-row gap-4 items-start md:items-center justify-between">
                <div className="flex items-start gap-4 flex-1">
                  {/* Icon/Status Box */}
                  <div className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${
                    invoice.status === 'processed' 
                      ? 'bg-emerald-50 text-emerald-600' 
                      : 'bg-amber-50 text-amber-600'
                  }`}>
                    <FileText className="w-6 h-6" />
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      <h3 className="font-bold text-slate-900 text-lg tracking-tight">#{invoice.invoice_number}</h3>
                      {invoice.marketplace && (
                        <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-xs font-medium border border-slate-200 capitalize">
                          {invoice.marketplace}
                        </span>
                      )}
                      <span className="flex items-center gap-1 text-xs text-slate-400 ml-auto md:ml-0">
                        <Calendar className="w-3.5 h-3.5" />
                        {new Date(invoice.invoice_date).toLocaleDateString('tr-TR')}
                      </span>
                    </div>
                    
                    {invoice.customer_name && (
                      <p className="text-slate-600 font-medium truncate">{invoice.customer_name}</p>
                    )}
                    
                    <div className="mt-2 flex items-center gap-2">
                      <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${
                        invoice.status === 'processed' 
                          ? 'bg-emerald-100 text-emerald-700' 
                          : 'bg-amber-100 text-amber-700'
                      }`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${
                          invoice.status === 'processed' ? 'bg-emerald-500' : 'bg-amber-500'
                        }`} />
                        {invoice.status === 'processed' ? 'Tamamlandı' : 'Bekliyor'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Amount & Quick Actions */}
                <div className="flex flex-row md:flex-col items-center md:items-end justify-between w-full md:w-auto gap-4 md:gap-1 pl-16 md:pl-0">
                  <div className="text-right">
                    <p className="text-sm text-slate-500 font-medium">Toplam Tutar (KDV Dahil)</p>
                    <p className="text-2xl font-bold text-slate-900 tracking-tight">
                      ₺{getInvoiceTotal(invoice).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </p>
                  </div>
                </div>
              </div>

              {/* Expandable/Contextual Action Area */}
              <div className="bg-slate-50 border-t border-slate-100 px-5 py-3 flex flex-col md:flex-row gap-4 items-center justify-between">
                
                {/* Left Side: Upload / Alert */}
                <div className="w-full md:w-auto flex-1">
                  {!invoice.file_url ? (
                    <div className="space-y-3">
                      {invoice.marketplace && ['trendyol', 'pazarama'].includes(invoice.marketplace.toLowerCase()) && (
                        <div className="flex items-center justify-between gap-4 p-3 bg-indigo-50 border border-indigo-100 rounded-lg">
                          <div className="flex items-center gap-2 text-indigo-700">
                            <div className="p-1.5 bg-indigo-100 rounded-md">
                              <DollarSign className="w-4 h-4" />
                            </div>
                            <span className="text-sm font-medium">Fatura henüz kesilmemiş</span>
                          </div>
                          <a 
                            href="https://app.robom.com/sales/" 
                            target="_blank" 
                            rel="noreferrer"
                            className="text-xs font-semibold bg-indigo-600 text-white px-3 py-1.5 rounded-md hover:bg-indigo-700 transition-colors shadow-sm whitespace-nowrap"
                          >
                            Robom'a Git
                          </a>
                        </div>
                      )}
                      
                      <div className="flex items-center gap-3 w-full">
                        <div className="relative flex-1 group/file">
                          <label className={`
                            flex items-center justify-between w-full px-4 py-2.5 
                            border-2 border-dashed rounded-xl cursor-pointer transition-all
                            ${pendingUploads[invoice.id] 
                              ? 'border-blue-300 bg-blue-50/50 text-blue-700' 
                              : 'border-slate-300 hover:border-blue-400 hover:bg-slate-50 text-slate-500 hover:text-blue-600'
                            }
                          `}>
                            <div className="flex items-center gap-3 overflow-hidden">
                              <div className={`
                                p-2 rounded-lg transition-colors
                                ${pendingUploads[invoice.id] ? 'bg-blue-100 text-blue-600' : 'bg-slate-100 text-slate-400 group-hover/file:text-blue-500 group-hover/file:bg-blue-50'}
                              `}>
                                <FileText className="w-5 h-5" />
                              </div>
                              <span className="text-sm font-medium truncate">
                                {pendingUploads[invoice.id]?.name || "Fatura Dosyası Seçin (PDF/Resim)"}
                              </span>
                            </div>
                            
                            {!pendingUploads[invoice.id] && (
                              <span className="text-xs font-semibold bg-slate-100 px-2 py-1 rounded text-slate-500 group-hover/file:bg-blue-100 group-hover/file:text-blue-600 transition-colors">
                                Gözat
                              </span>
                            )}

                            <input
                              type="file"
                              accept="image/*,.pdf"
                              onChange={(e) => setPendingUploads(prev => ({ ...prev, [invoice.id]: e.target.files?.[0] || null }))}
                              className="hidden"
                            />
                          </label>
                        </div>

                        {pendingUploads[invoice.id] && (
                          <button
                            onClick={() => handleFileUpload(invoice)}
                            disabled={uploadingIds[invoice.id]}
                            className={`
                              px-5 py-2.5 rounded-xl text-sm font-bold shadow-sm transition-all flex items-center gap-2
                              ${uploadingIds[invoice.id]
                                ? 'bg-slate-100 text-slate-400 cursor-wait'
                                : 'bg-blue-600 text-white hover:bg-blue-700 hover:shadow-md active:scale-95'
                              }
                            `}
                          >
                            {uploadingIds[invoice.id] ? (
                              <>
                                <div className="w-4 h-4 border-2 border-slate-400 border-t-transparent rounded-full animate-spin" />
                                Yükleniyor...
                              </>
                            ) : (
                              <>
                                <div className="w-2 h-2 rounded-full bg-white animate-pulse" />
                                Yükle
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 text-sm text-slate-500">
                      <div className="w-2 h-2 rounded-full bg-emerald-500"></div>
                      Fatura dosyası yüklendi
                    </div>
                  )}
                </div>

                {/* Right Side: Action Buttons */}
                <div className="flex items-center gap-2 w-full md:w-auto justify-end pt-3 md:pt-0 border-t md:border-t-0 border-slate-200 md:border-none">
                  {!isMarketplace(invoice) && (
                    <button
                      onClick={() => toggleProcessed(invoice)}
                      className={`p-2 rounded-lg border transition-all ${
                        invoice.status === 'processed' 
                          ? 'bg-white border-slate-200 text-slate-400 hover:text-emerald-600 hover:border-emerald-200' 
                          : 'bg-white border-slate-200 text-slate-400 hover:text-amber-600 hover:border-amber-200'
                      }`}
                      title={invoice.status === 'processed' ? 'İşlenmedi Yap' : 'İşlendi Olarak İşaretle'}
                    >
                      {invoice.status === 'processed' ? <X className="w-4 h-4" /> : <Check className="w-4 h-4" />}
                    </button>
                  )}
                  
                  {(!isMarketplace(invoice) || !!invoice.file_url) && (
                    <button
                      onClick={() => handlePrint(invoice)}
                      className="p-2 bg-white border border-slate-200 text-slate-600 rounded-lg hover:border-slate-300 hover:text-slate-900 transition-all shadow-sm"
                      title="Yazdır"
                    >
                      <Printer className="w-4 h-4" />
                    </button>
                  )}

                  {invoice.file_url && (
                    <>
                      <a
                        href={invoice.file_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-2 bg-white border border-slate-200 text-blue-600 rounded-lg hover:border-blue-200 hover:bg-blue-50 transition-all shadow-sm"
                        title="Dosyayı İndir"
                      >
                        <Download className="w-4 h-4" />
                      </a>
                      <label className="p-2 bg-white border border-slate-200 text-indigo-600 rounded-lg hover:border-indigo-200 hover:bg-indigo-50 transition-all shadow-sm cursor-pointer" title="Dosyayı Değiştir">
                        <input
                          type="file"
                          accept="image/*,.pdf"
                          onChange={async (e) => {
                            if (!company) return;
                            const file = e.target.files?.[0];
                            if (!file) return;
                            if (invoice.file_path) {
                              await deleteInvoiceFile(invoice.file_path);
                            }
                            const uploaded = await uploadInvoiceFile(company.id, file);
                            await updateInvoice(company.id, invoice.id, { file_url: uploaded.url, file_path: uploaded.path });
                            fetchInvoices();
                          }}
                          className="hidden"
                        />
                        <FileText className="w-4 h-4" />
                      </label>
                    </>
                  )}

                  {!isMarketplace(invoice) && (
                    <button
                      onClick={() => handleDelete(invoice.id, invoice.file_path)}
                      className="p-2 bg-white border border-slate-200 text-red-600 rounded-lg hover:border-red-200 hover:bg-red-50 transition-all shadow-sm"
                      title="Sil"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
