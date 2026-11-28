import type { VercelRequest, VercelResponse } from '@vercel/node';
import { requireAdmin } from '../_lib/auth.js';
import { getServerConfig } from '../_lib/config.js';
import { createSupabaseSignedUploadUrl, uploadFileToStorage } from '../_lib/storage.js';

const MAX_DIRECT_BYTES = 4 * 1024 * 1024; // 4 MB safe limit for Vercel Serverless request body

function parseBody<T>(req: VercelRequest): T {
  return (typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {}) as T;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const admin = requireAdmin(req, res);
  if (!admin) return;

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ success: false, message: 'Method not allowed.' });
  }

  try {
    const body = parseBody<{
      mode?: 'direct' | 'sign';
      fileName?: string;
      contentBase64?: string;
      contentType?: string;
    }>(req);

    if (!body.fileName?.trim()) {
      return res.status(400).json({ success: false, message: 'Nama file wajib diisi.' });
    }

    // Mode 1: Generate Supabase Signed Upload URL for large files (> 4MB, up to 50MB+)
    if (body.mode === 'sign') {
      const cfg = getServerConfig();
      if (cfg.storageBackend !== 'supabase') {
        return res.status(400).json({
          success: false,
          message: 'Upload langsung file > 4 MB memerlukan mode Supabase Storage. Gunakan tautan Google Drive untuk file besar pada mode GitHub.',
        });
      }
      const signed = await createSupabaseSignedUploadUrl(body.fileName);
      return res.status(200).json({ success: true, ...signed });
    }

    // Mode 2: Direct upload through serverless function (<= 4MB)
    if (!body.contentBase64) {
      return res.status(400).json({ success: false, message: 'Konten file tidak ditemukan.' });
    }

    const estimatedBytes = Math.ceil((body.contentBase64.length * 3) / 4);
    if (estimatedBytes > MAX_DIRECT_BYTES) {
      return res.status(413).json({
        success: false,
        message: 'Ukuran file melebihi batas upload langsung 4 MB. Gunakan Google Drive Link atau aktifkan Supabase Storage.',
      });
    }

    const result = await uploadFileToStorage({
      fileName: body.fileName,
      base64Content: body.contentBase64,
      contentType: body.contentType,
    });

    return res.status(200).json({
      success: true,
      path: result.path,
      storageUrl: result.storageUrl || null,
    });
  } catch (error) {
    console.error('Upload API error:', error);
    return res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : 'Gagal mengupload file.',
    });
  }
}
