import assert from 'node:assert/strict';
import test from 'node:test';

import {
  filterOrdersByQuery,
  formatOrderRelativeTime,
  getOrderStats,
  getReorderableItems,
  isActiveOrderStatus,
  parseOrderNotes,
} from './orders.ts';

test('isActiveOrderStatus identifies active vs terminal order statuses', () => {
  assert.equal(isActiveOrderStatus('pending'), true);
  assert.equal(isActiveOrderStatus('preparing'), true);
  assert.equal(isActiveOrderStatus('ready'), true);
  assert.equal(isActiveOrderStatus('completed'), false);
  assert.equal(isActiveOrderStatus('cancelled'), false);
});

test('getOrderStats aggregates counts and excludes cancelled orders from totalSpentCents', () => {
  const orders = [
    {
      id: 1,
      order_number: 'ORD-101',
      user_id: 1,
      coffee_shop_id: 1,
      status: 'pending',
      total_amount: '150.00',
      notes: null,
      created_at: '2026-01-10T08:00:00Z',
      updated_at: '2026-01-10T08:00:00Z',
    },
    {
      id: 2,
      order_number: 'ORD-102',
      user_id: 1,
      coffee_shop_id: 1,
      status: 'ready',
      total_amount: '225.50',
      notes: null,
      created_at: '2026-01-10T08:10:00Z',
      updated_at: '2026-01-10T08:15:00Z',
    },
    {
      id: 3,
      order_number: 'ORD-103',
      user_id: 1,
      coffee_shop_id: 2,
      status: 'completed',
      total_amount: '180.00',
      notes: null,
      created_at: '2026-01-09T08:00:00Z',
      updated_at: '2026-01-09T08:20:00Z',
    },
    {
      id: 4,
      order_number: 'ORD-104',
      user_id: 1,
      coffee_shop_id: 2,
      status: 'cancelled',
      total_amount: '999.00',
      notes: null,
      created_at: '2026-01-08T08:00:00Z',
      updated_at: '2026-01-08T08:05:00Z',
    },
  ];

  assert.deepEqual(getOrderStats(orders), {
    totalCount: 4,
    activeCount: 2,
    completedCount: 1,
    totalSpentCents: 55550,
  });
});

test('filterOrdersByQuery matches order number, shop name, and item product name without mutating', () => {
  const orders = [
    {
      id: 1,
      order_number: 'ORD-2026-01',
      user_id: 1,
      coffee_shop_id: 10,
      status: 'completed',
      total_amount: '140.00',
      notes: null,
      created_at: '2026-01-10T08:00:00Z',
      updated_at: '2026-01-10T08:00:00Z',
      coffee_shop: {
        id: 10,
        user_id: 2,
        name: 'Kape Distrito',
        description: '',
        phone: null,
        email: null,
        website: null,
        image_url: null,
        city: 'QC',
        address: 'Maginhawa',
      },
      items: [
        {
          id: 1,
          order_id: 1,
          product_id: 5,
          product_name: 'Spanish Latte',
          unit_price: '140.00',
          quantity: 1,
          subtotal: '140.00',
        },
      ],
    },
    {
      id: 2,
      order_number: 'ORD-2026-02',
      user_id: 1,
      coffee_shop_id: 11,
      status: 'pending',
      total_amount: '160.00',
      notes: null,
      created_at: '2026-01-10T09:00:00Z',
      updated_at: '2026-01-10T09:00:00Z',
      coffee_shop: {
        id: 11,
        user_id: 3,
        name: 'Yardstick',
        description: '',
        phone: null,
        email: null,
        website: null,
        image_url: null,
        city: 'Makati',
        address: 'Esteban',
      },
      items: [
        {
          id: 2,
          order_id: 2,
          product_id: 8,
          product_name: 'Matcha Cloud',
          unit_price: '160.00',
          quantity: 1,
          subtotal: '160.00',
        },
      ],
    },
  ];

  const all = filterOrdersByQuery(orders, '   ');
  assert.equal(all.length, 2);
  assert.notEqual(all, orders);

  assert.deepEqual(
    filterOrdersByQuery(orders, 'ord-2026-02').map((o) => o.id),
    [2]
  );
  assert.deepEqual(
    filterOrdersByQuery(orders, 'distrito').map((o) => o.id),
    [1]
  );
  assert.deepEqual(
    filterOrdersByQuery(orders, 'matcha').map((o) => o.id),
    [2]
  );
});

test('formatOrderRelativeTime formats relative intervals, short dates, and invalid inputs', () => {
  const now = Date.UTC(2026, 0, 15, 12, 0, 0);

  assert.equal(
    formatOrderRelativeTime(new Date(now - 30 * 1000).toISOString(), now),
    'Just now'
  );
  assert.equal(
    formatOrderRelativeTime(new Date(now - 12 * 60 * 1000).toISOString(), now),
    '12m ago'
  );
  assert.equal(
    formatOrderRelativeTime(new Date(now - 3 * 3600 * 1000).toISOString(), now),
    '3h ago'
  );
  assert.equal(
    formatOrderRelativeTime(new Date(now - 2 * 86400 * 1000).toISOString(), now),
    '2d ago'
  );
  assert.equal(
    formatOrderRelativeTime(new Date(2026, 0, 5, 10, 0, 0).toISOString(), now),
    'Jan 5'
  );
  assert.equal(formatOrderRelativeTime('not-a-date', now), '');
  assert.equal(formatOrderRelativeTime(null, now), '');
});

test('parseOrderNotes separates pickup window tags from barista notes', () => {
  assert.deepEqual(parseOrderNotes('[Pickup in 15 mins] Less ice, Oat milk'), {
    pickupTag: 'Pickup in 15 mins',
    baristaNotes: 'Less ice, Oat milk',
  });
  assert.deepEqual(parseOrderNotes('[Pickup in 30 mins]'), {
    pickupTag: 'Pickup in 30 mins',
    baristaNotes: null,
  });
  assert.deepEqual(parseOrderNotes('Extra hot please'), {
    pickupTag: null,
    baristaNotes: 'Extra hot please',
  });
  assert.deepEqual(parseOrderNotes('   '), {
    pickupTag: null,
    baristaNotes: null,
  });
  assert.deepEqual(parseOrderNotes(null), {
    pickupTag: null,
    baristaNotes: null,
  });
});

test('getReorderableItems filters invalid items, aggregates duplicate product IDs, and keeps image URLs', () => {
  const items = getReorderableItems({
    items: [
      {
        id: 1,
        order_id: 9,
        product_id: 10,
        product_name: 'Americano',
        unit_price: '120.00',
        quantity: 2,
        subtotal: '240.00',
        product: {
          id: 10,
          name: 'Americano',
          description: null,
          price: '120.00',
          coffee_shop_id: 1,
          image_url: '/storage/americano.jpg',
        },
      },
      {
        id: 2,
        order_id: 9,
        product_id: null,
        product_name: 'Discontinued Pastry',
        unit_price: '95.00',
        quantity: 1,
        subtotal: '95.00',
        product: null,
      },
      {
        id: 3,
        order_id: 9,
        product_id: 10,
        product_name: 'Americano',
        unit_price: '120.00',
        quantity: 1,
        subtotal: '120.00',
        product: null,
      },
      {
        id: 4,
        order_id: 9,
        product_id: 12,
        product_name: 'Oat Latte',
        unit_price: '165.00',
        quantity: 0,
        subtotal: '0.00',
        product: null,
      },
    ],
  });

  assert.deepEqual(items, [
    {
      productId: 10,
      name: 'Americano',
      unitPrice: '120.00',
      quantity: 3,
      imageUrl: '/storage/americano.jpg',
    },
  ]);
});
