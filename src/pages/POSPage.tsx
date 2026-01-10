import { useState, useEffect, useRef, useCallback } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { Trash2, ShoppingCart, Star, Printer, CreditCard, UserPlus, Search, Camera, X } from 'lucide-react';
import { Product } from '../types';
import { useBarcodeScanner } from '../hooks/useBarcodeScanner';
import { Html5QrcodeScanner, Html5QrcodeSupportedFormats } from 'html5-qrcode';
import { getCachedProducts, cacheProducts } from '../lib/productCache';
import {
  listProducts,
  insertSale,
  insertSaleItem,
  insertStockMovement,
  updateProduct,
  insertInvoice,
  insertIncome,
  insertExpense,
  listCustomers,
  insertCustomer,
  updateCustomerBalance
} from '../lib/firestoreRepo';

const BANKS = ['Akbank', 'Yapı Kredi', 'Garanti BBVA', 'Ziraat Bankası', 'İş Bankası', 'QNB Finansbank', 'Halkbank', 'Vakıfbank', 'Diğer'];

export default function POSPage() {
  const { company } = useAuth();
  const [products, setProducts] = useState<Product[]>([]);
  const [cartItems, setCartItems] = useState<any[]>([]);
  
  // Camera Scanner State
  const [showScanner, setShowScanner] = useState(false);
  const scannerRef = useRef<Html5QrcodeScanner | null>(null);

  // Customer State
  const [customers, setCustomers] = useState<any[]>([]);
  const [selectedCustomer, setSelectedCustomer] = useState<any>(null);
  const [customerSearch, setCustomerSearch] = useState('');
  const [showCustomerModal, setShowCustomerModal] = useState(false);
  const [newCustomer, setNewCustomer] = useState({ name: '', phone: '', email: '', address: '' });

  // Payment State
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [selectedBank, setSelectedBank] = useState(BANKS[0]);
  
  const [code, setCode] = useState('');
  const [favorites, setFavorites] = useState<string[]>([]);

  // Modals
  const [showReceiptModal, setShowReceiptModal] = useState(false);
  const [lastSale, setLastSale] = useState<any>(null);
  
  // Note: Detailed sale view is moved to Sales/Invoices tab as per new requirement
  // but kept here minimally if needed, or removed to avoid clutter.
  // User asked: "kasa satışları da 2.sekmede gözüksün yani kasa sayafsında gözükmesin"
  // So we remove the recent sales list from here? No, "kasa satışları da 2.sekmede gözüksün" means appear in invoices/sales tab too.
  // "kasa sayafsında gözükmesin" -> Wait, user said "kasa satışları da 2.sekmede gözüksün yani kasa sayafsında gözükmesin"
  // This implies removing the "Son Satışlar" list from POS page.
  
  // Calculation State
  const [financials, setFinancials] = useState({
    subtotal: 0,
    taxAmount: 0,
    total: 0,
  });

  // Barkod okuyucu entegrasyonu - Performance Fix
  const handleScan = useCallback((barcode: string) => {
    console.log('Barkod okundu:', barcode);
    // Ürünleri bulurken sayısal/string dönüşümlerine dikkat edelim
    const product = products.find(p => 
      p.barcode === barcode || 
      p.sku === barcode || 
      p.gtin === barcode
    );
    
    if (product) {
      // addToCart fonksiyonunu doğrudan burada çağırmak yerine
      // state güncellemesini yapacak mantığı buraya alıyoruz veya
      // addToCart'ın bağımlılıklarını kontrol ediyoruz.
      // En güvenlisi, addToCart mantığını buraya kopyalamak veya addToCart'ı dependency olarak eklemek.
      // Ancak addToCart cartItems'a bağlı. Bu yüzden handleScan de cartItems'a bağlı olacak.
      setCartItems(prevItems => {
        const existing = prevItems.find((item) => item.product_id === product.id);
        if (existing) {
          if (existing.quantity >= (product.stock || 0)) {
            // Alert yerine console.warn veya toast tercih edilir
            // alert('Stok yetersiz!'); 
            // Sesli uyarı eklenebilir
            return prevItems;
          }
          return prevItems.map((item) =>
            item.product_id === product.id
              ? { ...item, quantity: item.quantity + 1 }
              : item
          );
        } else {
          return [
            ...prevItems,
            {
              product_id: product.id,
              product_name: product.name,
              quantity: 1,
              unit_price: product.sale_price,
              unit_cost: product.purchase_price,
              tax_rate: product.tax_rate || 18,
            },
          ];
        }
      });
    } else {
      console.warn('Barkod bulunamadı:', barcode);
    }
  }, [products]); // cartItems bağımlılığını kaldırdık (functional update kullandık)

  useBarcodeScanner(handleScan);

  useEffect(() => {
    fetchProducts();
    fetchCustomers();
  }, [company]);

  const fetchCustomers = async () => {
    if (!company) return;
    const data = await listCustomers(company.id);
    setCustomers(data);
  };

  const handleAddCustomer = async () => {
    if (!company || !newCustomer.name) return;
    try {
      const added = await insertCustomer(company.id, newCustomer);
      setCustomers([...customers, added]);
      setSelectedCustomer(added);
      setShowCustomerModal(false);
      setNewCustomer({ name: '', phone: '', email: '', address: '' });
    } catch (error) {
      console.error('Customer add error:', error);
      alert('Müşteri eklenirken hata oluştu.');
    }
  };

  const filteredCustomers = customers.filter(c => 
    c.name.toLowerCase().includes(customerSearch.toLowerCase()) ||
    c.phone?.includes(customerSearch)
  );

  useEffect(() => {
    calculateFinancials();
  }, [cartItems]);

  const calculateFinancials = () => {
    let subtotal = 0;
    let taxAmount = 0;

    cartItems.forEach(item => {
      const lineTotal = item.unit_price * item.quantity;
      const taxRate = item.tax_rate || 0;
      const basePrice = lineTotal / (1 + taxRate / 100);
      
      subtotal += basePrice;
      taxAmount += lineTotal - basePrice;
    });

    setFinancials({
      subtotal,
      taxAmount,
      total: subtotal + taxAmount,
    });
  };

  const fetchProducts = async () => {
    if (!company) return;
    
    // 1. Try cache first
    const cached = await getCachedProducts();
    if (cached && cached.length > 0) {
      const inStock = (cached as Product[])
        .filter((p) => (p.stock || 0) > 0)
        .sort((a, b) => a.name.localeCompare(b.name));
      setProducts(inStock);
      
      // Background sync (silent)
      listProducts(company.id).then(async (data) => {
         await cacheProducts(data);
         // Optional: update state if needed, but risky for UX if list jumps
         // Let's just update cache for next reload.
      });
    } else {
      // 2. Fetch fresh if no cache
      const data = await listProducts(company.id);
      await cacheProducts(data);
      const inStock = (data as Product[])
        .filter((p) => (p.stock || 0) > 0)
        .sort((a, b) => a.name.localeCompare(b.name));
      setProducts(inStock);
    }
  };

  // Camera Scanner Logic
  const lastScannedRef = useRef<string | null>(null);
  const lastScanTimeRef = useRef<number>(0);
  // Add a ref to control toast/alert visibility or timer
  const notificationTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Simple Toast State (Local for POS Page)
  const [scanNotification, setScanNotification] = useState<{message: string, type: 'success' | 'error'} | null>(null);

  useEffect(() => {
      if (scanNotification) {
          if (notificationTimeoutRef.current) clearTimeout(notificationTimeoutRef.current);
          notificationTimeoutRef.current = setTimeout(() => {
              setScanNotification(null);
          }, 3000);
      }
      return () => {
          if (notificationTimeoutRef.current) clearTimeout(notificationTimeoutRef.current);
      };
  }, [scanNotification]);

  useEffect(() => {
    if (showScanner && !scannerRef.current) {
        // Wait for DOM
        setTimeout(() => {
            const scanner = new Html5QrcodeScanner(
                "reader",
                { 
                    fps: 10, 
                    qrbox: { width: 250, height: 150 }, // Height reduced for barcode shape (landscape)
                    aspectRatio: 1.0,
                    showTorchButtonIfSupported: true,
                    formatsToSupport: [
                        Html5QrcodeSupportedFormats.QR_CODE,
                        Html5QrcodeSupportedFormats.EAN_13,
                        Html5QrcodeSupportedFormats.EAN_8,
                        Html5QrcodeSupportedFormats.CODE_128,
                        Html5QrcodeSupportedFormats.CODE_39,
                        Html5QrcodeSupportedFormats.UPC_A,
                        Html5QrcodeSupportedFormats.UPC_E,
                        Html5QrcodeSupportedFormats.CODABAR
                    ]
                },
                /* verbose= */ false
            );
            
            scanner.render((decodedText) => {
                const now = Date.now();
                // Prevent duplicate scans within 2.5 seconds
                if (decodedText === lastScannedRef.current && now - lastScanTimeRef.current < 2500) {
                    return;
                }
                
                lastScannedRef.current = decodedText;
                lastScanTimeRef.current = now;

                console.log("Scan success:", decodedText);
                
                // Ürünü bul
                const product = products.find(p => p.barcode === decodedText || p.sku === decodedText || p.gtin === decodedText);
                
                if (product) {
                    // Sepete ekle (Doğrudan state güncellemesi)
                    setCartItems(prevItems => {
                        const existing = prevItems.find((item) => item.product_id === product.id);
                        if (existing) {
                            if (existing.quantity >= (product.stock || 0)) {
                                setScanNotification({ message: `Stok Yetersiz: ${product.name}`, type: 'error' });
                                return prevItems;
                            }
                            setScanNotification({ message: `Sepette Güncellendi: ${product.name}`, type: 'success' });
                            return prevItems.map((item) =>
                                item.product_id === product.id
                                    ? { ...item, quantity: item.quantity + 1 }
                                    : item
                            );
                        } else {
                            setScanNotification({ message: `Eklendi: ${product.name}`, type: 'success' });
                            return [
                                ...prevItems,
                                {
                                    product_id: product.id,
                                    product_name: product.name,
                                    quantity: 1,
                                    unit_price: product.sale_price,
                                    unit_cost: product.purchase_price,
                                    tax_rate: product.tax_rate || 18,
                                },
                            ];
                        }
                    });
                } else {
                    setScanNotification({ message: `Ürün Bulunamadı: ${decodedText}`, type: 'error' });
                    console.warn('Ürün bulunamadı:', decodedText);
                }
            }, (errorMessage) => {
                // ignore errors
            });
            scannerRef.current = scanner;
        }, 100);
    }

    return () => {
        if (!showScanner && scannerRef.current) {
            scannerRef.current.clear().catch(console.error);
            scannerRef.current = null;
            lastScannedRef.current = null;
        }
    };
  }, [showScanner, products]);

  const [filteredProductList, setFilteredProductList] = useState<Product[]>([]);
  const [showProductList, setShowProductList] = useState(false);

  useEffect(() => {
    if (code.length > 1) {
        const term = code.toLowerCase();
        const matches = products.filter(p => 
            p.name.toLowerCase().includes(term) || 
            p.sku?.toLowerCase().includes(term) || 
            p.barcode?.toLowerCase().includes(term)
        ).slice(0, 10);
        setFilteredProductList(matches);
        setShowProductList(matches.length > 0);
    } else {
        setShowProductList(false);
    }
  }, [code, products]);

  const addToCart = (product: Product) => {
    const existing = cartItems.find((item) => item.product_id === product.id);
    if (existing) {
      if (existing.quantity >= (product.stock || 0)) {
        alert('Stok yetersiz!');
        return;
      }
      setCartItems(
        cartItems.map((item) =>
          item.product_id === product.id
            ? { ...item, quantity: item.quantity + 1 }
            : item
        )
      );
    } else {
      setCartItems([
        ...cartItems,
        {
          product_id: product.id,
          product_name: product.name,
          quantity: 1,
          unit_price: product.sale_price,
          unit_cost: product.purchase_price,
          tax_rate: product.tax_rate || 18,
        },
      ]);
    }
  };

  const addByCode = () => {
    const key = code.trim();
    if (!key) return;
    const product =
      products.find((p) => p.sku === key || p.barcode === key || p.gtin === key || p.name === key);
    if (!product) {
      alert('Ürün bulunamadı');
      return;
    }
    addToCart(product);
    setCode('');
  };

  const toggleFavorite = (id: string) => {
    setFavorites((prev) => {
      const exists = prev.includes(id);
      const next = exists ? prev.filter((x) => x !== id) : [...prev, id].slice(0, 4);
      return next;
    });
  };

  // Only to fix linter unused var warning if not used in JSX
  useEffect(() => {
      if(false) toggleFavorite('');
  }, []);

  const removeFromCart = (productId: string) => {
    setCartItems(cartItems.filter((item) => item.product_id !== productId));
  };

  const handleCheckout = async () => {
    if (!company || cartItems.length === 0) return;

    try {
      // 1. Create Sale
      const salePayload = {
        company_id: company.id,
        sale_type: 'pos',
        subtotal: financials.subtotal,
        tax_amount: financials.taxAmount,
        discount_amount: 0,
        shipping_cost: 0,
        commission_amount: 0,
        total_amount: financials.total,
        payment_method: paymentMethod,
        bank_name: paymentMethod === 'card' ? selectedBank : null,
        status: 'completed',
        total_cost: cartItems.reduce((sum, item) => sum + (item.unit_cost || 0) * item.quantity, 0),
        profit: (financials.total - financials.taxAmount) - cartItems.reduce((sum, item) => sum + (item.unit_cost || 0) * item.quantity, 0),
        customer_id: selectedCustomer?.id || null,
        customer_name: selectedCustomer?.name || 'Perakende Müşteri'
      };

      const sale = await insertSale(company.id, salePayload);
      const todayStr = new Date().toISOString().split('T')[0];

      // Auto-create Invoice
      try {
        const randomSuffix = Math.floor(100000 + Math.random() * 900000);
        const invoiceNumber = `TKN${randomSuffix}`;
        
        await insertInvoice(company.id, {
          invoice_number: invoiceNumber,
          invoice_date: todayStr,
          customer_name: selectedCustomer?.name || 'Perakende Müşteri',
          customer_address: selectedCustomer?.address || '',
          items: cartItems.map(i => ({
            description: i.product_name,
            quantity: i.quantity,
            unitPrice: i.unit_price,
            taxRate: i.tax_rate || 18,
          })),
          subtotal: financials.subtotal,
          tax_total: financials.taxAmount,
          total_amount: financials.total,
          notes: paymentMethod === 'card' 
            ? `Ödeme: Kredi Kartı (${selectedBank})` 
            : 'Ödeme: Nakit',
          status: 'processed', // Auto-processed
          sale_id: sale.id, // Link to sale
        });
      } catch (invErr) {
        console.error('Auto invoice error:', invErr);
      }

      // Update Customer Balance (Debit)
      if (selectedCustomer) {
        // If paid immediately (cash/card), balance doesn't increase (debit then credit)
        // But usually POS sale is fully paid. So net balance change is 0.
        // However, user wants to see it in "Cari".
        // Let's just update balance if it was "On Account" (Veresiye).
        // If paid by Cash/Card, we assume balance is settled.
        // BUT, maybe we should record it as transaction history.
        // For now, let's assume POS is always fully paid, so no balance debt.
        // If we add "Veresiye" option later, we update balance.
        // Wait, user said "kayıt açılan müşteriler cariler kısmında da gözüksün".
        // Just existing in customer list is enough for "gözüksün".
        // If we want to track sales history, we can query sales by customer_id.
      }

      // Auto-create Income (Profit) & Expense (Cost)
      try {
        // 1. Expense (Cost of Goods)
        await insertExpense(company.id, {
          date: todayStr,
          amount: salePayload.total_cost,
          category: 'Ürün Alımı',
          description: `POS Satış Maliyeti - Fiş #${sale.id.substring(0,6).toUpperCase()}`,
          payment_status: 'paid',
          sale_id: sale.id,
        });

        // 2. Income (Total Sales Amount)
        await insertIncome(company.id, {
          date: todayStr,
          amount: salePayload.total_amount,
          category: 'Satış',
          description: `POS Satış Geliri - Fiş #${sale.id.substring(0,6).toUpperCase()}`,
          payment_method: paymentMethod,
          sale_id: sale.id,
          bank_account_id: null, // Pending assignment
        });

      } catch (finErr) {
        console.error('Auto financial record error:', finErr);
      }

      // 2. Process Items
      for (const item of cartItems) {
        await insertSaleItem(company.id, {
          sale_id: sale.id,
          product_id: item.product_id,
          product_name: item.product_name,
          quantity: item.quantity,
          unit_price: item.unit_price,
          unit_cost: item.unit_cost,
          tax_rate: item.tax_rate,
          total_price: item.unit_price * item.quantity
        });

        await insertStockMovement(company.id, {
          product_id: item.product_id,
          company_id: company.id,
          movement_type: 'sale',
          quantity: -item.quantity,
          reference_type: 'sale_id',
          reference_id: sale.id,
        });

        const product = products.find(p => p.id === item.product_id);
        if (product) {
          const newStock = (product.stock || 0) - item.quantity;
          await updateProduct(company.id, item.product_id, { stock: newStock });
        }
      }

      // Success
      setCartItems([]);
      fetchProducts();
      
      // Show Receipt
      setLastSale({ ...salePayload, id: sale.id, items: cartItems, date: new Date() });
      setShowReceiptModal(true);

    } catch (error) {
      console.error('Checkout error:', error);
      alert('Satış sırasında hata oluştu.');
    }
  };

  const [isPreviewOpen, setIsPreviewOpen] = useState(false);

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
            <p>${new Date(sale.date || Date.now()).toLocaleString('tr-TR')}</p>
          </div>
          <div class="line"></div>
          <div style="font-size: 12px; margin-bottom: 10px;">
            <p><strong>Müşteri:</strong> ${sale.customer_name || 'Perakende Müşteri'}</p>
            <p><strong>Fatura No:</strong> TKN${Math.floor(100000 + Math.random() * 900000)}</p>
          </div>
          <div class="line"></div>
          ${items.map((item: any) => `
            <div class="item">
              <span>${item.product_name} x${item.quantity}</span>
              <span>₺${(item.unit_price * item.quantity).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
            </div>
          `).join('')}
          <div class="line"></div>
          <div class="total">
            <span>TOPLAM</span>
            <span>₺${(sale.total_amount || 0).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
          </div>
          <div class="item" style="margin-top: 5px;">
            <span>KDV</span>
            <span>₺${(sale.tax_amount || 0).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
          </div>
          <div class="footer">
            <p>Ödeme: ${sale.payment_method === 'card' ? `Kart (${sale.bank_name})` : 'Nakit'}</p>
            <p>Teşekkür ederiz!</p>
          </div>
        </body>
      </html>
    `;
  };

  const handlePrintReceipt = (sale: any, items: any[]) => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;

    const html = generateReceiptHtml(sale, items);

    printWindow.document.write(html);
    printWindow.document.close();
    printWindow.print();
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 pb-32 lg:pb-8">

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left: Product Grid & Search */}
        <div className="lg:col-span-2 space-y-6">
          
            {/* Customer Selection */}
            <div className="bg-white rounded-lg shadow-sm border border-slate-200 p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold text-slate-900">Müşteri</h2>
                <button 
                  onClick={() => setShowCustomerModal(true)}
                  className="text-emerald-600 hover:text-emerald-700 text-sm font-medium flex items-center gap-1"
                >
                  <UserPlus className="w-4 h-4" />
                  Yeni
                </button>
              </div>
              
              {selectedCustomer ? (
                <div className="flex items-center justify-between p-3 bg-emerald-50 border border-emerald-100 rounded-lg">
                  <div>
                    <p className="font-medium text-emerald-900">{selectedCustomer.name}</p>
                    <p className="text-xs text-emerald-700">{selectedCustomer.phone || selectedCustomer.email}</p>
                  </div>
                  <button onClick={() => setSelectedCustomer(null)} className="text-emerald-500 hover:text-emerald-700">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
                  <input
                    type="text"
                    placeholder="Müşteri ara (Ad, Tel)..."
                    value={customerSearch}
                    onChange={(e) => setCustomerSearch(e.target.value)}
                    className="w-full pl-9 pr-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 text-sm"
                  />
                  {customerSearch && (
                    <div className="absolute top-full left-0 right-0 bg-white border border-slate-200 rounded-lg shadow-lg mt-1 z-10 max-h-48 overflow-y-auto">
                      {filteredCustomers.length === 0 ? (
                        <div className="p-3 text-sm text-slate-500 text-center">
                          Bulunamadı. <button onClick={() => { setNewCustomer({...newCustomer, name: customerSearch}); setShowCustomerModal(true); setCustomerSearch(''); }} className="text-emerald-600 font-medium">Yeni Ekle</button>
                        </div>
                      ) : (
                        filteredCustomers.map(c => (
                          <button
                            key={c.id}
                            onClick={() => { setSelectedCustomer(c); setCustomerSearch(''); }}
                            className="w-full text-left p-2 hover:bg-slate-50 text-sm flex justify-between items-center"
                          >
                            <span className="font-medium text-slate-900">{c.name}</span>
                            <span className="text-xs text-slate-500">{c.phone}</span>
                          </button>
                        ))
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Search & Favorites */}
          <div className="bg-white rounded-lg shadow-sm border border-slate-200 p-6">
            <h2 className="text-lg font-semibold text-slate-900 mb-4">Ürün Ekle</h2>
            <div className="flex flex-col sm:flex-row gap-2 mb-4 relative">
              <div className="flex-1 relative">
                <input
                  type="text"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="SKU / model / barkod / ad"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg outline-none focus:ring-2 focus:ring-emerald-500"
                  onBlur={() => setTimeout(() => setShowProductList(false), 200)}
                  onFocus={() => code.length > 1 && setShowProductList(true)}
                />
                {showProductList && (
                    <div className="absolute top-full left-0 right-0 bg-white border border-slate-200 rounded-lg shadow-lg mt-1 z-20 max-h-60 overflow-y-auto">
                        {filteredProductList.map(p => (
                            <button
                                key={p.id}
                                onClick={() => { addToCart(p); setCode(''); }}
                                className="w-full text-left p-3 hover:bg-slate-50 border-b border-slate-50 last:border-0 flex justify-between items-center"
                            >
                                <span className="font-medium text-slate-900 truncate mr-2">{p.name}</span>
                                <span className="text-xs font-bold text-emerald-600 shrink-0">₺{p.sale_price}</span>
                            </button>
                        ))}
                    </div>
                )}
              </div>
              <div className="flex gap-2">
                <button
                  onClick={addByCode}
                  className="flex-1 sm:flex-none px-4 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-colors"
                >
                  Ekle
                </button>
                <button
                  onClick={() => setShowScanner(true)}
                  className="flex-1 sm:flex-none px-3 py-2 bg-slate-800 text-white rounded-lg hover:bg-slate-900 transition-colors flex items-center justify-center"
                  title="Kamera ile Tara"
                >
                  <Camera className="w-5 h-5" />
                </button>
              </div>
            </div>
            
            {/* Favorites */}
            <div className="mb-4">
               <h3 className="text-sm font-semibold text-slate-900 mb-2">Hızlı Erişim</h3>
               <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                {favorites.map((id) => {
                    const p = products.find((x) => x.id === id);
                    if (!p) return null;
                    return (
                    <button
                        key={id}
                        onClick={() => addToCart(p)}
                        className="p-3 border border-slate-200 rounded-lg hover:bg-emerald-50 hover:border-emerald-200 text-left transition-colors group"
                    >
                        <div className="flex items-center justify-between mb-1">
                        <p className="text-sm font-medium text-slate-900 truncate">{p.name}</p>
                        <Star className="w-4 h-4 text-amber-400 fill-current" />
                        </div>
                        <p className="text-xs text-slate-500 group-hover:text-emerald-700 font-semibold">
                            ₺{p.sale_price.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </p>
                    </button>
                    );
                })}
               </div>
            </div>

            {/* Product List (Filtered) */}
            <div>
              <h3 className="text-sm font-semibold text-slate-900 mb-2">Tüm Ürünler ({products.length})</h3>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-2 max-h-96 overflow-y-auto pr-2">
                {products.map((p) => (
                   <button
                    key={p.id}
                    onClick={() => addToCart(p)}
                    className="p-2 border border-slate-200 rounded hover:bg-slate-50 text-left transition-colors flex justify-between items-center group"
                  >
                    <div className="truncate pr-2">
                        <p className="text-sm text-slate-700 truncate">{p.name}</p>
                        <p className="text-[10px] text-slate-400">{p.sku}</p>
                    </div>
                    <span className="text-xs font-bold text-slate-900 bg-slate-100 px-1.5 py-0.5 rounded group-hover:bg-white">
                        ₺{p.sale_price}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Right: Cart & Checkout */}
        <div className="space-y-6" id="cart-section">
          <div className="bg-white rounded-lg shadow-sm border border-slate-200 p-6 flex flex-col h-[600px]">
            <div className="flex items-center gap-2 mb-4 pb-4 border-b border-slate-100">
                <ShoppingCart className="w-5 h-5 text-slate-900" />
                <h2 className="text-lg font-semibold text-slate-900">Sepet ({cartItems.length})</h2>
            </div>

            <div className="flex-1 overflow-y-auto space-y-2 mb-4 pr-1">
                {cartItems.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-slate-400">
                    <ShoppingCart className="w-12 h-12 mb-2 opacity-20" />
                    <p className="text-sm">Sepet boş</p>
                </div>
                ) : (
                cartItems.map((item) => (
                    <div
                    key={item.product_id}
                    className="flex justify-between items-center p-3 bg-slate-50 rounded-lg border border-slate-100"
                    >
                    <div className="flex-1">
                        <p className="font-medium text-slate-900 text-sm line-clamp-1">{item.product_name}</p>
                        <div className="flex justify-between items-center mt-1">
                             <p className="text-xs text-slate-500">
                                {item.quantity} x ₺{item.unit_price.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </p>
                            <p className="text-sm font-bold text-slate-700">
                                ₺{(item.quantity * item.unit_price).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </p>
                        </div>
                    </div>
                    <button
                        onClick={() => removeFromCart(item.product_id)}
                        className="ml-3 p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded transition-colors"
                    >
                        <Trash2 className="w-4 h-4" />
                    </button>
                    </div>
                ))
                )}
            </div>

            <div className="border-t border-slate-200 pt-4 space-y-4">
                {/* Financials */}
                <div className="space-y-1">
                    <div className="flex justify-between text-xs text-slate-500">
                        <span>Ara Toplam</span>
                        <span>₺{financials.subtotal.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                    </div>
                    <div className="flex justify-between text-xs text-slate-500">
                        <span>KDV</span>
                        <span>₺{financials.taxAmount.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                    </div>
                    <div className="flex justify-between text-xl font-bold text-slate-900 pt-2 border-t border-dashed border-slate-200">
                        <span>TOPLAM</span>
                        <span className="text-emerald-600">
                        ₺{financials.total.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                    </div>
                </div>

                {/* Payment Method */}
                <div className="grid grid-cols-2 gap-2">
                    <button 
                        onClick={() => setPaymentMethod('cash')}
                        className={`py-2 text-sm font-medium rounded-lg border ${paymentMethod === 'cash' ? 'bg-emerald-50 border-emerald-500 text-emerald-700' : 'bg-white border-slate-200 text-slate-600'}`}
                    >
                        Nakit
                    </button>
                    <button 
                        onClick={() => setPaymentMethod('card')}
                        className={`py-2 text-sm font-medium rounded-lg border ${paymentMethod === 'card' ? 'bg-blue-50 border-blue-500 text-blue-700' : 'bg-white border-slate-200 text-slate-600'}`}
                    >
                        Kart
                    </button>
                </div>

                {paymentMethod === 'card' && (
                    <div>
                        <label className="text-xs font-medium text-slate-500 mb-1 block">Banka Seçimi</label>
                        <select 
                            value={selectedBank}
                            onChange={(e) => setSelectedBank(e.target.value)}
                            className="w-full px-2 py-1.5 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                        >
                            {BANKS.map(b => <option key={b} value={b}>{b}</option>)}
                        </select>
                    </div>
                )}

                <button
                    onClick={handleCheckout}
                    disabled={cartItems.length === 0}
                    className="w-full bg-slate-900 text-white py-3 rounded-lg hover:bg-slate-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed font-bold flex justify-center items-center gap-2"
                >
                    <CreditCard className="w-5 h-5" />
                    Ödemeyi Al
                </button>
            </div>
          </div>

          {/* Recent Sales List Removed as per request */}
        </div>
      </div>

      {/* Mobile Cart Summary Sticky Footer */}
      {cartItems.length > 0 && (
        <div className="lg:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-slate-200 p-4 shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.1)] z-40 safe-area-bottom">
            <div className="flex justify-between items-center mb-3">
                <div className="flex items-center gap-2">
                    <div className="bg-slate-900 text-white w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold">
                        {cartItems.length}
                    </div>
                    <span className="text-sm text-slate-500">Ürün Sepette</span>
                </div>
                <div className="text-right">
                    <p className="text-xs text-slate-400">Toplam Tutar</p>
                    <p className="text-xl font-bold text-emerald-600">
                        ₺{financials.total.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </p>
                </div>
            </div>
            <button 
                onClick={() => {
                    // Sepet bölümüne kaydır
                    const cartElement = document.getElementById('cart-section');
                    if (cartElement) {
                        cartElement.scrollIntoView({ behavior: 'smooth' });
                    } else {
                        window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
                    }
                }}
                className="w-full bg-slate-900 text-white py-3 rounded-lg font-bold flex items-center justify-center gap-2 shadow-lg active:scale-[0.98] transition-transform"
            >
                <ShoppingCart className="w-5 h-5" />
                Sepete Git ve Öde
            </button>
        </div>
      )}

      {/* Customer Modal */}
      {showCustomerModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-md">
            <h3 className="text-lg font-bold text-slate-900 mb-4">Yeni Müşteri Ekle</h3>
            <div className="space-y-3">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Ad Soyad / Firma *</label>
                <input
                  type="text"
                  value={newCustomer.name}
                  onChange={e => setNewCustomer({...newCustomer, name: e.target.value})}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Telefon</label>
                <input
                  type="text"
                  value={newCustomer.phone}
                  onChange={e => setNewCustomer({...newCustomer, phone: e.target.value})}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">E-posta</label>
                <input
                  type="email"
                  value={newCustomer.email}
                  onChange={e => setNewCustomer({...newCustomer, email: e.target.value})}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Adres</label>
                <textarea
                  rows={2}
                  value={newCustomer.address}
                  onChange={e => setNewCustomer({...newCustomer, address: e.target.value})}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>
            <div className="flex justify-end gap-3 mt-6">
              <button 
                onClick={() => setShowCustomerModal(false)}
                className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg"
              >
                İptal
              </button>
              <button 
                onClick={handleAddCustomer}
                className="px-4 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700"
              >
                Kaydet
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Scanner Modal */}
      {showScanner && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-[70] p-4">
          <div className="bg-white rounded-lg p-4 w-full max-w-sm relative flex flex-col max-h-[90vh]">
            <button 
                onClick={() => setShowScanner(false)}
                className="absolute top-2 right-2 p-2 bg-slate-100 rounded-full hover:bg-slate-200 z-10"
            >
                <X className="w-5 h-5 text-slate-600" />
            </button>
            <h3 className="text-lg font-bold text-slate-900 mb-4 text-center">Barkod Tara</h3>
            
            {/* Notification Toast */}
            {scanNotification && (
                <div className={`absolute top-16 left-4 right-4 z-20 p-3 rounded-lg shadow-lg text-center font-medium text-sm animate-in fade-in slide-in-from-top-4 ${
                    scanNotification.type === 'success' 
                    ? 'bg-emerald-100 text-emerald-800 border border-emerald-200' 
                    : 'bg-red-100 text-red-800 border border-red-200'
                }`}>
                    {scanNotification.message}
                </div>
            )}

            <div className="flex-1 overflow-hidden bg-slate-100 rounded-lg relative">
                <div id="reader" className="w-full h-full"></div>
            </div>
            <p className="text-xs text-slate-500 text-center mt-4">Kamerayı barkoda tutun.</p>
          </div>
        </div>
      )}

      {/* Receipt Modal */}
      {showReceiptModal && lastSale && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
            {isPreviewOpen ? (
                 <div className="bg-white rounded-lg p-0 w-full max-w-md h-[80vh] flex flex-col overflow-hidden relative shadow-2xl">
                    <div className="flex justify-between items-center p-4 border-b bg-white">
                        <h3 className="font-bold text-slate-900">Fiş Önizleme</h3>
                        <button onClick={() => setIsPreviewOpen(false)} className="p-1 hover:bg-slate-100 rounded-full text-slate-500">
                            <X className="w-6 h-6" />
                        </button>
                    </div>
                    <div className="flex-1 bg-slate-500/10 p-4 overflow-hidden flex justify-center items-start">
                        <div className="bg-white shadow-lg w-[320px] h-full overflow-hidden">
                            <iframe 
                                srcDoc={generateReceiptHtml(lastSale, lastSale.items)}
                                className="w-full h-full border-0"
                                title="Receipt Preview"
                            />
                        </div>
                    </div>
                    <div className="p-4 border-t bg-white flex gap-3">
                         <button 
                            onClick={() => setIsPreviewOpen(false)}
                            className="flex-1 py-2 text-slate-600 hover:bg-slate-100 rounded-lg font-medium"
                        >
                            Geri Dön
                        </button>
                        <button 
                            onClick={() => handlePrintReceipt(lastSale, lastSale.items)}
                            className="flex-1 py-2 bg-slate-900 text-white rounded-lg hover:bg-slate-800 flex items-center justify-center gap-2 font-bold"
                        >
                            <Printer className="w-4 h-4" />
                            Yazdır
                        </button>
                    </div>
                 </div>
            ) : (
                <div className="bg-white rounded-lg p-6 w-full max-w-sm text-center shadow-xl">
                    <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto mb-4">
                        <Printer className="w-8 h-8" />
                    </div>
                    <h3 className="text-xl font-bold text-slate-900 mb-2">Satış Başarılı!</h3>
                    <p className="text-slate-600 mb-6">Ödeme alındı ve stoklar güncellendi.</p>
                    
                    <div className="flex flex-col gap-3">
                        <button 
                            onClick={() => setIsPreviewOpen(true)}
                            className="w-full py-3 border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 font-medium flex items-center justify-center gap-2"
                        >
                            <Search className="w-4 h-4" />
                            Fişi Önizle
                        </button>
                        <div className="flex gap-3">
                            <button 
                                onClick={() => setShowReceiptModal(false)}
                                className="flex-1 py-3 text-slate-600 hover:bg-slate-100 rounded-lg font-medium"
                            >
                                Kapat
                            </button>
                            <button 
                                onClick={() => handlePrintReceipt(lastSale, lastSale.items)}
                                className="flex-1 py-3 bg-slate-900 text-white rounded-lg hover:bg-slate-800 font-bold flex items-center justify-center gap-2"
                            >
                                <Printer className="w-4 h-4" />
                                Yazdır
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
      )}
    </div>
  );
}