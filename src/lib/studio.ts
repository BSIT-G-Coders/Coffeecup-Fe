import type { CoffeeShop, Order, Product } from './types';

export const PRODUCT_PRICE_PRESETS: readonly string[] = [
  '95.00',
  '120.00',
  '145.00',
  '165.00',
  '185.00',
];

function parseMoneyCents(amount: string | number): number {
  const num = typeof amount === 'number' ? amount : Number.parseFloat(amount);
  if (!Number.isFinite(num) || num < 0) {
    return 0;
  }
  return Math.round(num * 100);
}

export function getShopStudioMetrics(
  products: readonly Product[],
  orders: readonly Order[]
): {
  menuCount: number;
  averagePriceCents: number;
  activeOrderCount: number;
  revenueCents: number;
} {
  const menuCount = products.length;
  let priceSumCents = 0;
  for (const product of products) {
    priceSumCents += parseMoneyCents(product.price);
  }
  const averagePriceCents =
    menuCount > 0 ? Math.round(priceSumCents / menuCount) : 0;

  let activeOrderCount = 0;
  let revenueCents = 0;
  for (const order of orders) {
    if (
      order.status === 'pending' ||
      order.status === 'preparing' ||
      order.status === 'ready'
    ) {
      activeOrderCount += 1;
    }
    if (order.status !== 'cancelled') {
      revenueCents += parseMoneyCents(order.total_amount);
    }
  }

  return {
    menuCount,
    averagePriceCents,
    activeOrderCount,
    revenueCents,
  };
}

export function getStorefrontChecklist(
  shop: Pick<CoffeeShop, 'image_url' | 'phone' | 'email' | 'website'>,
  productCount: number
): {
  completed: number;
  total: number;
  percent: number;
  missingLabels: string[];
} {
  const checks: readonly { passed: boolean; label: string }[] = [
    { passed: Boolean(shop.image_url?.trim()), label: 'cover photo' },
    {
      passed: Boolean(shop.phone?.trim() || shop.email?.trim()),
      label: 'contact info',
    },
    { passed: Boolean(shop.website?.trim()), label: 'website' },
    { passed: productCount > 0, label: 'menu items' },
  ];

  const missingLabels = checks.filter((c) => !c.passed).map((c) => c.label);
  const total = checks.length;
  const completed = total - missingLabels.length;
  const percent = Math.round((completed / total) * 100);

  return { completed, total, percent, missingLabels };
}

export function normalizeWebsiteInput(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) {
    return '';
  }
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  return `https://${trimmed}`;
}

export function validateShopFormInput(input: {
  name: string;
  description: string;
  city: string;
  address: string;
  email?: string;
  website?: string;
}): Record<string, string> {
  const errors: Record<string, string> = {};

  if (!input.name.trim()) {
    errors.name = 'Shop name is required.';
  }
  if (!input.description.trim()) {
    errors.description = 'Description is required.';
  }
  if (!input.city.trim()) {
    errors.city = 'City is required.';
  }
  if (!input.address.trim()) {
    errors.address = 'Address is required.';
  }

  const trimmedEmail = input.email?.trim() ?? '';
  if (trimmedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
    errors.email = 'Enter a valid contact email.';
  }

  const trimmedWebsite = input.website?.trim() ?? '';
  if (trimmedWebsite) {
    const websiteError =
      'Enter a valid website URL (e.g. https://yourshop.com).';
    if (
      /^(javascript|data|vbscript):/i.test(trimmedWebsite) ||
      (/^[a-z][a-z0-9+.-]*:/i.test(trimmedWebsite) &&
        !/^https?:\/\//i.test(trimmedWebsite))
    ) {
      errors.website = websiteError;
    } else {
      try {
        const parsed = new URL(normalizeWebsiteInput(trimmedWebsite));
        if (
          (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') ||
          (parsed.hostname !== 'localhost' && !parsed.hostname.includes('.'))
        ) {
          errors.website = websiteError;
        }
      } catch {
        errors.website = websiteError;
      }
    }
  }

  return errors;
}

export function validateProductFormInput(input: {
  name: string;
  price: string;
}): {
  errors: Record<string, string>;
  normalizedPrice: string | null;
} {
  const errors: Record<string, string> = {};

  if (!input.name.trim()) {
    errors.name = 'Product name is required.';
  }

  const trimmedPrice = input.price.trim();
  const numericPrice = Number(trimmedPrice);
  if (
    !trimmedPrice ||
    !Number.isFinite(numericPrice) ||
    numericPrice <= 0 ||
    numericPrice > 100000
  ) {
    errors.price = 'Enter a valid price greater than 0 (e.g. 150.00).';
  }

  return {
    errors,
    normalizedPrice:
      Object.keys(errors).length === 0 ? numericPrice.toFixed(2) : null,
  };
}
