import { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { listProducts } from '../lib/firestoreRepo';
import { Search, Printer, Tag, X } from 'lucide-react';

export default function BarcodePage() {
  const { company } = useAuth();
  const [products, setProducts] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [selectedProducts, setSelectedProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);

  useEffect(() => {
    const fetch = async () => {
      if (!company) return;
      const data = await listProducts(company.id);
      setProducts(data);
      setLoading(false);
    };
    fetch();
  }, [company]);

  const toggleSelect = (product: any) => {
    if (selectedProducts.find(p => p.id === product.id)) {
      setSelectedProducts(selectedProducts.filter(p => p.id !== product.id));
    } else {
      setSelectedProducts([...selectedProducts, { ...product, printQty: 1 }]);
    }
  };

  const generateLabelHtml = () => {
    return `
      <!DOCTYPE html>
      <html>
        <head>
          <title>Barkod Yazdır</title>
          <link rel="preconnect" href="https://fonts.googleapis.com">
          <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
          <link href="https://fonts.googleapis.com/css2?family=Libre+Barcode+39:wght@400&display=swap" rel="stylesheet">
          <style>
            @import url('https://fonts.googleapis.com/css2?family=Libre+Barcode+39:wght@400&display=swap');
            
            @media print {
              body { margin: 0; padding: 0; }
              .label-page { 
                width: 210mm; /* A4 */
                display: grid;
                grid-template-columns: repeat(4, 1fr); /* 4 columns */
                gap: 5mm;
                padding: 5mm;
              }
              .label {
                border: 1px dashed #ccc;
                padding: 5px;
                text-align: center;
                height: 35mm;
                display: flex;
                flex-direction: column;
                justify-content: center;
                align-items: center;
                page-break-inside: avoid;
                overflow: hidden;
              }
              .barcode {
                font-family: 'Libre Barcode 39', cursive;
                font-size: 32px; /* Biraz büyütelim */
                margin: 5px 0;
                line-height: 1;
                white-space: nowrap;
                font-weight: 400;
              }
            }
            body { font-family: sans-serif; }
            .label-page { 
              display: grid;
              grid-template-columns: repeat(4, 1fr);
              gap: 10px;
              max-width: 210mm;
              margin: 20px auto;
            }
            .label {
              border: 1px solid #ccc;
              padding: 10px;
              text-align: center;
              height: 150px;
              display: flex;
              flex-direction: column;
              justify-content: center;
              align-items: center;
              background: white;
            }
            .barcode {
                font-family: 'Libre Barcode 39', cursive;
                font-size: 32px;
                margin: 5px 0;
                line-height: 1;
                white-space: nowrap;
                font-weight: 400;
            }
          </style>
        </head>
        <body>
          <div class="label-page">
            ${selectedProducts.map(p => {
              // Repeat for quantity
              return Array(p.printQty || 1).fill(0).map(() => `
                <div class="label">
                  <div style="font-size: 10px; font-weight: bold; margin-bottom: 2px; max-height: 24px; overflow: hidden; line-height: 1.2;">${p.name}</div>
                  <div class="barcode">*${p.sku || p.barcode || '0000'}*</div>
                  <div style="font-size: 9px; margin-top: 2px;">${p.sku || p.barcode || '-'}</div>
                  <div style="font-size: 14px; font-weight: bold; margin-top: 2px;">₺${p.sale_price?.toLocaleString('tr-TR', {minimumFractionDigits: 2})}</div>
                </div>
              `).join('');
            }).join('')}
          </div>
        </body>
      </html>
    `;
  };

  const handlePrint = () => {
    if (selectedProducts.length === 0) return;
    
    // Create a new window for printing
    const printWindow = window.open('', '', 'width=800,height=600');
    if (!printWindow) return;

    const html = generateLabelHtml();

    printWindow.document.write(html);
    printWindow.document.write('<script>window.onload = function() { window.print(); }</script>');
    printWindow.document.close();
  };

  const filtered = products.filter(p => 
    p.name.toLowerCase().includes(search.toLowerCase()) || 
    p.sku?.toLowerCase().includes(search.toLowerCase()) ||
    p.barcode?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 pb-24">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
        <h1 className="text-3xl font-bold text-slate-900">Barkod & Etiket</h1>
        <button
          onClick={() => setIsPreviewOpen(true)}
          disabled={selectedProducts.length === 0}
          className="w-full md:w-auto flex items-center justify-center gap-2 px-4 py-2 bg-slate-900 text-white rounded-lg hover:bg-slate-800 disabled:opacity-50 transition-colors"
        >
          <Search className="w-5 h-5" />
          Önizle ve Yazdır ({selectedProducts.reduce((acc, p) => acc + (p.printQty || 1), 0)})
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Product List */}
        <div className="lg:col-span-2 bg-white rounded-lg shadow-sm border border-slate-200 p-6">
          <div className="flex flex-col sm:flex-row items-center gap-2 bg-slate-50 px-4 py-2 rounded-lg border border-slate-200 mb-4">
            <Search className="w-5 h-5 text-slate-500 hidden sm:block" />
            <input
              type="text"
              placeholder="Ürün ara..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="flex-1 bg-slate-50 outline-none text-slate-900 w-full"
            />
          </div>

          <div className="max-h-[600px] overflow-y-auto">
            {loading ? <p>Yükleniyor...</p> : (
              <div className="space-y-2">
                {filtered.slice(0, 50).map(p => {
                    const isSelected = selectedProducts.find(sp => sp.id === p.id);
                    return (
                      <div 
                        key={p.id} 
                        onClick={() => toggleSelect(p)}
                        className={`flex items-center justify-between p-3 rounded-lg border cursor-pointer transition-colors ${isSelected ? 'bg-blue-50 border-blue-200' : 'bg-white border-slate-100 hover:bg-slate-50'}`}
                      >
                         <div className="overflow-hidden mr-3">
                           <p className="font-medium text-slate-900 truncate">{p.name}</p>
                           <p className="text-xs text-slate-500">{p.sku || '-'}</p>
                         </div>
                         <div className={`w-6 h-6 shrink-0 rounded border flex items-center justify-center ${isSelected ? 'bg-blue-600 border-blue-600 text-white' : 'border-slate-300'}`}>
                            {isSelected && <Tag className="w-3 h-3" />}
                         </div>
                      </div>
                    );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Selected List */}
        <div className="bg-white rounded-lg shadow-sm border border-slate-200 p-6 h-fit">
          <h2 className="font-semibold text-slate-900 mb-4">Yazdırılacaklar</h2>
          {selectedProducts.length === 0 ? (
            <p className="text-slate-500 text-sm">Henüz ürün seçilmedi.</p>
          ) : (
            <div className="space-y-3">
              {selectedProducts.map(p => (
                <div key={p.id} className="flex items-center justify-between p-3 bg-slate-50 rounded border border-slate-100">
                  <div className="flex-1 overflow-hidden">
                    <p className="font-medium text-sm text-slate-900 truncate">{p.name}</p>
                    <p className="text-xs text-slate-500">{p.sku}</p>
                  </div>
                  <input
                    type="number"
                    min="1"
                    value={p.printQty}
                    onChange={(e) => {
                      const qty = parseInt(e.target.value) || 1;
                      setSelectedProducts(selectedProducts.map(sp => sp.id === p.id ? { ...sp, printQty: qty } : sp));
                    }}
                    className="w-16 px-2 py-1 text-center border border-slate-300 rounded text-sm ml-2"
                  />
                  <button 
                    onClick={() => toggleSelect(p)}
                    className="ml-2 text-red-500 hover:bg-red-50 p-1 rounded"
                  >
                    <Printer className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
      {/* Preview Modal */}
      {isPreviewOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg w-full max-w-4xl h-[90vh] flex flex-col shadow-2xl overflow-hidden relative">
            <div className="flex justify-between items-center p-4 border-b bg-white">
                <h3 className="text-lg font-bold text-slate-900">Etiket Önizleme (A4)</h3>
                <button onClick={() => setIsPreviewOpen(false)} className="p-1 hover:bg-slate-100 rounded-full text-slate-500">
                    <X className="w-6 h-6" />
                </button>
            </div>
            
            <div className="flex-1 bg-slate-500/20 overflow-auto p-8 flex justify-center">
                <div className="bg-white shadow-xl w-[210mm] min-h-[297mm] origin-top scale-75 md:scale-100 transition-transform">
                     <iframe 
                        srcDoc={generateLabelHtml()}
                        className="w-full h-full min-h-[297mm] border-0 pointer-events-none"
                        title="Barcode Preview"
                    />
                </div>
            </div>

            <div className="p-4 border-t bg-white flex justify-end gap-3">
                <button 
                    onClick={() => setIsPreviewOpen(false)}
                    className="px-6 py-2 text-slate-600 hover:bg-slate-100 rounded-lg font-medium"
                >
                    Kapat
                </button>
                <button 
                    onClick={handlePrint}
                    className="px-6 py-2 bg-slate-900 text-white rounded-lg hover:bg-slate-800 flex items-center gap-2 font-bold"
                >
                    <Printer className="w-5 h-5" />
                    Yazdır
                </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
