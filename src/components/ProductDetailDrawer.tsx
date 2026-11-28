import { useEffect, useMemo } from 'react';
import type { ProductFile, ProductItem } from '../types/database';
import type { CategoryMeta, FileTypeMeta } from '../utils/catalog';
import { Icons } from './Icons';

interface ProductDetailDrawerProps {
  product: ProductItem | null;
  categoryMap: Record<string, CategoryMeta>;
  fileTypeMap: Record<string, FileTypeMeta>;
  isFavorite: boolean;
  isInCart: (productId: number, file: ProductFile) => boolean;
  onClose: () => void;
  onToggleFavorite: (productId: number) => void;
  onPreviewFile: (product: ProductItem, file: ProductFile) => void;
  onDownloadFile: (product: ProductItem, file: ProductFile) => void;
  onToggleCart: (product: ProductItem, file: ProductFile) => void;
  onAddAllToCart: (product: ProductItem) => void;
  onTagClick: (tag: string) => void;
}

export function ProductDetailDrawer({
  product,
  categoryMap,
  fileTypeMap,
  isFavorite,
  isInCart,
  onClose,
  onToggleFavorite,
  onPreviewFile,
  onDownloadFile,
  onToggleCart,
  onAddAllToCart,
  onTagClick,
}: ProductDetailDrawerProps) {
  useEffect(() => {
    if (!product) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [product, onClose]);

  const filesByType = useMemo(() => {
    if (!product) return [];
    const groups = new Map<string, ProductFile[]>();
    for (const file of product.files) {
      const list = groups.get(file.type) || [];
      list.push(file);
      groups.set(file.type, list);
    }
    return Array.from(groups.entries());
  }, [product]);

  if (!product) return null;

  const catConfig = categoryMap[product.category] || { label: product.category, color: 'bg-slate-600' };
  const allSelected =
    product.files.length > 0 && product.files.every((f) => isInCart(product.id, f));

  return (
    <div
      className="fixed inset-0 z-[60] flex justify-end bg-slate-950/50 backdrop-blur-xs animate-fade-in"
      onClick={onClose}
    >
      <aside
        className="w-full max-w-xl bg-white dark:bg-slate-900 h-full shadow-2xl border-l border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header */}
        <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-4 bg-slate-50/80 dark:bg-slate-900">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap mb-2">
              <span className={`text-[10px] font-extrabold px-2.5 py-1 rounded-full text-white uppercase tracking-wider ${catConfig.color}`}>
                {catConfig.label}
              </span>
              {product.subcategory && (
                <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-0.5 rounded-full bg-slate-200/80 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                  <Icons.Folder className="w-3 h-3" />
                  {product.subcategory}
                </span>
              )}
              {product.highlight && (
                <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300">
                  <Icons.Star className="w-3 h-3" />
                  Produk Unggulan
                </span>
              )}
            </div>
            <h2 className="text-xl font-black text-slate-900 dark:text-slate-100 leading-snug">
              {product.title}
            </h2>
          </div>

          <div className="flex items-center gap-1.5 flex-shrink-0">
            <button
              type="button"
              onClick={() => onToggleFavorite(product.id)}
              className={`p-2 rounded-xl transition ${
                isFavorite
                  ? 'bg-red-100 dark:bg-red-900/40 text-red-600 dark:text-red-400'
                  : 'text-slate-400 hover:text-red-500 hover:bg-slate-200/70 dark:hover:bg-slate-800'
              }`}
              title={isFavorite ? 'Hapus dari Favorit' : 'Simpan ke Favorit'}
              aria-label="Toggle favorit"
            >
              {isFavorite ? <Icons.BookmarkSolid className="w-5 h-5" /> : <Icons.Bookmark className="w-5 h-5" />}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition"
              aria-label="Tutup detail produk"
            >
              <Icons.X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {/* Full Description */}
          <section>
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">
              Deskripsi &amp; Aplikasi
            </h3>
            <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300 whitespace-pre-line">
              {product.description || 'Belum ada deskripsi produk.'}
            </p>
          </section>

          {/* Clickable Tags */}
          {product.tags && product.tags.length > 0 && (
            <section>
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                Kata Kunci &amp; Aplikasi Terkait
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {product.tags.map((tag, idx) => (
                  <button
                    type="button"
                    key={idx}
                    onClick={() => {
                      onTagClick(tag);
                      onClose();
                    }}
                    className="text-xs font-medium px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-red-50 dark:hover:bg-red-950/40 hover:text-red-600 dark:hover:text-red-400 border border-slate-200 dark:border-slate-700 transition"
                  >
                    #{tag}
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* Documents Grouped by File Type */}
          <section>
            <div className="flex items-center justify-between gap-3 mb-3">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Dokumentasi Tersedia ({product.files.length} berkas)
              </h3>
              {product.files.length > 0 && (
                <button
                  type="button"
                  onClick={() => onAddAllToCart(product)}
                  disabled={allSelected}
                  className="text-xs font-bold px-3 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 transition flex items-center gap-1.5 disabled:opacity-60"
                >
                  {allSelected ? <Icons.Check className="w-3.5 h-3.5" /> : <Icons.Plus className="w-3.5 h-3.5" />}
                  <span>{allSelected ? 'Semua di Paket Kirim' : 'Tambah Semua ke Paket'}</span>
                </button>
              )}
            </div>

            {filesByType.length === 0 ? (
              <div className="p-6 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-center text-sm text-slate-400">
                Belum ada dokumen terlampir untuk produk ini.
              </div>
            ) : (
              <div className="space-y-4">
                {filesByType.map(([typeId, files]) => {
                  const meta = fileTypeMap[typeId] || { label: typeId, badge: 'badge-brosur', icon: '📄' };
                  return (
                    <div
                      key={typeId}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden"
                    >
                      <div className="px-3.5 py-2 bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                        <span className={`text-xs font-bold px-2 py-0.5 rounded-md ${meta.badge}`}>
                          {meta.icon} {meta.label}
                        </span>
                        <span className="text-[11px] text-slate-400 font-semibold">{files.length} file</span>
                      </div>

                      <div className="divide-y divide-slate-100 dark:divide-slate-800">
                        {files.map((file, idx) => {
                          const selected = isInCart(product.id, file);
                          return (
                            <div
                              key={file.id ?? idx}
                              className="p-3 bg-white dark:bg-slate-900 flex items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition"
                            >
                              <div className="min-w-0 flex-1">
                                <p className="text-sm font-semibold text-slate-800 dark:text-slate-100 truncate" title={file.name}>
                                  {file.name.replace(/\.pdf$/i, '')}
                                </p>
                                <p className="text-[11px] text-slate-400 mt-0.5 flex items-center gap-2">
                                  <span>{file.size || '-'}</span>
                                  <span>•</span>
                                  <span>{file.storageUrl ? 'Cloud Storage' : file.gdriveId ? 'Google Drive' : 'Server Internal'}</span>
                                </p>
                              </div>

                              <div className="flex items-center gap-1.5 flex-shrink-0">
                                <button
                                  type="button"
                                  onClick={() => onPreviewFile(product, file)}
                                  className="px-2.5 py-1.5 rounded-lg bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-900/60 text-xs font-bold transition flex items-center gap-1"
                                  title="Pratinjau dokumen di dalam aplikasi"
                                >
                                  <Icons.Eye className="w-3.5 h-3.5" />
                                  <span>Preview</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => onDownloadFile(product, file)}
                                  className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition"
                                  title="Buka / Unduh di tab baru"
                                >
                                  <Icons.Download className="w-4 h-4" />
                                </button>

                                <button
                                  type="button"
                                  onClick={() => onToggleCart(product, file)}
                                  className={`p-1.5 rounded-lg transition ${
                                    selected
                                      ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-emerald-50 hover:text-emerald-600 dark:hover:bg-emerald-950/50'
                                  }`}
                                  title={selected ? 'Hapus dari Paket Kirim' : 'Tambah ke Paket Kirim Klien'}
                                >
                                  {selected ? <Icons.Check className="w-4 h-4" /> : <Icons.Plus className="w-4 h-4" />}
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </aside>
    </div>
  );
}
