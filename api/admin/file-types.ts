import type { VercelRequest, VercelResponse } from '@vercel/node';
import { requireAdmin } from '../_lib/auth.js';
import { recordAuditLog } from '../_lib/analytics.js';
import { addFileType, deleteFileType } from '../_lib/db.js';

function parseBody<T>(req: VercelRequest): T {
  return (typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {}) as T;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const admin = requireAdmin(req, res);
  if (!admin) return;

  try {
    if (req.method === 'POST') {
      const body = parseBody<{ id?: string; label?: string; icon?: string; badge?: string }>(req);
      const id = (body.id || '').trim().toLowerCase().replace(/[^a-z0-9-]+/g, '-');
      const label = (body.label || '').trim();

      if (!id || !label) {
        return res.status(400).json({ success: false, message: 'ID dan Label tipe file wajib diisi.' });
      }

      const data = await addFileType({
        id,
        label,
        icon: (body.icon || '📄').trim(),
        badge: (body.badge || 'badge-brosur').trim(),
      });

      await recordAuditLog({
        actorUsername: admin.username,
        actorName: admin.name,
        action: 'ADD_FILE_TYPE',
        targetType: 'file_type',
        targetName: label,
        details: `ID: ${id}`,
      });

      return res.status(201).json({ success: true, data });
    }

    if (req.method === 'DELETE') {
      const body = parseBody<{ id?: string }>(req);
      if (!body.id) {
        return res.status(400).json({ success: false, message: 'ID tipe file wajib diisi.' });
      }

      const data = await deleteFileType(body.id);

      await recordAuditLog({
        actorUsername: admin.username,
        actorName: admin.name,
        action: 'DELETE_FILE_TYPE',
        targetType: 'file_type',
        targetName: body.id,
      });

      return res.status(200).json({ success: true, data });
    }

    res.setHeader('Allow', 'POST, DELETE');
    return res.status(405).json({ success: false, message: 'Method not allowed.' });
  } catch (error) {
    console.error('Admin file-types API error:', error);
    return res.status(400).json({
      success: false,
      message: error instanceof Error ? error.message : 'Gagal memproses tipe file.',
    });
  }
}
