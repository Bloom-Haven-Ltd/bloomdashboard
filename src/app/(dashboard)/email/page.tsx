'use client';

/**
 * Email operations — delivery overview, auditable logs, template previews and
 * safe provider configuration status. Secrets are never shown: the backend's
 * config endpoint exposes only booleans and non-sensitive identities.
 */

import { useState } from 'react';
import { Mail, RefreshCw, Search } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Alert } from '@/components/ui/Alert';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { Select } from '@/components/ui/Select';
import { Skeleton } from '@/components/ui/Skeleton';
import { useApiQuery } from '@/hooks/useApiQuery';
import {
  fetchEmailConfig,
  fetchEmailLogs,
  fetchEmailOverview,
  fetchEmailTemplates,
  previewEmailTemplate,
  type EmailLogDto,
} from '@/features/email/service';

const STATUS_TONE: Record<string, 'success' | 'danger' | 'warning' | 'info' | 'neutral'> = {
  DELIVERED: 'success',
  SENT: 'info',
  PENDING: 'neutral',
  PROCESSING: 'info',
  FAILED: 'danger',
  BOUNCED: 'danger',
  COMPLAINED: 'warning',
};

const STATUS_OPTIONS = [
  { value: '', label: 'Any status' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'SENT', label: 'Sent' },
  { value: 'DELIVERED', label: 'Delivered' },
  { value: 'FAILED', label: 'Failed' },
  { value: 'BOUNCED', label: 'Bounced' },
  { value: 'COMPLAINED', label: 'Complained' },
];

const TYPE_OPTIONS = [
  { value: '', label: 'Any type' },
  { value: 'verification', label: 'Verification' },
  { value: 'password_reset', label: 'Password reset' },
  { value: 'appointment_confirmation', label: 'Appointment confirmation' },
  { value: 'appointment_reminder', label: 'Appointment reminder' },
  { value: 'appointment_cancelled', label: 'Appointment cancelled' },
  { value: 'payment_confirmation', label: 'Payment confirmation' },
  { value: 'partner_approved', label: 'Partner approved' },
  { value: 'account_notification', label: 'Account notification' },
];

export default function EmailPage() {
  const [status, setStatus] = useState('');
  const [emailType, setEmailType] = useState('');
  const [recipientInput, setRecipientInput] = useState('');
  const [recipientFilter, setRecipientFilter] = useState('');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<EmailLogDto | null>(null);
  const [preview, setPreview] = useState<{ emailType: string; subject: string; html: string } | null>(null);

  const overview = useApiQuery(['email', 'overview'], (signal) => fetchEmailOverview(signal));
  const config = useApiQuery(['email', 'config'], (signal) => fetchEmailConfig(signal));
  const templates = useApiQuery(['email', 'templates'], (signal) => fetchEmailTemplates(signal));
  const logs = useApiQuery(
    ['email', 'logs', { page, status, emailType, recipientFilter }],
    (signal) =>
      fetchEmailLogs({
        page,
        pageSize: 20,
        status: status || undefined,
        emailType: emailType || undefined,
        recipient: recipientFilter || undefined,
        signal,
      }),
  );

  const openPreview = async (emailTypeKey: string) => {
    const data = await previewEmailTemplate(emailTypeKey);
    setPreview({ emailType: emailTypeKey, subject: data.subject, html: data.html });
  };

  const o = overview.data;
  const stats = [
    { label: 'Total emails', value: o?.total_emails ?? 0 },
    { label: 'Sent', value: o?.sent ?? 0 },
    { label: 'Delivered', value: o?.delivered ?? 0 },
    { label: 'Failed', value: o?.failed ?? 0 },
    { label: 'Bounced', value: o?.bounced ?? 0 },
    { label: 'Complaints', value: o?.complained ?? 0 },
    { label: 'Delivery rate', value: `${o?.delivery_rate ?? 0}%` },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumbs={[{ label: 'Dashboard', href: '/dashboard' }, { label: 'Platform' }, { label: 'Email' }]}
        title="Email delivery"
        description="Overview, delivery logs and provider status for Bloom Haven Health transactional email."
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              void overview.refetch();
              void logs.refetch();
              void config.refetch();
              void templates.refetch();
            }}
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden />
            Refresh
          </Button>
        }
      />

      {overview.error ? (
        <Alert variant="danger" title="Could not load email overview" description={overview.error.message} />
      ) : null}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
        {stats.map((stat) => (
          <Card key={stat.label} padding="sm">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-foreground-subtle">
              {stat.label}
            </p>
            {overview.isLoading ? (
              <Skeleton className="mt-2 h-6 w-12" />
            ) : (
              <p className="mt-1 text-xl font-bold text-foreground">{stat.value}</p>
            )}
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title="Email configuration" description="Safe status only — secrets are never exposed." />
          {config.isLoading ? (
            <Skeleton className="mt-4 h-24 w-full" />
          ) : config.data ? (
            <dl className="mt-4 grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
              <div><dt className="text-xs text-foreground-subtle">Provider</dt><dd className="font-semibold">{config.data.provider}</dd></div>
              <div><dt className="text-xs text-foreground-subtle">Sending</dt><dd><Badge variant={config.data.enabled && config.data.provider_configured ? 'success' : 'warning'}>{config.data.enabled && config.data.provider_configured ? 'Configured' : 'Not active'}</Badge></dd></div>
              <div><dt className="text-xs text-foreground-subtle">Sending domain</dt><dd className="font-mono text-xs">{config.data.sending_domain}</dd></div>
              <div><dt className="text-xs text-foreground-subtle">From</dt><dd className="break-words text-xs">{config.data.from_name} &lt;{config.data.from_email}&gt;</dd></div>
              <div><dt className="text-xs text-foreground-subtle">Webhook</dt><dd><Badge variant={config.data.webhook_configured ? 'success' : 'warning'}>{config.data.webhook_configured ? 'Configured' : 'Not configured'}</Badge></dd></div>
              <div><dt className="text-xs text-foreground-subtle">Retries</dt><dd className="text-xs">Max {config.data.max_retries}, backoff {config.data.retry_backoff_seconds}s</dd></div>
            </dl>
          ) : null}
        </Card>

        <Card>
          <CardHeader title="Templates" description="Preview any template. Security templates cannot be disabled." />
          {templates.isLoading ? (
            <Skeleton className="mt-4 h-24 w-full" />
          ) : (
            <ul className="mt-4 max-h-64 space-y-2 overflow-y-auto">
              {(templates.data ?? []).map((tpl) => (
                <li key={tpl.email_type} className="flex items-center justify-between gap-2 rounded-md border border-border p-2">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold">{tpl.email_type}</p>
                    <p className="truncate text-[11px] text-foreground-subtle">{tpl.description}</p>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => void openPreview(tpl.email_type)}>
                    Preview
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {preview ? (
        <Card>
          <CardHeader
            title={`Preview: ${preview.emailType}`}
            description={preview.subject}
            action={
              <Button variant="ghost" size="sm" onClick={() => setPreview(null)}>
                Close
              </Button>
            }
          />
          <iframe
            title={`Email preview ${preview.emailType}`}
            srcDoc={preview.html}
            sandbox=""
            className="mt-4 h-[480px] w-full rounded-md border border-border bg-white"
          />
        </Card>
      ) : null}

      <Card>
        <CardHeader title="Delivery logs" description="Auditable delivery history. Email bodies are never stored." />
        <div className="my-4 grid grid-cols-1 gap-3 sm:grid-cols-4">
          <Select
            label="Status"
            hideLabel
            value={status}
            onChange={(e) => { setStatus(e.target.value); setPage(1); }}
            options={STATUS_OPTIONS}
          />
          <Select
            label="Type"
            hideLabel
            value={emailType}
            onChange={(e) => { setEmailType(e.target.value); setPage(1); }}
            options={TYPE_OPTIONS}
          />
          <form
            className="flex items-center gap-2 sm:col-span-2"
            onSubmit={(e) => {
              e.preventDefault();
              setRecipientFilter(recipientInput);
              setPage(1);
            }}
          >
            <input
              type="search"
              value={recipientInput}
              onChange={(e) => setRecipientInput(e.target.value)}
              placeholder="Search recipient email…"
              aria-label="Search recipient email"
              className="h-9 w-full rounded-md border border-border bg-surface px-3 text-sm focus:outline-none focus-visible:outline-2 focus-visible:outline-primary"
            />
            <Button type="submit" variant="outline" size="sm">
              <Search className="h-3.5 w-3.5" aria-hidden />
              Search
            </Button>
          </form>
        </div>

        {logs.error ? (
          <Alert variant="danger" title="Could not load email logs" description={logs.error.message} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border text-[11px] uppercase tracking-wide text-foreground-subtle">
                <tr>
                  <th className="py-2 pr-3">Recipient</th>
                  <th className="py-2 pr-3">Type</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 pr-3">Attempts</th>
                  <th className="py-2 pr-3">Created</th>
                  <th className="py-2" />
                </tr>
              </thead>
              <tbody>
                {logs.isLoading ? (
                  <tr><td colSpan={6} className="py-6"><Skeleton className="h-6 w-full" /></td></tr>
                ) : (logs.data?.logs ?? []).length === 0 ? (
                  <tr><td colSpan={6} className="py-6 text-center text-foreground-muted">No email records match these filters.</td></tr>
                ) : (
                  (logs.data?.logs ?? []).map((row) => (
                    <tr key={row.id} className="border-b border-border/60">
                      <td className="max-w-[220px] truncate py-2 pr-3">{row.recipient}</td>
                      <td className="py-2 pr-3">{row.email_type}</td>
                      <td className="py-2 pr-3">
                        <Badge variant={STATUS_TONE[row.status] ?? 'neutral'}>{row.status}</Badge>
                      </td>
                      <td className="py-2 pr-3">{row.attempt_count}</td>
                      <td className="py-2 pr-3">{new Date(row.created_at).toLocaleString()}</td>
                      <td className="py-2 text-right">
                        <Button variant="outline" size="sm" onClick={() => setSelected(row)}>
                          Inspect
                        </Button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        <div className="mt-3 flex items-center justify-between text-xs text-foreground-muted">
          <span>{logs.data ? `${logs.data.total} total` : ''}</span>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>
              Previous
            </Button>
            <span>Page {page}{logs.data?.totalPages ? ` of ${logs.data.totalPages}` : ''}</span>
            <Button
              variant="outline"
              size="sm"
              disabled={!logs.data || page >= logs.data.totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      </Card>

      {selected ? (
        <Card>
          <CardHeader
            title="Email record"
            description={`${selected.template_name} · ${selected.provider}`}
            action={<Button variant="ghost" size="sm" onClick={() => setSelected(null)}>Close</Button>}
          />
          <dl className="mt-4 grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
            <div><dt className="text-foreground-subtle">Recipient</dt><dd className="font-semibold">{selected.recipient}</dd></div>
            <div><dt className="text-foreground-subtle">Sender</dt><dd className="break-words">{selected.sender}</dd></div>
            <div><dt className="text-foreground-subtle">Subject</dt><dd>{selected.subject}</dd></div>
            <div><dt className="text-foreground-subtle">Status</dt><dd><Badge variant={STATUS_TONE[selected.status] ?? 'neutral'}>{selected.status}</Badge></dd></div>
            <div><dt className="text-foreground-subtle">Provider message ID</dt><dd className="break-all font-mono">{selected.provider_message_id ?? '—'}</dd></div>
            <div><dt className="text-foreground-subtle">Transaction</dt><dd className="break-all font-mono">{selected.related_transaction_id ?? '—'}</dd></div>
            <div><dt className="text-foreground-subtle">Sent at</dt><dd>{selected.sent_at ? new Date(selected.sent_at).toLocaleString() : '—'}</dd></div>
            <div><dt className="text-foreground-subtle">Delivered at</dt><dd>{selected.delivered_at ? new Date(selected.delivered_at).toLocaleString() : '—'}</dd></div>
            <div className="sm:col-span-2"><dt className="text-foreground-subtle">Last error</dt><dd className="break-words text-danger">{selected.last_error ?? '—'}</dd></div>
          </dl>
        </Card>
      ) : null}

      <Alert
        variant="info"
        title="Privacy and provider limits"
        description="Email subjects and stored records never contain clinical notes or sensitive health details. API keys and webhook signing secrets are managed only through backend environment variables."
      />
    </div>
  );
}
