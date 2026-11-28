import path from 'node:path';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { requireAuth } from './_lib/auth.js';
import { readAssetBuffer } from './_lib/storage.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ success: false, message: 'Method not allowed.' });
  }

  const user = requireAuth(req, res);
  if (!user) return;

  const rawPath = Array.isArray(req.query.path) ? req.query.path[0] : req.query.path;
  if (!rawPath) {
    return res.status(400).json({ success: false, message: 'Parameter path file wajib diisi.' });
  }

  try {
    const { buffer, contentType } = await readAssetBuffer(rawPath);
    const safeFileName = path.basename(rawPath).replace(/"/g, '');
    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Disposition', `inline; filename="${safeFileName}"`);
    res.setHeader('Cache-Control', 'private, max-age=300');
    return res.status(200).send(buffer);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Gagal mengambil file.';
    const status = message.includes('tidak diizinkan') ? 403 : 404;
    return res.status(status).json({ success: false, message });
  }
}
