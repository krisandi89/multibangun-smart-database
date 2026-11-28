export type StorageBackend = 'supabase' | 'github';

export interface ServerConfig {
  authSecret: string;
  isProduction: boolean;
  gasWebAppUrl: string;
  githubToken: string;
  githubOwner: string;
  githubRepo: string;
  githubBranch: string;
  supabaseUrl: string;
  supabaseServiceKey: string;
  supabaseBucket: string;
  storageBackend: StorageBackend;
}

export function getServerConfig(): ServerConfig {
  const isProduction = process.env.VERCEL === '1' || process.env.NODE_ENV === 'production';
  const envSecret = (process.env.AUTH_SECRET || '').trim();

  if (isProduction && envSecret.length < 16) {
    throw new Error('AUTH_SECRET environment variable must be set (min 16 characters) in production.');
  }

  const supabaseUrl = (process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const supabaseServiceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  const storageBackend: StorageBackend =
    supabaseUrl && supabaseServiceKey ? 'supabase' : 'github';

  return {
    authSecret: envSecret || 'dev-only-insecure-secret-do-not-use-in-prod-32chars',
    isProduction,
    gasWebAppUrl: (process.env.GAS_WEBAPP_URL || '').trim(),
    githubToken: (process.env.GITHUB_TOKEN || '').trim(),
    githubOwner: (process.env.GITHUB_OWNER || 'krisandi89').trim(),
    githubRepo: (process.env.GITHUB_REPO || 'multibangun-smart-database').trim(),
    githubBranch: (process.env.GITHUB_BRANCH || 'main').trim(),
    supabaseUrl,
    supabaseServiceKey,
    supabaseBucket: (process.env.SUPABASE_STORAGE_BUCKET || 'geosintetik-docs').trim(),
    storageBackend,
  };
}
