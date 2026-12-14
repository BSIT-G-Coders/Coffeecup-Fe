import type { CartItem } from './types';

export type PickupWindow = 'asap' | '15m' | '30m' | '45m';

export const MAX_ORDER_NOTES_LENGTH = 1000;

export const PICKUP_WINDOW_OPTIONS: readonly {
  key: PickupWindow;
  label: string;
  noteTag: string | null;
}[] = [
  { key: 'asap', label: 'ASAP', noteTag: null },
  { key: '15m', label: 'In 15 min', noteTag: 'Pickup in 15 mins' },
  { key: '30m', label: 'In 30 min', noteTag: 'Pickup in 30 mins' },
  { key: '45m', label: 'In 45 min', noteTag: 'Pickup in 45 mins' },
];

export const BARISTA_NOTE_PRESETS: readonly string[] = [
  'Less ice',
  'Less sweet',
  'Oat milk',
  'Extra hot',
  'No sugar',
  'Extra shot',
];

export function estimatePrepMinutes(itemCount: number): {
  min: number;
  max: number;
  label: string;
} {
  if (!Number.isFinite(itemCount) || itemCount <= 0) {
    return { min: 0, max: 0, label: '0 mins' };
  }

  const count = Math.floor(itemCount);
  const min = Math.min(35, 4 + Math.max(0, count - 1) * 2);
  const max = Math.min(45, min + 4);
  return {
    min,
    max,
    label: `${min}–${max} mins`,
  };
}

function splitNoteTokens(notes: string): string[] {
  return notes
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);
}

export function hasNotePreset(currentNotes: string, preset: string): boolean {
  const target = preset.trim().toLowerCase();
  if (!target) {
    return false;
  }

  return splitNoteTokens(currentNotes).some(
    (token) => token.toLowerCase() === target
  );
}

export function toggleNotePreset(currentNotes: string, preset: string): string {
  const cleanPreset = preset.trim();
  if (!cleanPreset) {
    return currentNotes;
  }

  const target = cleanPreset.toLowerCase();
  const tokens = splitNoteTokens(currentNotes);
  const exists = tokens.some((token) => token.toLowerCase() === target);

  if (exists) {
    return tokens
      .filter((token) => token.toLowerCase() !== target)
      .join(', ');
  }

  const next = [...tokens, cleanPreset].join(', ');
  if (next.length > MAX_ORDER_NOTES_LENGTH) {
    return currentNotes;
  }
  return next;
}

export function composeOrderNotes(
  pickupWindow: PickupWindow,
  rawNotes: string
): string | undefined {
  const option = PICKUP_WINDOW_OPTIONS.find((opt) => opt.key === pickupWindow);
  const noteTag = option?.noteTag ?? null;
  const trimmed = rawNotes.trim();

  if (!noteTag && !trimmed) {
    return undefined;
  }
  if (noteTag && trimmed) {
    return `[${noteTag}] ${trimmed}`.slice(0, MAX_ORDER_NOTES_LENGTH);
  }
  if (noteTag) {
    return `[${noteTag}]`;
  }
  return trimmed.slice(0, MAX_ORDER_NOTES_LENGTH);
}

export function getLineItemSubtotalCents(
  item: Pick<CartItem, 'priceCents' | 'quantity'>
): number {
  const cents = Number.isFinite(item.priceCents)
    ? Math.max(0, Math.round(item.priceCents))
    : 0;
  const quantity = Number.isFinite(item.quantity)
    ? Math.max(0, Math.floor(item.quantity))
    : 0;
  return cents * quantity;
}
