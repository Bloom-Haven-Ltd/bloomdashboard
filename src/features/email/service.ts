/**
 * Email management service — talks only to the backend admin email endpoints.
 * The dashboard never sees provider secrets; `/admin/email/config` returns
 * safe status booleans only.
 */
import { apiGet, apiPatch } from '@/lib/api/client';

export type EmailStatus =
  | 'PENDING'
  | 'PROCESSING'
  | 'SENT'
  | 'DELIVERED'
  | 'FAILED'
  | 'BOUNCED'
  | 'COMPLAINED';

export interface EmailLogDto {
  id: string;
  recipient: string;
  sender: string;
  subject: string;
  template_name: string;
  email_type: string;
  provider: string;
  provider_message_id: string | null;
  related_user_id: string | null;
  related_appointment_id: string | null;
  related_transaction_id: string | null;
  status: EmailStatus;
  attempt_count: number;
  last_error: string | null;
  created_at: string;
  sent_at: string | null;
  delivered_at: string | null;
}

export interface EmailOverviewDto {
  total_emails: number;
  sent: number;
  delivered: number;
  failed: number;
  bounced: number;
  complained: number;
  pending: number;
  delivery_rate: number;
  recent_activity: EmailLogDto[];
}

export interface EmailLogListParams {
  page?: number;
  pageSize?: number;
  recipient?: string;
  emailType?: string;
  status?: string;
  signal?: AbortSignal;
}

export interface EmailLogListResult {
  logs: EmailLogDto[];
  total: number;
  page: number;
  totalPages: number;
}

export async function fetchEmailOverview(signal?: AbortSignal): Promise<EmailOverviewDto> {
  return apiGet<EmailOverviewDto>('/admin/email/overview', { signal });
}

export async function fetchEmailLogs(params: EmailLogListParams = {}): Promise<EmailLogListResult> {
  const { page = 1, pageSize = 20, recipient, emailType, status, signal } = params;
  const query = new URLSearchParams({ page: String(page), page_size: String(pageSize) });
  if (recipient?.trim()) query.set('recipient', recipient.trim());
  if (emailType) query.set('email_type', emailType);
  if (status) query.set('status', status);

  const raw = await apiGet<{
    data: EmailLogDto[];
    total: number;
    page: number;
    total_pages: number;
  }>(`/admin/email/logs?${query.toString()}`, { signal });
  return { logs: raw.data ?? [], total: raw.total ?? 0, page: raw.page ?? page, totalPages: raw.total_pages ?? 0 };
}

export interface EmailConfigDto {
  provider: string;
  enabled: boolean;
  provider_configured: boolean;
  sending_domain: string;
  from_email: string;
  from_name: string;
  webhook_configured: boolean;
  queue_worker_running: boolean;
  max_retries: number;
  retry_backoff_seconds: number;
}

export async function fetchEmailConfig(signal?: AbortSignal): Promise<EmailConfigDto> {
  return apiGet<EmailConfigDto>('/admin/email/config', { signal });
}

export interface EmailTemplateDto {
  email_type: string;
  template_name: string;
  subject: string;
  description: string;
  category: string;
  critical: boolean;
  enabled: boolean;
}

export async function fetchEmailTemplates(signal?: AbortSignal): Promise<EmailTemplateDto[]> {
  return apiGet<EmailTemplateDto[]>('/admin/email/templates', { signal });
}

export async function previewEmailTemplate(
  emailType: string,
  signal?: AbortSignal,
): Promise<{ email_type: string; subject: string; html: string; text: string }> {
  return apiGet(`/admin/email/templates/${encodeURIComponent(emailType)}/preview`, { signal });
}

export async function setEmailTemplateEnabled(
  emailType: string,
  enabled: boolean,
): Promise<EmailTemplateDto> {
  return apiPatch<EmailTemplateDto>(`/admin/email/templates/${encodeURIComponent(emailType)}`, {
    enabled,
  });
}
