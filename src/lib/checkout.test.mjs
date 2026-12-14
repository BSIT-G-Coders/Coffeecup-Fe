import assert from 'node:assert/strict';
import test from 'node:test';

import {
  composeOrderNotes,
  estimatePrepMinutes,
  getLineItemSubtotalCents,
  hasNotePreset,
  MAX_ORDER_NOTES_LENGTH,
  toggleNotePreset,
} from './checkout.ts';

test('estimatePrepMinutes scales with item count and guards invalid or capped values', () => {
  assert.deepEqual(estimatePrepMinutes(0), { min: 0, max: 0, label: '0 mins' });
  assert.deepEqual(estimatePrepMinutes(-2), { min: 0, max: 0, label: '0 mins' });
  assert.deepEqual(estimatePrepMinutes(Number.NaN), {
    min: 0,
    max: 0,
    label: '0 mins',
  });
  assert.deepEqual(estimatePrepMinutes(1), { min: 4, max: 8, label: '4–8 mins' });
  assert.deepEqual(estimatePrepMinutes(3), {
    min: 8,
    max: 12,
    label: '8–12 mins',
  });
  assert.deepEqual(estimatePrepMinutes(25), {
    min: 35,
    max: 39,
    label: '35–39 mins',
  });
});

test('hasNotePreset and toggleNotePreset add/remove presets cleanly and respect max length', () => {
  assert.equal(hasNotePreset('', 'Less ice'), false);
  assert.equal(hasNotePreset('less ice, Oat milk', 'Less ice'), true);

  const added = toggleNotePreset('', 'Less ice');
  assert.equal(added, 'Less ice');

  const withCustom = toggleNotePreset('Extra cup sleeve, Less ice', 'Oat milk');
  assert.equal(withCustom, 'Extra cup sleeve, Less ice, Oat milk');

  const removed = toggleNotePreset(
    'Extra cup sleeve, less ice, Oat milk',
    'Less ice'
  );
  assert.equal(removed, 'Extra cup sleeve, Oat milk');

  const nearLimit = 'a'.repeat(MAX_ORDER_NOTES_LENGTH - 2);
  assert.equal(toggleNotePreset(nearLimit, 'Extra shot'), nearLimit);
});

test('composeOrderNotes combines pickup window tag with barista notes and enforces max length', () => {
  assert.equal(composeOrderNotes('asap', '   '), undefined);
  assert.equal(composeOrderNotes('asap', '  Oat milk  '), 'Oat milk');
  assert.equal(composeOrderNotes('15m', ''), '[Pickup in 15 mins]');
  assert.equal(
    composeOrderNotes('30m', 'Less ice'),
    '[Pickup in 30 mins] Less ice'
  );

  const longNote = 'x'.repeat(MAX_ORDER_NOTES_LENGTH + 50);
  const composed = composeOrderNotes('45m', longNote);
  assert.ok(composed);
  assert.equal(composed.length, MAX_ORDER_NOTES_LENGTH);
  assert.ok(composed.startsWith('[Pickup in 45 mins] '));
});

test('getLineItemSubtotalCents calculates line total and guards invalid numbers', () => {
  assert.equal(
    getLineItemSubtotalCents({ priceCents: 14550, quantity: 2 }),
    29100
  );
  assert.equal(
    getLineItemSubtotalCents({ priceCents: -100, quantity: 3 }),
    0
  );
  assert.equal(
    getLineItemSubtotalCents({ priceCents: 12000, quantity: Number.NaN }),
    0
  );
});
