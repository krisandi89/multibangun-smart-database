import { useEffect, useRef, useState, type FormEvent } from 'react';
import { api } from '../services/api';
import type { ProductFile, ProductItem } from '../types/database';
import type { CategoryMeta, FileTypeMeta } from '../utils/catalog';
import { Icons } from './Icons';

interface AiAssistantDrawerProps {
  isOpen: boolean;
  isOnline: boolean;
  categoryMap: Record<string, CategoryMeta>;
  fileTypeMap: Record<string, FileTypeMeta>;
  isInCart: (productId: number, file: ProductFile) => boolean;
  onClose: () => void;
  onSelectProduct: (product: ProductItem) => void;
  onPreviewFile: (product: ProductItem, file: ProductFile) => void;
  onToggleCart: (product: ProductItem, file: ProductFile) => void;
}

interface ChatMessage {
  id: number;
  role: 'user' | 'assistant';
  text: string;
  poweredBy?: 'gemini' | 'engine';
  matchedDomains?: string[];
  recommendations?: ProductItem[];
}

const EXAMPLE_PROMPTS = [
  'Tanah lunak CBR < 2% untuk jalan tambang hauling road, pakai produk apa?',
  'Solusi dinding penahan tanah (MSE Wall) yang cepat dipasang?',
  'Pelapis kedap air untuk kolam limbah / TPA / tambak HDPE?',
  'Cara cegah retak refleksi pada overlay jalan aspal?',
  'Kontrol erosi lereng curam & saluran air dengan vegetasi?',
  'Monitoring penurunan / pergerakan tanah dengan teknologi satelit?',
];

function renderFormattedText(text: string) {
  return text.split('\n').map((line, lineIdx) => {
    const parts = line.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
    return (
      <p key={lineIdx} className={line.trim() ? 'leading-relaxed' : 'h-2'}>
        {parts.map((part, pIdx) => {
          if (part.startsWith('**') && part.endsWith('**')) {
            return (
              <strong key={pIdx} className="font-bold text-slate-900 dark:text-white">
                {part.slice(2, -2)}
              </strong>
            );
          }
          if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
            return (
              <em key={pIdx} className="italic text-slate-800 dark:text-slate-100">
                {part.slice(1, -1)}
              </em>
            );
          }
          return <span key={pIdx}>{part}</span>;
        })}
      </p>
    );
  });
}

export function AiAssistantDrawer({
  isOpen,
  isOnline,
  categoryMap,
  fileTypeMap,
  isInCart,
  onClose,
  onSelectProduct,
  onPreviewFile,
  onToggleCart,
}: AiAssistantDrawerProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 1,
      role: 'assistant',
      text:
        'Halo! Saya **Asisten Teknis Geosintetik Multibangun**.\n' +
        'Ceritakan kondisi proyek atau kebutuhan lapangan Anda (misal: *tanah lunak CBR < 2%*, *dinding penahan tanah*, *kolam limbah*, atau *retak aspal*), dan saya akan merekomendasikan produk beserta brosur & spesifikasinya dari database.',
    },
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  if (!isOpen) return null;

  const submitPrompt = async (promptText: string) => {
    const clean = promptText.trim();
    if (!clean || isLoading) return;

    const userMsg: ChatMessage = {
      id: Date.now(),
      role: 'user',
      text: clean,
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setIsLoading(true);

    try {
      const response = await api.askAssistant(clean);
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now() + 1,
          role: 'assistant',
          text: response.answer,
          poweredBy: response.poweredBy,
          matchedDomains: response.matchedDomains,
          recommendations: response.recommendations,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now() + 1,
          role: 'assistant',
          text: `⚠️ ${err instanceof Error ? err.message : 'Gagal menghubungi asisten teknis. Pastikan koneksi internet aktif.'}`,
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    submitPrompt(input);
  };

  return (
    <div
      className="fixed inset-0 z-[65] flex justify-end bg-slate-950/55 backdrop-blur-xs animate-fade-in"
      onClick={onClose}
    >
      <aside
        className="w-full max-w-xl bg-white dark:bg-slate-900 h-full shadow-2xl border-l border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-4 px-5 border-b border-slate-200 dark:border-slate-800 bg-gradient-to-r from-indigo-600 via-violet-600 to-red-600 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center">
              <Icons.Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-extrabold text-base leading-tight">Asisten Teknis Geosintetik</h2>
              <p className="text-[11px] text-white/80">
                Smart Recommender berbasis katalog PT. Multibangun Rekatama Patria
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="text-white/80 hover:text-white p-1" aria-label="Tutup">
            <Icons.X className="w-5 h-5" />
          </button>
        </div>

        {/* Chat History */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {messages.map((msg) => (
            <div key={msg.id} className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
              <div
                className={`max-w-[92%] rounded-2xl px-4 py-3 text-xs sm:text-sm space-y-1.5 ${
                  msg.role === 'user'
                    ? 'bg-red-600 text-white rounded-br-sm shadow-sm'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 rounded-bl-sm border border-slate-200/80 dark:border-slate-700'
                }`}
              >
                {msg.role === 'user' ? <p>{msg.text}</p> : renderFormattedText(msg.text)}

                {msg.matchedDomains && msg.matchedDomains.length > 0 && (
                  <div className="flex flex-wrap gap-1 pt-1.5">
                    {msg.matchedDomains.map((d) => (
                      <span
                        key={d}
                        className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-100 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300"
                      >
                        🎯 {d}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Recommended Product Cards */}
              {msg.recommendations && msg.recommendations.length > 0 && (
                <div className="w-full mt-2.5 space-y-2">
                  {msg.recommendations.map((product) => {
                    const cat = categoryMap[product.category] || {
                      label: product.category,
                      color: 'bg-slate-600',
                    };
                    return (
                      <div
                        key={product.id}
                        className="p-3.5 rounded-xl bg-white dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 shadow-sm space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <span className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded-full text-white uppercase ${cat.color}`}>
                              {cat.label}
                            </span>
                            <h4 className="font-bold text-sm text-slate-900 dark:text-slate-100 mt-1">
                              {product.title}
                            </h4>
                          </div>
                          <button
                            type="button"
                            onClick={() => onSelectProduct(product)}
                            className="text-[11px] font-bold text-red-600 dark:text-red-400 hover:underline whitespace-nowrap"
                          >
                            Detail →
                          </button>
                        </div>

                        <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                          {product.description}
                        </p>

                        {product.files.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            {product.files.slice(0, 4).map((file, idx) => {
                              const ft = fileTypeMap[file.type] || {
                                label: file.type,
                                badge: 'badge-brosur',
                                icon: '📄',
                              };
                              const selected = isInCart(product.id, file);
                              return (
                                <div
                                  key={file.id ?? idx}
                                  className={`inline-flex items-stretch rounded-lg overflow-hidden text-[11px] ${
                                    selected ? 'ring-2 ring-emerald-500' : ''
                                  }`}
                                >
                                  <button
                                    type="button"
                                    onClick={() => onPreviewFile(product, file)}
                                    className={`px-2 py-1 font-semibold flex items-center gap-1 ${ft.badge}`}
                                    title={`Preview ${file.name}`}
                                  >
                                    <span>{ft.icon}</span>
                                    <span className="truncate max-w-[140px]">
                                      {file.name.replace(/\.pdf$/i, '')}
                                    </span>
                                    <Icons.Eye className="w-3 h-3 opacity-70" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => onToggleCart(product, file)}
                                    className={`px-1.5 py-1 border-l border-black/10 ${
                                      selected
                                        ? 'bg-emerald-600 text-white'
                                        : `${ft.badge} hover:bg-emerald-600 hover:text-white`
                                    }`}
                                    title={selected ? 'Di Paket Kirim' : 'Tambah ke Paket Kirim'}
                                  >
                                    {selected ? <Icons.Check className="w-3 h-3" /> : <Icons.Plus className="w-3 h-3" />}
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ))}

          {isLoading && (
            <div className="flex items-center gap-2 text-xs text-slate-400 px-2">
              <div className="animate-spin rounded-full h-4 w-4 border-2 border-indigo-500 border-t-transparent" />
              <span>Menganalisis kebutuhan proyek &amp; mencocokkan katalog...</span>
            </div>
          )}

          {/* Quick Example Prompts on First Visit */}
          {messages.length <= 1 && (
            <div className="pt-2 space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Contoh Studi Kasus Lapangan:
              </p>
              <div className="grid grid-cols-1 gap-1.5">
                {EXAMPLE_PROMPTS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    disabled={!isOnline || isLoading}
                    onClick={() => submitPrompt(q)}
                    className="text-left text-xs p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 border border-slate-200 dark:border-slate-700 hover:border-indigo-300 dark:hover:border-indigo-700 text-slate-700 dark:text-slate-300 transition disabled:opacity-50"
                  >
                    💬 {q}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div ref={bottomRef} />
        </div>

        {/* Input Form */}
        <form
          onSubmit={handleSubmit}
          className="p-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 flex gap-2"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={!isOnline || isLoading}
            placeholder={
              isOnline
                ? 'Tulis kondisi proyek (misal: tanah lunak CBR 2% jalan tambang)...'
                : 'Mode offline — sambungkan internet untuk Asisten Teknis'
            }
            className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={!isOnline || isLoading || !input.trim()}
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-red-600 hover:from-indigo-700 hover:to-red-700 text-white font-bold text-sm transition disabled:opacity-50 flex items-center gap-1.5"
          >
            <Icons.Send className="w-4 h-4" />
            <span className="hidden sm:inline">Tanya</span>
          </button>
        </form>
      </aside>
    </div>
  );
}
