import { useEffect, useState } from 'react';
import type { ProductFile, ProductItem } from '../types/database';
import type { FileTypeMeta } from '../utils/catalog';
import { getFilePreviewInfo, getShareableFileUrl } from '../utils/fileDetect';
import { Icons } from './Icons';

interface PdfPreviewModalProps {
  target: { product: ProductItem; file: ProductFile } | null;
  fileTypeMap: Record<string, FileTypeMeta>;
  isInCart: boolean;
  onClose: () => void;
  onToggleCart: (product: ProductItem, file: ProductFile) => void;
  onNotify: (type: 'success' | 'error' | 'info', message: string) => void;
}

export function PdfPreviewModal({
  target,
  fileTypeMap,
  isInCart,
  onClose,
  onToggleCart,
  onNotify,
}: PdfPreviewModalProps) {
  const [iframeLoaded, setIframeLoaded] = useState(false);

  useEffect(() => {
    setIframeLoaded(false);
  }, [target]);

  useEffect(() => {
    if (!target) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [target, onClose]);

  if (!target) return null;

  const { product, file } = target;
  const info = getFilePreviewInfo(file);
  const typeMeta = fileTypeMap[file.type] || { label: file.type, badge: 'badge-brosur', icon: '📄' };
  const cleanName = file.name.replace(/\.pdf$/i, '');

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(getShareableFileUrl(file));
      onNotify('success', 'Tautan dokumen berhasil disalin ke clipboard.');
    } catch {
      onNotify('error', 'Gagal menyalin tautan. Coba buka di tab baru.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-2 sm:p-5 bg-slate-950/80 backdrop-blur-sm animate-fade-in"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-5xl h-[92vh] flex flex-col overflow-hidden border border-slate-200 dark:border-slate-700"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Toolbar */}
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className={`text-[11px] font-bold px-2 py-0.5 rounded-md ${typeMeta.badge}`}>
                {typeMeta.icon} {typeMeta.label}
              </span>
              <span className="text-[11px] font-semibold text-slate-400 truncate">
                {product.title}
              </span>
              {file.size && file.size !== '-' && (
                <span className="text-[11px] px-2 py-0.5 rounded-md bg-slate-200/70 dark:bg-slate-800 text-slate-500 dark:text-slate-400 font-mono">
                  {file.size}
                </span>
              )}
              <span className="hidden md:inline text-[10px] px-2 py-0.5 rounded-full bg-slate-200/60 dark:bg-slate-800 text-slate-500">
                {info.sourceLabel}
              </span>
            </div>
            <h3 className="font-bold text-sm sm:text-base text-slate-900 dark:text-slate-100 truncate mt-1" title={file.name}>
              {cleanName}
            </h3>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => onToggleCart(product, file)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
                isInCart
                  ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                  : 'bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-300 dark:hover:bg-slate-700'
              }`}
            >
              {isInCart ? <Icons.Check className="w-3.5 h-3.5" /> : <Icons.Plus className="w-3.5 h-3.5" />}
              <span>{isInCart ? 'Di Paket Kirim' : 'Paket Kirim'}</span>
            </button>

            <button
              type="button"
              onClick={handleCopyLink}
              className="px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-300 dark:hover:bg-slate-700 transition flex items-center gap-1.5"
              title="Salin tautan dokumen"
            >
              <Icons.Copy className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Salin Link</span>
            </button>

            <a
              href={info.openUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-1.5 rounded-xl text-xs font-bold bg-red-600 hover:bg-red-700 text-white transition flex items-center gap-1.5"
              title="Buka di tab baru / unduh"
            >
              <Icons.ExternalLink className="w-3.5 h-3.5" />
              <span>Buka / Unduh</span>
            </a>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/80 dark:hover:bg-slate-800 transition ml-1"
              aria-label="Tutup preview"
            >
              <Icons.X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Viewer Area */}
        <div className="flex-1 relative bg-slate-100 dark:bg-slate-950 overflow-hidden">
          {info.isEmbeddable && info.embedUrl ? (
            <>
              {!iframeLoaded && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 z-10 bg-slate-100/90 dark:bg-slate-950/90">
                  <div className="animate-spin rounded-full h-10 w-10 border-2 border-red-600 border-t-transparent" />
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Memuat pratinjau dokumen...
                  </p>
                </div>
              )}
              <iframe
                src={info.embedUrl}
                title={file.name}
                className="w-full h-full border-0"
                allow="autoplay"
                onLoad={() => setIframeLoaded(true)}
              />
            </>
          ) : (
            <div className="h-full flex flex-col items-center justify-center p-8 text-center">
              <div className="w-16 h-16 rounded-2xl bg-slate-200 dark:bg-slate-800 flex items-center justify-center text-3xl mb-4">
                {typeMeta.icon}
              </div>
              <h4 className="font-bold text-base mb-2">Pratinjau langsung tidak tersedia untuk berkas ini</h4>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mb-5">
                Format dokumen atau lokasi penyimpanan memerlukan pembukaan langsung di tab baru.
              </p>
              <a
                href={info.openUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-sm inline-flex items-center gap-2 shadow-lg"
              >
                <Icons.ExternalLink className="w-4 h-4" />
                <span>Buka Dokumen di Tab Baru</span>
              </a>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
