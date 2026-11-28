import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AdminModal } from './components/AdminModal';
import { AiAssistantDrawer } from './components/AiAssistantDrawer';
import { CategoryGroupView } from './components/CategoryGroupView';
import { EmptyState } from './components/EmptyState';
import { Header } from './components/Header';
import { Icons } from './components/Icons';
import { IndexedListView } from './components/IndexedListView';
import { LoadingSkeleton } from './components/LoadingSkeleton';
import { LoginScreen } from './components/LoginScreen';
import { PdfPreviewModal } from './components/PdfPreviewModal';
import { ProductCard } from './components/ProductCard';
import { ProductDetailDrawer } from './components/ProductDetailDrawer';
import { QuickAddModal } from './components/QuickAddModal';
import { ShareCartDrawer } from './components/ShareCartDrawer';
import { ToastContainer } from './components/Toast';
import { useAuth } from './hooks/useAuth';
import { useDarkMode } from './hooks/useDarkMode';
import { useFavorites } from './hooks/useFavorites';
import { useOfflineStatus } from './hooks/useOfflineStatus';
import { usePwaInstall } from './hooks/usePwaInstall';
import { POPULAR_SEARCH_SUGGESTIONS, useRecentSearches } from './hooks/useRecentSearches';
import { useShareCart } from './hooks/useShareCart';
import { api } from './services/api';
import type { DatabasePayload, ProductFile, ProductItem, SortMode, ToastMessage, ViewMode } from './types/database';
import { buildCategoryMap, buildFileTypeMap } from './utils/catalog';
import { openProductFile } from './utils/fileDetect';
import { fuzzySearchProducts } from './utils/search';

const EMPTY_DB: DatabasePayload = {
  categories: [],
  fileTypes: [],
  items: [],
  meta: { storageBackend: 'github', maxDirectUploadMB: 4 },
};

export function App() {
  const { user, isAdmin, isChecking, login, logout } = useAuth();
  const { darkMode, toggleDarkMode } = useDarkMode();
  const shareCart = useShareCart();
  const favorites = useFavorites();
  const offline = useOfflineStatus();
  const pwa = usePwaInstall();
  const { recent: recentSearches, recordSearch, clearRecent } = useRecentSearches();

  const [database, setDatabase] = useState<DatabasePayload>(EMPTY_DB);
  const [isLoadingDb, setIsLoadingDb] = useState(false);
  const [isUsingOfflineCache, setIsUsingOfflineCache] = useState(false);
  const [dbError, setDbError] = useState('');

  const [isAdminOpen, setIsAdminOpen] = useState(false);
  const [isQuickAddOpen, setIsQuickAddOpen] = useState(false);
  const [isShareCartOpen, setIsShareCartOpen] = useState(false);
  const [isAssistantOpen, setIsAssistantOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<ProductItem | null>(null);
  const [previewTarget, setPreviewTarget] = useState<{ product: ProductItem; file: ProductFile } | null>(null);

  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [sortMode, setSortMode] = useState<SortMode>('default');
  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState('all');
  const [activeSubcategory, setActiveSubcategory] = useState('all');
  const [activeFileType, setActiveFileType] = useState('all');
  const [onlyHighlight, setOnlyHighlight] = useState(false);
  const [onlyFavorites, setOnlyFavorites] = useState(false);

  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const lastTrackedZeroQuery = useRef<string>('');

  const notify = useCallback((type: ToastMessage['type'], message: string) => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const syncDatabaseState = useCallback(
    (data: DatabasePayload) => {
      setDatabase(data);
      setIsUsingOfflineCache(false);
      offline.saveOfflineCatalog(data);
    },
    [offline.saveOfflineCatalog]
  );

  const loadDatabase = useCallback(async () => {
    setIsLoadingDb(true);
    setDbError('');
    try {
      const data = await api.fetchDatabase();
      syncDatabaseState(data);
    } catch (err) {
      const cached = offline.readOfflineCatalog();
      if (cached) {
        setDatabase(cached);
        setIsUsingOfflineCache(true);
        notify('info', 'Koneksi terbatas — menampilkan katalog offline tersimpan.');
      } else {
        const msg = err instanceof Error ? err.message : 'Gagal memuat database.';
        setDbError(msg);
        notify('error', msg);
      }
    } finally {
      setIsLoadingDb(false);
    }
  }, [notify, offline.readOfflineCatalog, syncDatabaseState]);

  useEffect(() => {
    if (user) {
      loadDatabase();
    } else {
      setDatabase(EMPTY_DB);
      setIsAdminOpen(false);
      setIsQuickAddOpen(false);
      setIsShareCartOpen(false);
      setIsAssistantOpen(false);
      setSelectedProduct(null);
      setPreviewTarget(null);
    }
  }, [user, loadDatabase]);

  const handleLogout = async () => {
    offline.clearOfflineCatalog();
    await logout();
  };

  // Record search term after user pauses typing for 900ms
  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) return;
    const timer = setTimeout(() => recordSearch(trimmed), 900);
    return () => clearTimeout(timer);
  }, [query, recordSearch]);

  // Global keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
      if (e.key === 'Escape' && document.activeElement === searchInputRef.current) {
        setQuery('');
        searchInputRef.current?.blur();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const availableSubcategories = useMemo(() => {
    const pool =
      activeCategory === 'all'
        ? database.items
        : database.items.filter((i) => i.category === activeCategory);
    const set = new Set<string>();
    for (const item of pool) {
      if (item.subcategory?.trim()) set.add(item.subcategory.trim());
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'id'));
  }, [database.items, activeCategory]);

  useEffect(() => {
    if (activeSubcategory !== 'all' && !availableSubcategories.includes(activeSubcategory)) {
      setActiveSubcategory('all');
    }
  }, [availableSubcategories, activeSubcategory]);

  const liveSelectedProduct = useMemo(() => {
    if (!selectedProduct) return null;
    return database.items.find((i) => i.id === selectedProduct.id) || null;
  }, [selectedProduct, database.items]);

  const categoryMap = useMemo(() => buildCategoryMap(database.categories), [database.categories]);
  const fileTypeMap = useMemo(() => buildFileTypeMap(database.fileTypes), [database.fileTypes]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: database.items.length };
    for (const item of database.items) {
      counts[item.category] = (counts[item.category] || 0) + 1;
    }
    return counts;
  }, [database.items]);

  const { results, usedFuzzy } = useMemo(() => {
    const scored = fuzzySearchProducts(database.items, query);
    let filtered = scored;

    if (activeCategory !== 'all') {
      filtered = filtered.filter((s) => s.item.category === activeCategory);
    }

    if (activeSubcategory !== 'all') {
      filtered = filtered.filter((s) => (s.item.subcategory || '').trim() === activeSubcategory);
    }

    if (activeFileType !== 'all') {
      filtered = filtered.filter((s) => s.item.files.some((f) => f.type === activeFileType));
    }

    if (onlyHighlight) {
      filtered = filtered.filter((s) => Boolean(s.item.highlight));
    }

    if (onlyFavorites) {
      filtered = filtered.filter((s) => favorites.isFavorite(s.item.id));
    }

    const fuzzyUsed = Boolean(query.trim()) && filtered.some((s) => s.matchedFuzzy);
    let list = filtered.map((s) => s.item);

    if (sortMode === 'title-asc') {
      list = [...list].sort((a, b) => a.title.localeCompare(b.title, 'id'));
    } else if (sortMode === 'title-desc') {
      list = [...list].sort((a, b) => b.title.localeCompare(a.title, 'id'));
    } else if (sortMode === 'files-desc') {
      list = [...list].sort((a, b) => b.files.length - a.files.length);
    } else if (sortMode === 'highlight-first') {
      list = [...list].sort((a, b) => Number(Boolean(b.highlight)) - Number(Boolean(a.highlight)));
    }

    return { results: list, usedFuzzy: fuzzyUsed };
  }, [
    database.items,
    query,
    activeCategory,
    activeSubcategory,
    activeFileType,
    onlyHighlight,
    onlyFavorites,
    favorites,
    sortMode,
  ]);

  // Track Content Gaps (searches returning 0 results) for Analytics Dashboard
  useEffect(() => {
    const trimmed = query.trim();
    if (!user || isLoadingDb || database.items.length === 0 || trimmed.length < 3 || results.length > 0) {
      return;
    }
    const normalized = trimmed.toLowerCase();
    if (lastTrackedZeroQuery.current === normalized) return;

    const timer = setTimeout(() => {
      lastTrackedZeroQuery.current = normalized;
      api.trackEvent({ eventType: 'search_zero_results', queryText: trimmed });
    }, 1200);
    return () => clearTimeout(timer);
  }, [query, results.length, user, isLoadingDb, database.items.length]);

  const hasActiveFilters = Boolean(
    query.trim() ||
      activeCategory !== 'all' ||
      activeSubcategory !== 'all' ||
      activeFileType !== 'all' ||
      onlyHighlight ||
      onlyFavorites
  );

  const resetFilters = () => {
    setQuery('');
    setActiveCategory('all');
    setActiveSubcategory('all');
    setActiveFileType('all');
    setOnlyHighlight(false);
    setOnlyFavorites(false);
    setSortMode('default');
  };

  const handlePreviewFile = useCallback((product: ProductItem, file: ProductFile) => {
    setPreviewTarget({ product, file });
    api.trackEvent({
      eventType: 'file_preview',
      productId: product.id,
      productTitle: product.title,
      fileName: file.name,
      fileType: file.type,
    });
  }, []);

  const handleDownloadFile = useCallback((product: ProductItem, file: ProductFile) => {
    openProductFile(file);
    api.trackEvent({
      eventType: 'file_download',
      productId: product.id,
      productTitle: product.title,
      fileName: file.name,
      fileType: file.type,
    });
  }, []);

  const handleToggleCart = useCallback(
    (product: ProductItem, file: ProductFile) => {
      const added = shareCart.toggleFile(product, file);
      const shortName = file.name.replace(/\.pdf$/i, '');
      notify(
        added ? 'success' : 'info',
        added
          ? `"${shortName}" ditambahkan ke Paket Kirim Klien.`
          : `"${shortName}" dihapus dari Paket Kirim.`
      );
    },
    [shareCart, notify]
  );

  const handleToggleFavorite = useCallback(
    (productId: number) => {
      const added = favorites.toggleFavorite(productId);
      notify(added ? 'success' : 'info', added ? 'Produk disimpan ke Favorit.' : 'Produk dihapus dari Favorit.');
    },
    [favorites, notify]
  );

  const handleAddAllToCart = useCallback(
    (product: ProductItem) => {
      const added = shareCart.addAllProductFiles(product);
      if (added > 0) {
        notify('success', `${added} dokumen "${product.title}" ditambahkan ke Paket Kirim Klien.`);
      } else {
        notify('info', 'Semua dokumen produk ini sudah ada di Paket Kirim.');
      }
    },
    [shareCart, notify]
  );

  const handleInstallPwa = async () => {
    const accepted = await pwa.promptInstall();
    if (accepted) {
      notify('success', 'Multibangun Smart DB berhasil dipasang ke perangkat Anda!');
    }
  };

  if (isChecking) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-red-600 to-red-700 flex items-center justify-center text-white font-black shadow-lg animate-pulse">
            MB
          </div>
          <p className="text-xs font-semibold text-slate-400">Memeriksa sesi autentikasi...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <>
        <LoginScreen onLogin={login} />
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  const storageBackend = database.meta?.storageBackend ?? 'github';
  const maxDirectUploadMB = database.meta?.maxDirectUploadMB ?? 4;

  return (
    <div className="min-h-screen">
      {/* In-App PDF Preview Modal */}
      <PdfPreviewModal
        target={previewTarget}
        fileTypeMap={fileTypeMap}
        isInCart={previewTarget ? shareCart.isInCart(previewTarget.product.id, previewTarget.file) : false}
        onClose={() => setPreviewTarget(null)}
        onToggleCart={handleToggleCart}
        onNotify={notify}
      />

      {/* Product Detail Drawer */}
      <ProductDetailDrawer
        product={liveSelectedProduct}
        categoryMap={categoryMap}
        fileTypeMap={fileTypeMap}
        isFavorite={liveSelectedProduct ? favorites.isFavorite(liveSelectedProduct.id) : false}
        isInCart={shareCart.isInCart}
        onClose={() => setSelectedProduct(null)}
        onToggleFavorite={handleToggleFavorite}
        onPreviewFile={handlePreviewFile}
        onDownloadFile={handleDownloadFile}
        onToggleCart={handleToggleCart}
        onAddAllToCart={handleAddAllToCart}
        onTagClick={(tag) => setQuery(tag)}
      />

      {/* Paket Kirim Klien (Share Cart Drawer) */}
      <ShareCartDrawer
        isOpen={isShareCartOpen}
        items={shareCart.items}
        senderName={user.name || user.username}
        fileTypeMap={fileTypeMap}
        buildMessage={shareCart.buildWhatsAppMessage}
        onRemoveItem={shareCart.removeItem}
        onClearCart={shareCart.clearCart}
        onClose={() => setIsShareCartOpen(false)}
        onNotify={notify}
        onTrackWhatsAppShare={(fileCount) =>
          api.trackEvent({ eventType: 'share_whatsapp', meta: { fileCount } })
        }
      />

      {/* AI Technical Assistant Drawer */}
      <AiAssistantDrawer
        isOpen={isAssistantOpen}
        isOnline={offline.isOnline}
        categoryMap={categoryMap}
        fileTypeMap={fileTypeMap}
        isInCart={shareCart.isInCart}
        onClose={() => setIsAssistantOpen(false)}
        onSelectProduct={(product) => {
          setIsAssistantOpen(false);
          setSelectedProduct(product);
        }}
        onPreviewFile={handlePreviewFile}
        onToggleCart={handleToggleCart}
      />

      {/* Admin-only Modals (RBAC) */}
      {isAdmin && (
        <>
          <AdminModal
            isOpen={isAdminOpen}
            categories={database.categories}
            fileTypes={database.fileTypes}
            items={database.items}
            categoryMap={categoryMap}
            fileTypeMap={fileTypeMap}
            storageBackend={storageBackend}
            maxDirectUploadMB={maxDirectUploadMB}
            onClose={() => setIsAdminOpen(false)}
            onDatabaseUpdated={syncDatabaseState}
            onManualReload={loadDatabase}
            onNotify={notify}
          />

          <QuickAddModal
            isOpen={isQuickAddOpen}
            categories={database.categories}
            fileTypes={database.fileTypes}
            storageBackend={storageBackend}
            maxDirectUploadMB={maxDirectUploadMB}
            onClose={() => setIsQuickAddOpen(false)}
            onDatabaseUpdated={syncDatabaseState}
            onNotify={notify}
          />
        </>
      )}

      <Header
        user={user}
        isAdmin={isAdmin}
        darkMode={darkMode}
        isRefreshing={isLoadingDb}
        shareCartCount={shareCart.count}
        canInstallPwa={pwa.canInstall}
        onResetFilters={resetFilters}
        onOpenAssistant={() => setIsAssistantOpen(true)}
        onOpenShareCart={() => setIsShareCartOpen(true)}
        onInstallPwa={handleInstallPwa}
        onOpenQuickAdd={() => setIsQuickAddOpen(true)}
        onOpenAdmin={() => setIsAdminOpen(true)}
        onRefresh={loadDatabase}
        onToggleDarkMode={toggleDarkMode}
        onLogout={handleLogout}
      />

      {/* Offline Mode Banner */}
      {(!offline.isOnline || isUsingOfflineCache) && (
        <div className="bg-amber-500/15 border-b border-amber-500/30 px-4 py-2 text-center text-xs font-semibold text-amber-800 dark:text-amber-300 flex items-center justify-center gap-2 flex-wrap">
          <Icons.WifiOff className="w-4 h-4 flex-shrink-0" />
          <span>
            Mode Offline — Menampilkan katalog tersimpan
            {offline.lastSyncedAt
              ? ` (sinkron terakhir: ${new Date(offline.lastSyncedAt).toLocaleString('id-ID')})`
              : ''}.
          </span>
          {offline.isOnline && (
            <button type="button" onClick={loadDatabase} className="underline font-bold">
              Sinkronkan Sekarang
            </button>
          )}
        </div>
      )}

      {/* Hero & Spotlight Search */}
      <div className="pt-8 pb-6 px-4 md:px-8">
        <div className="max-w-4xl mx-auto text-center mb-7">
          <h1 className="text-3xl md:text-5xl font-black mb-3 tracking-tight leading-tight" style={{ color: 'var(--text-primary)' }}>
            Multibangun <span className="gradient-text">Smart</span> Database
          </h1>
          <p style={{ color: 'var(--text-secondary)' }} className="text-sm md:text-base max-w-xl mx-auto">
            Katalog terindeks &amp; dokumentasi produk geosintetik PT. Multibangun Rekatama Patria
          </p>
        </div>

        <div className="max-w-3xl mx-auto space-y-3">
          <div className="relative spotlight-glow rounded-2xl transition-all duration-300" style={{ background: 'var(--search-bg)' }}>
            <div className="absolute inset-y-0 left-0 pl-5 flex items-center pointer-events-none">
              <Icons.Search className={`w-5 h-5 transition-colors ${query ? 'text-red-500' : 'text-slate-400'}`} />
            </div>
            <input
              ref={searchInputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari produk, spesifikasi, atau kata kunci (toleran typo, misal: geogrit, triaks)..."
              className="w-full pl-14 pr-28 py-4 bg-transparent rounded-2xl text-base focus:outline-none"
              style={{ color: 'var(--text-primary)' }}
              autoComplete="off"
            />
            <div className="absolute inset-y-0 right-3.5 flex items-center gap-2">
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition-colors"
                  style={{ color: 'var(--text-muted)' }}
                  aria-label="Hapus pencarian"
                >
                  <Icons.X className="w-4 h-4" />
                </button>
              )}
              <kbd
                className="hidden md:flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium"
                style={{ background: 'var(--bg-secondary)', color: 'var(--text-muted)' }}
              >
                <Icons.Command className="w-3 h-3" /> K
              </kbd>
            </div>
          </div>

          {/* Recent Searches & Popular Quick Chips + AI Assistant Trigger */}
          <div className="flex flex-wrap items-center justify-center gap-1.5 text-[11px]">
            {recentSearches.length > 0 && (
              <>
                <span className="text-slate-400 font-semibold inline-flex items-center gap-1 mr-0.5">
                  <Icons.Clock className="w-3 h-3" /> Terakhir:
                </span>
                {recentSearches.slice(0, 4).map((term) => (
                  <button
                    type="button"
                    key={`recent-${term}`}
                    onClick={() => setQuery(term)}
                    className="px-2.5 py-1 rounded-full bg-red-50/80 dark:bg-red-950/30 text-red-700 dark:text-red-300 border border-red-200/70 dark:border-red-900/50 hover:bg-red-100 dark:hover:bg-red-900/50 font-semibold transition"
                  >
                    {term}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={clearRecent}
                  className="text-[10px] text-slate-400 hover:text-red-500 px-1"
                  title="Hapus riwayat pencarian"
                >
                  ✕
                </button>
                <span className="text-slate-300 dark:text-slate-700 mx-1 hidden sm:inline">|</span>
              </>
            )}

            <span className="text-slate-400 font-semibold mr-0.5">Cepat:</span>
            {POPULAR_SEARCH_SUGGESTIONS.slice(0, recentSearches.length > 0 ? 4 : 6).map((term) => (
              <button
                type="button"
                key={term}
                onClick={() => setQuery(term)}
                className="px-2.5 py-1 rounded-full bg-white dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:border-red-400 hover:text-red-600 dark:hover:text-red-400 font-medium transition"
              >
                {term}
              </button>
            ))}

            <button
              type="button"
              onClick={() => setIsAssistantOpen(true)}
              className="px-2.5 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 hover:bg-indigo-100 font-bold inline-flex items-center gap-1 transition"
            >
              <Icons.Sparkles className="w-3 h-3" />
              <span>Tanya Rekomendasi Proyek</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 md:px-8 pb-28 space-y-6">
        {/* Controls Toolbar */}
        <div className="bg-white/80 dark:bg-slate-800/80 backdrop-blur rounded-2xl p-4 border border-slate-200/80 dark:border-slate-700/80 shadow-sm space-y-3.5">
          {/* Row 1: View Switcher + Smart Filters + Sort + Counter */}
          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-700/60">
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setViewMode('list')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                    viewMode === 'list'
                      ? 'bg-white dark:bg-slate-800 text-red-600 dark:text-red-400 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  <Icons.List className="w-3.5 h-3.5" />
                  <span>List</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('grouped')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                    viewMode === 'grouped'
                      ? 'bg-white dark:bg-slate-800 text-red-600 dark:text-red-400 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  <Icons.Layers className="w-3.5 h-3.5" />
                  <span>Kategori</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('grid')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                    viewMode === 'grid'
                      ? 'bg-white dark:bg-slate-800 text-red-600 dark:text-red-400 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  <Icons.Grid className="w-3.5 h-3.5" />
                  <span>Grid</span>
                </button>
              </div>

              {/* File Type Filter */}
              <select
                value={activeFileType}
                onChange={(e) => setActiveFileType(e.target.value)}
                className="text-xs font-semibold px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-2 focus:ring-red-500"
                aria-label="Filter tipe dokumen"
              >
                <option value="all">📄 Semua Tipe Dokumen</option>
                {database.fileTypes.map((ft) => (
                  <option key={ft.id} value={ft.id}>
                    {ft.icon} {ft.label}
                  </option>
                ))}
              </select>

              {/* Dynamic Subcategory Filter */}
              {availableSubcategories.length > 0 && (
                <select
                  value={activeSubcategory}
                  onChange={(e) => setActiveSubcategory(e.target.value)}
                  className="text-xs font-semibold px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-2 focus:ring-red-500"
                  aria-label="Filter subkategori"
                >
                  <option value="all">📁 Semua Subkategori</option>
                  {availableSubcategories.map((sub) => (
                    <option key={sub} value={sub}>
                      {sub}
                    </option>
                  ))}
                </select>
              )}

              {/* Featured Highlight Filter Toggle */}
              <button
                type="button"
                onClick={() => setOnlyHighlight((prev) => !prev)}
                className={`text-xs font-bold px-3 py-2 rounded-xl border transition flex items-center gap-1.5 ${
                  onlyHighlight
                    ? 'bg-amber-500 text-white border-amber-500 shadow-sm'
                    : 'bg-slate-100 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-amber-400'
                }`}
              >
                <Icons.Star className="w-3.5 h-3.5" />
                <span>Unggulan</span>
              </button>

              {/* Favorites Filter Toggle */}
              <button
                type="button"
                onClick={() => setOnlyFavorites((prev) => !prev)}
                className={`text-xs font-bold px-3 py-2 rounded-xl border transition flex items-center gap-1.5 ${
                  onlyFavorites
                    ? 'bg-red-600 text-white border-red-600 shadow-sm'
                    : 'bg-slate-100 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-red-400'
                }`}
              >
                {onlyFavorites ? <Icons.BookmarkSolid className="w-3.5 h-3.5" /> : <Icons.Bookmark className="w-3.5 h-3.5" />}
                <span>Favorit{favorites.favoriteCount > 0 ? ` (${favorites.favoriteCount})` : ''}</span>
              </button>

              {/* Sort Selector */}
              <select
                value={sortMode}
                onChange={(e) => setSortMode(e.target.value as SortMode)}
                className="text-xs font-semibold px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-2 focus:ring-red-500"
                aria-label="Urutkan produk"
              >
                <option value="default">{query.trim() ? 'Urutan Relevansi' : 'Urutan Default'}</option>
                <option value="highlight-first">Unggulan Dulu</option>
                <option value="title-asc">Nama A → Z</option>
                <option value="title-desc">Nama Z → A</option>
                <option value="files-desc">Dokumen Terbanyak</option>
              </select>
            </div>

            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 flex items-center flex-wrap gap-2">
              <span>
                Menampilkan <strong className="text-slate-800 dark:text-slate-200 font-extrabold">{results.length}</strong> produk
              </span>
              {usedFuzzy && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300">
                  ✨ Pencocokan pintar (typo)
                </span>
              )}
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="text-red-600 dark:text-red-400 hover:underline font-bold text-[11px]"
                >
                  Reset Filter
                </button>
              )}
            </div>
          </div>

          {/* Row 2: Dynamic Category Pills */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
            <button
              type="button"
              onClick={() => setActiveCategory('all')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all flex items-center gap-1.5 whitespace-nowrap ${
                activeCategory === 'all'
                  ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 shadow-md scale-105 font-bold'
                  : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700'
              }`}
            >
              Semua Kategori ({categoryCounts.all || 0})
            </button>

            {database.categories.map((cat) => {
              const isActive = activeCategory === cat.id;
              const config = categoryMap[cat.id] || { label: cat.name, color: cat.color || 'bg-slate-600' };
              const count = categoryCounts[cat.id] || 0;
              return (
                <button
                  type="button"
                  key={cat.id}
                  onClick={() => setActiveCategory(isActive ? 'all' : cat.id)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all duration-200 flex items-center gap-1.5 whitespace-nowrap ${
                    isActive
                      ? `${config.color} text-white shadow-md scale-105`
                      : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <span>{config.label}</span>
                  {count > 0 && (
                    <span
                      className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${
                        isActive ? 'bg-white/20 text-white' : 'bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Tip hint for Sales */}
        <div className="flex items-center justify-between text-[11px] text-slate-400 px-1">
          <span>
            💡 Klik berkas untuk <strong>Preview PDF</strong> langsung • Klik <strong>+</strong> untuk <strong>Paket Kirim Klien</strong> • Klik <strong>Asisten AI</strong> untuk konsultasi solusi proyek.
          </span>
        </div>

        {/* Error banner */}
        {dbError && !isLoadingDb && (
          <div className="p-4 rounded-2xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 flex items-center justify-between gap-4">
            <p className="text-sm font-semibold text-red-700 dark:text-red-300">⚠️ {dbError}</p>
            <button
              type="button"
              onClick={loadDatabase}
              className="px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-bold hover:bg-red-700 transition"
            >
              Coba Lagi
            </button>
          </div>
        )}

        {/* Catalog Views or Skeleton */}
        {isLoadingDb && database.items.length === 0 ? (
          <LoadingSkeleton />
        ) : results.length > 0 ? (
          <>
            {viewMode === 'list' && (
              <IndexedListView
                items={results}
                categoryMap={categoryMap}
                fileTypeMap={fileTypeMap}
                query={query}
                isFavorite={favorites.isFavorite}
                isInCart={shareCart.isInCart}
                onSelectProduct={setSelectedProduct}
                onToggleFavorite={handleToggleFavorite}
                onPreviewFile={handlePreviewFile}
                onToggleCart={handleToggleCart}
              />
            )}

            {viewMode === 'grouped' && (
              <CategoryGroupView
                items={results}
                categories={database.categories}
                categoryMap={categoryMap}
                fileTypeMap={fileTypeMap}
                query={query}
                isFavorite={favorites.isFavorite}
                isInCart={shareCart.isInCart}
                onSelectProduct={setSelectedProduct}
                onToggleFavorite={handleToggleFavorite}
                onPreviewFile={handlePreviewFile}
                onToggleCart={handleToggleCart}
              />
            )}

            {viewMode === 'grid' && (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {results.map((item) => (
                  <ProductCard
                    key={item.id}
                    item={item}
                    categoryMap={categoryMap}
                    fileTypeMap={fileTypeMap}
                    query={query}
                    isFavorite={favorites.isFavorite(item.id)}
                    isInCart={shareCart.isInCart}
                    onSelectProduct={setSelectedProduct}
                    onToggleFavorite={handleToggleFavorite}
                    onPreviewFile={handlePreviewFile}
                    onToggleCart={handleToggleCart}
                    onTagClick={(tag) => setQuery(tag)}
                  />
                ))}
              </div>
            )}
          </>
        ) : (
          <EmptyState query={query} hasFilters={hasActiveFilters} onResetFilters={resetFilters} />
        )}
      </main>

      {/* Floating Paket Kirim Action Bar when >= 1 file selected */}
      {shareCart.count > 0 && !isShareCartOpen && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-40 animate-fade-in">
          <button
            type="button"
            onClick={() => setIsShareCartOpen(true)}
            className="flex items-center gap-3 px-5 py-3 rounded-full bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-extrabold text-sm shadow-2xl shadow-emerald-600/30 hover:scale-105 transition-all"
          >
            <Icons.Briefcase className="w-4 h-4" />
            <span>Paket Kirim Klien</span>
            <span className="px-2 py-0.5 rounded-full bg-white text-emerald-700 text-xs font-black">
              {shareCart.count} file
            </span>
            <span className="text-emerald-100 text-xs font-semibold hidden sm:inline">• Kirim WA →</span>
          </button>
        </div>
      )}

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
