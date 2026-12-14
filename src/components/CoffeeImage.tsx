import { Ionicons } from '@expo/vector-icons';
import { Image, type ImageStyle } from 'expo-image';
import React, { useState } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { Colors } from '@/constants/theme';
import { API_BASE_URL } from '@/lib/api';
import { getShopInitials, resolveImageUrl } from '@/lib/core';

interface CoffeeImageProps {
  uri: string | null | undefined;
  label?: string;
  icon?: keyof typeof Ionicons.glyphMap;
  style?: StyleProp<ViewStyle>;
  imageStyle?: StyleProp<ImageStyle>;
}

export function CoffeeImage({
  uri,
  label,
  icon = 'cafe-outline',
  style,
  imageStyle,
}: CoffeeImageProps) {
  const [failedUri, setFailedUri] = useState<string | null>(null);
  const resolved = resolveImageUrl(uri, API_BASE_URL);
  const failed = resolved !== null && failedUri === resolved;

  if (!resolved || failed) {
    return (
      <View style={[styles.fallback, style]}>
        <Ionicons name={icon} size={22} color={Colors.primary} />
        {label ? (
          <Text style={styles.initials} numberOfLines={1}>
            {getShopInitials(label)}
          </Text>
        ) : null}
      </View>
    );
  }

  return (
    <View style={[styles.wrapper, style]}>
      <Image
        source={{ uri: resolved }}
        style={[StyleSheet.absoluteFill, imageStyle]}
        contentFit="cover"
        transition={180}
        onError={() => setFailedUri(resolved)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    overflow: 'hidden',
    backgroundColor: Colors.surfaceSoft,
  },
  fallback: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.surfaceSoft,
    gap: 4,
    overflow: 'hidden',
  },
  initials: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.inkMuted,
    letterSpacing: 0.6,
  },
});
