import type { ProductFile, ProductItem } from '../types/database';
import type { CategoryMeta, FileTypeMeta } from '../utils/catalog';
import { FileButton } from './FileButton';
import { HighlightText } from './HighlightText';
import { Icons } from './Icons';

interface IndexedListViewProps {
  items: ProductItem[];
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

export function IndexedListView({
  items,
  categoryMap,
  fileTypeMap,
  query,
  isFavorite,
  isInCart,
  onSelectProduct,
  onToggleFavorite,
  onPreviewFile,
  onToggleCart,
}: IndexedListViewProps) {
  return (
    <div className="w-full bg-white dark:bg-slate-800/90 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700/80 overflow-hidden animate-fade-in">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-700 bg-slate-50/90 dark:bg-slate-900/80 text-slate-500 dark:text-slate-400 uppercase text-[11px] font-bold tracking-wider">
              <th className="py-3.5 px-4 text-center w-12">#</th>
              <th className="py-3.5 px-4">Nama Produk &amp; Detail</th>
              <th className="py-3.5 px-4 hidden md:table-cell w-44">Kategori</th>
              <th className="py-3.5 px-4">Dokumentasi &amp; Berkas</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60">
            {items.map((item, index) => {
              const catConfig = categoryMap[item.category] || { label: item.category, color: 'bg-slate-600' };
              return (
                <tr
                  key={item.id}
                  onClick={() => onSelectProduct(item)}
                  className="hover:bg-slate-50/80 dark:hover:bg-slate-700/30 transition-colors group cursor-pointer"
                >
                  <td className="py-4 px-4 text-center font-mono text-xs font-bold text-slate-400 dark:text-slate-500 align-top">
                    {String(index + 1).padStart(2, '0')}
                  </td>

                  <td className="py-4 px-4 align-top">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-900 dark:text-slate-100 group-hover:text-red-600 dark:group-hover:text-red-400 transition-colors text-base">
                        <HighlightText text={item.title} query={query} />
                      </span>
                      {item.highlight && (
                        <span className="text-amber-500" title="Produk Unggulan">
                          <Icons.Star className="w-4 h-4" />
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleFavorite(item.id);
                        }}
                        className={`p-1 rounded-md transition ${
                          isFavorite(item.id)
                            ? 'text-red-600 dark:text-red-400'
                            : 'text-slate-300 dark:text-slate-600 opacity-0 group-hover:opacity-100 hover:text-red-500'
                        }`}
                        title={isFavorite(item.id) ? 'Hapus dari Favorit' : 'Simpan ke Favorit'}
                        aria-label="Toggle favorit"
                      >
                        {isFavorite(item.id) ? (
                          <Icons.BookmarkSolid className="w-3.5 h-3.5" />
                        ) : (
                          <Icons.Bookmark className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                    {item.subcategory && (
                      <div className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-medium">
                        <Icons.Folder className="w-3 h-3 text-slate-400" />
                        <HighlightText text={item.subcategory} query={query} />
                      </div>
                    )}
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-2 leading-relaxed">
                      <HighlightText text={item.description} query={query} />
                    </p>
                    <div className="flex items-center flex-wrap gap-2 mt-2">
                      <span className={`md:hidden text-[10px] font-bold px-2 py-0.5 rounded-full text-white ${catConfig.color}`}>
                        {catConfig.label}
                      </span>
                      <span className="text-[11px] font-semibold text-red-600 dark:text-red-400 opacity-0 group-hover:opacity-100 transition-opacity inline-flex items-center gap-0.5">
                        Lihat detail lengkap <Icons.ChevronRight className="w-3 h-3" />
                      </span>
                    </div>
                  </td>

                  <td className="py-4 px-4 align-top hidden md:table-cell whitespace-nowrap">
                    <span className={`inline-block text-[10px] font-extrabold px-2.5 py-1 rounded-full text-white tracking-wide uppercase ${catConfig.color}`}>
                      {catConfig.label}
                    </span>
                  </td>

                  <td className="py-4 px-4 align-top" onClick={(e) => e.stopPropagation()}>
                    <div className="flex flex-wrap gap-1.5">
                      {item.files.map((file, fIdx) => (
                        <FileButton
                          key={file.id ?? `${item.id}-${fIdx}`}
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
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
