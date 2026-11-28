import type { VercelRequest, VercelResponse } from '@vercel/node';
import { requireAdmin } from '../_lib/auth.js';
import { recordAuditLog } from '../_lib/analytics.js';
import { addCategory, deleteCategory } from '../_lib/db.js';

function parseBody<T>(req: VercelRequest): T {
  return (typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {}) as T;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const admin = requireAdmin(req, res);
  if (!admin) return;

  try {
    if (req.method === 'POST') {
      const body = parseBody<{ id?: string; name?: string; color?: string; icon?: string }>(req);
      const id = (body.id || '').trim().toLowerCase().replace(/[^a-z0-9-]+/g, '-');
      const name = (body.name || '').trim();

      if (!id || !name) {
        return res.status(400).json({ success: false, message: 'ID dan Nama kategori wajib diisi.' });
      }

      const data = await addCategory({
        id,
        name,
        color: (body.color || 'bg-blue-600').trim(),
        icon: (body.icon || 'folder').trim(),
      });

      await recordAuditLog({
        actorUsername: admin.username,
        actorName: admin.name,
        action: 'ADD_CATEGORY',
        targetType: 'category',
        targetName: name,
        details: `ID: ${id}`,
      });

      return res.status(201).json({ success: true, data });
    }

    if (req.method === 'DELETE') {
      const body = parseBody<{ id?: string }>(req);
      if (!body.id) {
        return res.status(400).json({ success: false, message: 'ID kategori wajib diisi.' });
      }

      const data = await deleteCategory(body.id);

      await recordAuditLog({
        actorUsername: admin.username,
        actorName: admin.name,
        action: 'DELETE_CATEGORY',
        targetType: 'category',
        targetName: body.id,
      });

      return res.status(200).json({ success: true, data });
    }

    res.setHeader('Allow', 'POST, DELETE');
    return res.status(405).json({ success: false, message: 'Method not allowed.' });
  } catch (error) {
    console.error('Admin categories API error:', error);
    return res.status(400).json({
      success: false,
      message: error instanceof Error ? error.message : 'Gagal memproses kategori.',
    });
  }
}
