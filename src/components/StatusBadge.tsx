import { Ionicons } from '@expo/vector-icons';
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

const STATUS_ICONS: Record<OrderStatus, keyof typeof Ionicons.glyphMap> = {
  pending: 'time-outline',
  preparing: 'flame-outline',
  ready: 'checkmark-circle-outline',
  completed: 'bag-check-outline',
  cancelled: 'close-circle-outline',
};

export function StatusBadge({
  status,
  compact = false,
}: {
  status: OrderStatus;
  compact?: boolean;
}) {
  const meta = ORDER_STATUS_META[status];
  const palette = TONE_COLORS[meta.tone];
  const icon = STATUS_ICONS[status];

  return (
    <View
      style={[
        styles.badge,
        compact && styles.badgeCompact,
        { backgroundColor: palette.bg },
      ]}>
      <Ionicons
        name={icon}
        size={compact ? 11 : 13}
        color={palette.text}
      />
      <Text
        style={[
          styles.label,
          compact && styles.labelCompact,
          { color: palette.text },
        ]}>
        {meta.label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radius.pill,
    alignSelf: 'flex-start',
  },
  badgeCompact: {
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
  },
  labelCompact: {
    fontSize: 11,
  },
});
