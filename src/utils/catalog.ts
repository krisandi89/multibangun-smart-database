import type { Category, FileType } from '../types/database';

export interface CategoryMeta {
  label: string;
  color: string;
}

export interface FileTypeMeta {
  label: string;
  badge: string;
  icon: string;
}

export const CATEGORY_COLOR_OPTIONS = [
  'bg-slate-600',
  'bg-blue-600',
  'bg-emerald-600',
  'bg-purple-600',
  'bg-amber-600',
  'bg-green-600',
  'bg-orange-600',
  'bg-cyan-600',
  'bg-rose-600',
  'bg-indigo-600',
  'bg-pink-600',
  'bg-teal-600',
] as const;

export const FILE_BADGE_OPTIONS = [
  'badge-brosur',
  'badge-spesifikasi',
  'badge-metode',
  'badge-hasil-uji',
  'badge-sertifikasi',
  'badge-case-history',
  'badge-presentasi',
] as const;

/**
 * Dynamically builds lookup map from database categories so newly added
 * categories (like drainage, monitoring, etc.) automatically use their configured color & label.
 */
export function buildCategoryMap(categories: Category[]): Record<string, CategoryMeta> {
  const map: Record<string, CategoryMeta> = {};
  for (const cat of categories) {
    map[cat.id] = {
      label: cat.name,
      color: cat.color || 'bg-slate-600',
    };
  }
  return map;
}

/**
 * Dynamically builds lookup map from database fileTypes so newly added
 * document types (like case-study, metode-pemasangan) render with proper badge & icon.
 */
export function buildFileTypeMap(fileTypes: FileType[]): Record<string, FileTypeMeta> {
  const map: Record<string, FileTypeMeta> = {};
  for (const ft of fileTypes) {
    map[ft.id] = {
      label: ft.label,
      badge: ft.badge || 'badge-brosur',
      icon: ft.icon || '📄',
    };
  }
  return map;
}
