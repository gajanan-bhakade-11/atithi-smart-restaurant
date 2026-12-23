export function formatInr(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amount || 0);
}

export function formatTimeAgo(dateStr: string | Date): string {
  const diffMs = Date.now() - new Date(dateStr).getTime();
  const mins = Math.max(0, Math.floor(diffMs / 60000));
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ${mins % 60}m ago`;
  return new Date(dateStr).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
  });
}

export function getElapsedMinutes(dateStr: string | Date): number {
  return Math.max(0, Math.floor((Date.now() - new Date(dateStr).getTime()) / 60000));
}

export const ORDER_STATUS_META: Record<
  string,
  { label: string; badgeClass: string; kdsBorder: string }
> = {
  NEW: {
    label: 'New Order',
    badgeClass: 'bg-amber-100 text-amber-900 border-amber-300',
    kdsBorder: 'border-l-amber-500',
  },
  ACCEPTED: {
    label: 'Confirmed',
    badgeClass: 'bg-sky-100 text-sky-900 border-sky-300',
    kdsBorder: 'border-l-sky-500',
  },
  PREPARING: {
    label: 'Preparing',
    badgeClass: 'bg-orange-100 text-orange-900 border-orange-300',
    kdsBorder: 'border-l-orange-500',
  },
  READY: {
    label: 'Ready to Serve',
    badgeClass: 'bg-emerald-100 text-emerald-900 border-emerald-300',
    kdsBorder: 'border-l-emerald-600',
  },
  SERVED: {
    label: 'Served',
    badgeClass: 'bg-stone-200 text-stone-800 border-stone-300',
    kdsBorder: 'border-l-stone-500',
  },
  CANCELLED: {
    label: 'Cancelled',
    badgeClass: 'bg-rose-100 text-rose-900 border-rose-300',
    kdsBorder: 'border-l-rose-600',
  },
  REJECTED: {
    label: 'Rejected',
    badgeClass: 'bg-red-100 text-red-900 border-red-300',
    kdsBorder: 'border-l-red-600',
  },
};
