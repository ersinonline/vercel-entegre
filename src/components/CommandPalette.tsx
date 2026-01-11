import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { LucideIcon } from 'lucide-react';

export type CommandPaletteItem = {
  id: string;
  label: string;
  description?: string;
  href?: string;
  icon?: LucideIcon;
  keywords?: string[];
};

type Props = {
  open: boolean;
  setOpen: (open: boolean) => void;
  items: CommandPaletteItem[];
};

export default function CommandPalette({ open, setOpen, items }: Props) {
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  const filtered = useMemo(() => {
    const q = query.trim().toLocaleLowerCase('tr-TR');
    if (!q) return items;
    return items.filter((it) => {
      const haystack = [
        it.label,
        it.description || '',
        ...(it.keywords || []),
      ]
        .join(' ')
        .toLocaleLowerCase('tr-TR');
      return haystack.includes(q);
    });
  }, [items, query]);

  useEffect(() => {
    const onGlobalKeyDown = (e: KeyboardEvent) => {
      const key = typeof e.key === 'string' ? e.key : '';
      const isK = key.toLowerCase() === 'k';
      const withCmdOrCtrl = (e.metaKey || e.ctrlKey) && isK;
      if (withCmdOrCtrl) {
        e.preventDefault();
        setOpen(true);
      }
      if (key === 'Escape') {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onGlobalKeyDown);
    return () => window.removeEventListener('keydown', onGlobalKeyDown);
  }, [setOpen]);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setActiveIndex(0);
    setTimeout(() => inputRef.current?.focus(), 0);
  }, [open]);

  useEffect(() => {
    if (activeIndex >= filtered.length) setActiveIndex(0);
  }, [activeIndex, filtered.length]);

  const run = (item: CommandPaletteItem) => {
    if (item.href) navigate(item.href);
    setOpen(false);
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[200]">
      <button
        className="absolute inset-0 bg-black/50"
        onClick={() => setOpen(false)}
        aria-label="Kapat"
      />
      <div className="relative mx-auto mt-20 w-[94vw] max-w-2xl">
        <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200">
            <input
              ref={inputRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'ArrowDown') {
                  e.preventDefault();
                  setActiveIndex((i) => Math.min(i + 1, filtered.length - 1));
                } else if (e.key === 'ArrowUp') {
                  e.preventDefault();
                  setActiveIndex((i) => Math.max(i - 1, 0));
                } else if (e.key === 'Enter') {
                  e.preventDefault();
                  const item = filtered[activeIndex];
                  if (item) run(item);
                } else if (e.key === 'Escape') {
                  e.preventDefault();
                  setOpen(false);
                }
              }}
              placeholder="Sayfa ara… (Ctrl/⌘ + K)"
              className="w-full outline-none text-slate-900 placeholder:text-slate-400"
            />
          </div>
          <div className="max-h-[60vh] overflow-y-auto">
            {filtered.length === 0 ? (
              <div className="p-6 text-sm text-slate-500">Sonuç bulunamadı.</div>
            ) : (
              <div className="p-2">
                {filtered.map((item, idx) => {
                  const Icon = item.icon;
                  const active = idx === activeIndex;
                  return (
                    <button
                      key={item.id}
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => run(item)}
                      className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-left transition-colors ${
                        active ? 'bg-slate-900 text-white' : 'hover:bg-slate-50 text-slate-900'
                      }`}
                    >
                      <div
                        className={`w-9 h-9 rounded-lg flex items-center justify-center border ${
                          active ? 'bg-white/10 border-white/20' : 'bg-slate-50 border-slate-200'
                        }`}
                      >
                        {Icon ? (
                          <Icon className={`w-5 h-5 ${active ? 'text-white' : 'text-slate-600'}`} />
                        ) : (
                          <span className={`${active ? 'text-white' : 'text-slate-600'}`}>•</span>
                        )}
                      </div>
                      <div className="flex-1">
                        <div className="text-sm font-semibold">{item.label}</div>
                        {item.description ? (
                          <div className={`text-xs ${active ? 'text-white/80' : 'text-slate-500'}`}>
                            {item.description}
                          </div>
                        ) : null}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
          <div className="px-4 py-3 border-t border-slate-200 text-xs text-slate-500 flex justify-between">
            <span>↑ ↓ seçim</span>
            <span>Enter aç • Esc kapat</span>
          </div>
        </div>
      </div>
    </div>
  );
}
