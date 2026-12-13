import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Colors, Radius } from '@/constants/theme';
import { ORDER_STATUS_META } from '@/lib/core';
import type { OrderStatus } from '@/lib/types';

const TONE_COLORS = {
  amber: { bg: Colors.surfaceAmber, text: Colors.amber },
  primary: { bg: Colors.surfaceTint, text: Colors.primary },
  sage: { bg: Colors.surfaceSage, text: Colors.sage },
  danger: { bg: Colors.surfaceDanger, text: Colors.danger },
} as const;

export function StatusBadge({ status }: { status: OrderStatus }) {
  const meta = ORDER_STATUS_META[status];
  const palette = TONE_COLORS[meta.tone];

  return (
    <View style={[styles.badge, { backgroundColor: palette.bg }]}>
      <View style={[styles.dot, { backgroundColor: palette.text }]} />
      <Text style={[styles.label, { color: palette.text }]}>{meta.label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radius.pill,
    alignSelf: 'flex-start',
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
  },
});
