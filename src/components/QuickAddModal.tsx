import { useEffect, useState, type DragEvent, type FormEvent } from 'react';
import { api } from '../services/api';
import type { Category, DatabasePayload, FileType, ProductFile } from '../types/database';
import {
  cleanTitleFromFileName,
  detectFileTypeFromName,
  extractGoogleDriveId,
  formatFileSize,
} from '../utils/fileDetect';
import { Icons } from './Icons';

interface QuickAddModalProps {
  isOpen: boolean;
  categories: Category[];
  fileTypes: FileType[];
  storageBackend: 'supabase' | 'github';
  maxDirectUploadMB: number;
  onClose: () => void;
  onDatabaseUpdated: (db: DatabasePayload) => void;
  onNotify: (type: 'success' | 'error' | 'info', message: string) => void;
}

export function QuickAddModal({
  isOpen,
  categories,
  fileTypes,
  storageBackend,
  maxDirectUploadMB,
  onClose,
  onDatabaseUpdated,
  onNotify,
}: QuickAddModalProps) {
  const [sourceMode, setSourceMode] = useState<'upload' | 'gdrive'>('upload');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState(categories[0]?.id || 'geogrid');
  const [subcategory, setSubcategory] = useState('');
  const [description, setDescription] = useState('');
  const [fileType, setFileType] = useState('brosur');
  const [file, setFile] = useState<File | null>(null);
  const [gdriveInput, setGdriveInput] = useState('');
  const [gdriveFileName, setGdriveFileName] = useState('');
  const [gdriveFileSize, setGdriveFileSize] = useState('');

  const [isDragging, setIsDragging] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [statusLog, setStatusLog] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (categories.length > 0 && !categories.some((c) => c.id === category)) {
      setCategory(categories[0].id);
    }
  }, [categories, category]);

  if (!isOpen) return null;

  const resetForm = () => {
    setTitle('');
    setSubcategory('');
    setDescription('');
    setFileType('brosur');
    setFile(null);
    setGdriveInput('');
    setGdriveFileName('');
    setGdriveFileSize('');
    setStatusLog('');
    setErrorMsg('');
  };

  const handleFileSelected = (selected: File) => {
    const cleanName = cleanTitleFromFileName(selected.name);
    const detected = detectFileTypeFromName(selected.name);
    setFile(selected);
    setErrorMsg('');
    if (!title) setTitle(cleanName);
    setFileType(detected);
    if (!description) setDescription(`Dokumentasi ${cleanName} untuk material geosintetik.`);
  };

  const handleDragOver = (e: DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDrop = (e: DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const dropped = e.dataTransfer.files?.[0];
    if (dropped) handleFileSelected(dropped);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setStatusLog('');

    if (!title.trim()) {
      setErrorMsg('Nama produk wajib diisi.');
      return;
    }

    setIsSaving(true);
    try {
      let attachedFile: ProductFile | null = null;

      if (sourceMode === 'upload' && file) {
        setStatusLog(`⬆️ Mengupload "${file.name}" ke server (${storageBackend === 'supabase' ? 'Supabase Storage' : 'GitHub'})...`);
        const uploaded = await api.uploadDocument(file, storageBackend);
        attachedFile = {
          name: file.name,
          path: uploaded.path,
          type: fileType,
          size: formatFileSize(file.size),
          gdriveId: '',
          ...(uploaded.storageUrl ? { storageUrl: uploaded.storageUrl } : {}),
        };
      } else if (sourceMode === 'gdrive' && gdriveInput.trim()) {
        const gdriveId = extractGoogleDriveId(gdriveInput);
        const name = gdriveFileName.trim() || `${title.trim()}.pdf`;
        attachedFile = {
          name,
          path: `Assets/GDrive/${name}`,
          type: fileType,
          size: gdriveFileSize.trim() || '-',
          gdriveId,
        };
      }

      setStatusLog('📝 Menyimpan materi ke database...');
      const updatedDb = await api.createProduct({
        title: title.trim(),
        category,
        subcategory: subcategory.trim() || null,
        description: description.trim() || `Dokumentasi ${title.trim()}.`,
        tags: [category, fileType],
        highlight: false,
        file: attachedFile,
      });

      onDatabaseUpdated(updatedDb);
      onNotify('success', `Materi "${title.trim()}" berhasil ditambahkan ke database!`);
      resetForm();
      onClose();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal menyimpan materi.';
      setErrorMsg(msg);
      setStatusLog('');
      onNotify('error', msg);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
      <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl w-full max-w-xl overflow-hidden border border-slate-200 dark:border-slate-700">
        {/* Header */}
        <div className="p-4 px-6 border-b dark:border-slate-700 flex justify-between items-center bg-gradient-to-r from-red-600 to-red-700 text-white">
          <div className="flex items-center gap-2">
            <Icons.Plus className="w-5 h-5" />
            <h3 className="font-extrabold text-base tracking-wide">Tambah Materi / Produk Baru</h3>
          </div>
          <button type="button" onClick={onClose} className="text-white/80 hover:text-white" aria-label="Tutup">
            <Icons.X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[82vh] overflow-y-auto">
          {/* Visible Status & Error Logs (Fixed from v1 where saveLog was never rendered) */}
          {errorMsg && (
            <div className="p-3 rounded-xl bg-red-50 dark:bg-red-900/30 border border-red-300 dark:border-red-700 text-red-700 dark:text-red-300 text-xs font-semibold">
              ❌ {errorMsg}
            </div>
          )}

          {statusLog && !errorMsg && (
            <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-900/30 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 text-xs font-semibold flex items-center gap-2">
              <div className="animate-spin rounded-full h-3.5 w-3.5 border-2 border-blue-600 border-t-transparent flex-shrink-0" />
              <span>{statusLog}</span>
            </div>
          )}

          {/* Source Mode Switcher */}
          <div className="flex gap-2 p-1 bg-slate-100 dark:bg-slate-900 rounded-xl">
            <button
              type="button"
              onClick={() => setSourceMode('upload')}
              className={`flex-1 py-2 px-3 rounded-lg text-xs font-bold transition ${
                sourceMode === 'upload'
                  ? 'bg-white dark:bg-slate-800 text-red-600 dark:text-red-400 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              ⬆️ Upload File (Maks {maxDirectUploadMB} MB)
            </button>
            <button
              type="button"
              onClick={() => setSourceMode('gdrive')}
              className={`flex-1 py-2 px-3 rounded-lg text-xs font-bold transition ${
                sourceMode === 'gdrive'
                  ? 'bg-white dark:bg-slate-800 text-red-600 dark:text-red-400 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              ☁️ Tautan Google Drive (File Besar)
            </button>
          </div>

          {sourceMode === 'upload' ? (
            <div>
              <label className="block text-xs font-bold uppercase text-slate-500 dark:text-slate-400 mb-1.5">
                File Berkas (PDF / PPT / DOC)
              </label>
              <div
                onDragOver={handleDragOver}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                className={`border-2 border-dashed rounded-xl p-5 text-center transition relative cursor-pointer ${
                  isDragging
                    ? 'border-red-500 bg-red-50/50 dark:bg-red-950/20'
                    : file
                      ? 'border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/20'
                      : 'border-slate-300 dark:border-slate-600 hover:border-slate-400'
                }`}
              >
                <input
                  type="file"
                  accept=".pdf,.ppt,.pptx,.doc,.docx"
                  onChange={(e) => e.target.files?.[0] && handleFileSelected(e.target.files[0])}
                  className="absolute inset-0 opacity-0 cursor-pointer"
                />
                <Icons.Upload className={`w-8 h-8 mx-auto mb-2 ${file ? 'text-emerald-600' : 'text-slate-400'}`} />
                {file ? (
                  <div>
                    <p className="text-sm font-bold text-emerald-700 dark:text-emerald-400">{file.name}</p>
                    <p className="text-xs text-slate-400 mt-0.5">{formatFileSize(file.size)} • Terpilih & Terdeteksi</p>
                  </div>
                ) : (
                  <div>
                    <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                      Tarik & Lepas file ke sini, atau klik untuk memilih
                    </p>
                    <p className="text-xs text-slate-400 mt-1">
                      Batas upload langsung: {maxDirectUploadMB} MB ({storageBackend === 'supabase' ? 'Supabase Storage' : 'Mode GitHub'})
                    </p>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700">
              <div>
                <label className="block text-xs font-bold uppercase text-slate-500 dark:text-slate-400 mb-1">
                  Link atau ID Google Drive
                </label>
                <input
                  type="text"
                  placeholder="https://drive.google.com/file/d/1ABC.../view atau langsung ID-nya"
                  value={gdriveInput}
                  onChange={(e) => setGdriveInput(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-600 dark:bg-slate-700 text-sm"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold uppercase text-slate-500 dark:text-slate-400 mb-1">
                    Nama File Tampilan
                  </label>
                  <input
                    type="text"
                    placeholder="Brosur Produk.pdf"
                    value={gdriveFileName}
                    onChange={(e) => setGdriveFileName(e.target.value)}
                    className="w-full p-2 rounded-lg border border-slate-300 dark:border-slate-600 dark:bg-slate-700 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase text-slate-500 dark:text-slate-400 mb-1">
                    Ukuran (Opsional)
                  </label>
                  <input
                    type="text"
                    placeholder="12.5 MB"
                    value={gdriveFileSize}
                    onChange={(e) => setGdriveFileSize(e.target.value)}
                    className="w-full p-2 rounded-lg border border-slate-300 dark:border-slate-600 dark:bg-slate-700 text-sm"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Product Title */}
          <div>
            <label className="block text-xs font-bold uppercase text-slate-500 dark:text-slate-400 mb-1">
              Nama Produk / Material
            </label>
            <input
              required
              type="text"
              placeholder="Contoh: Tensar TriAx TX160"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-600 dark:bg-slate-700 text-sm font-medium focus:ring-2 focus:ring-red-500 focus:outline-none"
            />
          </div>

          {/* Category & FileType */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold uppercase text-slate-500 dark:text-slate-400 mb-1">
                Kategori Utama
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-600 dark:bg-slate-700 text-sm font-medium focus:ring-2 focus:ring-red-500 focus:outline-none"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-slate-500 dark:text-slate-400 mb-1">
                Tipe Dokumen
              </label>
              <select
                value={fileType}
                onChange={(e) => setFileType(e.target.value)}
                className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-600 dark:bg-slate-700 text-sm font-medium focus:ring-2 focus:ring-red-500 focus:outline-none"
              >
                {fileTypes.map((ft) => (
                  <option key={ft.id} value={ft.id}>
                    {ft.icon} {ft.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Subcategory */}
          <div>
            <label className="block text-xs font-bold uppercase text-slate-500 dark:text-slate-400 mb-1">
              Subkategori (Opsional)
            </label>
            <input
              type="text"
              placeholder="Contoh: Triaxial Geogrid / Drainage"
              value={subcategory}
              onChange={(e) => setSubcategory(e.target.value)}
              className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-600 dark:bg-slate-700 text-sm font-medium"
            />
          </div>

          {/* Description */}
          <div>
            <label className="block text-xs font-bold uppercase text-slate-500 dark:text-slate-400 mb-1">
              Deskripsi Singkat Produk
            </label>
            <textarea
              rows={2}
              placeholder="Penjelasan fungsi atau aplikasi produk..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-600 dark:bg-slate-700 text-sm font-medium"
            />
          </div>

          {/* Submit */}
          <div className="pt-3 border-t dark:border-slate-700">
            <button
              type="submit"
              disabled={isSaving}
              className="w-full py-3.5 bg-gradient-to-r from-red-600 to-red-700 hover:from-red-700 hover:to-red-800 text-white rounded-xl font-extrabold shadow-lg shadow-red-500/25 transition-all flex items-center justify-center gap-2 text-sm disabled:opacity-50"
            >
              {isSaving ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent" />
                  <span>Menyimpan ke Server...</span>
                </>
              ) : (
                <span>🚀 Simpan & Publikasikan ke Database</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
