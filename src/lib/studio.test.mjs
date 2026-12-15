import assert from 'node:assert/strict';
import test from 'node:test';

import {
  getShopStudioMetrics,
  getStorefrontChecklist,
  normalizeWebsiteInput,
  validateProductFormInput,
  validateShopFormInput,
} from './studio.ts';

test('getShopStudioMetrics computes menu averages, active queue, and non-cancelled revenue', () => {
  assert.deepEqual(getShopStudioMetrics([], []), {
    menuCount: 0,
    averagePriceCents: 0,
    activeOrderCount: 0,
    revenueCents: 0,
  });

  const products = [
    {
      id: 1,
      name: 'Americano',
      description: null,
      price: '120.00',
      coffee_shop_id: 1,
      image_url: null,
    },
    {
      id: 2,
      name: 'Spanish Latte',
      description: null,
      price: 165,
      coffee_shop_id: 1,
      image_url: null,
    },
  ];
  const orders = [
    {
      id: 1,
      order_number: 'ORD-1',
      user_id: 2,
      coffee_shop_id: 1,
      status: 'pending',
      total_amount: '120.00',
      notes: null,
      created_at: '2026-01-10T08:00:00Z',
      updated_at: '2026-01-10T08:00:00Z',
    },
    {
      id: 2,
      order_number: 'ORD-2',
      user_id: 3,
      coffee_shop_id: 1,
      status: 'completed',
      total_amount: '165.00',
      notes: null,
      created_at: '2026-01-10T08:10:00Z',
      updated_at: '2026-01-10T08:25:00Z',
    },
    {
      id: 3,
      order_number: 'ORD-3',
      user_id: 4,
      coffee_shop_id: 1,
      status: 'cancelled',
      total_amount: '500.00',
      notes: null,
      created_at: '2026-01-10T08:15:00Z',
      updated_at: '2026-01-10T08:18:00Z',
    },
  ];

  assert.deepEqual(getShopStudioMetrics(products, orders), {
    menuCount: 2,
    averagePriceCents: 14250,
    activeOrderCount: 1,
    revenueCents: 28500,
  });
});

test('getStorefrontChecklist evaluates completeness percentage and missing labels', () => {
  assert.deepEqual(
    getStorefrontChecklist(
      { image_url: null, phone: null, email: null, website: null },
      0
    ),
    {
      completed: 0,
      total: 4,
      percent: 0,
      missingLabels: ['cover photo', 'contact info', 'website', 'menu items'],
    }
  );

  assert.deepEqual(
    getStorefrontChecklist(
      {
        image_url: '/storage/shop.jpg',
        phone: '09175550101',
        email: null,
        website: null,
      },
      3
    ),
    {
      completed: 3,
      total: 4,
      percent: 75,
      missingLabels: ['website'],
    }
  );

  assert.deepEqual(
    getStorefrontChecklist(
      {
        image_url: '/storage/shop.jpg',
        phone: null,
        email: 'hello@kape.ph',
        website: 'https://kape.ph',
      },
      2
    ),
    {
      completed: 4,
      total: 4,
      percent: 100,
      missingLabels: [],
    }
  );
});

test('normalizeWebsiteInput and validateShopFormInput validate fields and URLs safely', () => {
  assert.equal(normalizeWebsiteInput('   '), '');
  assert.equal(normalizeWebsiteInput('kape.ph'), 'https://kape.ph');
  assert.equal(
    normalizeWebsiteInput('http://localhost:3000'),
    'http://localhost:3000'
  );

  const invalid = validateShopFormInput({
    name: ' ',
    description: '',
    city: 'Manila',
    address: ' ',
    email: 'bad-email',
    website: 'javascript:alert(1)',
  });
  assert.ok(invalid.name);
  assert.ok(invalid.description);
  assert.equal(invalid.city, undefined);
  assert.ok(invalid.address);
  assert.ok(invalid.email);
  assert.ok(invalid.website);

  const valid = validateShopFormInput({
    name: 'Kape Distrito',
    description: 'Single-origin espresso bar',
    city: 'Quezon City',
    address: 'Maginhawa St',
    email: 'hello@kapedistrito.ph',
    website: 'kapedistrito.ph',
  });
  assert.deepEqual(valid, {});
});

test('validateProductFormInput enforces valid name and price bounds and formats price', () => {
  const empty = validateProductFormInput({ name: ' ', price: '0' });
  assert.ok(empty.errors.name);
  assert.ok(empty.errors.price);
  assert.equal(empty.normalizedPrice, null);

  const nonNumeric = validateProductFormInput({
    name: 'Latte',
    price: '150abc',
  });
  assert.ok(nonNumeric.errors.price);
  assert.equal(nonNumeric.normalizedPrice, null);

  const tooHigh = validateProductFormInput({
    name: 'Gold Kopi',
    price: '100001',
  });
  assert.ok(tooHigh.errors.price);

  const valid = validateProductFormInput({
    name: 'Spanish Latte',
    price: '165.5',
  });
  assert.deepEqual(valid, { errors: {}, normalizedPrice: '165.50' });
});
