import { useCallback, useEffect, useState } from 'react';
import { api } from '../services/api';
import type { AnalyticsDashboardSummary, RankedMetric } from '../types/database';
import { Icons } from './Icons';

interface AnalyticsDashboardProps {
  onQuickAddTopic?: (topic: string) => void;
}

const ACTION_LABELS: Record<string, { label: string; badge: string }> = {
  CREATE_PRODUCT: { label: 'Tambah Produk', badge: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300' },
  UPDATE_PRODUCT: { label: 'Edit Produk', badge: 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300' },
  DELETE_PRODUCT: { label: 'Hapus Produk', badge: 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300' },
  ADD_FILE: { label: 'Tambah File', badge: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300' },
  DELETE_FILE: { label: 'Hapus File', badge: 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300' },
  ADD_CATEGORY: { label: 'Tambah Kategori', badge: 'bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300' },
  DELETE_CATEGORY: { label: 'Hapus Kategori', badge: 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300' },
  ADD_FILE_TYPE: { label: 'Tambah Tipe File', badge: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300' },
  DELETE_FILE_TYPE: { label: 'Hapus Tipe File', badge: 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300' },
};

function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Baru saja';
  if (mins < 60) return `${mins} mnt lalu`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} jam lalu`;
  return new Date(iso).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
}

function MetricBarList({
  items,
  emptyText,
  barColor,
  actionLabel,
  onAction,
}: {
  items: RankedMetric[];
  emptyText: string;
  barColor: string;
  actionLabel?: string;
  onAction?: (label: string) => void;
}) {
  if (items.length === 0) {
    return <p className="text-xs text-slate-400 italic py-4 text-center">{emptyText}</p>;
  }

  const maxCount = Math.max(...items.map((i) => i.count), 1);

  return (
    <div className="space-y-2.5">
      {items.map((item, idx) => {
        const pct = Math.max(8, Math.round((item.count / maxCount) * 100));
        return (
          <div key={`${item.label}-${idx}`} className="space-y-1">
            <div className="flex items-center justify-between gap-2 text-xs">
              <div className="min-w-0 flex-1">
                <span className="font-semibold text-slate-700 dark:text-slate-200 truncate block" title={item.label}>
                  {item.label}
                </span>
                {item.sublabel && (
                  <span className="text-[10px] text-slate-400 truncate block">{item.sublabel}</span>
                )}
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                <span className="font-mono font-bold text-slate-600 dark:text-slate-300">{item.count}x</span>
                {actionLabel && onAction && (
                  <button
                    type="button"
                    onClick={() => onAction(item.label)}
                    className="text-[10px] font-bold px-2 py-0.5 rounded bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400 hover:bg-red-100"
                  >
                    {actionLabel}
                  </button>
                )}
              </div>
            </div>
            <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-700/70 overflow-hidden">
              <div className={`h-full rounded-full ${barColor}`} style={{ width: `${pct}%` }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function AnalyticsDashboard({ onQuickAddTopic }: AnalyticsDashboardProps) {
  const [data, setData] = useState<AnalyticsDashboardSummary | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const summary = await api.fetchAnalytics();
      setData(summary);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat analitik.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (isLoading) {
    return (
      <div className="py-12 text-center space-y-3">
        <div className="animate-spin rounded-full h-8 w-8 border-2 border-blue-600 border-t-transparent mx-auto" />
        <p className="text-xs text-slate-400">Memuat data analitik &amp; audit log...</p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 text-center space-y-2">
        <p className="text-xs font-semibold text-red-600 dark:text-red-400">❌ {error || 'Data tidak tersedia'}</p>
        <button
          type="button"
          onClick={load}
          className="px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-bold"
        >
          Muat Ulang
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Backend Persistence Status */}
      <div className="flex items-center justify-between gap-2 text-xs">
        <span
          className={`px-2.5 py-1 rounded-full font-bold text-[10px] uppercase ${
            data.storageBackend === 'supabase'
              ? 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300'
              : 'bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300'
          }`}
        >
          {data.storageBackend === 'supabase'
            ? '⚡ Permanen (Supabase PostgreSQL)'
            : '⏱️ Mode Sesi Server (Aktifkan Supabase untuk riwayat permanen)'}
        </span>

        <button
          type="button"
          onClick={load}
          className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1"
        >
          <Icons.Refresh className="w-3.5 h-3.5" />
          <span>Segarkan</span>
        </button>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-3 rounded-xl bg-blue-50/80 dark:bg-blue-950/30 border border-blue-200/70 dark:border-blue-900/50">
          <p className="text-[10px] font-bold uppercase text-blue-600 dark:text-blue-400">Preview &amp; Unduh</p>
          <p className="text-2xl font-black text-slate-900 dark:text-white mt-1">{data.totals.fileViews}</p>
        </div>
        <div className="p-3 rounded-xl bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-900/50">
          <p className="text-[10px] font-bold uppercase text-emerald-600 dark:text-emerald-400">Paket WA Terkirim</p>
          <p className="text-2xl font-black text-slate-900 dark:text-white mt-1">{data.totals.whatsappShares}</p>
        </div>
        <div className="p-3 rounded-xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-900/50">
          <p className="text-[10px] font-bold uppercase text-amber-600 dark:text-amber-400">Pencarian Kosong</p>
          <p className="text-2xl font-black text-slate-900 dark:text-white mt-1">{data.totals.zeroResultSearches}</p>
        </div>
        <div className="p-3 rounded-xl bg-purple-50/80 dark:bg-purple-950/30 border border-purple-200/70 dark:border-purple-900/50">
          <p className="text-[10px] font-bold uppercase text-purple-600 dark:text-purple-400">Aktivitas Admin</p>
          <p className="text-2xl font-black text-slate-900 dark:text-white mt-1">{data.totals.auditActions}</p>
        </div>
      </div>

      {/* Top Documents & Content Gaps */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700">
          <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-3">
            📄 Dokumen Paling Sering Dibuka
          </h4>
          <MetricBarList
            items={data.topFiles}
            emptyText="Belum ada aktivitas pratinjau/unduh berkas."
            barColor="bg-blue-500"
          />
        </div>

        <div className="p-4 rounded-xl bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700">
          <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-3">
            🔎 Content Gap (Pencarian 0 Hasil)
          </h4>
          <MetricBarList
            items={data.contentGaps}
            emptyText="Semua pencarian pengguna sejauh ini menemukan hasil."
            barColor="bg-amber-500"
            actionLabel={onQuickAddTopic ? '+ Tambah' : undefined}
            onAction={onQuickAddTopic}
          />
        </div>
      </div>

      {/* Audit Log */}
      <div className="p-4 rounded-xl bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700">
        <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-3">
          🛡️ Riwayat Audit Log Admin
        </h4>
        {data.recentAudits.length === 0 ? (
          <p className="text-xs text-slate-400 italic py-4 text-center">
            Belum ada perubahan database yang tercatat.
          </p>
        ) : (
          <div className="space-y-2 max-h-56 overflow-y-auto">
            {data.recentAudits.map((log) => {
              const badgeMeta = ACTION_LABELS[log.action] || {
                label: log.action,
                badge: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
              };
              return (
                <div
                  key={log.id}
                  className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/80 border border-slate-200/70 dark:border-slate-700/70 flex items-start justify-between gap-3 text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${badgeMeta.badge}`}>
                        {badgeMeta.label}
                      </span>
                      <span className="font-bold text-slate-800 dark:text-slate-100 truncate">
                        {log.targetName}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Oleh <strong>{log.actorName}</strong> ({log.actorUsername})
                      {log.details ? ` • ${log.details}` : ''}
                    </p>
                  </div>
                  <span className="text-[10px] text-slate-400 whitespace-nowrap flex-shrink-0">
                    {formatRelativeTime(log.createdAt)}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
