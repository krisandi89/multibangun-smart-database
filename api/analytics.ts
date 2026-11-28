import type { VercelRequest, VercelResponse } from '@vercel/node';
import { requireAdmin, requireAuth } from './_lib/auth.js';
import {
  getAnalyticsSummary,
  recordAnalyticsEvent,
  type AnalyticsEventType,
} from './_lib/analytics.js';

const ALLOWED_EVENTS = new Set<AnalyticsEventType>([
  'file_preview',
  'file_download',
  'search_zero_results',
  'share_whatsapp',
]);

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method === 'GET') {
    const admin = requireAdmin(req, res);
    if (!admin) return;

    try {
      const summary = await getAnalyticsSummary();
      return res.status(200).json({ success: true, data: summary });
    } catch (error) {
      console.error('Analytics GET error:', error);
      return res.status(500).json({ success: false, message: 'Gagal memuat data analitik.' });
    }
  }

  if (req.method === 'POST') {
    const user = requireAuth(req, res);
    if (!user) return;

    try {
      const body = (typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {}) as {
        eventType?: AnalyticsEventType;
        productId?: number;
        productTitle?: string;
        fileName?: string;
        fileType?: string;
        queryText?: string;
        meta?: Record<string, unknown>;
      };

      if (!body.eventType || !ALLOWED_EVENTS.has(body.eventType)) {
        return res.status(400).json({ success: false, message: 'Tipe event tidak valid.' });
      }

      await recordAnalyticsEvent({
        eventType: body.eventType,
        username: user.username,
        productId: body.productId ?? null,
        productTitle: body.productTitle?.slice(0, 200) ?? null,
        fileName: body.fileName?.slice(0, 250) ?? null,
        fileType: body.fileType?.slice(0, 60) ?? null,
        queryText: body.queryText?.slice(0, 160) ?? null,
        meta: body.meta ?? {},
      });

      return res.status(200).json({ success: true });
    } catch (error) {
      console.error('Analytics POST error:', error);
      return res.status(500).json({ success: false, message: 'Gagal mencatat analitik.' });
    }
  }

  res.setHeader('Allow', 'GET, POST');
  return res.status(405).json({ success: false, message: 'Method not allowed.' });
}
