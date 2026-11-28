#!/usr/bin/env node
/**
 * Migrates categories, fileTypes, products, and files from local data.json into Supabase PostgreSQL.
 * Usage:
 *   SUPABASE_URL=https://xxx.supabase.co SUPABASE_SERVICE_ROLE_KEY=eyJ... npm run migrate:supabase
 */
import fs from 'node:fs/promises';
import path from 'node:path';

const SUPABASE_URL = (process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
const SUPABASE_KEY = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();

if (!SUPABASE_URL || !SUPABASE_KEY) {
  console.error('❌ Set environment variables SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY terlebih dahulu.');
  process.exit(1);
}

async function upsert(table, rows, onConflict) {
  if (!rows.length) return;
  const query = onConflict ? `?on_conflict=${encodeURIComponent(onConflict)}` : '';
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}${query}`, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${SUPABASE_KEY}`,
      'Content-Type': 'application/json',
      Prefer: 'resolution=merge-duplicates,return=minimal',
    },
    body: JSON.stringify(rows),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Gagal upsert ke tabel ${table} (${res.status}): ${text}`);
  }
}

async function main() {
  const dataPath = path.resolve(process.cwd(), 'data.json');
  const raw = await fs.readFile(dataPath, 'utf8');
  const db = JSON.parse(raw);

  console.log(`📦 Membaca data.json: ${db.categories.length} kategori, ${db.fileTypes.length} tipe file, ${db.items.length} produk`);

  await upsert(
    'categories',
    db.categories.map((c, idx) => ({
      id: c.id,
      name: c.name,
      icon: c.icon || 'folder',
      color: c.color || 'bg-slate-600',
      sort_order: idx,
    })),
    'id'
  );
  console.log('✅ Categories berhasil dimigrasi');

  await upsert(
    'file_types',
    db.fileTypes.map((f, idx) => ({
      id: f.id,
      label: f.label,
      icon: f.icon || '📄',
      badge: f.badge || 'badge-brosur',
      sort_order: idx,
    })),
    'id'
  );
  console.log('✅ File types berhasil dimigrasi');

  await upsert(
    'products',
    db.items.map((item) => ({
      id: item.id,
      title: item.title,
      category_id: item.category,
      subcategory: item.subcategory || null,
      tags: Array.isArray(item.tags) ? item.tags : [],
      description: item.description || '',
      highlight: Boolean(item.highlight),
    })),
    'id'
  );
  console.log('✅ Products berhasil dimigrasi');

  // Replace product_files cleanly to avoid duplicates on re-run
  await fetch(`${SUPABASE_URL}/rest/v1/product_files?id=gt.0`, {
    method: 'DELETE',
    headers: {
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${SUPABASE_KEY}`,
    },
  });

  const fileRows = [];
  for (const item of db.items) {
    for (const file of item.files || []) {
      fileRows.push({
        product_id: item.id,
        name: file.name,
        path: file.path || '',
        file_type_id: file.type,
        size: file.size || '',
        gdrive_id: file.gdriveId || '',
        storage_url: file.storageUrl || null,
      });
    }
  }

  await upsert('product_files', fileRows);
  console.log(`✅ ${fileRows.length} product_files berhasil dimigrasi`);
  console.log('🎉 Migrasi ke Supabase selesai!');
}

main().catch((err) => {
  console.error('❌ Migrasi gagal:', err.message);
  process.exit(1);
});
