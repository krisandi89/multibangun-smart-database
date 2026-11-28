import { useState, type FormEvent } from 'react';
import { api } from '../services/api';
import type { Category, DatabasePayload, FileType, ProductFile, ProductItem } from '../types/database';
import {
  CATEGORY_COLOR_OPTIONS,
  FILE_BADGE_OPTIONS,
  type CategoryMeta,
  type FileTypeMeta,
} from '../utils/catalog';
import { extractGoogleDriveId, formatFileSize } from '../utils/fileDetect';
import { AnalyticsDashboard } from './AnalyticsDashboard';
import { DeleteConfirmModal } from './DeleteConfirmModal';
import { Icons } from './Icons';

interface AdminModalProps {
  isOpen: boolean;
  categories: Category[];
  fileTypes: FileType[];
  items: ProductItem[];
  categoryMap: Record<string, CategoryMeta>;
  fileTypeMap: Record<string, FileTypeMeta>;
  storageBackend: 'supabase' | 'github';
  maxDirectUploadMB: number;
  onClose: () => void;
  onDatabaseUpdated: (db: DatabasePayload) => void;
  onManualReload: () => Promise<void>;
  onNotify: (type: 'success' | 'error' | 'info', message: string) => void;
}

export function AdminModal({
  isOpen,
  categories,
  fileTypes,
  items,
  categoryMap,
  fileTypeMap,
  storageBackend,
  maxDirectUploadMB,
  onClose,
  onDatabaseUpdated,
  onManualReload,
  onNotify,
}: AdminModalProps) {
  const [activeTab, setActiveTab] = useState<'upload' | 'manage' | 'analytics' | 'settings'>('upload');
  const [uploadMode, setUploadMode] = useState<'new' | 'existing'>('new');
  const [fileSource, setFileSource] = useState<'upload' | 'gdrive'>('upload');
  const [selectedProduct, setSelectedProduct] = useState('');
  const [formData, setFormData] = useState({
    title: '',
    category: '',
    subcategory: '',
    description: '',
    fileType: 'brosur',
    file: null as File | null,
    gdriveInput: '',
    gdriveFileName: '',
    gdriveFileSize: '',
  });
  const [logs, setLogs] = useState<string[]>([]);
  const [isUploading, setIsUploading] = useState(false);

  const [manageSearch, setManageSearch] = useState('');
  const [expandedProduct, setExpandedProduct] = useState<number | null>(null);
  const [deleteModal, setDeleteModal] = useState<{
    open: boolean;
    type: 'product' | 'file';
    productId: number;
    fileIndex: number;
    fileId?: string | number;
    name: string;
  }>({ open: false, type: 'product', productId: 0, fileIndex: -1, name: '' });
  const [isDeleting, setIsDeleting] = useState(false);
  const [isReloading, setIsReloading] = useState(false);
  const [error, setError] = useState('');

  // Settings tab
  const [settingsTab, setSettingsTab] = useState<'categories' | 'fileTypes'>('categories');
  const [newCategory, setNewCategory] = useState({ id: '', name: '', color: 'bg-blue-600' });
  const [newFileType, setNewFileType] = useState({ id: '', label: '', icon: '📄', badge: 'badge-brosur' });
  const [isProcessing, setIsProcessing] = useState(false);

  // Edit product modal
  const [editProduct, setEditProduct] = useState<ProductItem | null>(null);
  const [editFormData, setEditFormData] = useState({
    title: '',
    description: '',
    category: '',
    subcategory: '',
    highlight: false,
  });

  if (!isOpen) return null;

  const addLog = (msg: string) => setLogs((prev) => [...prev, msg]);

  const handleReloadClick = async () => {
    setIsReloading(true);
    setError('');
    try {
      await onManualReload();
      onNotify('info', 'Data katalog berhasil disinkronkan dari server.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat data.');
    } finally {
      setIsReloading(false);
    }
  };

  const handleUploadSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setLogs([]);
    setIsUploading(true);
    addLog('🔄 Memulai proses penyimpanan...');

    try {
      let newFile: ProductFile;

      if (fileSource === 'upload') {
        if (!formData.file) throw new Error('Silakan pilih file terlebih dahulu.');
        addLog(`⬆️ Mengupload "${formData.file.name}" ke ${storageBackend === 'supabase' ? 'Supabase Storage' : 'GitHub'}...`);
        const uploaded = await api.uploadDocument(formData.file, storageBackend);
        addLog('✅ File berhasil diupload!');
        newFile = {
          name: formData.file.name,
          path: uploaded.path,
          type: formData.fileType,
          size: formatFileSize(formData.file.size),
          gdriveId: '',
          ...(uploaded.storageUrl ? { storageUrl: uploaded.storageUrl } : {}),
        };
      } else {
        if (!formData.gdriveInput.trim()) throw new Error('Masukkan tautan atau ID Google Drive.');
        const gdriveId = extractGoogleDriveId(formData.gdriveInput);
        const name = formData.gdriveFileName.trim() || `${formData.title || 'Dokumen'}.pdf`;
        newFile = {
          name,
          path: `Assets/GDrive/${name}`,
          type: formData.fileType,
          size: formData.gdriveFileSize.trim() || '-',
          gdriveId,
        };
      }

      let updatedDb: DatabasePayload;
      if (uploadMode === 'existing') {
        if (!selectedProduct) throw new Error('Pilih produk tujuan terlebih dahulu.');
        addLog('📝 Menambahkan file ke produk existing...');
        updatedDb = await api.addFileToProduct(Number(selectedProduct), newFile);
      } else {
        addLog('📝 Membuat produk baru di database...');
        updatedDb = await api.createProduct({
          title: formData.title.trim(),
          category: formData.category,
          subcategory: formData.subcategory.trim() || null,
          description: formData.description.trim(),
          tags: [formData.category, formData.fileType],
          highlight: false,
          file: newFile,
        });
      }

      onDatabaseUpdated(updatedDb);
      addLog('🎉 Selesai! Database berhasil diperbarui.');
      onNotify('success', 'Dokumen berhasil disimpan ke database!');

      setFormData({
        title: '',
        category: '',
        subcategory: '',
        description: '',
        fileType: 'brosur',
        file: null,
        gdriveInput: '',
        gdriveFileName: '',
        gdriveFileSize: '',
      });
      setSelectedProduct('');
      setTimeout(() => setIsUploading(false), 800);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gagal memproses upload.';
      addLog(`❌ Error: ${message}`);
      setError(message);
      onNotify('error', message);
      setIsUploading(false);
    }
  };

  const handleConfirmDelete = async () => {
    setIsDeleting(true);
    setError('');
    try {
      const updatedDb =
        deleteModal.type === 'product'
          ? await api.deleteProduct(deleteModal.productId)
          : await api.deleteFile(deleteModal.productId, deleteModal.fileIndex, deleteModal.fileId);

      onDatabaseUpdated(updatedDb);
      onNotify('success', `"${deleteModal.name}" berhasil dihapus.`);
      setDeleteModal({ open: false, type: 'product', productId: 0, fileIndex: -1, name: '' });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal menghapus item.';
      setError(msg);
      onNotify('error', msg);
      setDeleteModal({ open: false, type: 'product', productId: 0, fileIndex: -1, name: '' });
    } finally {
      setIsDeleting(false);
    }
  };

  const handleAddCategory = async () => {
    if (!newCategory.id.trim() || !newCategory.name.trim()) {
      setError('ID dan Nama kategori wajib diisi.');
      return;
    }
    setIsProcessing(true);
    setError('');
    try {
      const updatedDb = await api.addCategory(newCategory);
      onDatabaseUpdated(updatedDb);
      setNewCategory({ id: '', name: '', color: 'bg-blue-600' });
      onNotify('success', `Kategori "${newCategory.name}" berhasil ditambahkan.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menambah kategori.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDeleteCategory = async (categoryId: string) => {
    setIsProcessing(true);
    setError('');
    try {
      const updatedDb = await api.deleteCategory(categoryId);
      onDatabaseUpdated(updatedDb);
      onNotify('success', 'Kategori berhasil dihapus.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus kategori.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleAddFileType = async () => {
    if (!newFileType.id.trim() || !newFileType.label.trim()) {
      setError('ID dan Label tipe file wajib diisi.');
      return;
    }
    setIsProcessing(true);
    setError('');
    try {
      const updatedDb = await api.addFileType(newFileType);
      onDatabaseUpdated(updatedDb);
      setNewFileType({ id: '', label: '', icon: '📄', badge: 'badge-brosur' });
      onNotify('success', `Tipe file "${newFileType.label}" berhasil ditambahkan.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menambah tipe file.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDeleteFileType = async (fileTypeId: string) => {
    setIsProcessing(true);
    setError('');
    try {
      const updatedDb = await api.deleteFileType(fileTypeId);
      onDatabaseUpdated(updatedDb);
      onNotify('success', 'Tipe file berhasil dihapus.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus tipe file.');
    } finally {
      setIsProcessing(false);
    }
  };

  const openEditProduct = (product: ProductItem) => {
    setEditProduct(product);
    setEditFormData({
      title: product.title,
      description: product.description,
      category: product.category,
      subcategory: product.subcategory || '',
      highlight: Boolean(product.highlight),
    });
  };

  const handleSaveEditProduct = async () => {
    if (!editProduct || !editFormData.title.trim() || !editFormData.category) {
      setError('Judul dan kategori wajib diisi.');
      return;
    }
    setIsProcessing(true);
    setError('');
    try {
      const updatedDb = await api.updateProduct(editProduct.id, {
        title: editFormData.title.trim(),
        category: editFormData.category,
        subcategory: editFormData.subcategory.trim() || null,
        description: editFormData.description.trim(),
        highlight: editFormData.highlight,
      });
      onDatabaseUpdated(updatedDb);
      setEditProduct(null);
      onNotify('success', `Produk "${editFormData.title}" berhasil diperbarui.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan perubahan produk.');
    } finally {
      setIsProcessing(false);
    }
  };

  const filteredItems = items.filter(
    (item) =>
      item.title.toLowerCase().includes(manageSearch.toLowerCase()) ||
      item.category.toLowerCase().includes(manageSearch.toLowerCase())
  );

  const getStorageIcon = (file: ProductFile) => {
    if (file.storageUrl) return { icon: '⚡', title: 'Supabase Cloud Storage' };
    if (file.gdriveId) return { icon: '☁️', title: 'Google Drive' };
    return { icon: '📁', title: 'Repository Server' };
  };

  return (
    <>
      <DeleteConfirmModal
        isOpen={deleteModal.open}
        itemName={deleteModal.name}
        isDeleting={isDeleting}
        onClose={() => setDeleteModal({ open: false, type: 'product', productId: 0, fileIndex: -1, name: '' })}
        onConfirm={handleConfirmDelete}
      />

      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fade-in">
        <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh] border border-slate-200 dark:border-slate-700">
          {/* Header */}
          <div className="p-4 border-b dark:border-slate-700 flex justify-between items-center bg-slate-50 dark:bg-slate-900">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="font-bold text-lg">⚙️ Admin Panel</h3>
              <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300">
                {storageBackend === 'supabase' ? 'Supabase DB + Storage' : 'Server API (GitHub)'}
              </span>
              <button
                type="button"
                onClick={handleReloadClick}
                disabled={isReloading}
                className="flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-lg bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 hover:bg-blue-200 dark:hover:bg-blue-800 transition disabled:opacity-50"
              >
                <Icons.Refresh className={`w-3.5 h-3.5 ${isReloading ? 'animate-spin' : ''}`} />
                <span>{isReloading ? 'Reloading...' : 'Sinkronkan'}</span>
              </button>
            </div>
            <button type="button" onClick={onClose} aria-label="Tutup Admin Panel">
              <Icons.X className="w-6 h-6" />
            </button>
          </div>

          {/* Tabs */}
          <div className="flex border-b dark:border-slate-700">
            <button
              type="button"
              onClick={() => { setActiveTab('upload'); setError(''); }}
              className={`flex-1 py-2.5 text-xs font-semibold transition-colors ${
                activeTab === 'upload'
                  ? 'text-blue-600 border-b-2 border-blue-600 bg-blue-50 dark:bg-blue-900/20'
                  : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
              }`}
            >
              📤 Upload
            </button>
            <button
              type="button"
              onClick={() => { setActiveTab('manage'); setError(''); }}
              className={`flex-1 py-2.5 text-xs font-semibold transition-colors ${
                activeTab === 'manage'
                  ? 'text-blue-600 border-b-2 border-blue-600 bg-blue-50 dark:bg-blue-900/20'
                  : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
              }`}
            >
              🗂️ Database ({items.length})
            </button>
            <button
              type="button"
              onClick={() => { setActiveTab('analytics'); setError(''); }}
              className={`flex-1 py-2.5 text-xs font-semibold transition-colors ${
                activeTab === 'analytics'
                  ? 'text-blue-600 border-b-2 border-blue-600 bg-blue-50 dark:bg-blue-900/20'
                  : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
              }`}
            >
              📊 Analitik
            </button>
            <button
              type="button"
              onClick={() => { setActiveTab('settings'); setError(''); }}
              className={`flex-1 py-2.5 text-xs font-semibold transition-colors ${
                activeTab === 'settings'
                  ? 'text-blue-600 border-b-2 border-blue-600 bg-blue-50 dark:bg-blue-900/20'
                  : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
              }`}
            >
              ⚙️ Settings
            </button>
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto p-6">
            {error && (
              <div className="p-3 mb-4 rounded-lg bg-red-100 dark:bg-red-900/30 border border-red-300 dark:border-red-700 flex items-center justify-between">
                <p className="text-xs font-semibold text-red-600 dark:text-red-400">❌ {error}</p>
                <button type="button" onClick={() => setError('')} className="text-red-500">
                  <Icons.X className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* UPLOAD TAB */}
            {activeTab === 'upload' && (
              isUploading ? (
                <div className="p-6 space-y-3">
                  <div className="flex justify-center mb-4">
                    <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600" />
                  </div>
                  <h4 className="text-center font-bold">Sedang Memproses...</h4>
                  <div className="bg-slate-100 dark:bg-slate-900 p-3 rounded-lg font-mono text-xs space-y-1 max-h-40 overflow-y-auto">
                    {logs.map((log, i) => <div key={i}>{log}</div>)}
                  </div>
                </div>
              ) : (
                <form onSubmit={handleUploadSubmit} className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold uppercase mb-2">Target Penyimpanan</label>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setUploadMode('new')}
                        className={`flex-1 py-2 px-3 rounded-lg text-sm font-medium transition ${
                          uploadMode === 'new'
                            ? 'bg-blue-600 text-white'
                            : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        ➕ Produk Baru
                      </button>
                      <button
                        type="button"
                        onClick={() => setUploadMode('existing')}
                        className={`flex-1 py-2 px-3 rounded-lg text-sm font-medium transition ${
                          uploadMode === 'existing'
                            ? 'bg-blue-600 text-white'
                            : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        📂 Tambah ke Produk Existing
                      </button>
                    </div>
                  </div>

                  {uploadMode === 'existing' ? (
                    <div>
                      <label className="block text-xs font-bold uppercase mb-1">Pilih Produk</label>
                      <select
                        required
                        className="w-full p-2.5 rounded-lg border dark:bg-slate-700 dark:border-slate-600 text-sm"
                        value={selectedProduct}
                        onChange={(e) => setSelectedProduct(e.target.value)}
                      >
                        <option value="">Pilih Produk...</option>
                        {items.map((item) => (
                          <option key={item.id} value={item.id}>
                            {item.title} ({categoryMap[item.category]?.label || item.category})
                          </option>
                        ))}
                      </select>
                    </div>
                  ) : (
                    <>
                      <div>
                        <label className="block text-xs font-bold uppercase mb-1">Nama Produk</label>
                        <input
                          required
                          className="w-full p-2.5 rounded-lg border dark:bg-slate-700 dark:border-slate-600 text-sm"
                          value={formData.title}
                          onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                        />
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-bold uppercase mb-1">Kategori</label>
                          <select
                            required
                            className="w-full p-2.5 rounded-lg border dark:bg-slate-700 dark:border-slate-600 text-sm"
                            value={formData.category}
                            onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                          >
                            <option value="">Pilih Kategori...</option>
                            {categories.map((c) => (
                              <option key={c.id} value={c.id}>{c.name}</option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs font-bold uppercase mb-1">Subkategori (Opsional)</label>
                          <input
                            className="w-full p-2.5 rounded-lg border dark:bg-slate-700 dark:border-slate-600 text-sm"
                            value={formData.subcategory}
                            onChange={(e) => setFormData({ ...formData, subcategory: e.target.value })}
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block text-xs font-bold uppercase mb-1">Deskripsi</label>
                        <textarea
                          required
                          rows={2}
                          className="w-full p-2.5 rounded-lg border dark:bg-slate-700 dark:border-slate-600 text-sm"
                          value={formData.description}
                          onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                        />
                      </div>
                    </>
                  )}

                  <div>
                    <label className="block text-xs font-bold uppercase mb-1">Tipe File</label>
                    <select
                      className="w-full p-2.5 rounded-lg border dark:bg-slate-700 dark:border-slate-600 text-sm"
                      value={formData.fileType}
                      onChange={(e) => setFormData({ ...formData, fileType: e.target.value })}
                    >
                      {fileTypes.map((ft) => (
                        <option key={ft.id} value={ft.id}>
                          {ft.icon} {ft.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Source switcher */}
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setFileSource('upload')}
                      className={`flex-1 py-1.5 rounded-lg text-xs font-bold border ${
                        fileSource === 'upload'
                          ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300'
                          : 'border-slate-200 dark:border-slate-700 text-slate-500'
                      }`}
                    >
                      ⬆️ Upload File (Maks {maxDirectUploadMB} MB)
                    </button>
                    <button
                      type="button"
                      onClick={() => setFileSource('gdrive')}
                      className={`flex-1 py-1.5 rounded-lg text-xs font-bold border ${
                        fileSource === 'gdrive'
                          ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300'
                          : 'border-slate-200 dark:border-slate-700 text-slate-500'
                      }`}
                    >
                      ☁️ Link Google Drive
                    </button>
                  </div>

                  {fileSource === 'upload' ? (
                    <div className="border-2 border-dashed border-slate-300 dark:border-slate-600 rounded-xl p-4 text-center hover:bg-slate-50 dark:hover:bg-slate-700/50 transition cursor-pointer relative">
                      <input
                        required
                        type="file"
                        accept=".pdf,.ppt,.pptx,.doc,.docx"
                        onChange={(e) => setFormData({ ...formData, file: e.target.files?.[0] || null })}
                        className="absolute inset-0 opacity-0 cursor-pointer"
                      />
                      <Icons.Folder className="w-6 h-6 mx-auto text-slate-400 mb-1" />
                      <p className="text-sm font-medium">
                        {formData.file ? `${formData.file.name} (${formatFileSize(formData.file.size)})` : 'Klik atau Drag file PDF'}
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-900">
                      <input
                        required
                        type="text"
                        placeholder="Link Google Drive atau File ID"
                        value={formData.gdriveInput}
                        onChange={(e) => setFormData({ ...formData, gdriveInput: e.target.value })}
                        className="w-full p-2 rounded border dark:bg-slate-700 dark:border-slate-600 text-sm"
                      />
                      <div className="grid grid-cols-3 gap-2">
                        <input
                          required
                          type="text"
                          placeholder="Nama file (contoh: Brosur.pdf)"
                          value={formData.gdriveFileName}
                          onChange={(e) => setFormData({ ...formData, gdriveFileName: e.target.value })}
                          className="col-span-2 p-2 rounded border dark:bg-slate-700 dark:border-slate-600 text-sm"
                        />
                        <input
                          type="text"
                          placeholder="Ukuran (5.2 MB)"
                          value={formData.gdriveFileSize}
                          onChange={(e) => setFormData({ ...formData, gdriveFileSize: e.target.value })}
                          className="p-2 rounded border dark:bg-slate-700 dark:border-slate-600 text-sm"
                        />
                      </div>
                    </div>
                  )}

                  <button
                    type="submit"
                    className="w-full py-3 bg-green-600 hover:bg-green-700 text-white rounded-xl font-bold shadow-lg transition"
                  >
                    🚀 Upload & Simpan
                  </button>
                </form>
              )
            )}

            {/* MANAGE TAB */}
            {activeTab === 'manage' && (
              <div className="space-y-4">
                <div className="relative">
                  <Icons.Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="text"
                    value={manageSearch}
                    onChange={(e) => setManageSearch(e.target.value)}
                    placeholder="Cari produk..."
                    className="w-full pl-9 pr-4 py-2 rounded-lg border dark:bg-slate-700 dark:border-slate-600 text-sm"
                  />
                </div>

                <div className="flex gap-4 text-xs text-slate-500">
                  <span>📦 {items.length} produk</span>
                  <span>📄 {items.reduce((acc, i) => acc + i.files.length, 0)} file</span>
                </div>

                <div className="space-y-2 max-h-[380px] overflow-y-auto">
                  {filteredItems.map((item) => (
                    <div key={item.id} className="border dark:border-slate-700 rounded-lg overflow-hidden">
                      <div
                        className="flex items-center justify-between p-3 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-700/50 transition"
                        onClick={() => setExpandedProduct(expandedProduct === item.id ? null : item.id)}
                      >
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span
                              className={`text-[10px] px-2 py-0.5 rounded-full text-white ${
                                categoryMap[item.category]?.color || 'bg-slate-500'
                              }`}
                            >
                              {categoryMap[item.category]?.label || item.category}
                            </span>
                            <span className="text-xs text-slate-400">{item.files.length} file</span>
                          </div>
                          <p className="font-medium text-sm mt-1 truncate">{item.title}</p>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); openEditProduct(item); }}
                            className="p-1.5 rounded-lg hover:bg-blue-100 dark:hover:bg-blue-900/30 text-slate-400 hover:text-blue-500 transition"
                            title="Edit Produk"
                          >
                            <Icons.Edit className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setDeleteModal({ open: true, type: 'product', productId: item.id, fileIndex: -1, name: item.title });
                            }}
                            className="p-1.5 rounded-lg hover:bg-red-100 dark:hover:bg-red-900/30 text-slate-400 hover:text-red-500 transition"
                            title="Hapus Produk"
                          >
                            <Icons.Trash className="w-4 h-4" />
                          </button>
                          <Icons.ChevronRight
                            className={`w-4 h-4 text-slate-400 transition-transform ${
                              expandedProduct === item.id ? 'rotate-90' : ''
                            }`}
                          />
                        </div>
                      </div>

                      {expandedProduct === item.id && (
                        <div className="border-t dark:border-slate-700 bg-slate-50 dark:bg-slate-900 p-3 space-y-2">
                          {item.files.map((file, idx) => {
                            const storage = getStorageIcon(file);
                            return (
                              <div
                                key={file.id ?? idx}
                                className="flex items-center justify-between bg-white dark:bg-slate-800 rounded-lg p-2 text-sm"
                              >
                                <div className="flex items-center gap-2 min-w-0 flex-1">
                                  <span title={storage.title}>{storage.icon}</span>
                                  <span className={`text-[10px] px-1.5 py-0.5 rounded ${fileTypeMap[file.type]?.badge || 'bg-slate-100'}`}>
                                    {fileTypeMap[file.type]?.label || file.type}
                                  </span>
                                  <span className="truncate text-xs">{file.name}</span>
                                </div>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setDeleteModal({
                                      open: true,
                                      type: 'file',
                                      productId: item.id,
                                      fileIndex: idx,
                                      fileId: file.id,
                                      name: file.name,
                                    })
                                  }
                                  className="p-1 rounded hover:bg-red-100 dark:hover:bg-red-900/30 text-slate-400 hover:text-red-500 transition flex-shrink-0"
                                  title="Hapus File"
                                >
                                  <Icons.Trash className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            );
                          })}
                          {item.files.length === 0 && (
                            <p className="text-xs text-slate-400 text-center py-2">Tidak ada file</p>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                  {filteredItems.length === 0 && (
                    <p className="text-center text-slate-400 py-8 text-sm">Tidak ada produk ditemukan</p>
                  )}
                </div>
              </div>
            )}

            {/* ANALYTICS TAB */}
            {activeTab === 'analytics' && (
              <AnalyticsDashboard
                onQuickAddTopic={(topic) => {
                  setUploadMode('new');
                  setFormData((prev) => ({ ...prev, title: topic }));
                  setActiveTab('upload');
                }}
              />
            )}

            {/* SETTINGS TAB */}
            {activeTab === 'settings' && (
              <div className="space-y-4">
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setSettingsTab('categories')}
                    className={`flex-1 py-2 px-3 rounded-lg text-sm font-medium transition ${
                      settingsTab === 'categories'
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    🏷️ Kategori ({categories.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setSettingsTab('fileTypes')}
                    className={`flex-1 py-2 px-3 rounded-lg text-sm font-medium transition ${
                      settingsTab === 'fileTypes'
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    📄 Tipe File ({fileTypes.length})
                  </button>
                </div>

                {settingsTab === 'categories' ? (
                  <div className="space-y-4">
                    <div className="bg-slate-50 dark:bg-slate-900 p-3 rounded-lg space-y-2">
                      <p className="text-xs font-bold uppercase">Tambah Kategori Baru</p>
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          placeholder="ID (contoh: drainage)"
                          value={newCategory.id}
                          onChange={(e) =>
                            setNewCategory({ ...newCategory, id: e.target.value.toLowerCase().replace(/\s+/g, '-') })
                          }
                          className="p-2 rounded border text-sm dark:bg-slate-700 dark:border-slate-600"
                        />
                        <input
                          type="text"
                          placeholder="Nama kategori"
                          value={newCategory.name}
                          onChange={(e) => setNewCategory({ ...newCategory, name: e.target.value })}
                          className="p-2 rounded border text-sm dark:bg-slate-700 dark:border-slate-600"
                        />
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs">Warna:</span>
                        <div className="flex gap-1.5 flex-wrap">
                          {CATEGORY_COLOR_OPTIONS.map((color) => (
                            <button
                              key={color}
                              type="button"
                              onClick={() => setNewCategory({ ...newCategory, color })}
                              className={`w-5 h-5 rounded-full ${color} ${
                                newCategory.color === color ? 'ring-2 ring-offset-1 ring-blue-500' : ''
                              }`}
                            />
                          ))}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={handleAddCategory}
                        disabled={isProcessing}
                        className="w-full py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg text-sm font-medium disabled:opacity-50"
                      >
                        {isProcessing ? '⏳ Menyimpan...' : '➕ Tambah Kategori'}
                      </button>
                    </div>

                    <div className="space-y-2 max-h-[250px] overflow-y-auto">
                      {categories.map((cat) => (
                        <div
                          key={cat.id}
                          className="flex items-center justify-between bg-white dark:bg-slate-800 p-2 rounded-lg border dark:border-slate-700"
                        >
                          <div className="flex items-center gap-2">
                            <span className={`w-4 h-4 rounded-full ${cat.color || 'bg-slate-500'}`} />
                            <span className="text-sm font-medium">{cat.name}</span>
                            <span className="text-xs text-slate-400">({cat.id})</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleDeleteCategory(cat.id)}
                            disabled={isProcessing}
                            className="p-1 rounded hover:bg-red-100 dark:hover:bg-red-900/30 text-slate-400 hover:text-red-500 transition disabled:opacity-50"
                            title="Hapus Kategori"
                          >
                            <Icons.Trash className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="bg-slate-50 dark:bg-slate-900 p-3 rounded-lg space-y-2">
                      <p className="text-xs font-bold uppercase">Tambah Tipe File Baru</p>
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          placeholder="ID (contoh: tutorial)"
                          value={newFileType.id}
                          onChange={(e) =>
                            setNewFileType({ ...newFileType, id: e.target.value.toLowerCase().replace(/\s+/g, '-') })
                          }
                          className="p-2 rounded border text-sm dark:bg-slate-700 dark:border-slate-600"
                        />
                        <input
                          type="text"
                          placeholder="Label tampilan"
                          value={newFileType.label}
                          onChange={(e) => setNewFileType({ ...newFileType, label: e.target.value })}
                          className="p-2 rounded border text-sm dark:bg-slate-700 dark:border-slate-600"
                        />
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs">Icon:</span>
                        <input
                          type="text"
                          value={newFileType.icon}
                          onChange={(e) => setNewFileType({ ...newFileType, icon: e.target.value })}
                          className="w-12 p-1 rounded border text-center dark:bg-slate-700 dark:border-slate-600"
                        />
                        <span className="text-xs">Badge:</span>
                        <select
                          value={newFileType.badge}
                          onChange={(e) => setNewFileType({ ...newFileType, badge: e.target.value })}
                          className="flex-1 p-1.5 rounded border text-sm dark:bg-slate-700 dark:border-slate-600"
                        >
                          {FILE_BADGE_OPTIONS.map((b) => (
                            <option key={b} value={b}>{b}</option>
                          ))}
                        </select>
                      </div>
                      <button
                        type="button"
                        onClick={handleAddFileType}
                        disabled={isProcessing}
                        className="w-full py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg text-sm font-medium disabled:opacity-50"
                      >
                        {isProcessing ? '⏳ Menyimpan...' : '➕ Tambah Tipe File'}
                      </button>
                    </div>

                    <div className="space-y-2 max-h-[250px] overflow-y-auto">
                      {fileTypes.map((ft) => (
                        <div
                          key={ft.id}
                          className="flex items-center justify-between bg-white dark:bg-slate-800 p-2 rounded-lg border dark:border-slate-700"
                        >
                          <div className="flex items-center gap-2">
                            <span>{ft.icon}</span>
                            <span className={`text-xs px-1.5 py-0.5 rounded ${ft.badge}`}>{ft.label}</span>
                            <span className="text-xs text-slate-400">({ft.id})</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleDeleteFileType(ft.id)}
                            disabled={isProcessing}
                            className="p-1 rounded hover:bg-red-100 dark:hover:bg-red-900/30 text-slate-400 hover:text-red-500 transition disabled:opacity-50"
                            title="Hapus Tipe File"
                          >
                            <Icons.Trash className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Edit Product Modal */}
      {editProduct && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white dark:bg-slate-800 rounded-xl shadow-2xl w-full max-w-md p-6 border border-slate-200 dark:border-slate-700">
            <h4 className="font-bold text-lg mb-4">✏️ Edit Produk</h4>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold uppercase mb-1">Judul</label>
                <input
                  type="text"
                  value={editFormData.title}
                  onChange={(e) => setEditFormData({ ...editFormData, title: e.target.value })}
                  className="w-full p-2 rounded border dark:bg-slate-700 dark:border-slate-600 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase mb-1">Kategori</label>
                <select
                  value={editFormData.category}
                  onChange={(e) => setEditFormData({ ...editFormData, category: e.target.value })}
                  className="w-full p-2 rounded border dark:bg-slate-700 dark:border-slate-600 text-sm"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold uppercase mb-1">Subkategori</label>
                <input
                  type="text"
                  value={editFormData.subcategory}
                  onChange={(e) => setEditFormData({ ...editFormData, subcategory: e.target.value })}
                  className="w-full p-2 rounded border dark:bg-slate-700 dark:border-slate-600 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase mb-1">Deskripsi</label>
                <textarea
                  rows={3}
                  value={editFormData.description}
                  onChange={(e) => setEditFormData({ ...editFormData, description: e.target.value })}
                  className="w-full p-2 rounded border dark:bg-slate-700 dark:border-slate-600 text-sm"
                />
              </div>
              <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={editFormData.highlight}
                  onChange={(e) => setEditFormData({ ...editFormData, highlight: e.target.checked })}
                  className="rounded text-red-600"
                />
                <span>⭐ Tandai sebagai Produk Unggulan</span>
              </label>
            </div>
            <div className="flex gap-3 mt-5">
              <button
                type="button"
                onClick={() => setEditProduct(null)}
                disabled={isProcessing}
                className="flex-1 py-2.5 px-4 rounded-lg border border-slate-300 dark:border-slate-600 font-medium hover:bg-slate-50 dark:hover:bg-slate-700 transition disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleSaveEditProduct}
                disabled={isProcessing}
                className="flex-1 py-2.5 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-medium transition disabled:opacity-50"
              >
                {isProcessing ? '⏳ Menyimpan...' : '💾 Simpan'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
