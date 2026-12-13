import assert from 'node:assert/strict';
import test from 'node:test';

import {
  cartReducer,
  classifyClientFetchError,
  EMPTY_CART,
  ensureImageFilename,
  formatPrice,
  getCartSummary,
  getHttpErrorMessage,
  getNextOwnerStatus,
  getShopInitials,
  resolveApiBaseUrl,
  resolveImageUrl,
} from './core.ts';

test('formatPrice formats decimal strings and numbers in PHP currency', () => {
  assert.equal(formatPrice('165.5'), '₱165.50');
  assert.equal(formatPrice(120), '₱120.00');
  assert.equal(formatPrice('bad'), '₱0.00');
});

test('resolveImageUrl rewrites localhost URLs and relative storage paths', () => {
  assert.equal(resolveImageUrl(null, 'http://10.0.2.2:8000'), null);
  assert.equal(
    resolveImageUrl('/storage/products/latte.jpg', 'http://10.0.2.2:8000'),
    'http://10.0.2.2:8000/storage/products/latte.jpg'
  );
  assert.equal(
    resolveImageUrl(
      'http://localhost:8000/storage/coffee-shops/a.png',
      'http://192.168.1.5:8000'
    ),
    'http://192.168.1.5:8000/storage/coffee-shops/a.png'
  );
  assert.equal(
    resolveImageUrl('https://cdn.example.com/coffee.jpg', 'http://10.0.2.2:8000'),
    'https://cdn.example.com/coffee.jpg'
  );
});

test('cartReducer handles adding, quantity updates, removing, and switching shops', () => {
  const espresso = { id: 1, name: 'Espresso', price: '120.50', image_url: null };
  const latte = { id: 2, name: 'Latte', price: '150.00', image_url: null };
  const matcha = { id: 3, name: 'Matcha', price: '180.00', image_url: null };

  let state = cartReducer(EMPTY_CART, {
    type: 'ADD_ITEM',
    shopId: 10,
    shopName: 'Kape Distrito',
    product: espresso,
  });
  state = cartReducer(state, {
    type: 'ADD_ITEM',
    shopId: 10,
    shopName: 'Kape Distrito',
    product: espresso,
  });
  state = cartReducer(state, {
    type: 'ADD_ITEM',
    shopId: 10,
    shopName: 'Kape Distrito',
    product: latte,
  });

  assert.equal(state.shopId, 10);
  assert.deepEqual(getCartSummary(state), {
    itemCount: 3,
    subtotalCents: 39100,
  });

  const unchanged = cartReducer(state, {
    type: 'ADD_ITEM',
    shopId: 20,
    shopName: 'Other Cafe',
    product: matcha,
  });
  assert.equal(unchanged.shopId, 10);

  const replaced = cartReducer(state, {
    type: 'REPLACE_WITH_ITEM',
    shopId: 20,
    shopName: 'Other Cafe',
    product: matcha,
  });
  assert.equal(replaced.shopId, 20);
  assert.deepEqual(getCartSummary(replaced), {
    itemCount: 1,
    subtotalCents: 18000,
  });

  const cleared = cartReducer(replaced, {
    type: 'SET_QTY',
    productId: matcha.id,
    quantity: 0,
  });
  assert.deepEqual(cleared, EMPTY_CART);
});

test('getNextOwnerStatus and getShopInitials return expected helpers', () => {
  assert.deepEqual(getNextOwnerStatus('pending'), {
    status: 'preparing',
    label: 'Start Preparing',
  });
  assert.deepEqual(getNextOwnerStatus('preparing'), {
    status: 'ready',
    label: 'Mark Ready',
  });
  assert.deepEqual(getNextOwnerStatus('ready'), {
    status: 'completed',
    label: 'Complete Order',
  });
  assert.equal(getNextOwnerStatus('completed'), null);
  assert.equal(getNextOwnerStatus('cancelled'), null);
  assert.equal(getShopInitials('Kape Distrito'), 'KD');
  assert.equal(getShopInitials('Solana'), 'SO');
});

test('resolveApiBaseUrl picks env override, Expo LAN hostUri, or platform fallback', () => {
  assert.equal(
    resolveApiBaseUrl('http://192.168.1.50:8000/', '192.168.1.9:8081', 'android'),
    'http://192.168.1.50:8000'
  );
  assert.equal(
    resolveApiBaseUrl(undefined, '192.168.1.42:8081', 'android'),
    'http://192.168.1.42:8000'
  );
  assert.equal(
    resolveApiBaseUrl(undefined, 'exp://192.168.1.42:8081', 'ios'),
    'http://192.168.1.42:8000'
  );
  assert.equal(
    resolveApiBaseUrl(undefined, 'u12345.anonymous.8081.exp.direct:80', 'android'),
    'http://10.0.2.2:8000'
  );
  assert.equal(
    resolveApiBaseUrl(undefined, '192.168.1.42:8081', 'web'),
    'http://localhost:8000'
  );
});

test('ensureImageFilename preserves valid extensions and appends fallback for extensionless URIs', () => {
  assert.deepEqual(
    ensureImageFilename(null, 'content://media/external/images/1234', 'image/png'),
    { filename: '1234.png', mimeType: 'image/png' }
  );
  assert.deepEqual(
    ensureImageFilename('cover.webp', 'file:///tmp/cover.webp', null),
    { filename: 'cover.webp', mimeType: 'image/webp' }
  );
  assert.deepEqual(
    ensureImageFilename(undefined, 'file:///tmp/photo', undefined),
    { filename: 'photo.jpg', mimeType: 'image/jpeg' }
  );
});

test('getHttpErrorMessage and classifyClientFetchError return clear user-facing diagnostics', () => {
  assert.equal(
    getHttpErrorMessage(422, 'The name field is required.'),
    'The name field is required.'
  );
  assert.match(getHttpErrorMessage(401), /session expired/i);
  assert.match(getHttpErrorMessage(413), /too large/i);
  assert.match(getHttpErrorMessage(500), /server ran into an error/i);

  assert.match(
    classifyClientFetchError(new Error('Aborted'), 'http://192.168.1.3:8000', true, 30000),
    /timed out after 30s/i
  );
  assert.match(
    classifyClientFetchError(new TypeError('Network request failed'), 'http://192.168.1.3:8000', false, 12000),
    /Could not reach http:\/\/192\.168\.1\.3:8000/
  );
  assert.equal(
    classifyClientFetchError(new Error('Unsupported FormDataPart implementation'), 'http://192.168.1.3:8000', false, 12000),
    'Unsupported FormDataPart implementation'
  );
});
