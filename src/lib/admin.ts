export const STATUSES = ['awaiting_payment', 'paid', 'shipped', 'cancelled'] as const;
export type Status = (typeof STATUSES)[number];

export const STATUS_LABELS: Record<Status, string> = {
  awaiting_payment: 'Awaiting payment',
  paid: 'Paid',
  shipped: 'Shipped',
  cancelled: 'Cancelled',
};

export const isStatus = (value: string): value is Status =>
  (STATUSES as readonly string[]).includes(value);

export const statusLabel = (value: string) =>
  isStatus(value) ? STATUS_LABELS[value] : value;

// The database stores times in UTC; show them in Colorado time.
export function formatDate(sqliteDate: string) {
  const date = new Date(sqliteDate.replace(' ', 'T') + 'Z');
  return date.toLocaleString('en-US', {
    timeZone: 'America/Denver',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

// "Piñon resin" -> "pinon-resin"
export function slugify(text: string) {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

// "12.50" or "$12.50" -> 1250; anything else -> null
export function parseCents(value: string): number | null {
  if (value.trim() === '') return null;
  const n = Number(value.replace(/[$,\s]/g, ''));
  if (!Number.isFinite(n) || n < 0) return null;
  return Math.round(n * 100);
}

// 1250 -> "12.50"
export const centsToInput = (cents: number) => (cents / 100).toFixed(2);

export const MAX_PHOTOS = 6;
export const MAX_FEATURED = 3;