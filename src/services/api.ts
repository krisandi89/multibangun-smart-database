import type {
  AnalyticsDashboardSummary,
  AnalyticsEventType,
  AssistantResponse,
  AuthUser,
  Category,
  DatabasePayload,
  FileType,
  ProductFile,
} from '../types/database';

interface ApiResponse<T = unknown> {
  success?: boolean;
  authenticated?: boolean;
  message?: string;
  user?: AuthUser | null;
  data?: T;
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
    ...init,
  });

  const payload = (await res.json().catch(() => ({}))) as ApiResponse<T> & Record<string, unknown>;
  if (!res.ok) {
    throw new Error(payload.message || `Permintaan gagal (${res.status})`);
  }
  return payload as T;
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      resolve(base64);
    };
    reader.onerror = () => reject(new Error('Gagal membaca file dari perangkat.'));
    reader.readAsDataURL(file);
  });
}

export const api = {
  // ==================== AUTH ====================
  async getMe(): Promise<{ authenticated: boolean; user: AuthUser | null }> {
    return requestJson('/api/auth/me', { method: 'GET' });
  },

  async login(username: string, password: string, rememberMe: boolean): Promise<{ user: AuthUser; message: string }> {
    const res = await requestJson<{ success: boolean; user: AuthUser; message: string }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password, rememberMe }),
    });
    return { user: res.user, message: res.message };
  },

  async logout(): Promise<void> {
    await requestJson('/api/auth/logout', { method: 'POST' });
  },

  // ==================== DATABASE ====================
  async fetchDatabase(): Promise<DatabasePayload> {
    const res = await requestJson<{ success: boolean; data: DatabasePayload }>('/api/database', { method: 'GET' });
    return res.data;
  },

  // ==================== FILE UPLOAD (DIRECT OR SIGNED) ====================
  async uploadDocument(
    file: File,
    storageBackend: 'supabase' | 'github' = 'github'
  ): Promise<{ path: string; storageUrl?: string }> {
    const sizeMB = file.size / (1024 * 1024);

    // For Supabase mode with files > 3.5MB, use direct Signed Upload URL (supports up to 50MB+)
    if (storageBackend === 'supabase' && sizeMB > 3.5) {
      const signed = await requestJson<{
        success: boolean;
        signedUrl: string;
        objectPath: string;
        publicUrl: string;
      }>('/api/admin/upload', {
        method: 'POST',
        body: JSON.stringify({ mode: 'sign', fileName: file.name }),
      });

      const putRes = await fetch(signed.signedUrl, {
        method: 'PUT',
        headers: { 'Content-Type': file.type || 'application/pdf' },
        body: file,
      });

      if (!putRes.ok) {
        throw new Error(`Upload file besar ke cloud storage gagal (${putRes.status}).`);
      }

      return { path: signed.objectPath, storageUrl: signed.publicUrl };
    }

    if (sizeMB > 4) {
      throw new Error(
        'Ukuran file melebihi batas upload langsung 4 MB pada mode GitHub. Unggah file ke Google Drive lalu tempelkan tautannya, atau aktifkan Supabase Storage.'
      );
    }

    const contentBase64 = await fileToBase64(file);
    const res = await requestJson<{ success: boolean; path: string; storageUrl?: string | null }>('/api/admin/upload', {
      method: 'POST',
      body: JSON.stringify({
        mode: 'direct',
        fileName: file.name,
        contentBase64,
        contentType: file.type || 'application/pdf',
      }),
    });

    return {
      path: res.path,
      ...(res.storageUrl ? { storageUrl: res.storageUrl } : {}),
    };
  },

  // ==================== ADMIN PRODUCTS ====================
  async createProduct(input: {
    title: string;
    category: string;
    subcategory: string | null;
    description: string;
    tags: string[];
    highlight?: boolean;
    file?: ProductFile | null;
  }): Promise<DatabasePayload> {
    const res = await requestJson<{ success: boolean; data: DatabasePayload }>('/api/admin/products', {
      method: 'POST',
      body: JSON.stringify({ action: 'create', ...input }),
    });
    return res.data;
  },

  async addFileToProduct(productId: number, file: ProductFile): Promise<DatabasePayload> {
    const res = await requestJson<{ success: boolean; data: DatabasePayload }>('/api/admin/products', {
      method: 'POST',
      body: JSON.stringify({ action: 'add-file', productId, file }),
    });
    return res.data;
  },

  async updateProduct(
    productId: number,
    updates: {
      title?: string;
      category?: string;
      subcategory?: string | null;
      description?: string;
      highlight?: boolean;
      tags?: string[];
    }
  ): Promise<DatabasePayload> {
    const res = await requestJson<{ success: boolean; data: DatabasePayload }>('/api/admin/products', {
      method: 'PATCH',
      body: JSON.stringify({ productId, ...updates }),
    });
    return res.data;
  },

  async deleteProduct(productId: number): Promise<DatabasePayload> {
    const res = await requestJson<{ success: boolean; data: DatabasePayload }>('/api/admin/products', {
      method: 'DELETE',
      body: JSON.stringify({ type: 'product', productId }),
    });
    return res.data;
  },

  async deleteFile(productId: number, fileIndex: number, fileId?: string | number): Promise<DatabasePayload> {
    const res = await requestJson<{ success: boolean; data: DatabasePayload }>('/api/admin/products', {
      method: 'DELETE',
      body: JSON.stringify({
        type: 'file',
        productId,
        fileIndex,
        ...(typeof fileId === 'number' ? { fileId } : {}),
      }),
    });
    return res.data;
  },

  // ==================== ADMIN CATEGORIES & FILE TYPES ====================
  async addCategory(category: Pick<Category, 'id' | 'name' | 'color'>): Promise<DatabasePayload> {
    const res = await requestJson<{ success: boolean; data: DatabasePayload }>('/api/admin/categories', {
      method: 'POST',
      body: JSON.stringify({ ...category, icon: 'folder' }),
    });
    return res.data;
  },

  async deleteCategory(id: string): Promise<DatabasePayload> {
    const res = await requestJson<{ success: boolean; data: DatabasePayload }>('/api/admin/categories', {
      method: 'DELETE',
      body: JSON.stringify({ id }),
    });
    return res.data;
  },

  async addFileType(fileType: FileType): Promise<DatabasePayload> {
    const res = await requestJson<{ success: boolean; data: DatabasePayload }>('/api/admin/file-types', {
      method: 'POST',
      body: JSON.stringify(fileType),
    });
    return res.data;
  },

  async deleteFileType(id: string): Promise<DatabasePayload> {
    const res = await requestJson<{ success: boolean; data: DatabasePayload }>('/api/admin/file-types', {
      method: 'DELETE',
      body: JSON.stringify({ id }),
    });
    return res.data;
  },

  // ==================== FASE 3: ANALYTICS & AI ASSISTANT ====================
  trackEvent(payload: {
    eventType: AnalyticsEventType;
    productId?: number;
    productTitle?: string;
    fileName?: string;
    fileType?: string;
    queryText?: string;
    meta?: Record<string, unknown>;
  }): void {
    // Fire-and-forget telemetry so UI stays snappy
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;
    fetch('/api/analytics', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }).catch(() => {
      // Ignore non-critical telemetry errors
    });
  },

  async fetchAnalytics(): Promise<AnalyticsDashboardSummary> {
    const res = await requestJson<{ success: boolean; data: AnalyticsDashboardSummary }>('/api/analytics', {
      method: 'GET',
    });
    return res.data;
  },

  async askAssistant(prompt: string): Promise<AssistantResponse> {
    const res = await requestJson<{ success: boolean; data: AssistantResponse }>('/api/assistant', {
      method: 'POST',
      body: JSON.stringify({ prompt }),
    });
    return res.data;
  },
};
