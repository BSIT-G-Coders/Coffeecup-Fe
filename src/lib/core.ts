import type { CartState, OrderStatus, Product } from './types';

export const EMPTY_CART: CartState = {
  shopId: null,
  shopName: '',
  items: [],
};

export function toCents(amount: number | string): number {
  const num = typeof amount === 'number' ? amount : Number.parseFloat(amount);
  if (!Number.isFinite(num) || num < 0) {
    return 0;
  }
  return Math.round(num * 100);
}

export function formatPrice(amount: number | string): string {
  const cents = toCents(amount);
  return `₱${(cents / 100).toFixed(2)}`;
}

export function formatCents(cents: number): string {
  const safe = Number.isFinite(cents) && cents > 0 ? Math.round(cents) : 0;
  return `₱${(safe / 100).toFixed(2)}`;
}

/**
 * Resolves the Laravel API base URL from EXPO_PUBLIC_API_URL, or infers the
 * dev machine's LAN IP from Expo Go's hostUri/debuggerHost on physical phones.
 */
export function resolveApiBaseUrl(
  envUrl: string | undefined,
  hostUri: string | null | undefined,
  platformOs: string
): string {
  const configured = envUrl?.trim().replace(/\/+$/, '');
  if (configured) {
    return configured;
  }

  if (platformOs !== 'web' && hostUri?.trim()) {
    const cleaned = hostUri.trim().replace(/^[a-z]+:\/\//i, '');
    const host = cleaned.split('/')[0]?.split(':')[0] ?? '';

    if (
      host &&
      host !== 'localhost' &&
      host !== '127.0.0.1' &&
      !host.endsWith('.exp.direct')
    ) {
      return `http://${host}:8000`;
    }
  }

  return platformOs === 'android'
    ? 'http://10.0.2.2:8000'
    : 'http://localhost:8000';
}

export function ensureImageFilename(
  fileName: string | null | undefined,
  uri: string,
  mimeType: string | null | undefined
): { filename: string; mimeType: string } {
  const uriSegment = uri.split('?')[0]?.split('/').pop()?.trim() || '';
  const rawName = fileName?.trim() || uriSegment || 'upload.jpg';
  const lower = rawName.toLowerCase();

  let resolvedMime = mimeType?.trim().toLowerCase() || '';
  if (!resolvedMime.startsWith('image/')) {
    if (lower.endsWith('.png')) {
      resolvedMime = 'image/png';
    } else if (lower.endsWith('.webp')) {
      resolvedMime = 'image/webp';
    } else {
      resolvedMime = 'image/jpeg';
    }
  }

  const hasValidExt = /\.(jpe?g|png|webp)$/i.test(rawName);
  const ext =
    resolvedMime === 'image/png'
      ? '.png'
      : resolvedMime === 'image/webp'
        ? '.webp'
        : '.jpg';
  const filename = hasValidExt ? rawName : `${rawName}${ext}`;

  return { filename, mimeType: resolvedMime };
}

export function getHttpErrorMessage(
  status: number,
  serverMessage?: string | null
): string {
  const trimmed = serverMessage?.trim();
  if (trimmed) {
    return trimmed;
  }

  switch (status) {
    case 401:
      return 'Your session expired. Please sign in again.';
    case 403:
      return 'You do not have permission to perform this action.';
    case 404:
      return 'The requested item could not be found.';
    case 413:
      return 'The selected image is too large. Please choose a smaller photo (max 5 MB).';
    case 422:
      return 'Please check the highlighted fields and try again.';
    case 429:
      return 'Too many attempts. Please wait a moment and try again.';
    default:
      return status >= 500
        ? 'The server ran into an error. Please try again.'
        : `Request failed (${status}).`;
  }
}

export function classifyClientFetchError(
  err: unknown,
  apiBaseUrl: string,
  aborted: boolean,
  timeoutMs: number
): string {
  const name = err instanceof Error ? err.name : '';
  const msg = err instanceof Error ? err.message : String(err ?? '');

  if (aborted || name === 'AbortError') {
    const seconds = Math.max(1, Math.round(timeoutMs / 1000));
    return `Request timed out after ${seconds}s contacting ${apiBaseUrl}. Check your connection and try again.`;
  }

  const lower = msg.toLowerCase();
  const isNetworkFailure =
    name === 'TypeError' ||
    /network|failed to fetch|connect|refused|reset|host|socket|offline|dns|econn|timeout/i.test(
      lower
    );

  if (isNetworkFailure) {
    return `Could not reach ${apiBaseUrl}. Make sure Laravel is running with "php artisan serve --host=0.0.0.0 --port=8000" on the same Wi-Fi.`;
  }

  return msg || 'Unexpected request error.';
}

/**
 * Rewrites local dev origins (localhost / 127.0.0.1) or relative /storage paths
 * to match the active API_BASE_URL so images load on Android emulators and LAN devices.
 */
export function resolveImageUrl(
  url: string | null | undefined,
  apiBaseUrl: string
): string | null {
  if (!url || !url.trim()) {
    return null;
  }

  const trimmed = url.trim();
  const base = apiBaseUrl.replace(/\/+$/, '');

  if (trimmed.startsWith('/')) {
    return `${base}${trimmed}`;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1') {
      return `${base}${parsed.pathname}${parsed.search}`;
    }
    return trimmed;
  } catch {
    return `${base}/${trimmed.replace(/^\/+/, '')}`;
  }
}

export const ORDER_STEPS: readonly { key: OrderStatus; label: string }[] = [
  { key: 'pending', label: 'Placed' },
  { key: 'preparing', label: 'Brewing' },
  { key: 'ready', label: 'Ready' },
  { key: 'completed', label: 'Picked up' },
];

export const ORDER_STATUS_META: Record<
  OrderStatus,
  {
    label: string;
    subtitle: string;
    tone: 'amber' | 'primary' | 'sage' | 'danger';
    stepIndex: number;
  }
> = {
  pending: {
    label: 'Pending',
    subtitle: 'Waiting for the barista to confirm your order.',
    tone: 'amber',
    stepIndex: 0,
  },
  preparing: {
    label: 'Preparing',
    subtitle: 'Your drinks are being handcrafted right now.',
    tone: 'primary',
    stepIndex: 1,
  },
  ready: {
    label: 'Ready for Pickup',
    subtitle: 'Hot and ready at the counter!',
    tone: 'sage',
    stepIndex: 2,
  },
  completed: {
    label: 'Completed',
    subtitle: 'Order picked up. Enjoy your cup!',
    tone: 'sage',
    stepIndex: 3,
  },
  cancelled: {
    label: 'Cancelled',
    subtitle: 'This order was cancelled.',
    tone: 'danger',
    stepIndex: -1,
  },
};

export function getNextOwnerStatus(
  status: OrderStatus
): { status: OrderStatus; label: string } | null {
  switch (status) {
    case 'pending':
      return { status: 'preparing', label: 'Start Preparing' };
    case 'preparing':
      return { status: 'ready', label: 'Mark Ready' };
    case 'ready':
      return { status: 'completed', label: 'Complete Order' };
    default:
      return null;
  }
}

export type CartAction =
  | {
      type: 'ADD_ITEM';
      shopId: number;
      shopName: string;
      product: Pick<Product, 'id' | 'name' | 'price' | 'image_url'>;
    }
  | {
      type: 'REPLACE_WITH_ITEM';
      shopId: number;
      shopName: string;
      product: Pick<Product, 'id' | 'name' | 'price' | 'image_url'>;
    }
  | { type: 'SET_QTY'; productId: number; quantity: number }
  | { type: 'REMOVE_ITEM'; productId: number }
  | { type: 'CLEAR' };

export function cartReducer(state: CartState, action: CartAction): CartState {
  switch (action.type) {
    case 'ADD_ITEM': {
      if (state.shopId !== null && state.shopId !== action.shopId) {
        return state;
      }

      const existing = state.items.find((i) => i.productId === action.product.id);
      if (existing) {
        return {
          shopId: action.shopId,
          shopName: action.shopName,
          items: state.items.map((item) =>
            item.productId === action.product.id
              ? { ...item, quantity: Math.min(100, item.quantity + 1) }
              : item
          ),
        };
      }

      return {
        shopId: action.shopId,
        shopName: action.shopName,
        items: [
          ...state.items,
          {
            productId: action.product.id,
            name: action.product.name,
            priceCents: toCents(action.product.price),
            imageUrl: action.product.image_url,
            quantity: 1,
          },
        ],
      };
    }

    case 'REPLACE_WITH_ITEM':
      return {
        shopId: action.shopId,
        shopName: action.shopName,
        items: [
          {
            productId: action.product.id,
            name: action.product.name,
            priceCents: toCents(action.product.price),
            imageUrl: action.product.image_url,
            quantity: 1,
          },
        ],
      };

    case 'SET_QTY': {
      if (action.quantity <= 0) {
        const nextItems = state.items.filter(
          (item) => item.productId !== action.productId
        );
        return nextItems.length === 0
          ? EMPTY_CART
          : { ...state, items: nextItems };
      }

      return {
        ...state,
        items: state.items.map((item) =>
          item.productId === action.productId
            ? { ...item, quantity: Math.min(100, action.quantity) }
            : item
        ),
      };
    }

    case 'REMOVE_ITEM': {
      const nextItems = state.items.filter(
        (item) => item.productId !== action.productId
      );
      return nextItems.length === 0 ? EMPTY_CART : { ...state, items: nextItems };
    }

    case 'CLEAR':
      return EMPTY_CART;
  }
}

export function getCartSummary(state: CartState): {
  itemCount: number;
  subtotalCents: number;
} {
  let itemCount = 0;
  let subtotalCents = 0;

  for (const item of state.items) {
    itemCount += item.quantity;
    subtotalCents += item.priceCents * item.quantity;
  }

  return { itemCount, subtotalCents };
}

export function getShopInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) {
    return 'CC';
  }
  if (words.length === 1) {
    return words[0].slice(0, 2).toUpperCase();
  }
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}
