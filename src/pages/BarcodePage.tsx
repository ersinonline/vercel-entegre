import { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { listProducts } from '../lib/firestoreRepo';
import { Search, Printer, Tag } from 'lucide-react';

export default function BarcodePage() {
  const { company } = useAuth();
  const [products, setProducts] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [selectedProducts, setSelectedProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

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

  const handlePrint = () => {
    if (selectedProducts.length === 0) return;
    
    // Create a new window for printing
    const printWindow = window.open('', '', 'width=800,height=600');
    if (!printWindow) return;

    const html = `
      <html>
        <head>
          <title>Barkod Yazdır</title>
          <style>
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
                padding: 10px;
                text-align: center;
                height: 40mm;
                display: flex;
                flex-direction: column;
                justify-content: center;
                align-items: center;
                page-break-inside: avoid;
              }
              .barcode {
                font-family: 'Libre Barcode 39', cursive;
                font-size: 32px;
                margin: 5px 0;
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
            }
          </style>
          <link href="https://fonts.googleapis.com/css2?family=Libre+Barcode+39&display=swap" rel="stylesheet">
        </head>
        <body>
          <div class="label-page">
            ${selectedProducts.map(p => {
              // Repeat for quantity
              return Array(p.printQty || 1).fill(0).map(() => `
                <div class="label">
                  <div style="font-size: 12px; font-weight: bold; margin-bottom: 5px; max-height: 30px; overflow: hidden;">${p.name}</div>
                  <div style="font-family: 'Libre Barcode 39'; font-size: 40px;">*${p.sku || p.barcode || '0000'}*</div>
                  <div style="font-size: 10px;">${p.sku || p.barcode || '-'}</div>
                  <div style="font-size: 14px; font-weight: bold; margin-top: 5px;">₺${p.sale_price?.toLocaleString('tr-TR', {minimumFractionDigits: 2})}</div>
                </div>
              `).join('');
            }).join('')}
          </div>
          <script>
            window.onload = function() { window.print(); }
          </script>
        </body>
      </html>
    `;

    printWindow.document.write(html);
    printWindow.document.close();
  };

  const filtered = products.filter(p => 
    p.name.toLowerCase().includes(search.toLowerCase()) || 
    p.sku?.toLowerCase().includes(search.toLowerCase()) ||
    p.barcode?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 pb-24">
      <div className="flex justify-between items-center mb-8">
        <h1 className="text-3xl font-bold text-slate-900">Barkod & Etiket</h1>
        <button
          onClick={handlePrint}
          disabled={selectedProducts.length === 0}
          className="flex items-center gap-2 px-4 py-2 bg-slate-900 text-white rounded-lg hover:bg-slate-800 disabled:opacity-50 transition-colors"
        >
          <Printer className="w-5 h-5" />
          Yazdır ({selectedProducts.reduce((acc, p) => acc + (p.printQty || 1), 0)})
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Product List */}
        <div className="lg:col-span-2 bg-white rounded-lg shadow-sm border border-slate-200 p-6">
          <div className="flex items-center gap-2 bg-slate-50 px-4 py-2 rounded-lg border border-slate-200 mb-4">
            <Search className="w-5 h-5 text-slate-500" />
            <input
              type="text"
              placeholder="Ürün ara..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="flex-1 bg-slate-50 outline-none text-slate-900"
            />
          </div>

          <div className="max-h-[600px] overflow-y-auto">
            {loading ? <p>Yükleniyor...</p> : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-slate-500 border-b border-slate-100">
                    <th className="pb-2 pl-2">Ürün</th>
                    <th className="pb-2">SKU</th>
                    <th className="pb-2 text-right pr-2">Seç</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {filtered.slice(0, 50).map(p => {
                    const isSelected = selectedProducts.find(sp => sp.id === p.id);
                    return (
                      <tr key={p.id} className={`hover:bg-slate-50 cursor-pointer ${isSelected ? 'bg-blue-50' : ''}`} onClick={() => toggleSelect(p)}>
                        <td className="py-2 pl-2">
                          <p className="font-medium text-slate-900 truncate max-w-xs">{p.name}</p>
                        </td>
                        <td className="py-2 text-slate-500">{p.sku || '-'}</td>
                        <td className="py-2 text-right pr-2">
                          <div className={`w-5 h-5 rounded border flex items-center justify-center ml-auto ${isSelected ? 'bg-blue-600 border-blue-600 text-white' : 'border-slate-300'}`}>
                            {isSelected && <Tag className="w-3 h-3" />}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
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
    </div>
  );
}
