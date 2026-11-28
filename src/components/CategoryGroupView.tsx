import { useMemo, useState } from 'react';
import type { Category, ProductFile, ProductItem } from '../types/database';
import type { CategoryMeta, FileTypeMeta } from '../utils/catalog';
import { Icons } from './Icons';
import { IndexedListView } from './IndexedListView';

interface CategoryGroupViewProps {
  items: ProductItem[];
  categories: Category[];
  categoryMap: Record<string, CategoryMeta>;
  fileTypeMap: Record<string, FileTypeMeta>;
  query: string;
  isFavorite: (productId: number) => boolean;
  isInCart: (productId: number, file: ProductFile) => boolean;
  onSelectProduct: (product: ProductItem) => void;
  onToggleFavorite: (productId: number) => void;
  onPreviewFile: (product: ProductItem, file: ProductFile) => void;
  onToggleCart: (product: ProductItem, file: ProductFile) => void;
}

export function CategoryGroupView({
  items,
  categories,
  categoryMap,
  fileTypeMap,
  query,
  isFavorite,
  isInCart,
  onSelectProduct,
  onToggleFavorite,
  onPreviewFile,
  onToggleCart,
}: CategoryGroupViewProps) {
  const [openCats, setOpenCats] = useState<Record<string, boolean>>({});

  const toggleCat = (catId: string) => {
    setOpenCats((prev) => ({
      ...prev,
      [catId]: prev[catId] === undefined ? false : !prev[catId],
    }));
  };

  const grouped = useMemo(() => {
    const groups: Record<string, ProductItem[]> = {};
    for (const item of items) {
      if (!groups[item.category]) groups[item.category] = [];
      groups[item.category].push(item);
    }
    return groups;
  }, [items]);

  return (
    <div className="space-y-4 animate-fade-in">
      {categories.map((cat) => {
        const catItems = grouped[cat.id] || [];
        if (catItems.length === 0) return null;

        const isOpen = openCats[cat.id] !== false;
        const config = categoryMap[cat.id] || { label: cat.name, color: cat.color || 'bg-slate-600' };

        return (
          <div
            key={cat.id}
            className="bg-white dark:bg-slate-800/90 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700/80 overflow-hidden"
          >
            <button
              type="button"
              onClick={() => toggleCat(cat.id)}
              className="w-full p-4 flex items-center justify-between bg-slate-50/90 dark:bg-slate-900/80 hover:bg-slate-100/80 dark:hover:bg-slate-700/50 transition-colors text-left"
            >
              <div className="flex items-center gap-3">
                <span className={`w-3.5 h-3.5 rounded-full ${config.color}`} />
                <h3 className="text-base font-bold text-slate-800 dark:text-slate-100">{config.label}</h3>
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold">
                  {catItems.length} produk
                </span>
              </div>
              <Icons.ChevronRight className={`w-5 h-5 text-slate-400 transition-transform ${isOpen ? 'rotate-90' : ''}`} />
            </button>

            {isOpen && (
              <IndexedListView
                items={catItems}
                categoryMap={categoryMap}
                fileTypeMap={fileTypeMap}
                query={query}
                isFavorite={isFavorite}
                isInCart={isInCart}
                onSelectProduct={onSelectProduct}
                onToggleFavorite={onToggleFavorite}
                onPreviewFile={onPreviewFile}
                onToggleCart={onToggleCart}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}
