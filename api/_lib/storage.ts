import fs from 'node:fs/promises';
import path from 'node:path';
import { getServerConfig } from './config.js';

export function sanitizeFileName(rawName: string): string {
  const base = path.basename(rawName || 'document.pdf');
  const cleaned = base
    .replace(/[^\w.\-() ]+/g, '_')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned || `document_${Date.now()}.pdf`;
}

export function isAllowedAssetPath(filePath: string): boolean {
  const normalized = filePath.replace(/\\/g, '/').replace(/^\/+/, '');
  if (normalized.includes('..')) return false;
  return normalized.startsWith('Assets/');
}

function githubApiUrl(filePath: string): string {
  const cfg = getServerConfig();
  const encodedPath = filePath
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');
  return `https://api.github.com/repos/${cfg.githubOwner}/${cfg.githubRepo}/contents/${encodedPath}`;
}

function githubHeaders(): Record<string, string> {
  const { githubToken } = getServerConfig();
  if (!githubToken) {
    throw new Error('GITHUB_TOKEN belum dikonfigurasi di server.');
  }
  return {
    Authorization: `Bearer ${githubToken}`,
    Accept: 'application/vnd.github.v3+json',
    'Content-Type': 'application/json',
    'User-Agent': 'multibangun-smart-database',
  };
}

export async function uploadFileToStorage(params: {
  fileName: string;
  base64Content: string;
  contentType?: string;
}): Promise<{ path: string; storageUrl?: string }> {
  const cfg = getServerConfig();
  const safeName = sanitizeFileName(params.fileName);

  if (cfg.storageBackend === 'supabase') {
    const objectPath = `uploads/${Date.now()}_${safeName.replace(/\s+/g, '_')}`;
    const buffer = Buffer.from(params.base64Content, 'base64');
    const uploadRes = await fetch(
      `${cfg.supabaseUrl}/storage/v1/object/${encodeURIComponent(cfg.supabaseBucket)}/${objectPath}`,
      {
        method: 'POST',
        headers: {
          apikey: cfg.supabaseServiceKey,
          Authorization: `Bearer ${cfg.supabaseServiceKey}`,
          'Content-Type': params.contentType || 'application/pdf',
          'x-upsert': 'true',
        },
        body: buffer,
      }
    );

    if (!uploadRes.ok) {
      const errText = await uploadRes.text();
      throw new Error(`Gagal upload ke Supabase Storage: ${errText}`);
    }

    const storageUrl = `${cfg.supabaseUrl}/storage/v1/object/public/${cfg.supabaseBucket}/${objectPath}`;
    return { path: objectPath, storageUrl };
  }

  // GitHub mode
  const filePath = `Assets/New/${safeName}`;
  let sha: string | undefined;

  const checkRes = await fetch(`${githubApiUrl(filePath)}?ref=${encodeURIComponent(cfg.githubBranch)}`, {
    headers: githubHeaders(),
  });
  if (checkRes.ok) {
    const existing = (await checkRes.json()) as { sha?: string };
    sha = existing.sha;
  }

  const putRes = await fetch(githubApiUrl(filePath), {
    method: 'PUT',
    headers: githubHeaders(),
    body: JSON.stringify({
      message: `Upload document: ${safeName}`,
      content: params.base64Content,
      branch: cfg.githubBranch,
      ...(sha ? { sha } : {}),
    }),
  });

  if (!putRes.ok) {
    const errBody = (await putRes.json().catch(() => ({}))) as { message?: string };
    throw new Error(errBody.message || `Gagal mengupload file ke GitHub (${putRes.status})`);
  }

  return { path: filePath };
}

export async function createSupabaseSignedUploadUrl(fileName: string): Promise<{
  signedUrl: string;
  objectPath: string;
  publicUrl: string;
}> {
  const cfg = getServerConfig();
  if (cfg.storageBackend !== 'supabase') {
    throw new Error('Signed upload URL hanya tersedia saat mode Supabase aktif.');
  }

  const safeName = sanitizeFileName(fileName);
  const objectPath = `uploads/${Date.now()}_${safeName.replace(/\s+/g, '_')}`;

  const res = await fetch(
    `${cfg.supabaseUrl}/storage/v1/object/upload/sign/${encodeURIComponent(cfg.supabaseBucket)}/${objectPath}`,
    {
      method: 'POST',
      headers: {
        apikey: cfg.supabaseServiceKey,
        Authorization: `Bearer ${cfg.supabaseServiceKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({}),
    }
  );

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gagal membuat signed upload URL: ${errText}`);
  }

  const data = (await res.json()) as { url?: string };
  const relativeSigned = data.url || '';
  const signedUrl = relativeSigned.startsWith('http')
    ? relativeSigned
    : `${cfg.supabaseUrl}/storage/v1${relativeSigned}`;
  const publicUrl = `${cfg.supabaseUrl}/storage/v1/object/public/${cfg.supabaseBucket}/${objectPath}`;

  return { signedUrl, objectPath, publicUrl };
}

export async function deleteFileFromStorage(filePath: string): Promise<void> {
  const cfg = getServerConfig();
  if (!filePath) return;

  try {
    if (cfg.storageBackend === 'supabase' && filePath.startsWith('uploads/')) {
      await fetch(
        `${cfg.supabaseUrl}/storage/v1/object/${encodeURIComponent(cfg.supabaseBucket)}/${filePath}`,
        {
          method: 'DELETE',
          headers: {
            apikey: cfg.supabaseServiceKey,
            Authorization: `Bearer ${cfg.supabaseServiceKey}`,
          },
        }
      );
      return;
    }

    if (cfg.storageBackend === 'github' && cfg.githubToken && filePath.startsWith('Assets/New/')) {
      const checkRes = await fetch(`${githubApiUrl(filePath)}?ref=${encodeURIComponent(cfg.githubBranch)}`, {
        headers: githubHeaders(),
      });
      if (!checkRes.ok) return;
      const existing = (await checkRes.json()) as { sha?: string };
      if (!existing.sha) return;

      await fetch(githubApiUrl(filePath), {
        method: 'DELETE',
        headers: githubHeaders(),
        body: JSON.stringify({
          message: `Delete document: ${path.basename(filePath)}`,
          sha: existing.sha,
          branch: cfg.githubBranch,
        }),
      });
    }
  } catch (err) {
    console.warn('Non-fatal error cleaning up stored file:', err);
  }
}

export async function readAssetBuffer(filePath: string): Promise<{ buffer: Buffer; contentType: string }> {
  if (!isAllowedAssetPath(filePath)) {
    throw new Error('Path file tidak diizinkan.');
  }

  const ext = path.extname(filePath).toLowerCase();
  const contentTypeMap: Record<string, string> = {
    '.pdf': 'application/pdf',
    '.ppt': 'application/vnd.ms-powerpoint',
    '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    '.doc': 'application/msword',
    '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  };
  const contentType = contentTypeMap[ext] || 'application/octet-stream';

  // Try local filesystem first (fast in local dev)
  const localPath = path.resolve(process.cwd(), filePath);
  try {
    const buffer = await fs.readFile(localPath);
    return { buffer, contentType };
  } catch {
    // Fall back to GitHub raw fetch via authenticated API
  }

  const cfg = getServerConfig();
  if (!cfg.githubToken) {
    throw new Error('File tidak tersedia secara lokal dan GITHUB_TOKEN belum diatur.');
  }

  const res = await fetch(`${githubApiUrl(filePath)}?ref=${encodeURIComponent(cfg.githubBranch)}`, {
    headers: {
      ...githubHeaders(),
      Accept: 'application/vnd.github.raw+json',
    },
  });

  if (!res.ok) {
    throw new Error(`File "${filePath}" tidak ditemukan di server (${res.status}).`);
  }

  const arrayBuffer = await res.arrayBuffer();
  return { buffer: Buffer.from(arrayBuffer), contentType };
}
