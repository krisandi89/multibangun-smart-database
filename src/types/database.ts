export type UserRole = 'Admin' | 'User';

export interface AuthUser {
  username: string;
  name: string;
  role: UserRole;
  loginTime: string;
}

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

export interface DatabaseMeta {
  storageBackend: 'supabase' | 'github';
  maxDirectUploadMB: number;
}

export interface DatabasePayload {
  categories: Category[];
  fileTypes: FileType[];
  items: ProductItem[];
  meta?: DatabaseMeta;
}

export type ViewMode = 'list' | 'grouped' | 'grid';
export type SortMode = 'default' | 'title-asc' | 'title-desc' | 'files-desc' | 'highlight-first';

export interface ToastMessage {
  id: number;
  type: 'success' | 'error' | 'info';
  message: string;
}

// ==================== FASE 3: ANALYTICS, AUDIT & AI ASSISTANT ====================

export type AnalyticsEventType =
  | 'file_preview'
  | 'file_download'
  | 'search_zero_results'
  | 'share_whatsapp';

export interface AuditLogEntry {
  id: number;
  actorUsername: string;
  actorName: string;
  action: string;
  targetType: string;
  targetName: string;
  details?: string;
  createdAt: string;
}

export interface RankedMetric {
  label: string;
  sublabel?: string;
  count: number;
}

export interface AnalyticsDashboardSummary {
  storageBackend: 'supabase' | 'memory';
  totals: {
    fileViews: number;
    whatsappShares: number;
    zeroResultSearches: number;
    auditActions: number;
  };
  topFiles: RankedMetric[];
  topProducts: RankedMetric[];
  contentGaps: RankedMetric[];
  recentAudits: AuditLogEntry[];
}

export interface AssistantResponse {
  answer: string;
  poweredBy: 'gemini' | 'engine';
  matchedDomains: string[];
  recommendations: ProductItem[];
}
