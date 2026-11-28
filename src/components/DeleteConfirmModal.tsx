import { Icons } from './Icons';

interface DeleteConfirmModalProps {
  isOpen: boolean;
  itemName: string;
  isDeleting: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

export function DeleteConfirmModal({
  isOpen,
  itemName,
  isDeleting,
  onClose,
  onConfirm,
}: DeleteConfirmModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="bg-white dark:bg-slate-800 rounded-xl shadow-2xl w-full max-w-sm p-6 border border-slate-200 dark:border-slate-700">
        <div className="text-center mb-4">
          <div className="w-14 h-14 rounded-full bg-red-100 dark:bg-red-900/30 flex items-center justify-center mx-auto mb-3 text-red-600">
            <Icons.Trash className="w-7 h-7" />
          </div>
          <h4 className="font-bold text-lg mb-2">Hapus Item?</h4>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Anda akan menghapus:{' '}
            <strong className="text-slate-700 dark:text-slate-200">{itemName}</strong>
          </p>
          <p className="text-xs text-red-500 mt-2">Tindakan ini tidak dapat dibatalkan!</p>
        </div>
        <div className="flex gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={isDeleting}
            className="flex-1 py-2.5 px-4 rounded-lg border border-slate-300 dark:border-slate-600 font-medium hover:bg-slate-50 dark:hover:bg-slate-700 transition disabled:opacity-50"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isDeleting}
            className="flex-1 py-2.5 px-4 rounded-lg bg-red-600 hover:bg-red-700 text-white font-medium transition disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {isDeleting ? (
              <>
                <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent" />
                <span>Menghapus...</span>
              </>
            ) : (
              '🗑️ Hapus'
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
