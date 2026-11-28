import type { ProductFile } from '../types/database';

const GDRIVE_MAIN_FOLDER = '1ED8mMfEQHKM0wlOZBD9adW4F-8KJk96m';

export interface FilePreviewInfo {
  embedUrl: string | null;
  openUrl: string;
  downloadUrl: string;
  sourceLabel: string;
  isEmbeddable: boolean;
}

export function detectFileTypeFromName(fileName: string): string {
  const lower = fileName.toLowerCase();
  if (lower.includes('spec') || lower.includes('spesifikasi') || lower.includes('tds') || lower.includes('datasheet')) {
    return 'spesifikasi';
  }
  if (lower.includes('metode') || lower.includes('install') || lower.includes('pemasangan') || lower.includes('guideline')) {
    return 'metode';
  }
  if (lower.includes('uji') || lower.includes('test') || lower.includes('lab')) {
    return 'hasil-uji';
  }
  if (lower.includes('sertifikat') || lower.includes('cert') || lower.includes('tkdn')) {
    return 'sertifikasi';
  }
  if (lower.includes('case') || lower.includes('studi') || lower.includes('history')) {
    return 'case-history';
  }
  if (lower.includes('pres') || lower.includes('presentasi') || lower.includes('ppt')) {
    return 'presentasi';
  }
  return 'brosur';
}

export function cleanTitleFromFileName(fileName: string): string {
  return fileName
    .replace(/\.(pdf|pptx?|docx?)$/i, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '-';
  const mb = bytes / (1024 * 1024);
  if (mb >= 0.1) return `${mb.toFixed(1)} MB`;
  const kb = bytes / 1024;
  return `${Math.max(1, Math.round(kb))} KB`;
}

/**
 * Extracts Google Drive file ID from either a full Drive URL or a raw ID string.
 */
export function extractGoogleDriveId(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return '';
  const matchD = trimmed.match(/\/d\/([a-zA-Z0-9_-]{10,})/);
  if (matchD?.[1]) return matchD[1];
  const matchId = trimmed.match(/[?&]id=([a-zA-Z0-9_-]{10,})/);
  if (matchId?.[1]) return matchId[1];
  return trimmed;
}

/**
 * Returns a stable key uniquely identifying a file within a product.
 */
export function getProductFileKey(productId: number, file: ProductFile): string {
  return `${productId}::${file.gdriveId || file.storageUrl || file.path || file.name}`;
}

/**
 * Resolves embed preview URL, direct open URL, and download URL for a catalog file.
 */
export function getFilePreviewInfo(file: ProductFile): FilePreviewInfo {
  const isPdf = /\.pdf$/i.test(file.name) || /\.pdf$/i.test(file.path);

  if (file.storageUrl) {
    const embedUrl = isPdf
      ? `${file.storageUrl}#toolbar=1&navpanes=0`
      : `https://docs.google.com/gview?embedded=true&url=${encodeURIComponent(file.storageUrl)}`;
    return {
      embedUrl,
      openUrl: file.storageUrl,
      downloadUrl: file.storageUrl,
      sourceLabel: 'Cloud Storage',
      isEmbeddable: true,
    };
  }

  if (file.gdriveId) {
    const id = encodeURIComponent(file.gdriveId);
    return {
      embedUrl: `https://drive.google.com/file/d/${id}/preview`,
      openUrl: `https://drive.google.com/file/d/${id}/view`,
      downloadUrl: `https://drive.google.com/uc?export=download&id=${id}`,
      sourceLabel: 'Google Drive',
      isEmbeddable: true,
    };
  }

  if (file.path && file.path.startsWith('Assets/')) {
    const proxyUrl = `/api/files?path=${encodeURIComponent(file.path)}`;
    return {
      embedUrl: isPdf ? `${proxyUrl}#toolbar=1&navpanes=0` : null,
      openUrl: proxyUrl,
      downloadUrl: proxyUrl,
      sourceLabel: 'Server Internal',
      isEmbeddable: isPdf,
    };
  }

  const fileName = (file.path || file.name).split('/').pop() || file.name;
  const fallbackUrl = `https://drive.google.com/drive/folders/${GDRIVE_MAIN_FOLDER}?q=${encodeURIComponent(fileName)}`;
  return {
    embedUrl: null,
    openUrl: fallbackUrl,
    downloadUrl: fallbackUrl,
    sourceLabel: 'Folder Google Drive',
    isEmbeddable: false,
  };
}

/**
 * Returns the best external shareable URL for WhatsApp / client sharing.
 */
export function getShareableFileUrl(file: ProductFile): string {
  const info = getFilePreviewInfo(file);
  if (info.openUrl.startsWith('http')) {
    return info.openUrl;
  }
  if (typeof window !== 'undefined') {
    return `${window.location.origin}${info.openUrl}`;
  }
  return info.openUrl;
}

export function openProductFile(file: ProductFile): void {
  const info = getFilePreviewInfo(file);
  window.open(info.openUrl, '_blank', 'noopener,noreferrer');
}
