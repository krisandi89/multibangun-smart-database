import type { VercelRequest, VercelResponse } from '@vercel/node';
import { requireAuth } from './_lib/auth.js';
import { getDatabase } from './_lib/db.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ success: false, message: 'Method not allowed.' });
  }

  const user = requireAuth(req, res);
  if (!user) return;

  try {
    const database = await getDatabase();
    return res.status(200).json({ success: true, data: database });
  } catch (error) {
    console.error('Database fetch error:', error);
    return res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : 'Gagal memuat katalog database.',
    });
  }
}
