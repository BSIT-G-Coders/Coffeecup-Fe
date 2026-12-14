import type { CoffeeShop, Product } from './types';

export type ShopSortOption = 'featured' | 'most_items' | 'name_asc';
export type MenuSortOption = 'featured' | 'price_asc' | 'price_desc' | 'name_asc';

function parsePriceCents(amount: number | string): number {
  const num = typeof amount === 'number' ? amount : Number.parseFloat(amount);
  if (!Number.isFinite(num) || num < 0) {
    return 0;
  }
  return Math.round(num * 100);
}

function compareNames(a: string, b: string): number {
  return a.localeCompare(b, undefined, { sensitivity: 'base' });
}

export function getShopStartingPriceCents(
  products: readonly Pick<Product, 'price'>[] | undefined
): number | null {
  if (!products || products.length === 0) {
    return null;
  }

  let lowest: number | null = null;
  for (const product of products) {
    const cents = parsePriceCents(product.price);
    if (cents > 0 && (lowest === null || cents < lowest)) {
      lowest = cents;
    }
  }

  return lowest;
}

export function sortCoffeeShops(
  shops: readonly CoffeeShop[],
  sortBy: ShopSortOption
): CoffeeShop[] {
  const copy = [...shops];

  switch (sortBy) {
    case 'most_items':
      return copy.sort((a, b) => {
        const countA = a.products_count ?? a.products?.length ?? 0;
        const countB = b.products_count ?? b.products?.length ?? 0;
        if (countB !== countA) {
          return countB - countA;
        }
        return compareNames(a.name, b.name);
      });

    case 'name_asc':
      return copy.sort((a, b) => compareNames(a.name, b.name));

    case 'featured':
    default:
      return copy;
  }
}

export function filterAndSortProducts(
  products: readonly Product[],
  query: string,
  sortBy: MenuSortOption
): Product[] {
  const normalizedQuery = query.trim().toLowerCase();
  const filtered = normalizedQuery
    ? products.filter(
        (product) =>
          product.name.toLowerCase().includes(normalizedQuery) ||
          (product.description ?? '').toLowerCase().includes(normalizedQuery)
      )
    : [...products];

  switch (sortBy) {
    case 'price_asc':
      return filtered.sort((a, b) => {
        const diff = parsePriceCents(a.price) - parsePriceCents(b.price);
        return diff !== 0 ? diff : compareNames(a.name, b.name);
      });

    case 'price_desc':
      return filtered.sort((a, b) => {
        const diff = parsePriceCents(b.price) - parsePriceCents(a.price);
        return diff !== 0 ? diff : compareNames(a.name, b.name);
      });

    case 'name_asc':
      return filtered.sort((a, b) => compareNames(a.name, b.name));

    case 'featured':
    default:
      return filtered;
  }
}

export function buildContactUrl(
  kind: 'phone' | 'email' | 'website',
  rawValue: string | null | undefined
): string | null {
  const trimmed = rawValue?.trim() ?? '';
  if (!trimmed) {
    return null;
  }

  switch (kind) {
    case 'phone': {
      const hasLeadingPlus = trimmed.startsWith('+');
      const digits = trimmed.replace(/\D/g, '');
      if (!digits) {
        return null;
      }
      return `tel:${hasLeadingPlus ? '+' : ''}${digits}`;
    }

    case 'email': {
      if (/\s/.test(trimmed) || !trimmed.includes('@')) {
        return null;
      }
      return `mailto:${trimmed}`;
    }

    case 'website': {
      if (/^(javascript|data|vbscript):/i.test(trimmed)) {
        return null;
      }
      if (/^[a-z][a-z0-9+.-]*:/i.test(trimmed) && !/^https?:\/\//i.test(trimmed)) {
        return null;
      }

      const candidate = /^https?:\/\//i.test(trimmed)
        ? trimmed
        : `https://${trimmed}`;

      try {
        const parsed = new URL(candidate);
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
          return null;
        }
        if (parsed.hostname !== 'localhost' && !parsed.hostname.includes('.')) {
          return null;
        }
        return parsed.toString();
      } catch {
        return null;
      }
    }
  }
}

export function hasMorePages(currentPage: number, lastPage: number): boolean {
  return (
    Number.isFinite(currentPage) &&
    Number.isFinite(lastPage) &&
    currentPage >= 1 &&
    currentPage < lastPage
  );
}

export function mergeUniqueShops(
  existing: readonly CoffeeShop[],
  incoming: readonly CoffeeShop[]
): CoffeeShop[] {
  const incomingById = new Map<number, CoffeeShop>();
  for (const shop of incoming) {
    incomingById.set(shop.id, shop);
  }

  const seenIds = new Set<number>();
  const merged = existing.map((shop) => {
    seenIds.add(shop.id);
    return incomingById.get(shop.id) ?? shop;
  });

  for (const shop of incoming) {
    if (!seenIds.has(shop.id)) {
      seenIds.add(shop.id);
      merged.push(shop);
    }
  }

  return merged;
}
