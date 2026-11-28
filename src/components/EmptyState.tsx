import { Icons } from './Icons';

interface EmptyStateProps {
  query: string;
  hasFilters: boolean;
  onResetFilters: () => void;
}

export function EmptyState({ query, hasFilters, onResetFilters }: EmptyStateProps) {
  const whatsappNumber = (import.meta.env.VITE_SALES_WHATSAPP || '').replace(/\D/g, '');
  const contactLabel = import.meta.env.VITE_SALES_CONTACT_LABEL || 'Hubungi Sales Engineer';
  const waText = encodeURIComponent(
    query
      ? `Halo tim Multibangun, saya sedang mencari dokumentasi geosintetik terkait "${query}" namun belum tersedia di Smart Database.`
      : 'Halo tim Multibangun, saya membutuhkan bantuan terkait dokumentasi produk geosintetik.'
  );

  return (
    <div className="text-center py-16 animate-fade-in">
      <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-gradient-to-br from-slate-100 to-slate-200 dark:from-slate-800 dark:to-slate-700 mb-6">
        <Icons.Search className="w-10 h-10 text-slate-400" />
      </div>
      <h3 className="text-xl font-bold text-slate-700 dark:text-slate-200 mb-3">
        Tidak ditemukan materi {query ? `untuk "${query}"` : 'dengan filter ini'}
      </h3>
      <p className="text-slate-500 dark:text-slate-400 max-w-md mx-auto mb-8 text-sm">
        Data belum tersedia di database atau cobalah ubah kata kunci dan filter pencarian Anda.
      </p>

      <div className="flex flex-wrap items-center justify-center gap-3">
        {hasFilters && (
          <button
            type="button"
            onClick={onResetFilters}
            className="inline-flex items-center gap-2 px-5 py-3 bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200 rounded-full font-bold hover:bg-slate-300 dark:hover:bg-slate-700 transition text-sm"
          >
            Reset Filter
          </button>
        )}

        {whatsappNumber && (
          <a
            href={`https://wa.me/${whatsappNumber}?text=${waText}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2.5 px-6 py-3 bg-gradient-to-r from-green-500 to-green-600 text-white rounded-full font-bold hover:from-green-600 hover:to-green-700 transition-all shadow-lg hover:scale-105 text-sm"
          >
            <Icons.Phone className="w-4 h-4" />
            {contactLabel}
          </a>
        )}
      </div>
    </div>
  );
}
