'use client';

import { useApiQuery } from '@/hooks/useApiQuery';
import { fetchAdminEprescriptions, fetchAdminNeppMonitoring, fetchAdminEprescriptionAnalytics } from './service';

export const eprescriptionKeys = {
  list: (page: number, pageSize: number, status?: string, search?: string) =>
    ['eprescriptions', 'admin', { page, pageSize, status, search }] as const,
  nepp: (page: number, pageSize: number) => ['eprescriptions', 'nepp', { page, pageSize }] as const,
  analytics: ['eprescriptions', 'analytics'] as const,
};

export function useAdminEprescriptions(
  page: number,
  pageSize = 20,
  status?: string,
  search?: string
) {
  return useApiQuery(eprescriptionKeys.list(page, pageSize, status, search), (signal) =>
    fetchAdminEprescriptions(page, pageSize, { status, search }, signal)
  );
}

export function useAdminNeppMonitoring(page: number, pageSize = 20) {
  return useApiQuery(eprescriptionKeys.nepp(page, pageSize), (signal) =>
    fetchAdminNeppMonitoring(page, pageSize, signal)
  );
}

export function useAdminEprescriptionAnalytics() {
  return useApiQuery(eprescriptionKeys.analytics, (signal) => fetchAdminEprescriptionAnalytics(signal));
}
