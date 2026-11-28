import type { VercelRequest, VercelResponse } from '@vercel/node';
import { requireAdmin } from '../_lib/auth.js';
import { recordAuditLog } from '../_lib/analytics.js';
import {
  addFileToProduct,
  createProduct,
  deleteFileFromProduct,
  deleteProduct,
  updateProduct,
  type ProductFile,
} from '../_lib/db.js';

function parseBody<T>(req: VercelRequest): T {
  return (typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {}) as T;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const admin = requireAdmin(req, res);
  if (!admin) return;

  try {
    if (req.method === 'POST') {
      const body = parseBody<{
        action?: 'create' | 'add-file';
        productId?: number;
        title?: string;
        category?: string;
        subcategory?: string | null;
        description?: string;
        tags?: string[];
        highlight?: boolean;
        file?: ProductFile | null;
      }>(req);

      if (body.action === 'add-file') {
        if (!body.productId || !body.file) {
          return res.status(400).json({ success: false, message: 'productId dan file wajib diisi.' });
        }
        const data = await addFileToProduct(Number(body.productId), body.file);
        await recordAuditLog({
          actorUsername: admin.username,
          actorName: admin.name,
          action: 'ADD_FILE',
          targetType: 'file',
          targetName: body.file.name,
          details: `Ditambahkan ke produk #${body.productId}`,
        });
        return res.status(200).json({ success: true, data });
      }

      if (!body.title?.trim() || !body.category?.trim()) {
        return res.status(400).json({ success: false, message: 'Nama produk dan kategori wajib diisi.' });
      }

      const data = await createProduct({
        title: body.title.trim(),
        category: body.category.trim(),
        subcategory: body.subcategory?.trim() || null,
        description: (body.description || '').trim(),
        tags: Array.isArray(body.tags) && body.tags.length > 0 ? body.tags : [body.category.trim()],
        highlight: Boolean(body.highlight),
        file: body.file || null,
      });

      await recordAuditLog({
        actorUsername: admin.username,
        actorName: admin.name,
        action: 'CREATE_PRODUCT',
        targetType: 'product',
        targetName: body.title.trim(),
        details: `Kategori: ${body.category.trim()}`,
      });

      return res.status(201).json({ success: true, data });
    }

    if (req.method === 'PATCH') {
      const body = parseBody<{
        productId?: number;
        title?: string;
        category?: string;
        subcategory?: string | null;
        description?: string;
        highlight?: boolean;
        tags?: string[];
      }>(req);

      if (!body.productId) {
        return res.status(400).json({ success: false, message: 'productId wajib diisi.' });
      }

      const data = await updateProduct(Number(body.productId), {
        ...(body.title !== undefined ? { title: body.title.trim() } : {}),
        ...(body.category !== undefined ? { category: body.category.trim() } : {}),
        ...(body.subcategory !== undefined ? { subcategory: body.subcategory?.trim() || null } : {}),
        ...(body.description !== undefined ? { description: body.description.trim() } : {}),
        ...(body.highlight !== undefined ? { highlight: Boolean(body.highlight) } : {}),
        ...(Array.isArray(body.tags) ? { tags: body.tags } : {}),
      });

      await recordAuditLog({
        actorUsername: admin.username,
        actorName: admin.name,
        action: 'UPDATE_PRODUCT',
        targetType: 'product',
        targetName: body.title?.trim() || `Produk #${body.productId}`,
        details: body.category ? `Kategori: ${body.category}` : undefined,
      });

      return res.status(200).json({ success: true, data });
    }

    if (req.method === 'DELETE') {
      const body = parseBody<{
        type?: 'product' | 'file';
        productId?: number;
        fileIndex?: number;
        fileId?: number;
      }>(req);

      if (!body.productId) {
        return res.status(400).json({ success: false, message: 'productId wajib diisi.' });
      }

      const isFile = body.type === 'file';
      const data = isFile
        ? await deleteFileFromProduct(Number(body.productId), Number(body.fileIndex ?? -1), body.fileId)
        : await deleteProduct(Number(body.productId));

      await recordAuditLog({
        actorUsername: admin.username,
        actorName: admin.name,
        action: isFile ? 'DELETE_FILE' : 'DELETE_PRODUCT',
        targetType: isFile ? 'file' : 'product',
        targetName: isFile ? `File #${(body.fileIndex ?? 0) + 1} (Produk #${body.productId})` : `Produk #${body.productId}`,
      });

      return res.status(200).json({ success: true, data });
    }

    res.setHeader('Allow', 'POST, PATCH, DELETE');
    return res.status(405).json({ success: false, message: 'Method not allowed.' });
  } catch (error) {
    console.error('Admin products API error:', error);
    return res.status(400).json({
      success: false,
      message: error instanceof Error ? error.message : 'Gagal memproses data produk.',
    });
  }
}
