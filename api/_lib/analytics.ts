import { getServerConfig } from './config.js';

export type AnalyticsEventType =
  | 'file_preview'
  | 'file_download'
  | 'search_zero_results'
  | 'share_whatsapp';

export interface AnalyticsEventInput {
  eventType: AnalyticsEventType;
  username: string;
  productId?: number | null;
  productTitle?: string | null;
  fileName?: string | null;
  fileType?: string | null;
  queryText?: string | null;
  meta?: Record<string, unknown>;
}

export interface AuditLogInput {
  actorUsername: string;
  actorName: string;
  action: string;
  targetType: string;
  targetName: string;
  details?: string;
}

export interface AuditLogEntry extends AuditLogInput {
  id: number;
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

// In-memory ring buffers for non-Supabase mode (survives warm serverless invocations & local dev)
const MAX_BUFFER = 300;
const memoryEvents: Array<AnalyticsEventInput & { id: number; createdAt: string }> = [];
const memoryAudits: AuditLogEntry[] = [];
let nextMemId = 1;

function supabaseHeaders(prefer?: string): Record<string, string> {
  const { supabaseServiceKey } = getServerConfig();
  return {
    apikey: supabaseServiceKey,
    Authorization: `Bearer ${supabaseServiceKey}`,
    'Content-Type': 'application/json',
    ...(prefer ? { Prefer: prefer } : {}),
  };
}

export async function recordAnalyticsEvent(input: AnalyticsEventInput): Promise<void> {
  const cfg = getServerConfig();

  if (cfg.storageBackend === 'supabase') {
    try {
      const res = await fetch(`${cfg.supabaseUrl}/rest/v1/analytics_events`, {
        method: 'POST',
        headers: supabaseHeaders('return=minimal'),
        body: JSON.stringify({
          event_type: input.eventType,
          username: input.username,
          product_id: input.productId ?? null,
          product_title: input.productTitle ?? null,
          file_name: input.fileName ?? null,
          file_type: input.fileType ?? null,
          query_text: input.queryText ?? null,
          meta: input.meta ?? {},
        }),
      });
      if (res.ok) return;
    } catch (err) {
      console.warn('Supabase analytics insert failed, falling back to memory:', err);
    }
  }

  memoryEvents.unshift({
    ...input,
    id: nextMemId++,
    createdAt: new Date().toISOString(),
  });
  if (memoryEvents.length > MAX_BUFFER) memoryEvents.length = MAX_BUFFER;
}

export async function recordAuditLog(input: AuditLogInput): Promise<void> {
  const cfg = getServerConfig();

  if (cfg.storageBackend === 'supabase') {
    try {
      const res = await fetch(`${cfg.supabaseUrl}/rest/v1/audit_logs`, {
        method: 'POST',
        headers: supabaseHeaders('return=minimal'),
        body: JSON.stringify({
          actor_username: input.actorUsername,
          actor_name: input.actorName,
          action: input.action,
          target_type: input.targetType,
          target_name: input.targetName,
          details: input.details ?? null,
        }),
      });
      if (res.ok) return;
    } catch (err) {
      console.warn('Supabase audit log insert failed, falling back to memory:', err);
    }
  }

  memoryAudits.unshift({
    ...input,
    id: nextMemId++,
    createdAt: new Date().toISOString(),
  });
  if (memoryAudits.length > MAX_BUFFER) memoryAudits.length = MAX_BUFFER;
}

function rankCounts(
  entries: Array<{ key: string; label: string; sublabel?: string }>,
  limit = 8
): RankedMetric[] {
  const map = new Map<string, RankedMetric>();
  for (const e of entries) {
    const existing = map.get(e.key);
    if (existing) {
      existing.count++;
    } else {
      map.set(e.key, { label: e.label, sublabel: e.sublabel, count: 1 });
    }
  }
  return Array.from(map.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);
}

interface SbEventRow {
  event_type: AnalyticsEventType;
  product_title: string | null;
  file_name: string | null;
  file_type: string | null;
  query_text: string | null;
}

interface SbAuditRow {
  id: number;
  actor_username: string;
  actor_name: string;
  action: string;
  target_type: string;
  target_name: string;
  details: string | null;
  created_at: string;
}

export async function getAnalyticsSummary(): Promise<AnalyticsDashboardSummary> {
  const cfg = getServerConfig();

  if (cfg.storageBackend === 'supabase') {
    try {
      const [eventsRes, auditsRes] = await Promise.all([
        fetch(
          `${cfg.supabaseUrl}/rest/v1/analytics_events?select=event_type,product_title,file_name,file_type,query_text&order=created_at.desc&limit=500`,
          { headers: supabaseHeaders() }
        ),
        fetch(
          `${cfg.supabaseUrl}/rest/v1/audit_logs?select=id,actor_username,actor_name,action,target_type,target_name,details,created_at&order=created_at.desc&limit=30`,
          { headers: supabaseHeaders() }
        ),
      ]);

      if (eventsRes.ok && auditsRes.ok) {
        const events = (await eventsRes.json()) as SbEventRow[];
        const audits = (await auditsRes.json()) as SbAuditRow[];

        const fileEvents = events.filter((e) => e.event_type === 'file_preview' || e.event_type === 'file_download');
        const shareEvents = events.filter((e) => e.event_type === 'share_whatsapp');
        const gapEvents = events.filter((e) => e.event_type === 'search_zero_results' && e.query_text);

        return {
          storageBackend: 'supabase',
          totals: {
            fileViews: fileEvents.length,
            whatsappShares: shareEvents.length,
            zeroResultSearches: gapEvents.length,
            auditActions: audits.length,
          },
          topFiles: rankCounts(
            fileEvents
              .filter((e) => e.file_name)
              .map((e) => ({
                key: `${e.file_name}::${e.product_title || ''}`,
                label: e.file_name!,
                sublabel: e.product_title || undefined,
              }))
          ),
          topProducts: rankCounts(
            fileEvents
              .filter((e) => e.product_title)
              .map((e) => ({
                key: e.product_title!,
                label: e.product_title!,
              }))
          ),
          contentGaps: rankCounts(
            gapEvents.map((e) => {
              const q = e.query_text!.trim().toLowerCase();
              return { key: q, label: e.query_text!.trim() };
            })
          ),
          recentAudits: audits.map((a) => ({
            id: a.id,
            actorUsername: a.actor_username,
            actorName: a.actor_name,
            action: a.action,
            targetType: a.target_type,
            targetName: a.target_name,
            details: a.details || undefined,
            createdAt: a.created_at,
          })),
        };
      }
    } catch (err) {
      console.warn('Supabase analytics read failed, falling back to memory:', err);
    }
  }

  const fileEvents = memoryEvents.filter(
    (e) => e.eventType === 'file_preview' || e.eventType === 'file_download'
  );
  const shareEvents = memoryEvents.filter((e) => e.eventType === 'share_whatsapp');
  const gapEvents = memoryEvents.filter((e) => e.eventType === 'search_zero_results' && e.queryText);

  return {
    storageBackend: 'memory',
    totals: {
      fileViews: fileEvents.length,
      whatsappShares: shareEvents.length,
      zeroResultSearches: gapEvents.length,
      auditActions: memoryAudits.length,
    },
    topFiles: rankCounts(
      fileEvents
        .filter((e) => e.fileName)
        .map((e) => ({
          key: `${e.fileName}::${e.productTitle || ''}`,
          label: e.fileName!,
          sublabel: e.productTitle || undefined,
        }))
    ),
    topProducts: rankCounts(
      fileEvents
        .filter((e) => e.productTitle)
        .map((e) => ({
          key: e.productTitle!,
          label: e.productTitle!,
        }))
    ),
    contentGaps: rankCounts(
      gapEvents.map((e) => {
        const q = e.queryText!.trim().toLowerCase();
        return { key: q, label: e.queryText!.trim() };
      })
    ),
    recentAudits: memoryAudits.slice(0, 30),
  };
}
