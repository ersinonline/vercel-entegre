import { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { Download, Clock, RefreshCw } from 'lucide-react';
import { parseXmlToProducts } from '../lib/xmlMapping';
import { getRule, saveRule } from '../lib/rules';
import {
  listXmlSources,
  listXmlImports,
  insertXmlSource,
  findProductByKeys,
  insertProduct,
  updateProduct,
  insertXmlImport,
  updateXmlSource,
  setXmlRule,
} from '../lib/firestoreRepo';

const DEFAULTS = [
  { type: 'yenitoptanci', name: 'Yeni Toptancı', url: 'https://yenitoptanci.com/df0ad3d1d54748d6a11b82fc583d3ef5' },
  { type: 'hepsicdn', name: 'HepsiCDN', url: 'https://hepsicdn.com.tr/xml/NDAyfDI0NTU0MDg1OTI0.9ce0f86043f6bc8cf3b3d79c7b437343a43a9f3d939faa8ec584a8b809605019' },
  { type: 'colezium', name: 'Colezium', url: 'https://colezium.com/disariexport/xml/1-stok1.xml' },
];

export default function XMLImportPage() {
  const { company } = useAuth();
  const [sources, setSources] = useState<any[]>([]);
  const [imports, setImports] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [importing, setImporting] = useState(false);
  const [initializing, setInitializing] = useState(false);
  const [progress, setProgress] = useState<Record<string, { running: boolean; added: number; updated: number; total?: number; current?: number }>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});


  const fetchXmlText = async (url: string) => {
    // 1. Vercel API Proxy (Hem local hem prod için)
    // 2. Local Proxy (Fallback)
    // 3. Public Proxies
    const attempts = [
      `/api/proxy?url=${encodeURIComponent(url)}`,
      `http://localhost:8787/proxy?url=${encodeURIComponent(url)}`,
      `https://api.allorigins.win/raw?url=${encodeURIComponent(url)}`,
      `https://cors.isomorphic-git.org/${url}`,
      `https://thingproxy.freeboard.io/fetch/${url}`,
      url
    ];
    let lastErr: any = null;
    for (const u of attempts) {
      try {
        const res = await fetch(u);
        if (!res.ok) throw new Error(`HTTP Hata: ${res.status}`);
        return await res.text();
      } catch (e) {
        lastErr = e;
        continue;
      }
    }
    throw lastErr || new Error('XML alınamadı (CORS)');
  };

  // Global kural state'leri (Dosya import için)
  // const [multiplier, setMultiplier] = useState<number>(getRule('global').multiplier);
  // const [addition, setAddition] = useState<number>(getRule('global').addition);
  // const [options, setOptions] = useState<{ updateStock: boolean; updatePrice: boolean; addNew: boolean }>({
  //   updateStock: true,
  //   updatePrice: true,
  //   addNew: true,
  // });

  useEffect(() => {
    initializeAndFetch();
  }, [company]);

  const initializeAndFetch = async () => {
    setInitializing(true);
    try {
      if (!company) {
        const fallbackSources = DEFAULTS.map(d => ({
          id: 'temp-' + d.type,
          source_name: d.name,
          source_type: d.type,
          feed_url: d.url,
          last_import_at: null
        }));
        setSources(fallbackSources);
        setImports([]);
        return;
      }
      
      // 1. Mevcut kaynakları çek
      let currentSources = await listXmlSources(company.id);
      
      // 2. Eksikleri tamamla
      for (const def of DEFAULTS) {
        const exists = currentSources.some(
          (s: any) => s.source_type === def.type || s.feed_url === def.url
        );
        if (!exists) {
          console.log(`Kaynak ekleniyor: ${def.name}`);
          await insertXmlSource(company.id, {
            source_name: def.name,
            source_type: def.type,
            feed_url: def.url,
          });
        }
      }
      
      // 3. Tekrar çek
      currentSources = await listXmlSources(company.id);
      const uniqueByUrl = Object.values(
        currentSources.reduce((acc: Record<string, any>, s: any) => {
          const key = s.feed_url || `${s.source_type}:${s.source_name}`;
          if (!acc[key]) acc[key] = s;
          return acc;
        }, {})
      );
      setSources(uniqueByUrl);
      
      // 4. Geçmişi çek
      const importHistory = await listXmlImports(company.id);
      setImports(importHistory);
    } catch (error) {
      console.error('Başlatma hatası:', error);
      // Hata durumunda en azından varsayılanları göster (ID'siz)
      const fallbackSources = DEFAULTS.map(d => ({
        id: 'temp-' + d.type,
        source_name: d.name,
        source_type: d.type,
        feed_url: d.url,
        last_import_at: null
      }));
      setSources(fallbackSources);
    } finally {
      setLoading(false);
      setInitializing(false);
    }
  };

  const triggerServerImport = async (sourceId: string) => {
    if (!company) return;
    const source = sources.find((s) => s.id === sourceId);
    if (!source) return;
    const fnUrl = `https://us-central1-superapp-37db4.cloudfunctions.net/importXmlHttp?companyId=${encodeURIComponent(
      company.id
    )}&source=${encodeURIComponent(source.source_type)}&feedUrl=${encodeURIComponent(source.feed_url)}`;
    
    // Eğer zaten client-side fallback yapacaksak, sunucu importu tetikleyip beklemeden devam edebiliriz
    // Veya sonucu bekleyip hata durumunda fallback yapabiliriz.
    // Şimdilik bekleyip hata durumunda fırlatıyoruz.
    setProgress((p) => ({ ...p, [sourceId]: { running: true, added: 0, updated: 0 } }));
    
    const res = await fetch(fnUrl, { method: 'GET' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    
    // Başarılı ise state güncelle
    const importHistory = await listXmlImports(company.id);
    setImports(importHistory);
    const updatedSources = await listXmlSources(company.id);
    setSources(updatedSources);
    const summary = (updatedSources.find((s: any) => s.id === sourceId) as any)?.last_summary;
    setProgress((p) => ({
      ...p,
      [sourceId]: { running: false, added: summary?.added || 0, updated: summary?.updated || 0 },
    }));
    setErrors((e) => {
      const copy = { ...e };
      delete copy[sourceId];
      return copy;
    });
  };

  const handleBulkImport = async () => {
    if (!company) {
      alert('Lütfen önce giriş yapıp firma seçin.');
      return;
    }
    if (!confirm('Tüm kaynaklardan ürünler çekilecek. Bu işlem zaman alabilir. Onaylıyor musunuz?')) return;

    setImporting(true);
    try {
      for (const source of sources) {
        await handleImport(source.id, true);
      }
      const importHistory = await listXmlImports(company.id);
      setImports(importHistory);
      const updatedSources = await listXmlSources(company.id);
      setSources(updatedSources);
    } catch (error) {
      console.error('Toplu import hatası:', error);
    } finally {
      setImporting(false);
    }
  };

  const handleImport = async (sourceId: string, skipStateUpdate = false) => {
    if (!company) {
      alert('Lütfen önce giriş yapıp firma seçin.');
      return;
    }
    if (!skipStateUpdate) setImporting(true);

    // Temiz ve basit akış: XML çek -> Parse et -> Ürünleri işle
    try {
      const source = sources.find((s) => s.id === sourceId);
      if (!source?.feed_url) throw new Error('Kaynak bulunamadı');

      // 1. XML'i çek (Fallback zinciri ile)
      let xmlText = '';
      try {
        xmlText = await fetchXmlText(source.feed_url);
      } catch (e) {
        console.warn('Proxy zinciri başarısız, son çare olarak sunucuyu deniyoruz...', e);
        // Son çare sunucu importunu dene (eğer proxy'ler de çalışmazsa)
        await triggerServerImport(sourceId);
        return; 
      }

      // 2. Parse et
      const parsed = parseXmlToProducts(source.source_type, xmlText);
      console.log(`Parse edilen ürün sayısı: ${parsed.length}`);

      // 3. Kuralları al
      const rule = getRule(sourceId) || getRule(source.source_type);
      const useMultiplier = rule?.multiplier ?? 1;
      const useAddition = rule?.addition ?? 0;
      
      const shouldUpdateStock = rule?.updateStock ?? true;
      const shouldUpdatePrice = rule?.updatePrice ?? true;
      const shouldAddNew = rule?.addNew ?? true;
      
      let added = 0;
      let updated = 0;
      let skipped = 0;
      
      setProgress((p) => ({ ...p, [sourceId]: { running: true, added, updated } }));

      // 4. Ürünleri işle (Batch yerine tek tek - daha güvenli ama yavaş olabilir, şimdilik güvenli olsun)
      // Chunking ile arayüzün donmasını engelle
      const totalItems = parsed.length;
      setProgress((p) => ({ 
        ...p, 
        [sourceId]: { running: true, added: 0, updated: 0, total: totalItems, current: 0 } 
      }));

      const CHUNK_SIZE = 50; // 50'şerli işle
      for (let i = 0; i < totalItems; i += CHUNK_SIZE) {
        // UI'ın nefes alması için kısa bir gecikme
        await new Promise(resolve => setTimeout(resolve, 0));

        const chunk = parsed.slice(i, i + CHUNK_SIZE);
        
        // Chunk içindekileri parallel işleyelim mi?
        // Firestore yazma limiti var (saniyede 500 civarı). Parallel yapabiliriz ama batch write daha iyi olur.
        // Ancak burada karmaşık logic var (find -> update/insert). Transaction veya Batch zor olabilir çünkü okuma yapıyoruz.
        // Parallel Promise.all ile hızlandıralım.
        
        await Promise.all(chunk.map(async (p: any) => {
           const base = p.salePrice || 0;
           const computedSale = Math.max(0, base * useMultiplier + useAddition);
   
           const keys: { sku?: string; barcode?: string; gtin?: string } = {};
           if (p.sku) keys.sku = String(p.sku).trim();
           if (p.barcode) keys.barcode = String(p.barcode).trim();
           if (p.gtin) keys.gtin = String(p.gtin).trim();
   
           // Ürünü bul
           const existing: any = await findProductByKeys(company.id, keys);
   
           if (existing) {
             // Varsa GÜNCELLE
             const payload: any = {
               updated_at: new Date().toISOString(),
             };
             
             let needsUpdate = false;

             if (shouldUpdatePrice) {
               // Fiyat değişmiş mi? (Gereksiz yazmayı önle)
               // Ancak burada 'computedSale' her zaman yeniden hesaplanıyor olabilir.
               // Yine de her seferinde update etmek yerine, kontrol edebiliriz ama
               // Firestore maliyeti açısından updateDoc zaten sadece değişen alanları yazar mı?
               // Hayır, yazma maliyeti alır.
               // Basitlik için yazıyoruz.
               payload.sale_price = computedSale;
               payload.purchase_price = base;
               needsUpdate = true;
             }
             if (shouldUpdateStock && p.stock !== undefined) {
               payload.stock = p.stock;
               needsUpdate = true;
             }
             
             if (needsUpdate) {
                await updateProduct(company.id, existing.id, payload);
                updated++;
             } else {
                skipped++;
             }
           } else {
             // Yoksa EKLE
             if (shouldAddNew) {
                const safeDescription = p.descriptionHtml && p.descriptionHtml.length > 200000 
                  ? p.descriptionHtml.substring(0, 200000) + '...' 
                  : (p.descriptionHtml || '');
                  
                const safeImages = p.images && p.images.length > 10 
                  ? p.images.slice(0, 10) 
                  : (p.images || []);
      
                await insertProduct(company.id, {
                  sku: p.sku || '',
                  barcode: p.barcode || '',
                  gtin: p.gtin || '',
                  name: p.name || 'İsimsiz Ürün',
                  brand: p.brand || '',
                  category: p.categoryPath || '',
                  description_html: safeDescription,
                  purchase_price: base,
                  sale_price: computedSale,
                  tax_rate: p.taxRate || 0,
                  currency: p.currency || 'TRY',
                  stock: p.stock || 0,
                  min_stock: p.minStock || 0,
                  source: p.source || source.source_type,
                  external_id: p.externalId || '',
                  images: safeImages,
                  variants: p.variants || [],
                });
                added++;
             } else {
                skipped++;
             }
           }
        }));

        // İlerleme güncelle
        const currentProgress = Math.min(i + CHUNK_SIZE, totalItems);
        setProgress((p) => ({ 
             ...p, 
             [sourceId]: { running: true, added, updated, total: totalItems, current: currentProgress } 
        }));
      }

      // 5. Kayıt ve Temizlik
      await insertXmlImport(company.id, {
        source_name: source.source_name,
        import_status: 'completed',
        products_added: added,
        products_updated: updated,
      });

      // Son import zamanını güncelle
      await updateXmlSource(company.id, source.id, {
        last_import_at: new Date().toISOString(),
        last_summary: { found: parsed.length, added, updated, remaining: 0 },
      });

      const importHistory = await listXmlImports(company.id);
      setImports(importHistory);
      const updatedSources = await listXmlSources(company.id);
      setSources(updatedSources);
      
      setProgress((p) => ({ ...p, [sourceId]: { running: false, added, updated } }));
      setErrors((e) => {
        const copy = { ...e };
        delete copy[sourceId];
        return copy;
      });

    } catch (err: any) {
      console.error('Import hatası:', err);
      alert(`Import başarısız: ${sourceId} - ${err.message}`);
      setProgress((p) => ({ ...p, [sourceId]: { running: false, added: 0, updated: 0 } }));
    } finally {
      if (!skipStateUpdate) setImporting(false);
    }
  };

  const formatDate = (date: any) => {
    if (!date) return '-';
    if (typeof date === 'string') return new Date(date).toLocaleDateString('tr-TR');
    if (date.seconds) return new Date(date.seconds * 1000).toLocaleDateString('tr-TR');
    return '-';
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <div className="flex justify-between items-center mb-8">
        <h1 className="text-3xl font-bold text-slate-900">XML Ürün İçe Aktarım</h1>
        <button 
          onClick={initializeAndFetch} 
          className="p-2 text-slate-600 hover:bg-slate-100 rounded-full transition-colors"
          title="Yenile"
        >
          <RefreshCw className={`w-5 h-5 ${initializing ? 'animate-spin' : ''}`} />
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2">
          
          {/* URL ile Import (Otomatik Kaynaklar) */}
          <div className="bg-white rounded-lg shadow-sm border border-slate-200 p-6 mb-8">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-lg font-semibold text-slate-900">URL ile İçe Aktarma</h2>
              <button
                onClick={handleBulkImport}
                disabled={importing || sources.length === 0}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-slate-300 transition-colors text-sm flex items-center gap-2"
              >
                <Download className="w-4 h-4" />
                {importing ? 'İşleniyor...' : 'Tümünü Çek'}
              </button>
            </div>
            <div className="space-y-3">
              {sources.length === 0 ? (
                <p className="text-slate-500 text-sm">
                  {initializing ? 'Kaynaklar yükleniyor...' : 'Tanımlanmış kaynak yok.'}
                </p>
              ) : (
                sources.map((source) => (
                  <div key={source.id} className="flex items-center justify-between p-4 border border-slate-200 rounded-lg">
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <h3 className="font-semibold text-slate-900">{source.source_name}</h3>
                        {source.id.startsWith('temp-') && <span className="text-xs text-amber-600 bg-amber-50 px-2 py-0.5 rounded">Kaydedilmemiş</span>}
                      </div>
                      <p className="text-sm text-slate-500 truncate max-w-md">{source.feed_url}</p>
                      
                      {/* Kaynak Bazlı Kurallar */}
                      <div className="mt-3 grid grid-cols-2 md:grid-cols-5 gap-3 items-end">
                        <div>
                          <label className="block text-xs text-slate-600 mb-1">Çarpan</label>
                          <input
                            type="number"
                            step="0.01"
                            defaultValue={getRule(source.id)?.multiplier ?? getRule(source.source_type)?.multiplier ?? 1}
                            onBlur={(e) => {
                              const current = getRule(source.id) || {};
                              saveRule(source.id, { ...current, multiplier: parseFloat(e.target.value) });
                              if (company) {
                                const rule = getRule(source.id);
                                setXmlRule(company.id, source.id, rule);
                              }
                            }}
                            className="w-full px-2 py-1 border border-slate-300 rounded text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-xs text-slate-600 mb-1">Sabit (TL)</label>
                          <input
                            type="number"
                            step="0.01"
                            defaultValue={getRule(source.id)?.addition ?? getRule(source.source_type)?.addition ?? 0}
                            onBlur={(e) => {
                              const current = getRule(source.id) || {};
                              saveRule(source.id, { ...current, addition: parseFloat(e.target.value) });
                              if (company) {
                                const rule = getRule(source.id);
                                setXmlRule(company.id, source.id, rule);
                              }
                            }}
                            className="w-full px-2 py-1 border border-slate-300 rounded text-xs"
                          />
                        </div>
                        <label className="flex items-center gap-1 text-xs cursor-pointer">
                          <input
                            type="checkbox"
                            defaultChecked={getRule(source.id)?.updateStock ?? getRule(source.source_type)?.updateStock ?? true}
                            onChange={(e) => {
                              const current = getRule(source.id) || {};
                              saveRule(source.id, { ...current, updateStock: e.target.checked });
                              if (company) {
                                const rule = getRule(source.id);
                                setXmlRule(company.id, source.id, rule);
                              }
                            }}
                          />
                          Stok
                        </label>
                        <label className="flex items-center gap-1 text-xs cursor-pointer">
                          <input
                            type="checkbox"
                            defaultChecked={getRule(source.id)?.updatePrice ?? getRule(source.source_type)?.updatePrice ?? true}
                            onChange={(e) => {
                              const current = getRule(source.id) || {};
                              saveRule(source.id, { ...current, updatePrice: e.target.checked });
                              if (company) {
                                const rule = getRule(source.id);
                                setXmlRule(company.id, source.id, rule);
                              }
                            }}
                          />
                          Fiyat
                        </label>
                        <label className="flex items-center gap-1 text-xs cursor-pointer">
                          <input
                            type="checkbox"
                            defaultChecked={getRule(source.id)?.addNew ?? getRule(source.source_type)?.addNew ?? true}
                            onChange={(e) => {
                              const current = getRule(source.id) || {};
                              saveRule(source.id, { ...current, addNew: e.target.checked });
                              if (company) {
                                const rule = getRule(source.id);
                                setXmlRule(company.id, source.id, rule);
                              }
                            }}
                          />
                          Yeni Ekle
                        </label>
                      </div>

                      {source.last_import_at && (
                        <p className="text-xs text-slate-400 mt-2">
                          Son işlem: {formatDate(source.last_import_at)}
                        </p>
                      )}
                      {progress[source.id] && (
                        <div className="mt-2">
                           <p className="text-xs text-slate-600 mb-1">
                             {progress[source.id].running ? (
                               <span className="flex items-center gap-1 font-medium text-blue-600">
                                 <RefreshCw className="w-3 h-3 animate-spin" />
                                 İşleniyor: {progress[source.id].current} / {progress[source.id].total || '?'}
                               </span>
                             ) : (
                               <span>
                                 Sonuç: {progress[source.id].added} yeni, {progress[source.id].updated} güncel
                               </span>
                             )}
                           </p>
                           {/* Progress Bar */}
                           {progress[source.id].running && progress[source.id].total && (
                             <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
                               <div 
                                 className="bg-blue-600 h-full transition-all duration-300 ease-out"
                                 style={{ width: `${Math.round(((progress[source.id].current || 0) / (progress[source.id].total || 1)) * 100)}%` }}
                               />
                             </div>
                           )}
                        </div>
                      )}
                      {errors[source.id] && (
                        <p className="text-xs text-red-600 mt-1">{errors[source.id]}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-2 ml-4">
                      <button
                        onClick={() => handleImport(source.id)}
                        disabled={importing}
                        className="px-4 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 disabled:bg-slate-300 transition-colors text-sm whitespace-nowrap"
                      >
                        {importing ? '...' : 'Şimdi Çek'}
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Dosya ile Import Bölümü (Kaldırıldı) */}
        </div>

        {/* Sağ Panel: Kaynak Listesi Özeti ve Geçmiş */}
        <div>
          <div className="bg-white rounded-lg shadow-sm border border-slate-200 p-6 mb-8">
            <h2 className="text-lg font-semibold text-slate-900 mb-4">Aktif Kaynaklar</h2>
            <div className="space-y-2">
              {sources.length === 0 ? (
                 <p className="text-sm text-slate-500">Kaynak bulunamadı.</p>
              ) : (
                sources.map((source) => (
                  <div key={source.id} className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-sm">
                    <p className="font-medium text-slate-900">{source.source_name}</p>
                    <p className="text-xs text-slate-500 mt-1 capitalize">{source.source_type}</p>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-sm border border-slate-200 p-6">
            <h2 className="text-lg font-semibold text-slate-900 mb-4 flex items-center gap-2">
              <Clock className="w-5 h-5" />
              Son İçe Aktarımlar
            </h2>

            <div className="space-y-3 max-h-96 overflow-y-auto">
              {loading ? (
                <p className="text-slate-500 text-sm">Yükleniyor...</p>
              ) : imports.length === 0 ? (
                <p className="text-slate-500 text-sm">İçe aktarım geçmişi yok</p>
              ) : (
                imports.slice(0, 8).map((imp) => (
                  <div key={imp.id} className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                    <div className="flex items-center justify-between mb-2">
                      <p className="font-medium text-sm text-slate-900">
                        {imp.source_name}
                      </p>
                      <span
                        className={`text-xs px-2 py-1 rounded ${
                          imp.import_status === 'completed'
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-yellow-100 text-yellow-700'
                        }`}
                      >
                        {imp.import_status === 'completed' ? 'Tamamlandı' : 'Devam Ediyor'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500">{formatDate(imp.import_date)}</p>
                    {imp.import_status === 'completed' && (
                      <p className="text-xs text-slate-600 mt-2">
                        {imp.products_added} yeni, {imp.products_updated} güncel
                      </p>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
