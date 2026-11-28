import type { ProductFile, ProductItem } from '../types/database';
import type { CategoryMeta, FileTypeMeta } from '../utils/catalog';
import { FileButton } from './FileButton';
import { HighlightText } from './HighlightText';
import { Icons } from './Icons';

interface ProductCardProps {
  item: ProductItem;
  categoryMap: Record<string, CategoryMeta>;
  fileTypeMap: Record<string, FileTypeMeta>;
  query: string;
  isFavorite: boolean;
  isInCart: (productId: number, file: ProductFile) => boolean;
  onSelectProduct: (product: ProductItem) => void;
  onToggleFavorite: (productId: number) => void;
  onPreviewFile: (product: ProductItem, file: ProductFile) => void;
  onToggleCart: (product: ProductItem, file: ProductFile) => void;
  onTagClick: (tag: string) => void;
}

export function ProductCard({
  item,
  categoryMap,
  fileTypeMap,
  query,
  isFavorite,
  isInCart,
  onSelectProduct,
  onToggleFavorite,
  onPreviewFile,
  onToggleCart,
  onTagClick,
}: ProductCardProps) {
  const catConfig = categoryMap[item.category] || { label: item.category, color: 'bg-slate-600' };

  return (
    <div
      className="rounded-2xl shadow-sm border overflow-hidden card-hover animate-fade-in flex flex-col h-full"
      style={{ background: 'var(--bg-card)', borderColor: 'var(--border-color)' }}
    >
      <div
        className="p-5 pb-3 flex-1 cursor-pointer group"
        onClick={() => onSelectProduct(item)}
      >
        <div className="flex items-start justify-between mb-3">
          <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full text-white uppercase tracking-wider ${catConfig.color}`}>
            {catConfig.label}
          </span>
          <div className="flex items-center gap-1.5">
            {item.highlight && (
              <span className="flex items-center gap-1 text-amber-500" title="Produk Unggulan">
                <Icons.Star className="w-4 h-4" />
              </span>
            )}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleFavorite(item.id);
              }}
              className={`p-1 rounded-lg transition ${
                isFavorite
                  ? 'text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40'
                  : 'text-slate-300 dark:text-slate-600 hover:text-red-500'
              }`}
              title={isFavorite ? 'Hapus dari Favorit' : 'Simpan ke Favorit'}
              aria-label="Toggle favorit"
            >
              {isFavorite ? <Icons.BookmarkSolid className="w-4 h-4" /> : <Icons.Bookmark className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <h3 className="text-lg font-bold mb-2 leading-tight group-hover:text-red-600 dark:group-hover:text-red-400 transition-colors" style={{ color: 'var(--text-primary)' }}>
          <HighlightText text={item.title} query={query} />
        </h3>

        {item.subcategory && (
          <p className="text-xs text-slate-400 mb-2 flex items-center gap-1">
            <Icons.Folder className="w-3 h-3" />
            <HighlightText text={item.subcategory} query={query} />
          </p>
        )}

        <p className="text-sm leading-relaxed mb-4 line-clamp-2" style={{ color: 'var(--text-secondary)' }}>
          <HighlightText text={item.description} query={query} />
        </p>

        <div className="flex flex-wrap gap-1.5 mb-2">
          {(item.tags || []).slice(0, 4).map((tag, idx) => (
            <button
              type="button"
              key={idx}
              onClick={(e) => {
                e.stopPropagation();
                onTagClick(tag);
              }}
              className="text-[10px] px-2 py-0.5 rounded-full hover:bg-red-50 dark:hover:bg-red-950/40 hover:text-red-600 dark:hover:text-red-400 transition-colors"
              style={{ background: 'var(--bg-secondary)', color: 'var(--text-muted)' }}
            >
              #<HighlightText text={tag} query={query} />
            </button>
          ))}
          {(item.tags || []).length > 4 && (
            <span className="text-[10px] text-slate-400">+{item.tags.length - 4}</span>
          )}
        </div>
      </div>

      <div className="p-4 border-t" style={{ background: 'var(--bg-secondary)', borderColor: 'var(--border-color)' }}>
        <div className="flex items-center justify-between mb-2">
          <p className="text-[10px] uppercase tracking-wider text-slate-400 font-medium">
            {item.files.length} file tersedia
          </p>
          <button
            type="button"
            onClick={() => onSelectProduct(item)}
            className="text-[11px] font-bold text-red-600 dark:text-red-400 hover:underline"
          >
            Detail →
          </button>
        </div>
        <div className="flex flex-wrap gap-2">
          {item.files.map((file, idx) => (
            <FileButton
              key={file.id ?? `${item.id}-${idx}`}
              product={item}
              file={file}
              fileTypeMap={fileTypeMap}
              query={query}
              isInCart={isInCart(item.id, file)}
              onPreview={onPreviewFile}
              onToggleCart={onToggleCart}
            />
          ))}
          {item.files.length === 0 && (
            <span className="text-xs text-slate-400 italic">Belum ada file</span>
          )}
        </div>
      </div>
    </div>
  );
}
