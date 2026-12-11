import type { SupportTicket, TicketMessage, TicketPriority } from '../types';

/** Lampiran disimpan sebagai referensi nama file di akhir isi pesan. */
const ATTACHMENT_RE = /\n?\[Lampiran: ([^\]]+)\]\s*$/;

export function encodeMessageBody(text: string, attachmentName?: string): string {
  const body = text.trim();
  return attachmentName ? `${body}\n[Lampiran: ${attachmentName}]` : body;
}

export function decodeMessageBody(body: string): { text: string; attachment?: TicketMessage['attachment'] } {
  const m = body.match(ATTACHMENT_RE);
  if (!m) return { text: body };
  const name = m[1];
  const isImage = /\.(png|jpe?g|gif|webp|heic|bmp)$/i.test(name);
  return { text: body.replace(ATTACHMENT_RE, ''), attachment: { name, type: isImage ? 'image' : 'document' } };
}

/** Target SLA per prioritas (jam). */
export const SLA_HOURS: Record<TicketPriority, number> = {
  Kritis: 4,
  Tinggi: 8,
  Sedang: 24,
  Rendah: 72,
};

export function slaDueFrom(priority: TicketPriority, from = new Date()): string {
  return new Date(from.getTime() + SLA_HOURS[priority] * 3_600_000).toISOString();
}

export function formatDateTime(iso?: string | null): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export function formatRelative(iso?: string | null): string {
  if (!iso) return '—';
  const diff = Date.now() - new Date(iso).getTime();
  const min = Math.round(diff / 60_000);
  if (min < 1) return 'Baru saja';
  if (min < 60) return `${min} mnt lalu`;
  const h = Math.round(min / 60);
  if (h < 24) return `${h} jam lalu`;
  const d = Math.round(h / 24);
  if (d < 7) return `${d} hari lalu`;
  return new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
}

export function slaInfo(dueIso: string | null | undefined, isDone: boolean): { text: string; breached: boolean } {
  if (!dueIso) return { text: '—', breached: false };
  if (isDone) return { text: `Target ${formatDateTime(dueIso)}`, breached: false };
  const left = new Date(dueIso).getTime() - Date.now();
  const abs = Math.abs(left);
  const h = Math.floor(abs / 3_600_000);
  const m = Math.floor((abs % 3_600_000) / 60_000);
  const span = h >= 24 ? `${Math.floor(h / 24)}h ${h % 24}j` : `${h}j ${String(m).padStart(2, '0')}m`;
  return left >= 0 ? { text: `Sisa ${span}`, breached: false } : { text: `Terlewat ${span}`, breached: true };
}

export function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return (name.slice(0, 2) || 'TS').toUpperCase();
}

interface TicketRow {
  id: string;
  title: string;
  category: SupportTicket['category'];
  priority: SupportTicket['priority'];
  status: SupportTicket['status'];
  created_by: string;
  description: string;
  bug_steps: string | null;
  device_info: string | null;
  telemetry_consent: boolean;
  internal_note: string | null;
  sla_due_at: string | null;
  sla_breached: boolean | null;
  rating: number | null;
  rating_comment: string | null;
  is_closed: boolean;
  created_at: string;
  updated_at: string;
  assigned_admin_id?: string | null;
  assigned_name?: string | null;
  creator?: { name: string } | null;
  ticket_messages?: { id: string; sender: 'user' | 'agent'; sender_user_id: string | null; body: string; created_at: string }[];
}

export function mapTicketRow(t: TicketRow, viewerId: string): SupportTicket {
  const creatorName = t.creator?.name ?? (t.created_by === viewerId ? 'Anda' : 'Pengguna');
  const assignedTo = t.assigned_name || 'Tim Support';
  const messages = [...(t.ticket_messages ?? [])]
    .sort((a, b) => a.created_at.localeCompare(b.created_at))
    .map((m) => {
      const { text, attachment } = decodeMessageBody(m.body);
      const mine = m.sender_user_id === viewerId;
      return {
        id: m.id,
        sender: m.sender,
        senderName: mine ? 'Anda' : m.sender === 'agent' ? 'Tim Support' : creatorName,
        text,
        attachment,
        timestamp: formatDateTime(m.created_at),
      } satisfies TicketMessage;
    });
  const lastActivity = [t.updated_at, ...(t.ticket_messages ?? []).map((m) => m.created_at)].sort().at(-1) ?? t.updated_at;
  // Tiket lama tanpa sla_due_at: hitung dari waktu dibuat + target prioritas
  const slaDue = t.sla_due_at ?? new Date(new Date(t.created_at).getTime() + SLA_HOURS[t.priority] * 3_600_000).toISOString();
  const sla = slaInfo(slaDue, t.status === 'Selesai');
  return {
    id: t.id,
    title: t.title,
    category: t.category,
    priority: t.priority,
    status: t.status,
    createdBy: creatorName,
    createdById: t.created_by,
    assignedTo,
    assignedAdminId: t.assigned_admin_id ?? null,
    agentInitials: initialsOf(assignedTo),
    createdAt: formatDateTime(t.created_at),
    updatedAt: formatDateTime(lastActivity),
    lastActivityIso: lastActivity,
    relativeTime: formatRelative(lastActivity),
    slaText: sla.text,
    slaBreached: sla.breached,
    description: t.description,
    bugSteps: t.bug_steps ?? undefined,
    deviceInfo: t.device_info ?? '',
    telemetryConsent: t.telemetry_consent,
    internalNote: t.internal_note ?? undefined,
    rating: t.rating ?? undefined,
    ratingComment: t.rating_comment ?? undefined,
    isClosed: t.is_closed,
    messages,
  };
}

export function describeDevice(): string {
  const ua = navigator.userAgent;
  const browser = /Edg\//.test(ua) ? 'Edge' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : 'Browser';
  const os = /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iOS' : /Windows/.test(ua) ? 'Windows' : /Mac OS/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : 'OS lain';
  return `${browser} · ${os} · KINETIQ web`;
}
