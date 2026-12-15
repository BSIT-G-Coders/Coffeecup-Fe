import type { Order, OrderStatus } from './types';

const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

function parseAmountCents(amount: string | number): number {
  const num = typeof amount === 'number' ? amount : Number.parseFloat(amount);
  if (!Number.isFinite(num) || num < 0) {
    return 0;
  }
  return Math.round(num * 100);
}

export function isActiveOrderStatus(status: OrderStatus): boolean {
  return status === 'pending' || status === 'preparing' || status === 'ready';
}

export function getOrderStats(orders: readonly Order[]): {
  totalCount: number;
  activeCount: number;
  completedCount: number;
  totalSpentCents: number;
} {
  let activeCount = 0;
  let completedCount = 0;
  let totalSpentCents = 0;

  for (const order of orders) {
    if (isActiveOrderStatus(order.status)) {
      activeCount += 1;
    }
    if (order.status === 'completed') {
      completedCount += 1;
    }
    if (order.status !== 'cancelled') {
      totalSpentCents += parseAmountCents(order.total_amount);
    }
  }

  return {
    totalCount: orders.length,
    activeCount,
    completedCount,
    totalSpentCents,
  };
}

export function filterOrdersByQuery(
  orders: readonly Order[],
  query: string
): Order[] {
  const q = query.trim().toLowerCase();
  if (!q) {
    return [...orders];
  }

  return orders.filter((order) => {
    if (order.order_number.toLowerCase().includes(q)) {
      return true;
    }
    if ((order.coffee_shop?.name ?? '').toLowerCase().includes(q)) {
      return true;
    }
    return (order.items ?? []).some((item) =>
      item.product_name.toLowerCase().includes(q)
    );
  });
}

export function formatOrderRelativeTime(
  isoDate: string | null | undefined,
  nowMs: number = Date.now()
): string {
  if (!isoDate || !isoDate.trim()) {
    return '';
  }

  const ts = Date.parse(isoDate);
  if (!Number.isFinite(ts)) {
    return '';
  }

  const diffSeconds = Math.floor((nowMs - ts) / 1000);
  if (diffSeconds < 60) {
    return 'Just now';
  }
  if (diffSeconds < 3600) {
    return `${Math.floor(diffSeconds / 60)}m ago`;
  }
  if (diffSeconds < 86400) {
    return `${Math.floor(diffSeconds / 3600)}h ago`;
  }
  if (diffSeconds < 7 * 86400) {
    return `${Math.floor(diffSeconds / 86400)}d ago`;
  }

  const d = new Date(ts);
  return `${SHORT_MONTHS[d.getMonth()]} ${d.getDate()}`;
}

export function parseOrderNotes(rawNotes: string | null | undefined): {
  pickupTag: string | null;
  baristaNotes: string | null;
} {
  const trimmed = rawNotes?.trim() ?? '';
  if (!trimmed) {
    return { pickupTag: null, baristaNotes: null };
  }

  const match = /^\[(Pickup[^\]]+)\]\s*([\s\S]*)$/i.exec(trimmed);
  if (match) {
    return {
      pickupTag: match[1].trim(),
      baristaNotes: match[2].trim() || null,
    };
  }

  return {
    pickupTag: null,
    baristaNotes: trimmed,
  };
}

export interface ReorderableItem {
  productId: number;
  name: string;
  unitPrice: string;
  quantity: number;
  imageUrl: string | null;
}

export function getReorderableItems(
  order: Pick<Order, 'items'>
): ReorderableItem[] {
  const byId = new Map<number, ReorderableItem>();

  for (const item of order.items ?? []) {
    if (
      typeof item.product_id !== 'number' ||
      !Number.isFinite(item.product_id) ||
      item.product_id <= 0 ||
      !Number.isFinite(item.quantity) ||
      item.quantity <= 0
    ) {
      continue;
    }

    const qty = Math.floor(item.quantity);
    const existing = byId.get(item.product_id);
    if (existing) {
      existing.quantity = Math.min(100, existing.quantity + qty);
      if (!existing.imageUrl && item.product?.image_url) {
        existing.imageUrl = item.product.image_url;
      }
    } else {
      byId.set(item.product_id, {
        productId: item.product_id,
        name: item.product_name,
        unitPrice: item.unit_price,
        quantity: Math.min(100, qty),
        imageUrl: item.product?.image_url ?? null,
      });
    }
  }

  return Array.from(byId.values());
}
