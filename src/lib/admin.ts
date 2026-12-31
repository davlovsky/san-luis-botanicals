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