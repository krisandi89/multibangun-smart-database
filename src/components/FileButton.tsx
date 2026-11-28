import type { ProductFile, ProductItem } from '../types/database';
import type { FileTypeMeta } from '../utils/catalog';
import { HighlightText } from './HighlightText';
import { Icons } from './Icons';

interface FileButtonProps {
  product: ProductItem;
  file: ProductFile;
  fileTypeMap: Record<string, FileTypeMeta>;
  query?: string;
  isInCart: boolean;
  onPreview: (product: ProductItem, file: ProductFile) => void;
  onToggleCart: (product: ProductItem, file: ProductFile) => void;
}

export function FileButton({
  product,
  file,
  fileTypeMap,
  query = '',
  isInCart,
  onPreview,
  onToggleCart,
}: FileButtonProps) {
  const config = fileTypeMap[file.type] || { label: file.type, badge: 'badge-brosur', icon: '📄' };
  const displayName = file.name.replace(/\.pdf$/i, '');

  return (
    <div
      className={`inline-flex items-stretch rounded-lg overflow-hidden transition-all duration-200 max-w-full hover:shadow-md ${
        isInCart ? 'ring-2 ring-emerald-500/80' : ''
      }`}
    >
      {/* Main Preview Trigger */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onPreview(product, file);
        }}
        className={`group flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium transition-opacity hover:opacity-90 ${config.badge} min-w-0`}
        title={`Pratinjau ${config.label}: ${file.name}${file.size ? ` (${file.size})` : ''}`}
      >
        <span className="flex-shrink-0">{config.icon}</span>
        <span className="truncate max-w-[165px] md:max-w-[220px]">
          <HighlightText text={displayName} query={query} />
        </span>
        {file.size && file.size !== '-' && (
          <span className="hidden sm:inline text-[10px] opacity-70 flex-shrink-0">({file.size})</span>
        )}
        <Icons.Eye className="w-3 h-3 flex-shrink-0 opacity-60 group-hover:opacity-100 transition-opacity" />
      </button>

      {/* Quick Toggle for Paket Kirim Klien */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onToggleCart(product, file);
        }}
        className={`px-2 py-1.5 flex items-center justify-center border-l border-black/10 dark:border-white/10 transition-colors ${
          isInCart
            ? 'bg-emerald-600 text-white hover:bg-emerald-700'
            : `${config.badge} opacity-85 hover:opacity-100 hover:bg-emerald-600 hover:text-white`
        }`}
        title={isInCart ? 'Hapus dari Paket Kirim Klien' : 'Tambah ke Paket Kirim Klien'}
        aria-label={isInCart ? 'Hapus dari Paket Kirim' : 'Tambah ke Paket Kirim'}
      >
        {isInCart ? <Icons.Check className="w-3 h-3" /> : <Icons.Plus className="w-3 h-3" />}
      </button>
    </div>
  );
}
