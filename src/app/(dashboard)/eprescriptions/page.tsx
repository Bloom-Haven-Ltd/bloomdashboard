'use client';

/**
 * E-prescription monitoring — read-only admin view of electronic
 * prescriptions and NEPP integration transactions. The backend admin feed
 * supports server-side status and search filters, so filtering below is
 * passed to the API rather than applied to the loaded page.
 */

import { useState } from 'react';
import { AlertTriangle, CheckCircle2, FileText, PlugZap, Search } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { DataTable, type DataTableColumn } from '@/components/data-display/DataTable';
import { MetricCard } from '@/components/data-display/MetricCard';
import { StatusBadge } from '@/components/ui/Badge';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import {
  useAdminEprescriptions,
  useAdminEprescriptionAnalytics,
  useAdminNeppMonitoring,
} from '@/features/eprescriptions/hooks';
import { formatDateTime } from '@/lib/formatting/dates';
import {
  eprescriptionStatusConfig,
  getStatusConfig,
  neppRequestStatusConfig,
} from '@/constants/status';
import type { EprescriptionSummaryDto, NeppTransactionDto } from '@/lib/api/schemas';

const PER_PAGE = 20;

const STATUS_OPTIONS = [
  { value: 'all', label: 'All statuses' },
  ...Object.entries(eprescriptionStatusConfig).map(([value, config]) => ({
    value,
    label: config.label,
  })),
];

export default function EprescriptionsPage() {
  const [page, setPage] = useState(1);
  const [neppPage, setNeppPage] = useState(1);
  const [status, setStatus] = useState('all');
  const [search, setSearch] = useState('');

  const rxQuery = useAdminEprescriptions(
    page,
    PER_PAGE,
    status === 'all' ? undefined : status,
    search.trim() || undefined,
  );
  const neppQuery = useAdminNeppMonitoring(neppPage, PER_PAGE);
  const analytics = useAdminEprescriptionAnalytics();

  const rxColumns: Array<DataTableColumn<EprescriptionSummaryDto>> = [
    {
      key: 'prescription',
      header: 'Prescription',
      cell: (row) => (
        <div className="min-w-0">
          <p className="font-mono text-xs font-semibold text-foreground">
            {(row.public_id ?? row.id.slice(0, 8)).toUpperCase()}
          </p>
          <p className="truncate text-xs text-foreground-subtle">
            {row.medication_names.length ? row.medication_names.join(', ') : `${row.item_count ?? 0} item(s)`}
          </p>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      cell: (row) => {
        const config = getStatusConfig(eprescriptionStatusConfig, row.status);
        return <StatusBadge label={config.label} tone={config.tone} title={config.meaning} />;
      },
    },
    {
      key: 'patient',
      header: 'Patient',
      hideBelow: 'sm',
      cell: (row) => <span className="text-xs">{row.patient_name ?? row.patient_id.slice(0, 8)}</span>,
    },
    {
      key: 'prescriber',
      header: 'Prescriber',
      hideBelow: 'md',
      cell: (row) => <span className="text-xs">{row.prescriber_name ?? '—'}</span>,
    },
    {
      key: 'nepp',
      header: 'NEPP',
      hideBelow: 'md',
      cell: (row) => <span className="text-xs">{row.nepp_status ?? '—'}</span>,
    },
    {
      key: 'created',
      header: 'Created',
      hideBelow: 'lg',
      cell: (row) => (
        <span className="text-xs text-foreground-muted">
          {row.created_at ? formatDateTime(row.created_at) : '—'}
        </span>
      ),
    },
  ];

  const neppColumns: Array<DataTableColumn<NeppTransactionDto>> = [
    {
      key: 'transaction',
      header: 'Transaction',
      cell: (row) => (
        <p className="font-mono text-xs font-semibold text-foreground">{row.id.slice(0, 8).toUpperCase()}</p>
      ),
    },
    {
      key: 'prescription',
      header: 'Prescription',
      cell: (row) => <span className="font-mono text-xs">{row.prescription_id.slice(0, 8).toUpperCase()}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      cell: (row) => {
        const config = getStatusConfig(neppRequestStatusConfig, row.request_status);
        return <StatusBadge label={config.label} tone={config.tone} title={config.meaning} />;
      },
    },
    {
      key: 'provider',
      header: 'Provider',
      hideBelow: 'sm',
      cell: (row) => <span className="text-xs">{row.provider ?? '—'}</span>,
    },
    {
      key: 'attempts',
      header: 'Attempts',
      align: 'right',
      cell: (row) => <span className="text-xs tabular-nums">{row.attempt_count ?? 0}</span>,
    },
    {
      key: 'error',
      header: 'Error',
      hideBelow: 'md',
      cell: (row) => <span className="text-xs">{row.error_code ?? '—'}</span>,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumbs={[{ label: 'Dashboard', href: '/dashboard' }, { label: 'E-Prescriptions' }]}
        title="E-Prescription monitoring"
        description="Monitor electronic prescriptions and NEPP integration transactions."
        actions={
          <span className="text-sm text-foreground-muted">
            {rxQuery.data ? `${rxQuery.data.total} total` : 'Loading…'}
          </span>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          label="Total prescriptions"
          value={String(analytics.data?.total ?? 0)}
          comparison="all statuses"
          loading={analytics.isLoading}
          error={analytics.error?.message}
          onRetry={() => void analytics.refetch()}
          icon={FileText}
        />
        <MetricCard
          label="Created today"
          value={String(analytics.data?.created_today ?? 0)}
          comparison="since midnight"
          loading={analytics.isLoading}
          icon={FileText}
        />
        <MetricCard
          label="NEPP failures"
          value={String(analytics.data?.nepp_failures ?? 0)}
          comparison="failed or not configured"
          loading={analytics.isLoading}
          icon={PlugZap}
        />
        <MetricCard
          label="Completed"
          value={String(analytics.data?.completed ?? 0)}
          comparison="dispensed or completed"
          loading={analytics.isLoading}
          icon={CheckCircle2}
        />
      </div>

      <section className="space-y-3">
        <h2 className="text-section-heading">Prescriptions</h2>
        <DataTable<EprescriptionSummaryDto>
          columns={rxColumns}
          rows={rxQuery.data?.items ?? []}
          getRowKey={(row) => row.id}
          page={page}
          totalPages={rxQuery.data?.totalPages ?? 1}
          total={rxQuery.data?.total ?? 0}
          pageSize={PER_PAGE}
          onPageChange={setPage}
          loading={rxQuery.isLoading}
          error={
            rxQuery.error
              ? { code: rxQuery.error.code, message: rxQuery.error.message, requestId: rxQuery.error.requestId }
              : null
          }
          onRetry={() => void rxQuery.refetch()}
          emptyTitle={status === 'all' && !search ? 'No e-prescriptions' : 'No e-prescriptions match'}
          emptyDescription={
            status === 'all' && !search
              ? 'E-prescriptions will appear here once created.'
              : 'Try a different status or search term.'
          }
          toolbar={
            <div className="flex flex-wrap items-center gap-3">
              <div className="w-64">
                <Input
                  label="Search prescriptions"
                  hideLabel
                  placeholder="Search prescription, patient, prescriber…"
                  value={search}
                  onChange={(event) => {
                    setSearch(event.target.value);
                    setPage(1);
                  }}
                  leadingIcon={<Search className="h-4 w-4" aria-hidden />}
                  type="search"
                />
              </div>
              <div className="w-56">
                <Select
                  label="Filter by status"
                  hideLabel
                  options={STATUS_OPTIONS}
                  value={status}
                  onChange={(event) => {
                    setStatus(event.target.value);
                    setPage(1);
                  }}
                />
              </div>
            </div>
          }
        />
      </section>

      <section className="space-y-3">
        <h2 className="text-section-heading">NEPP transactions</h2>
        <DataTable<NeppTransactionDto>
          columns={neppColumns}
          rows={neppQuery.data?.items ?? []}
          getRowKey={(row) => row.id}
          page={neppPage}
          totalPages={neppQuery.data?.totalPages ?? 1}
          total={neppQuery.data?.total ?? 0}
          pageSize={PER_PAGE}
          onPageChange={setNeppPage}
          loading={neppQuery.isLoading}
          error={
            neppQuery.error
              ? { code: neppQuery.error.code, message: neppQuery.error.message, requestId: neppQuery.error.requestId }
              : null
          }
          onRetry={() => void neppQuery.refetch()}
          emptyTitle="No NEPP transactions"
          emptyDescription="NEPP transactions will appear here once prescriptions are issued."
        />
      </section>

      <p className="flex items-start gap-1.5 text-xs text-foreground-subtle">
        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
        Status and search filters are applied by the backend. This page is read-only; dispensing and prescription
        changes happen in the clinical and pharmacy apps.
      </p>
    </div>
  );
}
