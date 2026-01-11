import { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useNavigate } from 'react-router-dom';
import { listProducts, insertProduct, updateProduct, deleteProduct } from '../lib/firestoreRepo';
import { cacheProducts, getCachedProducts } from '../lib/productCache';
import { Plus, Search, Edit2, Database, RefreshCw, ShieldAlert, Trash2, X, Printer } from 'lucide-react';
import { Product } from '../types';

export default function ProductsPage() {
  const { company } = useAuth();
  const navigate = useNavigate();
  const [products, setProducts] = useState<Product[]>([]);
  const [search, setSearch] = useState('');
  const [sourceFilter, setSourceFilter] = useState<string>('all');
  const [stockFilter, setStockFilter] = useState<string>('all');
  const [pageSize, setPageSize] = useState<number>(100);
  const [page, setPage] = useState<number>(1);
  const [modalImage, setModalImage] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  
  // Edit Mode State
  const [editingId, setEditingId] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    name: '',
    sku: '',
    barcode: '',
    category: '',
    sale_price: '' as number | string,
    purchase_price: '' as number | string,
    stock: '' as number | string,
    min_stock: '' as number | string,
    tax_rate: '' as number | string,
  });

  useEffect(() => {
    fetchProducts();
  }, [company]);

  const fetchProducts = async (forceSync = false) => {
    if (!company) return;
    
    // 1. Try cache first
    if (!forceSync) {
      const cached = await getCachedProducts();
      if (cached && cached.length > 0) {
        setProducts(cached as Product[]);
        setLoading(false);
        // Background sync if cache is old (e.g. > 1 hour) could be added here
        return;
      }
    }

    // 2. Fetch from Firebase
    setSyncing(true);
    try {
      const data = await listProducts(company.id);
      setProducts(data as Product[]);
      // 3. Update Cache
      await cacheProducts(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
      setSyncing(false);
    }
  };

  const handleCleanupDuplicates = async () => {
    if (!company) return;
    if (!confirm('Mükerrer (aynı SKU veya Barkoda sahip) ürünler taranacak ve fazlalıklar silinecek. Bu işlem geri alınamaz. Devam edilsin mi?')) return;

    setLoading(true);
    try {
        // Tüm ürünleri çek (Cache değil, taze veri)
        const allProducts: any[] = await listProducts(company.id);
        
        // Gruplama
        const skuMap = new Map();
        const barcodeMap = new Map();
        const toDelete = new Set();

        // Önce SKU'ya göre bak
        allProducts.forEach(p => {
            if (p.sku) {
                const key = String(p.sku).trim().toUpperCase();
                if (key) {
                    if (!skuMap.has(key)) {
                        skuMap.set(key, [p]);
                    } else {
                        skuMap.get(key).push(p);
                    }
                }
            }
        });

        // SKU duplicate'leri işaretle
        skuMap.forEach((list) => {
            if (list.length > 1) {
                // En son güncelleneni (veya oluşturulanı) tut, diğerlerini sil
                // Listeyi tarihe göre sırala (Yeniden eskiye)
                list.sort((a:any, b:any) => {
                    // updatedAt timestamp olabilir veya olmayabilir
                    const da = a.updatedAt?.seconds || (a.updated_at ? new Date(a.updated_at).getTime()/1000 : 0) || 0;
                    const db = b.updatedAt?.seconds || (b.updated_at ? new Date(b.updated_at).getTime()/1000 : 0) || 0;
                    return db - da; 
                });
                // İlkini tut, diğerlerini silme listesine ekle
                for (let i = 1; i < list.length; i++) {
                    toDelete.add(list[i].id);
                }
            }
        });

        // Şimdi Barcode'a göre bak (Silinecekler hariç)
        allProducts.forEach(p => {
            if (toDelete.has(p.id)) return; // Zaten silinecek

            if (p.barcode) {
                const key = String(p.barcode).trim().toUpperCase();
                if (key) {
                    if (!barcodeMap.has(key)) {
                        barcodeMap.set(key, [p]);
                    } else {
                        barcodeMap.get(key).push(p);
                    }
                }
            }
        });

        // Barcode duplicate'leri işaretle
        barcodeMap.forEach((list) => {
            if (list.length > 1) {
                list.sort((a:any, b:any) => {
                    const da = a.updatedAt?.seconds || (a.updated_at ? new Date(a.updated_at).getTime()/1000 : 0) || 0;
                    const db = b.updatedAt?.seconds || (b.updated_at ? new Date(b.updated_at).getTime()/1000 : 0) || 0;
                    return db - da; 
                });
                for (let i = 1; i < list.length; i++) {
                    toDelete.add(list[i].id);
                }
            }
        });

        if (toDelete.size === 0) {
            alert('Mükerrer kayıt bulunamadı.');
        } else {
            if (confirm(`${toDelete.size} adet mükerrer kayıt bulundu. Silinsin mi?`)) {
                 // Silme işlemi (Batch veya tek tek)
                 const deletePromises = Array.from(toDelete).map(id => deleteProduct(company.id, id as string));
                 await Promise.all(deletePromises);
                 alert(`${toDelete.size} ürün temizlendi.`);
                 fetchProducts(true); // Yenile
            }
        }

    } catch (err) {
        console.error(err);
        alert('Hata oluştu.');
    } finally {
        setLoading(false);
    }
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!company) {
        console.error("Company ID missing");
        return;
    }

    try {
        console.log("Submitting product form...", formData);
        const payload = {
            ...formData,
            sale_price: Number(formData.sale_price) || 0,
            purchase_price: Number(formData.purchase_price) || 0,
            stock: Number(formData.stock) || 0,
            min_stock: Number(formData.min_stock) || 0,
            tax_rate: Number(formData.tax_rate) || 0,
        };

        if (editingId) {
            // Update
            await updateProduct(company.id, editingId, payload);
        } else {
            // Create
            await insertProduct(company.id, {
                ...payload,
                currency: 'TRY',
                source: 'manual',
            });
        }

        // Reset
        setFormData({
            name: '',
            sku: '',
            barcode: '',
            category: '',
            sale_price: '',
            purchase_price: '',
            stock: '',
            min_stock: '',
            tax_rate: '',
        });
        setShowForm(false);
        setEditingId(null);
        fetchProducts(true);
        alert('Ürün başarıyla kaydedildi!');
    } catch (error) {
        console.error(error);
        alert('İşlem sırasında hata oluştu.');
    }
  };

  const handleEdit = (product: Product) => {
      setFormData({
          name: product.name,
          sku: product.sku || '',
          barcode: product.barcode || '',
          category: product.category || '',
          sale_price: product.sale_price,
          purchase_price: product.purchase_price || 0,
          stock: product.stock || 0,
          min_stock: product.min_stock || 0,
          tax_rate: product.tax_rate || 20,
      });
      setEditingId(product.id);
      setShowForm(true);
      // Formu görebilmek için yukarı kaydır
      window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = async (id: string) => {
      if (!company || !confirm('Bu ürünü silmek istediğinize emin misiniz?')) return;
      try {
          await deleteProduct(company.id, id);
          fetchProducts(true); // Cache'i de güncellemek için
      } catch (error) {
          console.error(error);
          alert('Silinirken hata oluştu.');
      }
  };

  const handleCancelEdit = () => {
      setShowForm(false);
      setEditingId(null);
      setFormData({
        name: '',
        sku: '',
        barcode: '',
        category: '',
        sale_price: '',
        purchase_price: '',
        stock: '',
        min_stock: '',
        tax_rate: '',
      });
  };

  const handleAddNew = () => {
      setEditingId(null);
      setFormData({
        name: '',
        sku: '',
        barcode: '',
        category: '',
        sale_price: '',
        purchase_price: '',
        stock: '',
        min_stock: '',
        tax_rate: '',
      });
      setShowForm(true);
      window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const filteredProducts = products.filter((p) =>
    (p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.sku?.toLowerCase().includes(search.toLowerCase()) ||
      p.barcode?.toLowerCase().includes(search.toLowerCase())) &&
    (sourceFilter === 'all' || (p.source || '').toLowerCase().includes(sourceFilter.toLowerCase())) &&
    (stockFilter === 'all' ||
      (stockFilter === 'in' ? (p.stock || 0) > 0 : (p.stock || 0) === 0))
  );
  const totalCount = products.length;
  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / pageSize));
  const pageItems = filteredProducts.slice((page - 1) * pageSize, page * pageSize);

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
        <h1 className="text-3xl font-bold text-slate-900">Ürünler</h1>
        <div className="flex flex-wrap gap-2 w-full md:w-auto">
            <button
              onClick={() => fetchProducts(true)}
              className="flex-1 md:flex-none items-center justify-center gap-2 px-4 py-2 bg-white border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 transition-colors flex whitespace-nowrap"
              title="Listeyi Yenile (Firebase'den Çek)"
            >
              <RefreshCw className={`w-5 h-5 ${syncing ? 'animate-spin' : ''}`} />
            </button>
            <button
                onClick={handleCleanupDuplicates}
                className="flex-1 md:flex-none items-center justify-center gap-2 px-4 py-2 bg-white border border-slate-300 text-red-600 rounded-lg hover:bg-red-50 hover:text-red-700 transition-colors flex whitespace-nowrap"
                title="Mükerrer Kayıtları Temizle"
            >
                <ShieldAlert className="w-5 h-5" />
            </button>
            <button
            onClick={() => navigate('/xml')}
            className="flex-1 md:flex-none items-center justify-center gap-2 px-4 py-2 bg-slate-100 text-slate-700 rounded-lg hover:bg-slate-200 transition-colors flex whitespace-nowrap"
            >
            <Database className="w-5 h-5" />
            XML
            </button>
            <button
            onClick={() => navigate('/barcode')}
            className="flex-1 md:flex-none items-center justify-center gap-2 px-4 py-2 bg-white border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 transition-colors flex whitespace-nowrap"
            >
            <Printer className="w-5 h-5" />
            Barkod
            </button>
            <button
            onClick={showForm ? handleCancelEdit : handleAddNew}
            className="flex-1 md:flex-none items-center justify-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-colors flex whitespace-nowrap"
            >
            <Plus className={`w-5 h-5 ${showForm ? 'rotate-45' : ''} transition-transform`} />
            {showForm ? 'İptal' : 'Ürün Ekle'}
            </button>
        </div>
      </div>

      {showForm && (
        <div className="bg-white rounded-lg shadow-sm border border-slate-200 p-6 mb-6">
          <div className="flex justify-between items-center mb-4">
              <h2 className="text-lg font-bold text-slate-900">{editingId ? 'Ürün Düzenle' : 'Yeni Ürün Ekle'}</h2>
              <button onClick={handleCancelEdit} className="text-slate-500 hover:text-slate-700">
                  <X className="w-5 h-5" />
              </button>
          </div>
          <form onSubmit={handleFormSubmit} className="space-y-4">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="col-span-2 md:col-span-1">
                <label className="block text-sm font-medium text-slate-700 mb-1">Ürün Adı</label>
                <input
                  type="text"
                  placeholder="Ürün Adı"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  required
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">SKU</label>
                <input
                  type="text"
                  placeholder="SKU"
                  value={formData.sku}
                  onChange={(e) => setFormData({ ...formData, sku: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Barkod</label>
                <input
                  type="text"
                  placeholder="Barkod"
                  value={formData.barcode}
                  onChange={(e) => setFormData({ ...formData, barcode: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Kategori</label>
                <input
                  type="text"
                  placeholder="Kategori"
                  value={formData.category}
                  onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Satış Fiyatı</label>
                <input
                  type="number"
                  placeholder="0.00"
                  value={formData.sale_price}
                  onChange={(e) => setFormData({ ...formData, sale_price: e.target.value === '' ? '' : parseFloat(e.target.value) })}
                  required
                  step="0.01"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Alış Fiyatı</label>
                <input
                  type="number"
                  placeholder="0.00"
                  value={formData.purchase_price}
                  onChange={(e) => setFormData({ ...formData, purchase_price: e.target.value === '' ? '' : parseFloat(e.target.value) })}
                  step="0.01"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Stok</label>
                <input
                  type="number"
                  placeholder="0"
                  value={formData.stock}
                  onChange={(e) => setFormData({ ...formData, stock: e.target.value === '' ? '' : parseInt(e.target.value) })}
                  required
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">KDV Oranı (%)</label>
                <input
                  type="number"
                  placeholder="20"
                  value={formData.tax_rate}
                  onChange={(e) => setFormData({ ...formData, tax_rate: e.target.value === '' ? '' : parseInt(e.target.value) })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>
            <button
              type="submit"
              className="w-full bg-emerald-600 text-white py-2 rounded-lg hover:bg-emerald-700 transition-colors font-bold"
            >
              {editingId ? 'Güncelle' : 'Ürün Oluştur'}
            </button>
          </form>
        </div>
      )}

      <div className="bg-white rounded-lg shadow-sm border border-slate-200 p-6">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 gap-4">
          <div className="w-full md:w-auto flex items-center gap-2 bg-slate-50 px-4 py-2 rounded-lg border border-slate-200">
            <Search className="w-5 h-5 text-slate-500" />
            <input
              type="text"
              placeholder="Ürün adı, SKU veya barcode ara..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="flex-1 bg-slate-50 outline-none text-slate-900 w-full"
            />
          </div>
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2 w-full md:w-auto">
            <p className="text-slate-600 text-sm whitespace-nowrap hidden sm:block">
              {filteredProducts.length !== totalCount 
                ? `Listelenen: ${filteredProducts.length} / Toplam: ${totalCount}`
                : `Toplam: ${totalCount}`}
            </p>
            <div className="flex gap-2 w-full sm:w-auto">
              <select
                value={sourceFilter}
                onChange={(e) => { setSourceFilter(e.target.value); setPage(1); }}
                className="flex-1 sm:flex-none px-2 py-2 border border-slate-300 rounded text-sm bg-white"
              >
                <option value="all">Tüm kaynaklar</option>
                <option value="yenitoptanci">Yenitoptancı</option>
                <option value="hepsicdn">HepsiCDN</option>
                <option value="colezium">Colezium</option>
                <option value="manual">Manuel</option>
              </select>
              <select
                value={stockFilter}
                onChange={(e) => { setStockFilter(e.target.value); setPage(1); }}
                className="flex-1 sm:flex-none px-2 py-2 border border-slate-300 rounded text-sm bg-white"
              >
                <option value="all">Stok: Tümü</option>
                <option value="in">Stokta olan</option>
                <option value="out">Stokta olmayan</option>
              </select>
            </div>
            <select
              value={pageSize}
              onChange={(e) => { setPageSize(parseInt(e.target.value)); setPage(1); }}
              className="w-full sm:w-auto px-2 py-2 border border-slate-300 rounded text-sm bg-white"
            >
              <option value={50}>50</option>
              <option value={100}>100</option>
              <option value={200}>200</option>
            </select>
          </div>
        </div>

        {loading ? (
           <div className="p-6 space-y-4">
              {[1,2,3,4,5].map(i => (
                  <div key={i} className="flex items-center gap-4 animate-pulse">
                      <div className="w-12 h-12 bg-slate-200 rounded"></div>
                      <div className="flex-1 space-y-2">
                          <div className="h-4 bg-slate-200 rounded w-1/3"></div>
                          <div className="h-3 bg-slate-200 rounded w-1/4"></div>
                      </div>
                      <div className="w-20 h-8 bg-slate-200 rounded"></div>
                  </div>
              ))}
           </div>
        ) : filteredProducts.length === 0 ? (
           <div className="flex flex-col items-center justify-center py-12 text-slate-500">
               <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mb-4">
                   <Search className="w-8 h-8 text-slate-300" />
               </div>
               <h3 className="text-lg font-medium text-slate-900">Ürün Bulunamadı</h3>
               <p className="text-sm">Arama kriterlerinizi değiştirin veya yeni ürün ekleyin.</p>
           </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-slate-200">
                  <th className="text-left py-3 px-4 text-sm font-semibold text-slate-900">Görsel</th>
                  <th className="text-left py-3 px-4 text-sm font-semibold text-slate-900">Ürün Adı</th>
                  <th className="text-left py-3 px-4 text-sm font-semibold text-slate-900">SKU</th>
                  <th className="text-left py-3 px-4 text-sm font-semibold text-slate-900">Stok</th>
                  <th className="text-right py-3 px-4 text-sm font-semibold text-slate-900">Satış Fiyatı</th>
                  <th className="text-right py-3 px-4 text-sm font-semibold text-slate-900">Alış Fiyatı</th>
                  <th className="text-center py-3 px-4 text-sm font-semibold text-slate-900">İşlem</th>
                </tr>
              </thead>
              <tbody>
                {pageItems.map((product) => (
                  <tr key={product.id} className="border-b border-slate-100 hover:bg-slate-50">
                    <td className="py-3 px-4">
                      {product.images && product.images.length > 0 ? (
                        <img
                          src={product.images[0]}
                          alt={product.name}
                          className="w-12 h-12 object-cover rounded cursor-pointer"
                          onClick={() => setModalImage(product.images![0])}
                        />
                      ) : (
                        <div className="w-12 h-12 bg-slate-200 rounded" />
                      )}
                    </td>
                    <td className="py-3 px-4 text-slate-900">{product.name}</td>
                    <td className="py-3 px-4 text-slate-600 text-sm">{product.sku || '-'}</td>
                    <td className="py-3 px-4">
                      <span className={`px-2 py-1 rounded text-sm font-medium ${
                        product.stock <= product.min_stock
                          ? 'bg-red-100 text-red-700'
                          : 'bg-emerald-100 text-emerald-700'
                      }`}>
                        {product.stock}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right text-slate-900">
                      ₺{product.sale_price.toLocaleString('tr-TR', { minimumFractionDigits: 2 })}
                    </td>
                    <td className="py-3 px-4 text-right text-slate-600">
                      {product.purchase_price
                        ? `₺${product.purchase_price.toLocaleString('tr-TR', { minimumFractionDigits: 2 })}`
                        : '-'}
                    </td>
                    <td className="py-3 px-4 text-center">
                      <div className="flex justify-center items-center gap-2">
                          <button 
                            onClick={() => handleEdit(product)}
                            className="p-1 hover:bg-slate-200 rounded text-slate-600 hover:text-slate-900"
                            title="Düzenle"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button 
                            onClick={() => handleDelete(product.id)}
                            className="p-1 hover:bg-red-50 rounded text-red-500 hover:text-red-700"
                            title="Sil"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="flex justify-between items-center mt-4">
              <p className="text-slate-600 text-sm">
                Sayfa {page} / {totalPages} • Gösterilen {pageItems.length} / {filteredProducts.length}
              </p>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setPage(Math.max(1, page - 1))}
                  className="px-3 py-1 border border-slate-300 rounded text-sm"
                >
                  Önceki
                </button>
                <button
                  onClick={() => setPage(Math.min(totalPages, page + 1))}
                  className="px-3 py-1 border border-slate-300 rounded text-sm"
                >
                  Sonraki
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
      {modalImage && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50" onClick={() => setModalImage(null)}>
          <img src={modalImage} alt="" className="max-w-4xl max-h-[80vh] rounded shadow-lg" />
        </div>
      )}
    </div>
  );
}
