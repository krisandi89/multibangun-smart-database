import type { AuthUser } from '../types/database';
import { Icons } from './Icons';

interface HeaderProps {
  user: AuthUser;
  isAdmin: boolean;
  darkMode: boolean;
  isRefreshing: boolean;
  shareCartCount: number;
  canInstallPwa: boolean;
  onResetFilters: () => void;
  onOpenAssistant: () => void;
  onOpenShareCart: () => void;
  onInstallPwa: () => void;
  onOpenQuickAdd: () => void;
  onOpenAdmin: () => void;
  onRefresh: () => void;
  onToggleDarkMode: () => void;
  onLogout: () => void;
}

export function Header({
  user,
  isAdmin,
  darkMode,
  isRefreshing,
  shareCartCount,
  canInstallPwa,
  onResetFilters,
  onOpenAssistant,
  onOpenShareCart,
  onInstallPwa,
  onOpenQuickAdd,
  onOpenAdmin,
  onRefresh,
  onToggleDarkMode,
  onLogout,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-40 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 px-4 md:px-8 py-3 transition-colors">
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
        {/* Brand */}
        <button
          type="button"
          onClick={onResetFilters}
          className="flex items-center gap-2.5 text-left"
        >
          <img
            src="/logo-multibangun.png"
            alt="Logo PT. Multibangun Rekatama Patria"
            className="w-8 h-8 rounded-xl shadow-md object-cover border border-red-900/20"
          />
          <span className="font-extrabold text-base tracking-tight hidden sm:inline-block" style={{ color: 'var(--text-primary)' }}>
            Multibangun <span className="gradient-text">Smart DB</span>
          </span>
        </button>

        {/* Actions */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          {/* AI Technical Assistant */}
          <button
            type="button"
            onClick={onOpenAssistant}
            className="px-3 py-2 rounded-xl text-xs sm:text-sm font-bold bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white shadow-md shadow-indigo-500/20 hover:scale-105 transition-all flex items-center gap-1.5"
            title="Asisten Teknis Geosintetik (Smart Recommender)"
          >
            <Icons.Sparkles className="w-4 h-4" />
            <span className="hidden md:inline">Asisten AI</span>
          </button>

          {/* Paket Kirim Klien (Share Cart) */}
          <button
            type="button"
            onClick={onOpenShareCart}
            className={`relative px-3 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center gap-1.5 border ${
              shareCartCount > 0
                ? 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-500 shadow-md shadow-emerald-500/20'
                : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400'
            }`}
            title="Paket Kirim Klien (WhatsApp Builder)"
          >
            <Icons.Briefcase className="w-4 h-4" />
            <span className="hidden lg:inline">Paket Kirim</span>
            {shareCartCount > 0 && (
              <span className="px-1.5 py-0.2 rounded-full text-[10px] font-black bg-white text-emerald-700 min-w-[18px] text-center">
                {shareCartCount}
              </span>
            )}
          </button>

          {/* PWA Install Button (only when browser supports install) */}
          {canInstallPwa && (
            <button
              type="button"
              onClick={onInstallPwa}
              className="hidden sm:flex px-2.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-red-400 hover:text-red-600 text-xs font-bold items-center gap-1.5 transition"
              title="Install aplikasi ke layar utama untuk akses cepat & offline"
            >
              <Icons.Smartphone className="w-4 h-4" />
              <span className="hidden xl:inline">Install App</span>
            </button>
          )}

          {/* RBAC: Only Admin sees Quick Add & Admin Mode */}
          {isAdmin && (
            <>
              <button
                type="button"
                onClick={onOpenQuickAdd}
                className="bg-gradient-to-r from-red-600 to-red-700 hover:from-red-700 hover:to-red-800 text-white font-extrabold text-xs sm:text-sm px-3 sm:px-3.5 py-2 rounded-xl shadow-md hover:shadow-lg hover:scale-105 transition-all flex items-center gap-1.5"
                title="Tambah Materi Baru"
              >
                <Icons.Plus className="w-4 h-4 stroke-[3]" />
                <span className="hidden xl:inline">Tambah Materi</span>
              </button>

              <button
                type="button"
                onClick={onOpenAdmin}
                className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 hover:scale-105 transition-all"
                title="Admin Panel, Analitik & Audit Log"
                aria-label="Kelola Database"
              >
                <Icons.Settings className="w-5 h-5" />
              </button>
            </>
          )}

          {/* Refresh Catalog */}
          <button
            type="button"
            onClick={onRefresh}
            disabled={isRefreshing}
            className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-red-600 dark:hover:text-red-400 transition-all disabled:opacity-50"
            title="Muat ulang data terbaru dari server"
            aria-label="Muat ulang data"
          >
            <Icons.Refresh className={`w-5 h-5 ${isRefreshing ? 'animate-spin' : ''}`} />
          </button>

          {/* Dark Mode */}
          <button
            type="button"
            onClick={onToggleDarkMode}
            className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:scale-105 transition-all"
            aria-label="Toggle dark mode"
          >
            {darkMode ? <Icons.Sun className="w-5 h-5" /> : <Icons.Moon className="w-5 h-5" />}
          </button>

          {/* User Profile & Role Badge */}
          <div className="flex items-center gap-1.5 pl-2 border-l border-slate-200 dark:border-slate-800 ml-0.5">
            <div className="hidden xl:flex items-center gap-1.5 text-xs font-bold px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
              <span>{isAdmin ? '🛡️' : '👤'}</span>
              <span className="max-w-[90px] truncate">{user.name || user.username}</span>
              <span
                className={`text-[10px] px-1.5 py-0.5 rounded-md font-extrabold uppercase ${
                  isAdmin
                    ? 'bg-red-100 dark:bg-red-900/40 text-red-700 dark:text-red-300'
                    : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                {user.role}
              </span>
            </div>

            <button
              type="button"
              onClick={onLogout}
              className="text-xs font-bold px-2.5 py-1.5 rounded-xl bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-900/60 transition"
              title="Keluar dari akun"
            >
              Keluar
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
