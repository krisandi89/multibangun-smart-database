import { useEffect, useMemo, useState } from 'react';
import type { ShareCartItem } from '../hooks/useShareCart';
import type { FileTypeMeta } from '../utils/catalog';
import { Icons } from './Icons';

interface ShareCartDrawerProps {
  isOpen: boolean;
  items: ShareCartItem[];
  senderName: string;
  fileTypeMap: Record<string, FileTypeMeta>;
  buildMessage: (options: { clientName?: string; note?: string; senderName?: string }) => string;
  onRemoveItem: (key: string) => void;
  onClearCart: () => void;
  onClose: () => void;
  onNotify: (type: 'success' | 'error' | 'info', message: string) => void;
  onTrackWhatsAppShare?: (fileCount: number) => void;
}

export function ShareCartDrawer({
  isOpen,
  items,
  senderName,
  fileTypeMap,
  buildMessage,
  onRemoveItem,
  onClearCart,
  onClose,
  onNotify,
  onTrackWhatsAppShare,
}: ShareCartDrawerProps) {
  const [clientName, setClientName] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [note, setNote] = useState('');
  const [showMessagePreview, setShowMessagePreview] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  const formattedMessage = useMemo(
    () => buildMessage({ clientName, note, senderName }),
    [buildMessage, clientName, note, senderName]
  );

  if (!isOpen) return null;

  const normalizedPhone = (() => {
    const digits = clientPhone.replace(/\D/g, '');
    if (!digits) return '';
    if (digits.startsWith('0')) return `62${digits.slice(1)}`;
    return digits;
  })();

  const handleSendWhatsApp = () => {
    if (items.length === 0) return;
    onTrackWhatsAppShare?.(items.length);
    const encoded = encodeURIComponent(formattedMessage);
    const waUrl = normalizedPhone
      ? `https://wa.me/${normalizedPhone}?text=${encoded}`
      : `https://wa.me/?text=${encoded}`;
    window.open(waUrl, '_blank', 'noopener,noreferrer');
  };

  const handleCopyMessage = async () => {
    if (items.length === 0) return;
    try {
      await navigator.clipboard.writeText(formattedMessage);
      onNotify('success', 'Pesan paket dokumen berhasil disalin! Siap ditempel ke WhatsApp/Email.');
    } catch {
      onNotify('error', 'Gagal menyalin pesan ke clipboard.');
    }
  };

  const handleNativeShare = async () => {
    if (items.length === 0 || !navigator.share) return;
    try {
      await navigator.share({
        title: 'Paket Dokumentasi PT. Multibangun Rekatama Patria',
        text: formattedMessage,
      });
    } catch {
      // User cancelled native share sheet
    }
  };

  return (
    <div
      className="fixed inset-0 z-[65] flex justify-end bg-slate-950/50 backdrop-blur-xs animate-fade-in"
      onClick={onClose}
    >
      <aside
        className="w-full max-w-lg bg-white dark:bg-slate-900 h-full shadow-2xl border-l border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-4 px-5 border-b border-slate-200 dark:border-slate-800 bg-gradient-to-r from-emerald-600 to-teal-600 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Icons.Briefcase className="w-5 h-5" />
            <div>
              <h2 className="font-extrabold text-base leading-tight">Paket Kirim Klien</h2>
              <p className="text-[11px] text-emerald-100">
                {items.length} dokumen dipilih untuk dikirim via WhatsApp / Email
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="text-white/80 hover:text-white p-1" aria-label="Tutup">
            <Icons.X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {items.length === 0 ? (
            <div className="text-center py-16">
              <div className="w-16 h-16 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto mb-4">
                <Icons.Briefcase className="w-8 h-8" />
              </div>
              <h3 className="font-bold text-base mb-1">Paket Kirim Masih Kosong</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs mx-auto leading-relaxed">
                Klik ikon <strong>+</strong> di samping berkas brosur, spesifikasi, atau sertifikasi untuk mengumpulkannya dalam satu pesan rapi bagi klien.
              </p>
            </div>
          ) : (
            <>
              {/* Client Details */}
              <div className="space-y-3 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Personalisasi Pesan (Opsional)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    placeholder="Nama Klien / Proyek"
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                    className="w-full p-2.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-xs font-medium focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                  <input
                    type="tel"
                    placeholder="No. WA Klien (0812...)"
                    value={clientPhone}
                    onChange={(e) => setClientPhone(e.target.value)}
                    className="w-full p-2.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-xs font-medium focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>
                <textarea
                  rows={2}
                  placeholder="Catatan tambahan (misal: Rekomendasi untuk tanah lunak CBR 2%)..."
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  className="w-full p-2.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-xs font-medium focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>

              {/* Selected Documents List */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Daftar Dokumen ({items.length})
                  </span>
                  <button
                    type="button"
                    onClick={onClearCart}
                    className="text-xs font-bold text-red-500 hover:underline"
                  >
                    Kosongkan Semua
                  </button>
                </div>

                <div className="space-y-2">
                  {items.map((entry) => {
                    const meta = fileTypeMap[entry.file.type] || {
                      label: entry.file.type,
                      badge: 'badge-brosur',
                      icon: '📄',
                    };
                    return (
                      <div
                        key={entry.key}
                        className="p-3 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 mb-0.5">
                            <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${meta.badge}`}>
                              {meta.icon} {meta.label}
                            </span>
                            <span className="text-[11px] text-slate-400 truncate">{entry.productTitle}</span>
                          </div>
                          <p className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                            {entry.file.name.replace(/\.pdf$/i, '')}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => onRemoveItem(entry.key)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 transition flex-shrink-0"
                          title="Hapus dari paket"
                        >
                          <Icons.Trash className="w-4 h-4" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Toggle Message Preview */}
              <div>
                <button
                  type="button"
                  onClick={() => setShowMessagePreview((prev) => !prev)}
                  className="text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-1"
                >
                  <Icons.Eye className="w-3.5 h-3.5" />
                  <span>{showMessagePreview ? 'Sembunyikan Pratinjau Pesan' : 'Lihat Pratinjau Pesan WhatsApp'}</span>
                </button>

                {showMessagePreview && (
                  <pre className="mt-2 p-3.5 rounded-xl bg-emerald-50/70 dark:bg-slate-800 border border-emerald-200 dark:border-slate-700 text-[11px] leading-relaxed whitespace-pre-wrap font-sans text-slate-700 dark:text-slate-200 max-h-56 overflow-y-auto">
                    {formattedMessage}
                  </pre>
                )}
              </div>
            </>
          )}
        </div>

        {/* Footer Actions */}
        {items.length > 0 && (
          <div className="p-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 space-y-2">
            <button
              type="button"
              onClick={handleSendWhatsApp}
              className="w-full py-3 bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 text-white rounded-xl font-extrabold text-sm shadow-lg shadow-emerald-500/20 transition flex items-center justify-center gap-2"
            >
              <Icons.Phone className="w-4 h-4" />
              <span>Kirim Paket via WhatsApp</span>
            </button>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleCopyMessage}
                className="flex-1 py-2.5 px-3 rounded-xl bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs hover:bg-slate-100 dark:hover:bg-slate-700 transition flex items-center justify-center gap-1.5"
              >
                <Icons.Copy className="w-3.5 h-3.5" />
                <span>Salin Pesan</span>
              </button>

              {typeof navigator !== 'undefined' && typeof navigator.share === 'function' && (
                <button
                  type="button"
                  onClick={handleNativeShare}
                  className="flex-1 py-2.5 px-3 rounded-xl bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs hover:bg-slate-100 dark:hover:bg-slate-700 transition flex items-center justify-center gap-1.5"
                >
                  <Icons.Share className="w-3.5 h-3.5" />
                  <span>Bagikan</span>
                </button>
              )}
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
