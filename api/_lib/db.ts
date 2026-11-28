import fs from 'node:fs/promises';
import path from 'node:path';
import { getServerConfig, type StorageBackend } from './config.js';
import { deleteFileFromStorage } from './storage.js';

export interface Category {
  id: string;
  name: string;
  icon: string;
  color: string;
}

export interface FileType {
  id: string;
  label: string;
  icon: string;
  badge: string;
}

export interface ProductFile {
  id?: string | number;
  name: string;
  path: string;
  type: string;
  size: string;
  gdriveId: string;
  storageUrl?: string;
}

export interface ProductItem {
  id: number;
  title: string;
  category: string;
  subcategory: string | null;
  tags: string[];
  description: string;
  highlight?: boolean;
  files: ProductFile[];
}

export interface DatabasePayload {
  categories: Category[];
  fileTypes: FileType[];
  items: ProductItem[];
  meta?: {
    storageBackend: StorageBackend;
    maxDirectUploadMB: number;
  };
}

// ==================== GITHUB / LOCAL JSON ADAPTER ====================

function githubDataUrl(): string {
  const cfg = getServerConfig();
  return `https://api.github.com/repos/${cfg.githubOwner}/${cfg.githubRepo}/contents/data.json`;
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

async function readLocalDataJson(): Promise<DatabasePayload> {
  const raw = await fs.readFile(path.resolve(process.cwd(), 'data.json'), 'utf8');
  return JSON.parse(raw) as DatabasePayload;
}

async function readGitHubDataJson(): Promise<{ data: DatabasePayload; sha: string }> {
  const cfg = getServerConfig();
  const res = await fetch(`${githubDataUrl()}?ref=${encodeURIComponent(cfg.githubBranch)}`, {
    headers: githubHeaders(),
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { message?: string };
    throw new Error(err.message || `Gagal membaca data.json dari GitHub (${res.status})`);
  }
  const payload = (await res.json()) as { content: string; sha: string };
  const decoded = Buffer.from(payload.content, 'base64').toString('utf8');
  return { data: JSON.parse(decoded) as DatabasePayload, sha: payload.sha };
}

async function mutateGitHubDataJson(
  mutator: (data: DatabasePayload) => void | Promise<void>,
  commitMessage: string
): Promise<DatabasePayload> {
  const cfg = getServerConfig();

  // Local fallback if GITHUB_TOKEN is missing in non-production dev
  if (!cfg.githubToken && !cfg.isProduction) {
    const data = await readLocalDataJson();
    await mutator(data);
    await fs.writeFile(path.resolve(process.cwd(), 'data.json'), JSON.stringify(data, null, 2), 'utf8');
    return data;
  }

  for (let attempt = 0; attempt < 2; attempt++) {
    const { data, sha } = await readGitHubDataJson();
    await mutator(data);

    const encoded = Buffer.from(JSON.stringify(data, null, 2), 'utf8').toString('base64');
    const res = await fetch(githubDataUrl(), {
      method: 'PUT',
      headers: githubHeaders(),
      body: JSON.stringify({
        message: commitMessage,
        content: encoded,
        sha,
        branch: cfg.githubBranch,
      }),
    });

    if (res.ok) {
      return data;
    }

    if (res.status === 409 && attempt === 0) {
      continue; // Retry once on SHA race condition
    }

    const err = (await res.json().catch(() => ({}))) as { message?: string };
    throw new Error(err.message || `Gagal memperbarui data.json di GitHub (${res.status})`);
  }

  throw new Error('Terjadi konflik pembaruan database. Silakan coba lagi.');
}

// ==================== SUPABASE REST ADAPTER ====================

function supabaseHeaders(prefer?: string): Record<string, string> {
  const { supabaseServiceKey } = getServerConfig();
  return {
    apikey: supabaseServiceKey,
    Authorization: `Bearer ${supabaseServiceKey}`,
    'Content-Type': 'application/json',
    ...(prefer ? { Prefer: prefer } : {}),
  };
}

async function supabaseFetch<T>(tablePath: string, init?: RequestInit): Promise<T> {
  const { supabaseUrl } = getServerConfig();
  const res = await fetch(`${supabaseUrl}/rest/v1/${tablePath}`, init);
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Supabase error (${res.status}): ${text}`);
  }
  const text = await res.text();
  return (text ? JSON.parse(text) : null) as T;
}

interface SbProductRow {
  id: number;
  title: string;
  category_id: string;
  subcategory: string | null;
  tags: string[];
  description: string;
  highlight: boolean;
}

interface SbFileRow {
  id: number;
  product_id: number;
  name: string;
  path: string;
  file_type_id: string;
  size: string;
  gdrive_id: string;
  storage_url: string | null;
}

async function readSupabaseDatabase(): Promise<DatabasePayload> {
  const [categories, fileTypes, products, files] = await Promise.all([
    supabaseFetch<Category[]>('categories?select=id,name,icon,color&order=sort_order.asc,name.asc', {
      headers: supabaseHeaders(),
    }),
    supabaseFetch<FileType[]>('file_types?select=id,label,icon,badge&order=sort_order.asc,label.asc', {
      headers: supabaseHeaders(),
    }),
    supabaseFetch<SbProductRow[]>('products?select=id,title,category_id,subcategory,tags,description,highlight&order=id.asc', {
      headers: supabaseHeaders(),
    }),
    supabaseFetch<SbFileRow[]>('product_files?select=id,product_id,name,path,file_type_id,size,gdrive_id,storage_url&order=id.asc', {
      headers: supabaseHeaders(),
    }),
  ]);

  const filesByProduct = new Map<number, ProductFile[]>();
  for (const row of files) {
    const list = filesByProduct.get(row.product_id) || [];
    list.push({
      id: row.id,
      name: row.name,
      path: row.path,
      type: row.file_type_id,
      size: row.size,
      gdriveId: row.gdrive_id || '',
      ...(row.storage_url ? { storageUrl: row.storage_url } : {}),
    });
    filesByProduct.set(row.product_id, list);
  }

  const items: ProductItem[] = products.map((p) => ({
    id: p.id,
    title: p.title,
    category: p.category_id,
    subcategory: p.subcategory,
    tags: Array.isArray(p.tags) ? p.tags : [],
    description: p.description || '',
    highlight: Boolean(p.highlight),
    files: filesByProduct.get(p.id) || [],
  }));

  return { categories, fileTypes, items };
}

// ==================== PUBLIC UNIFIED API ====================

function attachMeta(data: DatabasePayload): DatabasePayload {
  const cfg = getServerConfig();
  return {
    categories: data.categories || [],
    fileTypes: data.fileTypes || [],
    items: data.items || [],
    meta: {
      storageBackend: cfg.storageBackend,
      maxDirectUploadMB: cfg.storageBackend === 'supabase' ? 50 : 4,
    },
  };
}

export async function getDatabase(): Promise<DatabasePayload> {
  const cfg = getServerConfig();

  if (cfg.storageBackend === 'supabase') {
    const data = await readSupabaseDatabase();
    return attachMeta(data);
  }

  if (cfg.githubToken) {
    try {
      const { data } = await readGitHubDataJson();
      return attachMeta(data);
    } catch (err) {
      console.warn('GitHub read failed, falling back to bundled data.json:', err);
    }
  }

  const localData = await readLocalDataJson();
  return attachMeta(localData);
}

export async function createProduct(input: {
  title: string;
  category: string;
  subcategory: string | null;
  description: string;
  tags: string[];
  highlight?: boolean;
  file?: ProductFile | null;
}): Promise<DatabasePayload> {
  const cfg = getServerConfig();

  if (cfg.storageBackend === 'supabase') {
    const newId = Date.now();
    await supabaseFetch('products', {
      method: 'POST',
      headers: supabaseHeaders('return=minimal'),
      body: JSON.stringify({
        id: newId,
        title: input.title,
        category_id: input.category,
        subcategory: input.subcategory,
        tags: input.tags,
        description: input.description,
        highlight: Boolean(input.highlight),
      }),
    });

    if (input.file) {
      await supabaseFetch('product_files', {
        method: 'POST',
        headers: supabaseHeaders('return=minimal'),
        body: JSON.stringify({
          product_id: newId,
          name: input.file.name,
          path: input.file.path,
          file_type_id: input.file.type,
          size: input.file.size,
          gdrive_id: input.file.gdriveId || '',
          storage_url: input.file.storageUrl || null,
        }),
      });
    }

    return getDatabase();
  }

  const newItem: ProductItem = {
    id: Date.now(),
    title: input.title,
    category: input.category,
    subcategory: input.subcategory,
    tags: input.tags,
    description: input.description,
    highlight: Boolean(input.highlight),
    files: input.file ? [input.file] : [],
  };

  const updated = await mutateGitHubDataJson(
    (data) => {
      data.items.push(newItem);
    },
    `Add product: ${newItem.title}`
  );
  return attachMeta(updated);
}

export async function addFileToProduct(productId: number, newFile: ProductFile): Promise<DatabasePayload> {
  const cfg = getServerConfig();

  if (cfg.storageBackend === 'supabase') {
    await supabaseFetch('product_files', {
      method: 'POST',
      headers: supabaseHeaders('return=minimal'),
      body: JSON.stringify({
        product_id: productId,
        name: newFile.name,
        path: newFile.path,
        file_type_id: newFile.type,
        size: newFile.size,
        gdrive_id: newFile.gdriveId || '',
        storage_url: newFile.storageUrl || null,
      }),
    });
    return getDatabase();
  }

  const updated = await mutateGitHubDataJson(
    (data) => {
      const idx = data.items.findIndex((i) => i.id === productId);
      if (idx === -1) throw new Error('Produk tidak ditemukan.');
      data.items[idx].files.push(newFile);
    },
    `Add file to product #${productId}: ${newFile.name}`
  );
  return attachMeta(updated);
}

export async function updateProduct(
  productId: number,
  updates: { title?: string; category?: string; subcategory?: string | null; description?: string; highlight?: boolean; tags?: string[] }
): Promise<DatabasePayload> {
  const cfg = getServerConfig();

  if (cfg.storageBackend === 'supabase') {
    const patch: Record<string, unknown> = {};
    if (updates.title !== undefined) patch.title = updates.title;
    if (updates.category !== undefined) patch.category_id = updates.category;
    if (updates.subcategory !== undefined) patch.subcategory = updates.subcategory;
    if (updates.description !== undefined) patch.description = updates.description;
    if (updates.highlight !== undefined) patch.highlight = updates.highlight;
    if (updates.tags !== undefined) patch.tags = updates.tags;

    await supabaseFetch(`products?id=eq.${productId}`, {
      method: 'PATCH',
      headers: supabaseHeaders('return=minimal'),
      body: JSON.stringify(patch),
    });
    return getDatabase();
  }

  const updated = await mutateGitHubDataJson(
    (data) => {
      const idx = data.items.findIndex((i) => i.id === productId);
      if (idx === -1) throw new Error('Produk tidak ditemukan.');
      data.items[idx] = { ...data.items[idx], ...updates };
    },
    `Update product #${productId}`
  );
  return attachMeta(updated);
}

export async function deleteProduct(productId: number): Promise<DatabasePayload> {
  const cfg = getServerConfig();

  if (cfg.storageBackend === 'supabase') {
    const existingFiles = await supabaseFetch<SbFileRow[]>(
      `product_files?product_id=eq.${productId}&select=path`,
      { headers: supabaseHeaders() }
    );
    await supabaseFetch(`products?id=eq.${productId}`, {
      method: 'DELETE',
      headers: supabaseHeaders('return=minimal'),
    });
    await Promise.all(existingFiles.map((f) => deleteFileFromStorage(f.path)));
    return getDatabase();
  }

  let deletedFiles: ProductFile[] = [];
  const updated = await mutateGitHubDataJson(
    (data) => {
      const idx = data.items.findIndex((i) => i.id === productId);
      if (idx === -1) throw new Error('Produk tidak ditemukan.');
      deletedFiles = data.items[idx].files || [];
      data.items.splice(idx, 1);
    },
    `Delete product #${productId}`
  );

  await Promise.all(deletedFiles.map((f) => deleteFileFromStorage(f.path)));
  return attachMeta(updated);
}

export async function deleteFileFromProduct(
  productId: number,
  fileIndex: number,
  fileId?: number
): Promise<DatabasePayload> {
  const cfg = getServerConfig();

  if (cfg.storageBackend === 'supabase') {
    let targetFilePath = '';
    if (fileId) {
      const rows = await supabaseFetch<SbFileRow[]>(`product_files?id=eq.${fileId}&select=id,path`, {
        headers: supabaseHeaders(),
      });
      targetFilePath = rows[0]?.path || '';
      await supabaseFetch(`product_files?id=eq.${fileId}`, {
        method: 'DELETE',
        headers: supabaseHeaders('return=minimal'),
      });
    } else {
      const rows = await supabaseFetch<SbFileRow[]>(
        `product_files?product_id=eq.${productId}&select=id,path&order=id.asc`,
        { headers: supabaseHeaders() }
      );
      const target = rows[fileIndex];
      if (!target) throw new Error('File tidak ditemukan.');
      targetFilePath = target.path;
      await supabaseFetch(`product_files?id=eq.${target.id}`, {
        method: 'DELETE',
        headers: supabaseHeaders('return=minimal'),
      });
    }
    if (targetFilePath) await deleteFileFromStorage(targetFilePath);
    return getDatabase();
  }

  let deletedPath = '';
  const updated = await mutateGitHubDataJson(
    (data) => {
      const idx = data.items.findIndex((i) => i.id === productId);
      if (idx === -1) throw new Error('Produk tidak ditemukan.');
      const target = data.items[idx].files[fileIndex];
      if (!target) throw new Error('File tidak ditemukan.');
      deletedPath = target.path;
      data.items[idx].files.splice(fileIndex, 1);
    },
    `Delete file from product #${productId}`
  );

  if (deletedPath) await deleteFileFromStorage(deletedPath);
  return attachMeta(updated);
}

export async function addCategory(category: Category): Promise<DatabasePayload> {
  const cfg = getServerConfig();

  if (cfg.storageBackend === 'supabase') {
    await supabaseFetch('categories', {
      method: 'POST',
      headers: supabaseHeaders('return=minimal'),
      body: JSON.stringify(category),
    });
    return getDatabase();
  }

  const updated = await mutateGitHubDataJson(
    (data) => {
      if (data.categories.some((c) => c.id === category.id)) {
        throw new Error(`Kategori dengan ID "${category.id}" sudah ada.`);
      }
      data.categories.push(category);
    },
    `Add category: ${category.name}`
  );
  return attachMeta(updated);
}

export async function deleteCategory(categoryId: string): Promise<DatabasePayload> {
  const cfg = getServerConfig();

  if (cfg.storageBackend === 'supabase') {
    const used = await supabaseFetch<Array<{ id: number }>>(
      `products?category_id=eq.${encodeURIComponent(categoryId)}&select=id&limit=1`,
      { headers: supabaseHeaders() }
    );
    if (used.length > 0) {
      throw new Error('Kategori masih digunakan oleh produk. Pindahkan atau hapus produk terlebih dahulu.');
    }
    await supabaseFetch(`categories?id=eq.${encodeURIComponent(categoryId)}`, {
      method: 'DELETE',
      headers: supabaseHeaders('return=minimal'),
    });
    return getDatabase();
  }

  const updated = await mutateGitHubDataJson(
    (data) => {
      if (data.items.some((item) => item.category === categoryId)) {
        throw new Error('Kategori masih digunakan oleh produk. Pindahkan atau hapus produk terlebih dahulu.');
      }
      const idx = data.categories.findIndex((c) => c.id === categoryId);
      if (idx === -1) throw new Error('Kategori tidak ditemukan.');
      data.categories.splice(idx, 1);
    },
    `Delete category: ${categoryId}`
  );
  return attachMeta(updated);
}

export async function addFileType(fileType: FileType): Promise<DatabasePayload> {
  const cfg = getServerConfig();

  if (cfg.storageBackend === 'supabase') {
    await supabaseFetch('file_types', {
      method: 'POST',
      headers: supabaseHeaders('return=minimal'),
      body: JSON.stringify(fileType),
    });
    return getDatabase();
  }

  const updated = await mutateGitHubDataJson(
    (data) => {
      if (!data.fileTypes) data.fileTypes = [];
      if (data.fileTypes.some((f) => f.id === fileType.id)) {
        throw new Error(`Tipe file dengan ID "${fileType.id}" sudah ada.`);
      }
      data.fileTypes.push(fileType);
    },
    `Add file type: ${fileType.label}`
  );
  return attachMeta(updated);
}

export async function deleteFileType(fileTypeId: string): Promise<DatabasePayload> {
  const cfg = getServerConfig();

  if (cfg.storageBackend === 'supabase') {
    const used = await supabaseFetch<Array<{ id: number }>>(
      `product_files?file_type_id=eq.${encodeURIComponent(fileTypeId)}&select=id&limit=1`,
      { headers: supabaseHeaders() }
    );
    if (used.length > 0) {
      throw new Error('Tipe file masih digunakan oleh dokumen. Ubah atau hapus dokumen tersebut terlebih dahulu.');
    }
    await supabaseFetch(`file_types?id=eq.${encodeURIComponent(fileTypeId)}`, {
      method: 'DELETE',
      headers: supabaseHeaders('return=minimal'),
    });
    return getDatabase();
  }

  const updated = await mutateGitHubDataJson(
    (data) => {
      if (data.items.some((item) => item.files.some((f) => f.type === fileTypeId))) {
        throw new Error('Tipe file masih digunakan oleh dokumen. Ubah atau hapus dokumen tersebut terlebih dahulu.');
      }
      const idx = (data.fileTypes || []).findIndex((f) => f.id === fileTypeId);
      if (idx === -1) throw new Error('Tipe file tidak ditemukan.');
      data.fileTypes.splice(idx, 1);
    },
    `Delete file type: ${fileTypeId}`
  );
  return attachMeta(updated);
}
