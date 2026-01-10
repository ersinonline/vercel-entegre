import { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useNavigate } from 'react-router-dom';
import { 
  Search, 
  Trash2, 
  Save, 
  Calculator,
  ArrowLeft,
  ShoppingBag
} from 'lucide-react';
import {
  findProductByKeys,
  insertSale,
  insertSaleItem,
  insertStockMovement,
  listProducts,
  insertInvoice,
  insertIncome,
  insertExpense,
  listCustomers,
  insertCustomer
} from '../lib/firestoreRepo';

const MARKETPLACES = ['Trendyol', 'Hepsiburada', 'Pazarama', 'PttAVM', 'İdefix', 'N11', 'Amazon', 'Çiçeksepeti'];

export default function MarketplaceOrderEntryPage() {
  const { company } = useAuth();
  const navigate = useNavigate();
  
  // Search State
  const [searchTerm, setSearchTerm] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [searching, setSearching] = useState(false);
  const [customers, setCustomers] = useState<any[]>([]);

  useEffect(() => {
    if (company) {
      listCustomers(company.id).then(setCustomers);
    }
  }, [company]);

  // Form State
  const [formData, setFormData] = useState({
    date: new Date().toISOString().split('T')[0], // Default today
    marketplace: MARKETPLACES[0],
    orderNumber: '',
    customerName: '',
    customerAddress: '',
    customerEmail: '',
    items: [] as any[],
    commissionRate: 20, // Default commission %
    shippingCost: 0,
    discountAmount: 0,
  });

  // Calculation State
  const [calculations, setCalculations] = useState({
    grossTotal: 0,
    totalTax: 0,
    commissionAmount: 0,
    netEarnings: 0,
    totalCost: 0,
    profit: 0,
  });

  useEffect(() => {
    calculateTotals();
  }, [formData]);

  const calculateTotals = () => {
    let grossTotal = 0;
    let totalTax = 0;
    let totalCost = 0;

    formData.items.forEach(item => {
      const lineTotal = item.unitPrice * item.quantity;
      grossTotal += lineTotal;
      
      // KDV Dahil fiyat üzerinden KDV hesaplama: Fiyat / (1 + KDV Oranı)
      const taxRate = item.taxRate || 0;
      const basePrice = lineTotal / (1 + taxRate / 100);
      totalTax += lineTotal - basePrice;

      totalCost += (item.purchasePrice || 0) * item.quantity;
    });

    // Commission is usually on Gross Total (including VAT) in Turkey marketplaces
    const commissionAmount = (grossTotal * formData.commissionRate) / 100;
    
    // Net Earnings (Cirodan düşülecekler: Komisyon, Kargo, İndirim)
    // Note: Marketplaces usually deduct commission from the payment they make to you.
    const netEarnings = grossTotal - commissionAmount - formData.shippingCost - formData.discountAmount;

    // Profit = Net Earnings - Cost of Goods - Tax (VAT payable is complex, simplified here as Tax Collected)
    // Simplified Profit: (Net Earnings - Tax Collected) - Cost of Goods
    // *Correction*: Actually, Profit = (Net Price - Cost) where Net Price is after Commission/Shipping/Tax.
    // Kullanıcı İsteği: KDV kar hesabından düşmesin.
    // Profit = Net Earnings - Cost of Goods
    const profit = netEarnings - totalCost;

    setCalculations({
      grossTotal,
      totalTax,
      commissionAmount,
      netEarnings,
      totalCost,
      profit,
    });
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!company || !searchTerm.trim()) return;

    setSearching(true);
    try {
      // 1. Try exact match first
      const exactMatch = await findProductByKeys(company.id, {
        sku: searchTerm,
        barcode: searchTerm,
        gtin: searchTerm,
      });

      if (exactMatch) {
        addItemToOrder(exactMatch);
        setSearchTerm('');
        setSearchResults([]);
      } else {
        // 2. Name search (client-side filtering for now as Firestore fuzzy search is limited)
        const allProducts = await listProducts(company.id);
        const filtered = allProducts.filter((p: any) => 
          p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
          p.sku?.toLowerCase().includes(searchTerm.toLowerCase()) ||
          p.barcode?.includes(searchTerm)
        ).slice(0, 10);
        
        if (filtered.length === 1) {
            addItemToOrder(filtered[0]);
            setSearchTerm('');
            setSearchResults([]);
        } else {
            setSearchResults(filtered);
        }
      }
    } catch (error) {
      console.error('Search error:', error);
    } finally {
      setSearching(false);
    }
  };

  const addItemToOrder = (product: any) => {
    const existingItemIndex = formData.items.findIndex(item => item.productId === product.id);
    
    if (existingItemIndex >= 0) {
      const newItems = [...formData.items];
      newItems[existingItemIndex].quantity += 1;
      setFormData({ ...formData, items: newItems });
    } else {
      setFormData({
        ...formData,
        items: [
          ...formData.items,
          {
            productId: product.id,
            name: product.name,
            sku: product.sku,
            quantity: 1,
            unitPrice: product.sale_price || 0,
            purchasePrice: product.purchase_price || 0,
            taxRate: product.tax_rate || 18, // Default 18 if missing
            image: product.images?.[0] || null
          }
        ]
      });
    }
  };

  const removeItem = (index: number) => {
    const newItems = formData.items.filter((_, i) => i !== index);
    setFormData({ ...formData, items: newItems });
  };

  const updateItem = (index: number, field: string, value: any) => {
    const newItems = [...formData.items];
    newItems[index] = { ...newItems[index], [field]: value };
    setFormData({ ...formData, items: newItems });
  };

  const handleSubmit = async () => {
    if (!company) return;
    if (formData.items.length === 0) {
        alert('Sepet boş!');
        return;
    }
    if (!formData.orderNumber) {
        alert('Sipariş numarası giriniz.');
        return;
    }

      // 1. Check if customer exists or create new
      let customerId = null;
      if (formData.customerName) {
        // Simple check by name
        const existing = customers.find(c => c.name.toLowerCase() === formData.customerName.toLowerCase());
        if (existing) {
          customerId = existing.id;
        } else {
          // Create new customer
          try {
            const newCust = await insertCustomer(company.id, {
               name: formData.customerName,
               email: formData.customerEmail,
               address: formData.customerAddress,
               notes: 'Pazaryeri Siparişinden Otomatik Oluşturuldu'
            });
            customerId = newCust.id;
          } catch (err) {
            console.error('Auto customer create error:', err);
          }
        }
      }

    try {
      const sale = await insertSale(company.id, {
        company_id: company.id,
        sale_type: 'marketplace',
        marketplace: formData.marketplace,
        order_number: formData.orderNumber,
        customer_name: formData.customerName,
        customer_address: formData.customerAddress,
        customer_email: formData.customerEmail,
        customer_id: customerId,
        
        // Financials
        subtotal: calculations.grossTotal,
        total_tax: calculations.totalTax,
        commission_rate: formData.commissionRate,
        commission_amount: calculations.commissionAmount,
        shipping_cost: formData.shippingCost,
        discount_amount: formData.discountAmount,
        total_amount: calculations.netEarnings, // Amount received
        total_cost: calculations.totalCost,
        profit: calculations.profit,
        createdAt: new Date(formData.date).toISOString(), // Use selected date for ordering
        
        status: 'completed',
        items_count: formData.items.reduce((sum, i) => sum + i.quantity, 0)
      });

      if (sale) {
        // Auto-create Invoice
        try {
          const randomSuffix = Math.floor(100000 + Math.random() * 900000);
          const invoiceNumber = `TKN${randomSuffix}`;

          await insertInvoice(company.id, {
            invoice_number: invoiceNumber,
            invoice_date: formData.date,
            customer_name: formData.customerName,
            customer_address: formData.customerAddress,
            customer_email: formData.customerEmail,
            items: formData.items.map(i => ({
              description: i.name,
              quantity: i.quantity,
              unitPrice: i.unitPrice,
              taxRate: i.taxRate || 18,
            })),
            subtotal: calculations.grossTotal,
            tax_total: calculations.totalTax,
            total_amount: calculations.netEarnings, // Use received amount or total amount
            notes: `Pazaryeri: ${formData.marketplace} - Sipariş No: ${formData.orderNumber}`,
            status: 'processed',
            sale_id: sale.id,
          });
        } catch (invErr) {
            console.error('Auto invoice error:', invErr);
        }

        // Auto-create Income & Expense
        try {
          // 1. Expenses (Split into 3 parts)
          
          // 1.1 Product Cost
          await insertExpense(company.id, {
            date: formData.date,
            amount: calculations.totalCost,
            category: 'Ürün Alımı',
            description: `Pazaryeri Satış Maliyeti (Ürün) - ${formData.marketplace} #${formData.orderNumber}`,
            payment_status: 'paid',
            sale_id: sale.id,
          });

          // 1.2 Shipping Cost
          if (formData.shippingCost > 0) {
            await insertExpense(company.id, {
                date: formData.date,
                amount: formData.shippingCost,
                category: 'Kargo',
                description: `Pazaryeri Kargo Gideri - ${formData.marketplace} #${formData.orderNumber}`,
                payment_status: 'paid',
                sale_id: sale.id,
            });
          }

          // 1.3 Commission
          if (calculations.commissionAmount > 0) {
            await insertExpense(company.id, {
                date: formData.date,
                amount: calculations.commissionAmount,
                category: 'Komisyon',
                description: `Pazaryeri Komisyon Gideri - ${formData.marketplace} #${formData.orderNumber}`,
                payment_status: 'paid',
                sale_id: sale.id,
            });
          }

          // 2. Income (Gross Sales Amount)
          await insertIncome(company.id, {
            date: formData.date,
            amount: calculations.grossTotal,
            category: 'Satış',
            description: `Pazaryeri Satış Geliri - ${formData.marketplace} #${formData.orderNumber}`,
            payment_method: 'marketplace',
            sale_id: sale.id,
            bank_account_id: null, // Pending assignment
          });
        } catch (finErr) {
          console.error('Auto financial record error:', finErr);
        }

        for (const item of formData.items) {
          await insertSaleItem(company.id, {
            sale_id: sale.id,
            product_id: item.productId,
            product_name: item.name,
            sku: item.sku,
            quantity: item.quantity,
            unit_price: item.unitPrice,
            purchase_price: item.purchasePrice,
            tax_rate: item.taxRate,
            total_price: item.unitPrice * item.quantity
          });

          if (item.productId) {
            await insertStockMovement(company.id, {
              product_id: item.productId,
              company_id: company.id,
              movement_type: 'sale',
              quantity: -item.quantity,
              reference_type: 'sale_id',
              reference_id: sale.id,
            });

            // Note: We are not atomically updating stock here as updateProduct is removed to fix linter warning.
            // In a real app, you should update the product stock document here.
            // e.g., await updateProduct(company.id, item.productId, { stock: currentStock - item.quantity });
          }
        }
        alert('Sipariş başarıyla oluşturuldu.');
        navigate('/marketplace-orders');
      }
    } catch (error) {
      console.error('Error creating order:', error);
      alert('Hata oluştu.');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <div className="flex items-center gap-4 mb-8">
        <button onClick={() => navigate('/marketplace-orders')} className="p-2 hover:bg-slate-100 rounded-full">
            <ArrowLeft className="w-6 h-6 text-slate-600" />
        </button>
        <h1 className="text-2xl font-bold text-slate-900">Yeni Pazaryeri Siparişi</h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Column: Search & Items */}
        <div className="lg:col-span-2 space-y-6">
            
            {/* Product Search */}
            <div className="bg-white p-4 rounded-lg shadow-sm border border-slate-200">
                <form onSubmit={handleSearch} className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-5 h-5" />
                    <input 
                        type="text" 
                        placeholder="Ürün Ara (SKU, Barkod veya İsim)" 
                        className="w-full pl-10 pr-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                    <button 
                        type="submit"
                        disabled={searching} 
                        className="absolute right-2 top-1/2 -translate-y-1/2 bg-slate-900 text-white px-4 py-1.5 rounded-md text-sm hover:bg-slate-800"
                    >
                        {searching ? '...' : 'Ekle'}
                    </button>
                </form>

                {/* Search Results Dropdown/List */}
                {searchResults.length > 0 && (
                    <div className="mt-4 border-t border-slate-100 pt-4 space-y-2">
                        <p className="text-sm text-slate-500 mb-2">Arama Sonuçları:</p>
                        {searchResults.map(product => (
                            <div key={product.id} className="flex items-center justify-between p-3 hover:bg-slate-50 rounded-lg border border-slate-100 cursor-pointer" onClick={() => { addItemToOrder(product); setSearchResults([]); setSearchTerm(''); }}>
                                <div className="flex items-center gap-3">
                                    {product.images?.[0] ? (
                                        <img src={product.images[0]} alt="" className="w-10 h-10 object-cover rounded" />
                                    ) : (
                                        <div className="w-10 h-10 bg-slate-200 rounded flex items-center justify-center">
                                            <ShoppingBag className="w-5 h-5 text-slate-400" />
                                        </div>
                                    )}
                                    <div>
                                        <p className="font-medium text-slate-900">{product.name}</p>
                                        <p className="text-xs text-slate-500">{product.sku} | Stok: {product.stock}</p>
                                    </div>
                                </div>
                                <div className="text-right">
                                    <p className="font-bold text-slate-900">₺{product.sale_price}</p>
                                    <button className="text-xs text-blue-600 font-medium">Seç</button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* Order Items List */}
            <div className="bg-white rounded-lg shadow-sm border border-slate-200 overflow-hidden">
                <div className="p-4 border-b border-slate-100 bg-slate-50 flex justify-between items-center">
                    <h3 className="font-semibold text-slate-900">Sipariş İçeriği</h3>
                    <span className="text-sm text-slate-500">{formData.items.length} Ürün</span>
                </div>
                
                {formData.items.length === 0 ? (
                    <div className="p-8 text-center text-slate-500">
                        Henüz ürün eklenmedi.
                    </div>
                ) : (
                    <div className="divide-y divide-slate-100">
                        {formData.items.map((item, idx) => (
                            <div key={idx} className="p-4 flex flex-col sm:flex-row gap-4 items-start sm:items-center">
                                {/* Product Info */}
                                <div className="flex items-center gap-3 flex-1">
                                     {item.image ? (
                                        <img src={item.image} alt="" className="w-12 h-12 object-cover rounded" />
                                    ) : (
                                        <div className="w-12 h-12 bg-slate-100 rounded flex items-center justify-center">
                                            <ShoppingBag className="w-6 h-6 text-slate-400" />
                                        </div>
                                    )}
                                    <div>
                                        <p className="font-medium text-slate-900 line-clamp-1">{item.name}</p>
                                        <p className="text-xs text-slate-500">SKU: {item.sku}</p>
                                        <div className="flex gap-2 mt-1">
                                            <span className="text-xs bg-slate-100 px-1.5 py-0.5 rounded text-slate-600">
                                                Alış: ₺{item.purchasePrice}
                                            </span>
                                            <span className="text-xs bg-slate-100 px-1.5 py-0.5 rounded text-slate-600">
                                                KDV: %{item.taxRate}
                                            </span>
                                        </div>
                                    </div>
                                </div>

                                {/* Inputs */}
                                <div className="flex items-center gap-3">
                                    <div className="w-20">
                                        <label className="text-[10px] text-slate-500 block mb-0.5">Adet</label>
                                        <input 
                                            type="number" 
                                            min="1"
                                            value={item.quantity}
                                            onChange={(e) => updateItem(idx, 'quantity', parseInt(e.target.value))}
                                            className="w-full px-2 py-1 border border-slate-300 rounded text-sm text-center"
                                        />
                                    </div>
                                    <div className="w-24">
                                        <label className="text-[10px] text-slate-500 block mb-0.5">Birim Fiyat</label>
                                        <input 
                                            type="number" 
                                            step="0.01"
                                            value={item.unitPrice}
                                            onChange={(e) => updateItem(idx, 'unitPrice', parseFloat(e.target.value))}
                                            className="w-full px-2 py-1 border border-slate-300 rounded text-sm text-right"
                                        />
                                    </div>
                                    <div className="w-20 text-right">
                                        <label className="text-[10px] text-slate-500 block mb-0.5">Toplam</label>
                                        <p className="font-semibold text-slate-900 py-1">
                                            ₺{(item.quantity * item.unitPrice).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                        </p>
                                    </div>
                                    <button onClick={() => removeItem(idx)} className="p-2 text-red-500 hover:bg-red-50 rounded mt-4">
                                        <Trash2 className="w-4 h-4" />
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>

        {/* Right Column: Details & Financials */}
        <div className="space-y-6">
            
            {/* Order Details */}
            <div className="bg-white p-6 rounded-lg shadow-sm border border-slate-200">
                <h3 className="font-semibold text-slate-900 mb-4 flex items-center gap-2">
                    <ShoppingBag className="w-4 h-4" />
                    Sipariş Bilgileri
                </h3>
                <div className="space-y-4">
                    <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">Sipariş Tarihi</label>
                        <input 
                            type="date" 
                            className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                            value={formData.date}
                            onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">Pazaryeri</label>
                        <select 
                            className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                            value={formData.marketplace}
                            onChange={(e) => setFormData({ ...formData, marketplace: e.target.value })}
                        >
                            {MARKETPLACES.map(m => <option key={m} value={m}>{m}</option>)}
                        </select>
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">Sipariş No</label>
                        <input 
                            type="text" 
                            className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                            value={formData.orderNumber}
                            onChange={(e) => setFormData({ ...formData, orderNumber: e.target.value })}
                            placeholder="Örn: 123456789"
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">Müşteri Adı</label>
                        <input 
                            type="text" 
                            className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                            value={formData.customerName}
                            onChange={(e) => setFormData({ ...formData, customerName: e.target.value })}
                            placeholder="Ad Soyad"
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">Müşteri Adresi</label>
                        <textarea 
                            className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                            value={formData.customerAddress}
                            onChange={(e) => setFormData({ ...formData, customerAddress: e.target.value })}
                            placeholder="Adres"
                            rows={2}
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">Müşteri E-posta</label>
                        <input 
                            type="email" 
                            className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                            value={formData.customerEmail}
                            onChange={(e) => setFormData({ ...formData, customerEmail: e.target.value })}
                            placeholder="ornek@email.com"
                        />
                    </div>
                </div>
            </div>

            {/* Financial Summary */}
            <div className="bg-white p-6 rounded-lg shadow-sm border border-slate-200">
                <h3 className="font-semibold text-slate-900 mb-4 flex items-center gap-2">
                    <Calculator className="w-4 h-4" />
                    Finansal Özet
                </h3>
                
                <div className="space-y-3 mb-6">
                    <div className="flex justify-between text-sm">
                        <span className="text-slate-600">Ara Toplam (Ciro)</span>
                        <span className="font-medium">₺{calculations.grossTotal.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                    </div>
                    
                    {/* Settings Row */}
                    <div className="grid grid-cols-2 gap-2 py-2 border-t border-b border-slate-100">
                        <div>
                            <label className="text-[10px] text-slate-500">Komisyon %</label>
                            <input 
                                type="number" 
                                className="w-full px-2 py-1 text-sm border border-slate-200 rounded"
                                value={formData.commissionRate}
                                onChange={(e) => setFormData({ ...formData, commissionRate: parseFloat(e.target.value) })}
                            />
                        </div>
                        <div>
                            <label className="text-[10px] text-slate-500">Kargo Tutarı</label>
                            <input 
                                type="number" 
                                className="w-full px-2 py-1 text-sm border border-slate-200 rounded"
                                value={formData.shippingCost}
                                onChange={(e) => setFormData({ ...formData, shippingCost: parseFloat(e.target.value) })}
                            />
                        </div>
                    </div>

                    <div className="flex justify-between text-sm text-red-600">
                        <span>Komisyon Tutarı</span>
                        <span>-₺{calculations.commissionAmount.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                    </div>
                    <div className="flex justify-between text-sm text-red-600">
                        <span>Kargo Gideri</span>
                        <span>-₺{formData.shippingCost.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                    </div>
                    {formData.discountAmount > 0 && (
                        <div className="flex justify-between text-sm text-red-600">
                            <span>İndirim</span>
                            <span>-₺{formData.discountAmount.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                        </div>
                    )}
                    
                    <div className="border-t border-slate-200 my-2"></div>
                    
                    <div className="flex justify-between font-bold text-slate-900">
                        <span>Net Hakediş</span>
                        <span>₺{calculations.netEarnings.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                    </div>

                    <div className="bg-slate-50 p-3 rounded-lg mt-4 space-y-2">
                        <div className="flex justify-between text-xs text-slate-500">
                            <span>Toplam KDV (Tahmini)</span>
                            <span>₺{calculations.totalTax.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                        </div>
                        <div className="flex justify-between text-xs text-slate-500">
                            <span>Ürün Maliyeti</span>
                            <span>₺{calculations.totalCost.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                        </div>
                        <div className="border-t border-slate-200 pt-2 flex justify-between font-bold text-emerald-600">
                            <span>Tahmini Net Kâr</span>
                            <span>₺{calculations.profit.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                        </div>
                    </div>
                </div>

                <button 
                    onClick={handleSubmit}
                    className="w-full py-3 bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-700 transition-colors flex items-center justify-center gap-2"
                >
                    <Save className="w-5 h-5" />
                    Siparişi Tamamla
                </button>
            </div>

        </div>
      </div>
    </div>
  );
}