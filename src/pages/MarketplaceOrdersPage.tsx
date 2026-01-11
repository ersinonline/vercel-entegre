import { useState, useEffect, useRef } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { getTrendyolCredentials, fetchTrendyolOrders } from '../lib/trendyolApi';
import { getPazaramaCredentials, fetchPazaramaOrders, getPazaramaToken } from '../lib/pazaramaApi';
import { listProducts, insertSale, insertIncome, insertExpense, listSales, insertSaleItem, insertInvoice, upsertCustomerByName, updateCompany } from '../lib/firestoreRepo';
import { cacheProducts } from '../lib/productCache';
import { Product } from '../types';
import { Search, RefreshCw, Link, AlertCircle, CheckCircle2, Truck } from 'lucide-react';

export default function MarketplaceOrdersPage() {
  const { company } = useAuth();
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [products, setProducts] = useState<Product[]>([]);
  
  // Matching Modal State
  const [selectedOrder, setSelectedOrder] = useState<any>(null);
  const [selectedLineItem, setSelectedLineItem] = useState<any>(null);
  const [matchModalOpen, setMatchModalOpen] = useState(false);
  
  // Match Form State
  const [selectedProductId, setSelectedProductId] = useState('');
  const [commissionRate, setCommissionRate] = useState(20); // %20 default
  const [shippingCost, setShippingCost] = useState(0);
  const [searchTerm, setSearchTerm] = useState('');

  const [importedLineIds, setImportedLineIds] = useState<Set<string>>(new Set());
  const [fullyImportedOrderNumbers, setFullyImportedOrderNumbers] = useState<Set<string>>(new Set());

  const [activeTab, setActiveTab] = useState<'trendyol' | 'pazarama'>('trendyol');
  const [trendyolCreds, setTrendyolCreds] = useState<any | null>(null);
  const [pazaramaCreds, setPazaramaCreds] = useState<any | null>(null);
  const [integrationLoading, setIntegrationLoading] = useState(false);
  const [integrationSaving, setIntegrationSaving] = useState(false);
  const [trendyolForm, setTrendyolForm] = useState({ supplierId: '', apiKey: '', apiSecret: '' });
  const [pazaramaForm, setPazaramaForm] = useState({ supplierId: '', apiKey: '', apiSecret: '' });
  const lastAutoFetchKeyRef = useRef<string>('');

  useEffect(() => {
    loadProducts();
    loadImportedOrders();
    loadIntegrations();
  }, [company]);

  useEffect(() => {
    if (!company) return;
    if (integrationLoading || integrationSaving) return;
    if (activeTab === 'trendyol' && !trendyolCreds) return;
    if (activeTab === 'pazarama' && !pazaramaCreds) return;
    const key = `${company.id}:${activeTab}:autofetch`;
    if (lastAutoFetchKeyRef.current === key) return;
    lastAutoFetchKeyRef.current = key;
    handleFetchOrders();
  }, [company, activeTab, integrationLoading, integrationSaving, trendyolCreds, pazaramaCreds]);

  const loadIntegrations = async () => {
    if (!company) return;
    setIntegrationLoading(true);
    setError('');
    try {
      const [t, p] = await Promise.all([
        getTrendyolCredentials(company.id),
        getPazaramaCredentials(company.id),
      ]);
      setTrendyolCreds(t);
      setPazaramaCreds(p);
      if (t && !(trendyolForm.supplierId || trendyolForm.apiKey || trendyolForm.apiSecret)) {
        setTrendyolForm({
          supplierId: t.supplierId || '',
          apiKey: t.apiKey || '',
          apiSecret: t.apiSecret || '',
        });
      }
      if (p && !(pazaramaForm.supplierId || pazaramaForm.apiKey || pazaramaForm.apiSecret)) {
        setPazaramaForm({
          supplierId: (p as any).supplierId || '',
          apiKey: p.clientId || '',
          apiSecret: p.clientSecret || '',
        });
      }
    } catch (e: any) {
      setError(e?.message || 'Entegrasyon bilgileri yüklenemedi.');
    } finally {
      setIntegrationLoading(false);
    }
  };
  
  const loadImportedOrders = async () => {
      if (!company) return;
      const sales = await listSales(company.id);
      
      const importedLines = new Set<string>();
      const legacyOrders = new Set<string>();
      
      sales.forEach((s: any) => {
        if ((s.platform === 'trendyol' || s.platform === 'pazarama')) {
            if (s.platform_item_id) {
                // New system: granular line item
                importedLines.add(s.platform_item_id);
            } else if (s.platform_order_id) {
                // Old system: whole order was imported
                legacyOrders.add(s.platform_order_id);
            }
        }
      });

      setImportedLineIds(importedLines);
      setFullyImportedOrderNumbers(legacyOrders);
  };

  const loadProducts = async () => {
    if (!company) return;
    try {
        const data = await listProducts(company.id);
        setProducts(data as Product[]);
        cacheProducts(data as Product[]);
    } catch (error) {
        console.error("Failed to load products", error);
        setProducts([]);
    }
  };

  const saveTrendyolIntegration = async () => {
    if (!company) return;
    setIntegrationSaving(true);
    try {
      await updateCompany(company.id, {
        trendyol_supplier_id: trendyolForm.supplierId.trim(),
        trendyol_api_key: trendyolForm.apiKey.trim(),
        trendyol_api_secret: trendyolForm.apiSecret.trim(),
      });
      await loadIntegrations();
      await handleFetchOrders();
    } catch (e: any) {
      setError(e?.message || 'Trendyol bilgileri kaydedilemedi.');
    } finally {
      setIntegrationSaving(false);
    }
  };

  const savePazaramaIntegration = async () => {
    if (!company) return;
    setIntegrationSaving(true);
    try {
      await updateCompany(company.id, {
        pazarama_base_url: 'https://isortagimapi.pazarama.com',
        pazarama_supplier_id: pazaramaForm.supplierId.trim(),
        pazarama_client_id: pazaramaForm.apiKey.trim(),
        pazarama_client_secret: pazaramaForm.apiSecret.trim(),
      });
      await loadIntegrations();
      await handleFetchOrders();
    } catch (e: any) {
      setError(e?.message || 'Pazarama bilgileri kaydedilemedi.');
    } finally {
      setIntegrationSaving(false);
    }
  };

  const handleFetchOrders = async () => {
    if (!company) return;
    setLoading(true);
    setError('');
    try {
      const creds = await getTrendyolCredentials(company.id);
      const pzCreds = await getPazaramaCredentials(company.id);
      setTrendyolCreds(creds);
      setPazaramaCreds(pzCreds);
      
      // Fetch last 1 month orders to be sure
      const endDate = Date.now();
      const startDate = endDate - (30 * 24 * 60 * 60 * 1000); // 30 days
      const statuses = "Created,Picking,Invoiced,Shipped,Delivered,Returned";

      let allOrders: any[] = [];

      // Trendyol Fetch
      if (creds) {
          try {
              const data = await fetchTrendyolOrders(creds, statuses, startDate, endDate);
              const trendyOrders = (data && data.content) ? data.content : [];
              allOrders = [...allOrders, ...trendyOrders];
          } catch (e) {
              console.error("Trendyol error", e);
          }
      }

      // Pazarama Fetch
      if (pzCreds) {
        const startISO = new Date(startDate).toISOString().split('T')[0];
        const endISO = new Date(endDate).toISOString().split('T')[0];
        const pzPayload = { pageSize: 500, pageNumber: 1, startDate: startISO, endDate: endISO };
        try {
          const pzToken = await getPazaramaToken(pzCreds);
          if (pzToken) {
              const pz = await fetchPazaramaOrders(pzCreds, pzPayload, pzToken);
              const pzData = Array.isArray(pz?.data) ? pz.data : [];
              const pazaramaOrders = pzData.map((o: any) => ({
                id: o.orderId,
                orderNumber: o.orderNumber,
                orderDate: new Date(o.orderDate).getTime(),
                grossAmount: o.orderAmount,
                status: o.orderStatus,
                shipmentAddress: {
                  firstName: (o.shipmentAddress?.nameSurname || o.customerName || '').split(' ')[0] || '',
                  lastName: (o.shipmentAddress?.nameSurname || o.customerName || '').split(' ').slice(1).join(' ') || ''
                },
                lines: (o.items || []).map((it: any) => ({
                  id: it.orderItemId,
                  productName: it.product?.name || '',
                  merchantSku: it.product?.code || '',
                  price: it.salePrice?.value || it.listPrice?.value || 0,
                  quantity: it.quantity || 1,
                })),
                marketplace: 'Pazarama',
                platform: 'pazarama',
              }));
              allOrders = [...allOrders, ...pazaramaOrders];
          } else {
             console.warn('Pazarama token could not be obtained.');
             // We can optionally show a warning here but not block everything
          }
        } catch (pzError) {
             console.error('Pazarama Fetch Error:', pzError);
        }
      }

      setOrders(allOrders);
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Siparişler çekilirken hata oluştu.');
    } finally {
      setLoading(false);
    }
  };

  const openMatchModal = (order: any, lineItem: any) => {
    setSelectedOrder(order);
    setSelectedLineItem(lineItem);
    
    // Try to auto-match by barcode or code
    const match = products.find(p => 
        p.barcode === lineItem.barcode || 
        p.sku === lineItem.merchantSku ||
        p.sku === lineItem.stockCode
    );

    if (match) {
        setSelectedProductId(match.id);
    } else {
        setSelectedProductId('');
    }

    setMatchModalOpen(true);
  };

  const handleImport = async () => {
    if (!company || !selectedOrder || !selectedLineItem || !selectedProductId) return;

    const localProduct = products.find(p => p.id === selectedProductId);
    if (!localProduct) return;

    try {
        const quantity = selectedLineItem.quantity;
        const salePrice = selectedLineItem.price; // Unit price from Marketplace
        const totalSaleAmount = salePrice * quantity;
        
        // Costs
        const costOfGoods = (localProduct.purchase_price || 0) * quantity;
        const commissionAmount = (totalSaleAmount * commissionRate) / 100;

        // 1. Create Sale
        const platform = selectedOrder.platform || 'trendyol';
        const marketplaceName = selectedOrder.marketplace || (platform === 'pazarama' ? 'Pazarama' : 'Trendyol');
        const customerName = normalizeName(`${selectedOrder.shipmentAddress.firstName} ${selectedOrder.shipmentAddress.lastName}`);
        const customer = await upsertCustomerByName(company.id, { name: customerName, source: 'marketplace' });

        const saleData = {
            customer_id: customer.id,
            customer_name: customerName,
            customer_name_key: (customer as any).name_key,
            total_amount: totalSaleAmount,
            payment_method: 'other', // Marketplace
            items: [{
                product_id: localProduct.id,
                product_name: localProduct.name,
                quantity: quantity,
                unit_price: salePrice,
                unit_cost: localProduct.purchase_price || 0,
                tax_rate: localProduct.tax_rate || 0,
                total_price: totalSaleAmount,
                sku: localProduct.sku || '' // Add SKU to item
            }],
            items_count: quantity, // Store total item count
            status: 'completed',
            platform: platform,
            platform_order_id: selectedOrder.orderNumber,
            platform_item_id: selectedLineItem.id, // Store Line Item ID for granular tracking
            platform_package_id: selectedOrder.id.toString(), // Shipment Package ID
            notes: `${marketplaceName} Sipariş No: ${selectedOrder.orderNumber}`,
            sale_type: 'marketplace',
            marketplace: marketplaceName,
            commission_amount: commissionAmount,
            shipping_cost: shippingCost,
            profit: totalSaleAmount - costOfGoods - commissionAmount - shippingCost, // Calculate net profit
            subtotal: totalSaleAmount,
            date: new Date(selectedOrder.orderDate).toISOString(), // full ISO
            order_number: selectedOrder.orderNumber
        };

        const saleRes = await insertSale(company.id, saleData);
        
        // Also insert sale items to subcollection
        const saleItemPayload = {
            sale_id: saleRes.id,
            product_id: localProduct.id,
            product_name: localProduct.name,
            quantity: quantity,
            unit_price: salePrice,
            unit_cost: localProduct.purchase_price || 0,
            tax_rate: localProduct.tax_rate || 0,
            total_price: totalSaleAmount,
            sku: localProduct.sku || '',
            created_at: new Date()
        };
        
        await insertSaleItem(company.id, saleItemPayload);

        // 2. Create Income (Sale Revenue)
        await insertIncome(company.id, {
            category: 'Satış',
            amount: totalSaleAmount,
            description: `${marketplaceName} Satış #${selectedOrder.orderNumber}`,
            date: new Date(selectedOrder.orderDate).toISOString().split('T')[0],
            sale_id: saleRes.id,
            platform: platform
        });

        // 3. Create Expenses
        // 3a. COGS (Cost of Goods Sold)
        if (costOfGoods > 0) {
            await insertExpense(company.id, {
                category: 'Ürün Maliyeti',
                amount: costOfGoods,
                description: `Maliyet: ${localProduct.name}`,
                date: new Date(selectedOrder.orderDate).toISOString().split('T')[0],
                sale_id: saleRes.id
            });
        }
        
        // 3b. Commission
        if (commissionAmount > 0) {
            await insertExpense(company.id, {
                category: 'Komisyon',
                amount: commissionAmount,
                description: `${marketplaceName} Komisyon (%${commissionRate})`,
                date: new Date(selectedOrder.orderDate).toISOString().split('T')[0],
                sale_id: saleRes.id
            });
        }

        // 3c. Shipping
        if (shippingCost > 0) {
            await insertExpense(company.id, {
                category: 'Kargo',
                amount: shippingCost,
                description: `Kargo Gideri`,
                date: new Date(selectedOrder.orderDate).toISOString().split('T')[0],
                sale_id: saleRes.id
            });
        }

        // 4. Auto Invoice creation
        await insertInvoice(company.id, {
            sale_id: saleRes.id,
            invoice_number: selectedOrder.orderNumber,
            invoice_date: new Date(selectedOrder.orderDate).toISOString().split('T')[0],
            customer_id: customer.id,
            customer_name: customerName,
            customer_name_key: (customer as any).name_key,
            marketplace: selectedOrder.marketplace || (selectedOrder.platform === 'pazarama' ? 'Pazarama' : 'Trendyol'),
            total_amount: totalSaleAmount,
            status: 'pending',
            file_url: null,
            file_path: null
        });

        alert('Sipariş başarıyla içe aktarıldı!');
        setMatchModalOpen(false);
        // Refresh local imported list
        setImportedLineIds(prev => new Set(prev).add(selectedLineItem.id));
        
    } catch (error) {
        console.error(error);
        alert('İçe aktarma sırasında hata oluştu.');
    }
  };

  const filteredProducts = (products || []).filter(p => 
    p.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
    p.sku?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    p.barcode?.includes(searchTerm)
  ).slice(0, 10);

  const selectedProduct = (products || []).find(p => p.id === selectedProductId);

  const normalizeName = (s: string) => {
    return s.split(' ').filter(Boolean).map((part) => {
      const lower = part.toLocaleLowerCase('tr-TR');
      return lower.charAt(0).toLocaleUpperCase('tr-TR') + lower.slice(1);
    }).join(' ');
  };

  const displayedOrders = orders.filter(o => {
      // Hide if legacy full import
      if (fullyImportedOrderNumbers.has(o.orderNumber)) return false;

      // Hide matched/imported orders
      // Only hide if ALL lines are imported
      const allLinesImported = o.lines.every((l: any) => importedLineIds.has(l.id));
      if (allLinesImported) return false;

      if (activeTab === 'trendyol') return !o.platform || o.platform === 'trendyol';
      if (activeTab === 'pazarama') return o.platform === 'pazarama';
      return true;
  });
  
  // If we have orders loaded, we definitely have integration, so hide the form as a failsafe
  const hasOrders = orders.some(o => 
    activeTab === 'trendyol' ? (!o.platform || o.platform === 'trendyol') : o.platform === 'pazarama'
  );

  const needsIntegration = !integrationLoading && 
    ((activeTab === 'trendyol' && !trendyolCreds) || (activeTab === 'pazarama' && !pazaramaCreds)) &&
    !hasOrders;

  return (
    <div className="p-6">
      <div className="flex justify-between items-center mb-6">
        <div>
            <h2 className="text-2xl font-bold text-slate-900">Pazaryeri Siparişleri</h2>
            <p className="text-slate-500 text-sm">Bekleyen siparişleri eşleştirip sisteme aktarın</p>
        </div>
        <button 
            onClick={handleFetchOrders}
            disabled={loading || integrationLoading || needsIntegration}
            className="flex items-center gap-2 px-4 py-2 bg-orange-600 text-white rounded-lg hover:bg-orange-700 disabled:opacity-50 transition-colors"
        >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            {loading ? 'Siparişler Çekiliyor...' : 'Siparişleri Çek'}
        </button>
      </div>

      <div className="flex gap-4 mb-6 border-b border-slate-200">
          <button 
            onClick={() => setActiveTab('trendyol')}
            className={`pb-3 px-4 text-sm font-medium transition-colors relative ${activeTab === 'trendyol' ? 'text-orange-600 border-b-2 border-orange-600' : 'text-slate-500 hover:text-slate-700'}`}
          >
              Trendyol
          </button>
          <button 
            onClick={() => setActiveTab('pazarama')}
            className={`pb-3 px-4 text-sm font-medium transition-colors relative ${activeTab === 'pazarama' ? 'text-blue-600 border-b-2 border-blue-600' : 'text-slate-500 hover:text-slate-700'}`}
          >
              Pazarama
          </button>
      </div>

      {error && (
        <div className="mb-6 p-4 bg-red-50 border border-red-200 text-red-700 rounded-lg flex items-center gap-2">
            <AlertCircle className="w-5 h-5" />
            {error}
        </div>
      )}

      {integrationLoading && (
        <div className="bg-white rounded-xl border border-slate-200 p-6 max-w-xl mx-auto">
          <div className="h-6 w-48 bg-slate-200 rounded animate-pulse mx-auto" />
          <div className="h-4 w-72 bg-slate-200 rounded animate-pulse mx-auto mt-3" />
          <div className="mt-6 space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-10 bg-slate-100 border border-slate-200 rounded-lg animate-pulse" />
            ))}
            <div className="h-10 bg-slate-200 rounded-lg animate-pulse" />
          </div>
        </div>
      )}

      {needsIntegration && (
        <div className="bg-white rounded-xl border border-slate-200 p-6 max-w-xl mx-auto">
          <h3 className="text-xl font-bold text-slate-900 text-center">
            {activeTab === 'trendyol' ? 'Trendyol mağazanı ekle' : 'Pazarama mağazanı ekle'}
          </h3>
          <p className="text-sm text-slate-500 text-center mt-2">
            {activeTab === 'trendyol'
              ? 'Trendyol siparişlerini çekebilmek için entegrasyon bilgilerini girin.'
              : 'Pazarama siparişlerini çekebilmek için entegrasyon bilgilerini girin.'}
          </p>

          {activeTab === 'pazarama' && (
            <div className="mt-4 text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-lg p-3">
              Base URL otomatik tanımlıdır: https://isortagimapi.pazarama.com
            </div>
          )}

          <div className="mt-6 space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Satıcı ID</label>
              <input
                type="text"
                value={activeTab === 'trendyol' ? trendyolForm.supplierId : pazaramaForm.supplierId}
                onChange={(e) =>
                  activeTab === 'trendyol'
                    ? setTrendyolForm({ ...trendyolForm, supplierId: e.target.value })
                    : setPazaramaForm({ ...pazaramaForm, supplierId: e.target.value })
                }
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                placeholder="Örn: 123456"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">API Key</label>
              <input
                type="text"
                value={activeTab === 'trendyol' ? trendyolForm.apiKey : pazaramaForm.apiKey}
                onChange={(e) =>
                  activeTab === 'trendyol'
                    ? setTrendyolForm({ ...trendyolForm, apiKey: e.target.value })
                    : setPazaramaForm({ ...pazaramaForm, apiKey: e.target.value })
                }
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">API Secret</label>
              <input
                type="password"
                value={activeTab === 'trendyol' ? trendyolForm.apiSecret : pazaramaForm.apiSecret}
                onChange={(e) =>
                  activeTab === 'trendyol'
                    ? setTrendyolForm({ ...trendyolForm, apiSecret: e.target.value })
                    : setPazaramaForm({ ...pazaramaForm, apiSecret: e.target.value })
                }
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            <button
              onClick={() => (activeTab === 'trendyol' ? saveTrendyolIntegration() : savePazaramaIntegration())}
              disabled={
                integrationSaving ||
                (activeTab === 'trendyol'
                  ? !trendyolForm.supplierId.trim() || !trendyolForm.apiKey.trim() || !trendyolForm.apiSecret.trim()
                  : !pazaramaForm.supplierId.trim() || !pazaramaForm.apiKey.trim() || !pazaramaForm.apiSecret.trim())
              }
              className="w-full px-4 py-2 rounded-lg bg-emerald-600 text-white font-semibold hover:bg-emerald-700 disabled:opacity-50"
            >
              {integrationSaving ? 'Kaydediliyor...' : 'Kaydet'}
            </button>
          </div>
        </div>
      )}

      {!needsIntegration && displayedOrders.length === 0 && !loading && !error && (
          <div className="text-center py-12 text-slate-500 bg-white rounded-xl border border-slate-200 border-dashed">
              <Truck className="w-12 h-12 mx-auto text-slate-300 mb-3" />
              <p>Gösterilecek sipariş bulunamadı.</p>
              <p className="text-xs">Yukarıdaki butona basarak siparişleri çekebilirsiniz.</p>
          </div>
      )}

      {!needsIntegration && (
      <div className="space-y-4">
        {displayedOrders.map((order) => (
            <div key={order.id} className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                <div className="bg-slate-50 px-6 py-3 border-b border-slate-200 flex justify-between items-center">
                    <div>
                        <span className="font-bold text-slate-900 mr-2">#{order.orderNumber}</span>
                        <span className="text-sm text-slate-500">
                            {new Date(order.orderDate).toLocaleString('tr-TR')}
                        </span>
                        {/* Platform Badge */}
                        <span className={`ml-2 px-2 py-0.5 text-[10px] rounded-full border ${order.platform === 'pazarama' ? 'bg-blue-100 text-blue-700 border-blue-200' : 'bg-orange-100 text-orange-700 border-orange-200'}`}>
                            {order.platform === 'pazarama' ? 'Pazarama' : 'Trendyol'}
                        </span>
                    </div>
                    <div className="flex items-center gap-4">
                        <span className={`px-2 py-1 text-xs font-bold rounded-full ${
                            order.status === 'Delivered' ? 'bg-green-100 text-green-700' :
                            order.status === 'Cancelled' ? 'bg-red-100 text-red-700' :
                            'bg-blue-100 text-blue-700'
                        }`}>
                            {order.status}
                        </span>
                        <span className="font-bold text-slate-900">
                            ₺{order.grossAmount.toLocaleString('tr-TR')}
                        </span>
                    </div>
                </div>
                <div className="p-6">
                    <div className="mb-4 text-sm text-slate-600">
                        <span className="font-medium">Müşteri:</span> {normalizeName(`${order.shipmentAddress.firstName} ${order.shipmentAddress.lastName}`)}
                    </div>
                    <div className="space-y-4">
                        {order.lines.map((line: any) => (
                            <div key={line.id} className="flex items-center justify-between border rounded-lg p-4 hover:bg-slate-50 transition-colors">
                                <div className="flex items-center gap-4">
                                    <div className="w-12 h-12 bg-slate-200 rounded-lg flex items-center justify-center text-slate-400">
                                        <Truck className="w-6 h-6" />
                                    </div>
                                    <div>
                                        <p className="font-medium text-slate-900">{line.productName}</p>
                                        <p className="text-xs text-slate-500">
                                            SKU: {line.merchantSku} | Adet: {line.quantity} | Fiyat: ₺{line.price}
                                        </p>
                                    </div>
                                </div>
                                
                                {fullyImportedOrderNumbers.has(order.orderNumber) || importedLineIds.has(line.id) ? (
                                    <span className="px-4 py-2 bg-emerald-100 text-emerald-700 text-sm font-medium rounded-lg flex items-center gap-2">
                                        <CheckCircle2 className="w-4 h-4" />
                                        Aktarıldı
                                    </span>
                                ) : (
                                    <button
                                        onClick={() => openMatchModal(order, line)}
                                        className="px-4 py-2 bg-slate-900 text-white text-sm rounded-lg hover:bg-slate-800 flex items-center gap-2"
                                    >
                                        <Link className="w-4 h-4" />
                                        Eşleştir & Aktar
                                    </button>
                                )}
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        ))}
      </div>
      )}

      {/* Match Modal */}
      {matchModalOpen && selectedLineItem && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-xl w-full max-w-2xl overflow-hidden shadow-2xl">
                <div className="p-6 border-b border-slate-100">
                    <h3 className="text-lg font-bold text-slate-900">Ürün Eşleştirme ve Aktarım</h3>
                </div>
                <div className="p-6 space-y-6">
                    {/* Source Info */}
                    <div className="bg-orange-50 border border-orange-100 rounded-lg p-4">
                        <h4 className="text-sm font-bold text-orange-800 mb-2">Trendyol Ürünü</h4>
                        <p className="text-sm text-slate-900 font-medium">{selectedLineItem.productName}</p>
                        <div className="flex gap-4 mt-2 text-xs text-slate-600">
                            <span>SKU: {selectedLineItem.merchantSku}</span>
                            <span>Fiyat: ₺{selectedLineItem.price}</span>
                            <span>Adet: {selectedLineItem.quantity}</span>
                        </div>
                    </div>

                    {/* Target Selection */}
                    <div>
                        <label className="block text-sm font-medium text-slate-700 mb-2">Sistemdeki Ürün (Eşleşen)</label>
                        <div className="relative">
                            <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
                            <input 
                                type="text"
                                placeholder="Ürün ara (Ad, SKU, Barkod)..."
                                className="w-full pl-9 pr-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                            />
                        </div>
                        
                        {searchTerm && (
                            <div className="mt-2 border border-slate-200 rounded-lg max-h-40 overflow-y-auto">
                                {filteredProducts.map(p => (
                                    <div 
                                        key={p.id}
                                        onClick={() => {
                                            setSelectedProductId(p.id);
                                            setSearchTerm(''); // Close list
                                        }}
                                        className="p-2 hover:bg-slate-50 cursor-pointer text-sm flex justify-between items-center"
                                    >
                                        <span>{p.name}</span>
                                        <span className="text-slate-500 text-xs">Stok: {p.stock}</span>
                                    </div>
                                ))}
                            </div>
                        )}

                        {selectedProduct && (
                            <div className="mt-2 p-3 bg-emerald-50 border border-emerald-100 rounded-lg flex items-center justify-between">
                                <div className="flex items-center gap-2 text-emerald-800">
                                    <CheckCircle2 className="w-4 h-4" />
                                    <span className="font-medium text-sm">{selectedProduct.name}</span>
                                </div>
                                <button onClick={() => setSelectedProductId('')} className="text-xs text-red-500 hover:underline">Kaldır</button>
                            </div>
                        )}
                    </div>

                    {/* Financials */}
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1">Komisyon Oranı (%)</label>
                            <input 
                                type="number" 
                                value={commissionRate}
                                onChange={(e) => setCommissionRate(Number(e.target.value))}
                                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1">Kargo Maliyeti (₺)</label>
                            <input 
                                type="number" 
                                value={shippingCost}
                                onChange={(e) => setShippingCost(Number(e.target.value))}
                                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                            />
                        </div>
                    </div>

                    {/* Summary */}
                    {selectedProduct && (
                        <div className="bg-slate-50 p-4 rounded-lg space-y-2 text-sm">
                            <div className="flex justify-between">
                                <span>Satış Geliri:</span>
                                <span className="font-bold text-emerald-600">+₺{(selectedLineItem.price * selectedLineItem.quantity).toFixed(2)}</span>
                            </div>
                            <div className="flex justify-between text-slate-500">
                                <span>Ürün Maliyeti:</span>
                                <span>-₺{((selectedProduct.purchase_price || 0) * selectedLineItem.quantity).toFixed(2)}</span>
                            </div>
                            <div className="flex justify-between text-slate-500">
                                <span>Komisyon (%{commissionRate}):</span>
                                <span>-₺{(((selectedLineItem.price * selectedLineItem.quantity) * commissionRate) / 100).toFixed(2)}</span>
                            </div>
                            <div className="flex justify-between text-slate-500">
                                <span>Kargo:</span>
                                <span>-₺{shippingCost.toFixed(2)}</span>
                            </div>
                            <div className="border-t border-slate-200 pt-2 flex justify-between font-bold text-lg">
                                <span>Net Kazanç:</span>
                                <span className="text-slate-900">
                                    ₺{(
                                        (selectedLineItem.price * selectedLineItem.quantity) - 
                                        ((selectedProduct.purchase_price || 0) * selectedLineItem.quantity) - 
                                        (((selectedLineItem.price * selectedLineItem.quantity) * commissionRate) / 100) - 
                                        shippingCost
                                    ).toFixed(2)}
                                </span>
                            </div>
                        </div>
                    )}

                </div>
                <div className="p-6 border-t border-slate-100 flex justify-end gap-3">
                    <button 
                        onClick={() => setMatchModalOpen(false)}
                        className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg font-medium"
                    >
                        İptal
                    </button>
                    <button 
                        onClick={handleImport}
                        disabled={!selectedProductId}
                        className="px-6 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 disabled:opacity-50 font-bold flex items-center gap-2"
                    >
                        <CheckCircle2 className="w-4 h-4" />
                        Onayla ve Aktar
                    </button>
                </div>
            </div>
        </div>
      )}
    </div>
  );
}
