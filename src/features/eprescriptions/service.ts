import { apiGet } from '@/lib/api/client';
import {
  parseWith,
  paginatedEprescriptionsSchema,
  paginatedNeppTransactionsSchema,
  eprescriptionAnalyticsSchema,
  type EprescriptionSummaryDto,
  type NeppTransactionDto,
  type EprescriptionAnalyticsDto,
} from '@/lib/api/schemas';

export interface EprescriptionFeedPage<T> {
  items: T[];
  total: number;
  totalPages: number;
  page: number;
}

interface ParsedPage<T> {
  data: T[];
  total: number;
  total_pages: number;
  page: number;
}

function toFeedPage<T>(parsed: ParsedPage<T>): EprescriptionFeedPage<T> {
  return { items: parsed.data, total: parsed.total, totalPages: parsed.total_pages, page: parsed.page };
}

/** Paginated admin monitoring feed (backend supports page, page_size, status, search). */
export async function fetchAdminEprescriptions(
  page = 1,
  pageSize = 20,
  params?: { status?: string; search?: string },
  signal?: AbortSignal
): Promise<EprescriptionFeedPage<EprescriptionSummaryDto>> {
  const query = new URLSearchParams({ page: String(page), page_size: String(pageSize) });
  if (params?.status && params.status !== 'all') query.set('status', params.status);
  if (params?.search?.trim()) query.set('search', params.search.trim());
  const data = await apiGet<unknown>(`/admin/prescriptions?${query.toString()}`, { signal });
  return toFeedPage(parseWith(paginatedEprescriptionsSchema, data));
}

/** Paginated NEPP transaction feed. */
export async function fetchAdminNeppMonitoring(
  page = 1,
  pageSize = 20,
  signal?: AbortSignal
): Promise<EprescriptionFeedPage<NeppTransactionDto>> {
  const query = new URLSearchParams({ page: String(page), page_size: String(pageSize) });
  const data = await apiGet<unknown>(`/admin/integrations/nepp?${query.toString()}`, { signal });
  return toFeedPage(parseWith(paginatedNeppTransactionsSchema, data));
}

export async function fetchAdminEprescriptionAnalytics(
  signal?: AbortSignal
): Promise<EprescriptionAnalyticsDto> {
  const data = await apiGet<unknown>('/admin/prescriptions/analytics', { signal });
  return parseWith(eprescriptionAnalyticsSchema, data);
}
