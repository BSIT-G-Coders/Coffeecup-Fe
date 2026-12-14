import assert from 'node:assert/strict';
import test from 'node:test';

import {
  buildContactUrl,
  filterAndSortProducts,
  getShopStartingPriceCents,
  hasMorePages,
  mergeUniqueShops,
  sortCoffeeShops,
} from './discovery.ts';

test('getShopStartingPriceCents finds lowest positive price and handles empty or invalid inputs', () => {
  assert.equal(getShopStartingPriceCents(undefined), null);
  assert.equal(getShopStartingPriceCents([]), null);
  assert.equal(
    getShopStartingPriceCents([
      { price: '0' },
      { price: -50 },
      { price: 'bad' },
    ]),
    null
  );
  assert.equal(
    getShopStartingPriceCents([
      { price: '165.50' },
      { price: 120 },
      { price: '145.25' },
      { price: 'invalid' },
    ]),
    12000
  );
});

test('sortCoffeeShops sorts by featured, most_items, and name_asc without mutating input', () => {
  const shops = [
    {
      id: 1,
      user_id: 1,
      name: 'Yardstick Coffee',
      description: 'Roastery',
      phone: null,
      email: null,
      website: null,
      image_url: null,
      city: 'Makati',
      address: '106 Esteban',
      products_count: 3,
    },
    {
      id: 2,
      user_id: 2,
      name: 'Bask Coffee',
      description: 'Espresso bar',
      phone: null,
      email: null,
      website: null,
      image_url: null,
      city: 'Cebu',
      address: 'IT Park',
      products: [
        { id: 10, name: 'Latte', description: null, price: '140', coffee_shop_id: 2, image_url: null },
        { id: 11, name: 'Mocha', description: null, price: '160', coffee_shop_id: 2, image_url: null },
        { id: 12, name: 'Americano', description: null, price: '120', coffee_shop_id: 2, image_url: null },
      ],
    },
    {
      id: 3,
      user_id: 3,
      name: 'Kape Distrito',
      description: 'Neighborhood cafe',
      phone: null,
      email: null,
      website: null,
      image_url: null,
      city: 'Quezon City',
      address: 'Maginhawa',
      products_count: 6,
    },
  ];

  const featured = sortCoffeeShops(shops, 'featured');
  assert.deepEqual(
    featured.map((s) => s.id),
    [1, 2, 3]
  );
  assert.notEqual(featured, shops);

  const mostItems = sortCoffeeShops(shops, 'most_items');
  assert.deepEqual(
    mostItems.map((s) => s.name),
    ['Kape Distrito', 'Bask Coffee', 'Yardstick Coffee']
  );

  const byName = sortCoffeeShops(shops, 'name_asc');
  assert.deepEqual(
    byName.map((s) => s.name),
    ['Bask Coffee', 'Kape Distrito', 'Yardstick Coffee']
  );

  // Original array order remains intact.
  assert.deepEqual(
    shops.map((s) => s.id),
    [1, 2, 3]
  );
});

test('filterAndSortProducts filters by name or description and sorts without mutating input', () => {
  const products = [
    {
      id: 1,
      name: 'Caramel Macchiato',
      description: 'Sweet espresso with steamed milk',
      price: '175.00',
      coffee_shop_id: 1,
      image_url: null,
    },
    {
      id: 2,
      name: 'Americano',
      description: 'Rich double shot over water',
      price: 115,
      coffee_shop_id: 1,
      image_url: null,
    },
    {
      id: 3,
      name: 'Matcha Oat Latte',
      description: 'Ceremonial grade green tea with oat espresso boost',
      price: '175.00',
      coffee_shop_id: 1,
      image_url: null,
    },
  ];

  const filtered = filterAndSortProducts(products, 'espresso', 'featured');
  assert.deepEqual(
    filtered.map((p) => p.id),
    [1, 3]
  );

  const asc = filterAndSortProducts(products, '', 'price_asc');
  assert.deepEqual(
    asc.map((p) => p.name),
    ['Americano', 'Caramel Macchiato', 'Matcha Oat Latte']
  );

  const desc = filterAndSortProducts(products, '', 'price_desc');
  assert.deepEqual(
    desc.map((p) => p.name),
    ['Caramel Macchiato', 'Matcha Oat Latte', 'Americano']
  );

  const alpha = filterAndSortProducts(products, '', 'name_asc');
  assert.deepEqual(
    alpha.map((p) => p.name),
    ['Americano', 'Caramel Macchiato', 'Matcha Oat Latte']
  );

  assert.deepEqual(
    products.map((p) => p.id),
    [1, 2, 3]
  );
});

test('buildContactUrl normalizes valid phone, email, and website links and rejects unsafe inputs', () => {
  assert.equal(buildContactUrl('phone', ' +63 (917) 123-4567 '), 'tel:+639171234567');
  assert.equal(buildContactUrl('phone', '0917-555-0199'), 'tel:09175550199');
  assert.equal(buildContactUrl('phone', '---'), null);

  assert.equal(buildContactUrl('email', ' hello@cofecup.ph '), 'mailto:hello@cofecup.ph');
  assert.equal(buildContactUrl('email', 'invalid email@test.com'), null);
  assert.equal(buildContactUrl('email', 'notanemail'), null);

  assert.equal(buildContactUrl('website', 'cofecup.ph'), 'https://cofecup.ph/');
  assert.equal(buildContactUrl('website', 'https://shop.cofecup.ph/menu'), 'https://shop.cofecup.ph/menu');
  assert.equal(buildContactUrl('website', 'http://localhost:3000'), 'http://localhost:3000/');
  assert.equal(buildContactUrl('website', 'javascript:alert(1)'), null);
  assert.equal(buildContactUrl('website', 'data:text/html,hi'), null);
  assert.equal(buildContactUrl('website', '   '), null);
});

test('hasMorePages checks pagination bounds safely', () => {
  assert.equal(hasMorePages(1, 3), true);
  assert.equal(hasMorePages(3, 3), false);
  assert.equal(hasMorePages(4, 3), false);
  assert.equal(hasMorePages(0, 2), false);
  assert.equal(hasMorePages(Number.NaN, 2), false);
});

test('mergeUniqueShops updates overlapping IDs and appends new shops without mutating inputs', () => {
  const existing = [
    {
      id: 1,
      user_id: 1,
      name: 'Old Name',
      description: 'First',
      phone: null,
      email: null,
      website: null,
      image_url: null,
      city: 'Makati',
      address: 'Legazpi',
    },
    {
      id: 2,
      user_id: 2,
      name: 'Second Shop',
      description: 'Second',
      phone: null,
      email: null,
      website: null,
      image_url: null,
      city: 'Cebu',
      address: 'IT Park',
    },
  ];
  const incoming = [
    {
      id: 2,
      user_id: 2,
      name: 'Second Shop Updated',
      description: 'Refreshed',
      phone: null,
      email: null,
      website: null,
      image_url: null,
      city: 'Cebu',
      address: 'IT Park',
    },
    {
      id: 3,
      user_id: 3,
      name: 'Third Shop',
      description: 'Third',
      phone: null,
      email: null,
      website: null,
      image_url: null,
      city: 'Davao',
      address: 'Obrero',
    },
  ];

  const merged = mergeUniqueShops(existing, incoming);
  assert.deepEqual(
    merged.map((s) => ({ id: s.id, name: s.name })),
    [
      { id: 1, name: 'Old Name' },
      { id: 2, name: 'Second Shop Updated' },
      { id: 3, name: 'Third Shop' },
    ]
  );
  assert.equal(existing[1].name, 'Second Shop');
  assert.deepEqual(mergeUniqueShops([], incoming).map((s) => s.id), [2, 3]);
  assert.deepEqual(mergeUniqueShops(existing, []).map((s) => s.id), [1, 2]);
});
