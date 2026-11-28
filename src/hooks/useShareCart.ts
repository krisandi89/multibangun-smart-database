import { useCallback, useEffect, useState } from 'react';
import type { ProductFile, ProductItem } from '../types/database';
import { getProductFileKey, getShareableFileUrl } from '../utils/fileDetect';

export interface ShareCartItem {
  key: string;
  productId: number;
  productTitle: string;
  category: string;
  file: ProductFile;
}

const STORAGE_KEY = 'mb_share_cart_v2';

export function useShareCart() {
  const [items, setItems] = useState<ShareCartItem[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? (JSON.parse(saved) as ShareCartItem[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Ignore storage quota errors
    }
  }, [items]);

  const isInCart = useCallback(
    (productId: number, file: ProductFile) => {
      const key = getProductFileKey(productId, file);
      return items.some((entry) => entry.key === key);
    },
    [items]
  );

  const toggleFile = useCallback((product: ProductItem, file: ProductFile): boolean => {
    const key = getProductFileKey(product.id, file);
    let added = false;
    setItems((prev) => {
      const exists = prev.some((entry) => entry.key === key);
      if (exists) {
        added = false;
        return prev.filter((entry) => entry.key !== key);
      }
      added = true;
      return [
        ...prev,
        {
          key,
          productId: product.id,
          productTitle: product.title,
          category: product.category,
          file,
        },
      ];
    });
    return added;
  }, []);

  const addAllProductFiles = useCallback((product: ProductItem): number => {
    let addedCount = 0;
    setItems((prev) => {
      const existingKeys = new Set(prev.map((i) => i.key));
      const additions: ShareCartItem[] = [];
      for (const file of product.files) {
        const key = getProductFileKey(product.id, file);
        if (!existingKeys.has(key)) {
          existingKeys.add(key);
          additions.push({
            key,
            productId: product.id,
            productTitle: product.title,
            category: product.category,
            file,
          });
        }
      }
      addedCount = additions.length;
      return additions.length > 0 ? [...prev, ...additions] : prev;
    });
    return addedCount;
  }, []);

  const removeItem = useCallback((key: string) => {
    setItems((prev) => prev.filter((entry) => entry.key !== key));
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
  }, []);

  const buildWhatsAppMessage = useCallback(
    (options: { clientName?: string; note?: string; senderName?: string }) => {
      const lines: string[] = [];
      const greeting = options.clientName?.trim()
        ? `Halo *${options.clientName.trim()}*,`
        : 'Halo Bapak/Ibu,';

      lines.push(greeting);
      lines.push(
        'Berikut saya kirimkan paket dokumentasi produk geosintetik dari *PT. Multibangun Rekatama Patria*:'
      );
      lines.push('');

      // Group items by product for clean, professional formatting
      const grouped = new Map<string, ShareCartItem[]>();
      for (const item of items) {
        const group = grouped.get(item.productTitle) || [];
        group.push(item);
        grouped.set(item.productTitle, group);
      }

      let productIdx = 1;
      for (const [productTitle, entries] of grouped.entries()) {
        lines.push(`*${productIdx}. ${productTitle}*`);
        for (const entry of entries) {
          const cleanName = entry.file.name.replace(/\.pdf$/i, '');
          const sizeTag = entry.file.size && entry.file.size !== '-' ? ` (${entry.file.size})` : '';
          const url = getShareableFileUrl(entry.file);
          lines.push(`   • ${cleanName}${sizeTag}`);
          lines.push(`     ${url}`);
        }
        lines.push('');
        productIdx++;
      }

      if (options.note?.trim()) {
        lines.push(`*Catatan:* ${options.note.trim()}`);
        lines.push('');
      }

      lines.push(
        'Jika membutuhkan diskusi teknis, perhitungan desain, atau penawaran harga, silakan hubungi saya kembali.'
      );
      if (options.senderName?.trim()) {
        lines.push(`Salam,\n*${options.senderName.trim()}* — PT. Multibangun Rekatama Patria`);
      } else {
        lines.push('Terima kasih — *PT. Multibangun Rekatama Patria*');
      }

      return lines.join('\n');
    },
    [items]
  );

  return {
    items,
    count: items.length,
    isInCart,
    toggleFile,
    addAllProductFiles,
    removeItem,
    clearCart,
    buildWhatsAppMessage,
  };
}
