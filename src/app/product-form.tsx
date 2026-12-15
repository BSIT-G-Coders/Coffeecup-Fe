import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CoffeeImage } from '@/components/CoffeeImage';
import { FormField } from '@/components/FormField';
import { StateView } from '@/components/StateView';
import { Colors, Radius, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { ApiError, type PickedImageAsset, productApi } from '@/lib/api';
import {
  PRODUCT_PRICE_PRESETS,
  validateProductFormInput,
} from '@/lib/studio';

export default function ProductFormScreen() {
  const { shopId, productId } = useLocalSearchParams<{
    shopId: string;
    productId?: string;
  }>();
  const targetShopId = Number(shopId);
  const editingId = productId ? Number(productId) : null;
  const { token } = useAuth();

  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [description, setDescription] = useState('');
  const [existingImageUrl, setExistingImageUrl] = useState<string | null>(null);
  const [pickedImage, setPickedImage] = useState<PickedImageAsset | null>(null);

  const [loading, setLoading] = useState(Boolean(editingId));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!editingId || !token) {
      setLoading(false);
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        const product = await productApi.getMine(token, editingId);
        if (cancelled) {
          return;
        }
        setName(product.name);
        setPrice(String(product.price));
        setDescription(product.description ?? '');
        setExistingImageUrl(product.image_url);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof ApiError
              ? err.message
              : 'Unable to load product details.'
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [editingId, token]);

  const handlePickImage = async () => {
    setError(null);
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setError('Photo library permission is needed to pick a product image.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
    });

    if (!result.canceled && result.assets[0]) {
      const asset = result.assets[0];
      setPickedImage({
        uri: asset.uri,
        fileName: asset.fileName,
        mimeType: asset.mimeType,
      });
    }
  };

  const handleSave = async () => {
    if (!token) {
      router.replace('/auth');
      return;
    }

    const { errors: clientErrors, normalizedPrice } = validateProductFormInput({
      name,
      price,
    });

    if (Object.keys(clientErrors).length > 0) {
      setFieldErrors(clientErrors);
      return;
    }

    setSaving(true);
    setError(null);
    setFieldErrors({});

    const payload = {
      coffee_shop_id: targetShopId,
      name,
      price: normalizedPrice ?? price,
      description,
      image: pickedImage,
    };

    try {
      if (editingId) {
        await productApi.update(token, editingId, payload);
      } else {
        await productApi.create(token, payload);
      }
      router.back();
    } catch (err) {
      if (err instanceof ApiError) {
        setFieldErrors(err.fieldErrors);
        setError(err.message);
      } else {
        setError('Could not save this product.');
      }
    } finally {
      setSaving(false);
    }
  };

  if (!token) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <StateView
          icon="lock-closed-outline"
          title="Sign in required"
          message="Sign in to add or edit products."
          actionLabel="Sign In"
          onAction={() => router.replace('/auth')}
        />
      </SafeAreaView>
    );
  }

  const previewUri = pickedImage?.uri ?? existingImageUrl;

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.iconBtn}>
          <Ionicons name="close" size={20} color={Colors.ink} />
        </Pressable>
        <Text style={styles.headerTitle}>
          {editingId ? 'Edit Product' : 'Add Product'}
        </Text>
        <View style={styles.spacer} />
      </View>

      {loading ? (
        <StateView loading title="Loading product..." />
      ) : (
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView contentContainerStyle={styles.form}>
            <Pressable onPress={handlePickImage} style={styles.pickerRow}>
              <View style={styles.squarePreview}>
                {previewUri ? (
                  <CoffeeImage uri={previewUri} style={styles.previewImg} />
                ) : (
                  <Ionicons
                    name="camera-outline"
                    size={28}
                    color={Colors.primary}
                  />
                )}
              </View>
              <View style={styles.pickerMeta}>
                <Text style={styles.pickerTitle}>
                  {previewUri ? 'Change Product Photo' : 'Upload Product Photo'}
                </Text>
                <Text style={styles.pickerSub}>
                  Tap to pick a square drink or pastry photo from your device.
                </Text>
              </View>
            </Pressable>
            {fieldErrors.image ? (
              <Text style={styles.fieldError}>{fieldErrors.image}</Text>
            ) : null}

            <FormField
              label="Product Name"
              required
              value={name}
              onChangeText={setName}
              placeholder="e.g. Spanish Latte"
              error={fieldErrors.name}
            />

            <FormField
              label="Price (₱)"
              required
              value={price}
              onChangeText={setPrice}
              keyboardType="decimal-pad"
              placeholder="e.g. 165.00"
              error={fieldErrors.price}
            />

            <View style={styles.presetsRow}>
              {PRODUCT_PRICE_PRESETS.map((preset) => {
                const active = price.trim() === preset;
                return (
                  <Pressable
                    key={preset}
                    onPress={() => setPrice(preset)}
                    style={[
                      styles.presetChip,
                      active && styles.presetChipActive,
                    ]}>
                    <Text
                      style={[
                        styles.presetChipText,
                        active && styles.presetChipTextActive,
                      ]}>
                      ₱{Number.parseInt(preset, 10)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <FormField
              label="Description (optional)"
              multiline
              value={description}
              onChangeText={setDescription}
              placeholder="Tasting notes, milk options, or size..."
              error={fieldErrors.description}
            />

            {error ? (
              <View style={styles.errorBanner}>
                <Ionicons
                  name="alert-circle-outline"
                  size={18}
                  color={Colors.danger}
                />
                <Text style={styles.errorBannerText}>{error}</Text>
              </View>
            ) : null}

            <Pressable
              disabled={saving}
              onPress={handleSave}
              style={({ pressed }) => [
                styles.submitBtn,
                saving && styles.disabled,
                pressed && styles.pressed,
              ]}>
              {saving ? (
                <ActivityIndicator color={Colors.white} />
              ) : (
                <Text style={styles.submitText}>
                  {editingId ? 'Save Product' : 'Add to Menu'}
                </Text>
              )}
            </Pressable>
          </ScrollView>
        </KeyboardAvoidingView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.bg,
  },
  flex: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: Colors.ink,
  },
  spacer: {
    width: 38,
  },
  form: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: 40,
    gap: Spacing.md,
  },
  pickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    backgroundColor: Colors.surfaceTint,
    borderRadius: Radius.md,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: Colors.primary,
    padding: Spacing.md,
  },
  squarePreview: {
    width: 82,
    height: 82,
    borderRadius: Radius.md,
    backgroundColor: Colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  previewImg: {
    width: '100%',
    height: '100%',
  },
  pickerMeta: {
    flex: 1,
    gap: 4,
  },
  pickerTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.ink,
  },
  pickerSub: {
    fontSize: 12,
    lineHeight: 17,
    color: Colors.inkMuted,
  },
  fieldError: {
    fontSize: 12,
    color: Colors.danger,
  },
  presetsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs,
    marginTop: -Spacing.xs,
  },
  presetChip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: Radius.pill,
    backgroundColor: Colors.surfaceSoft,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  presetChipActive: {
    backgroundColor: Colors.primaryDark,
    borderColor: Colors.primaryDark,
  },
  presetChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.inkMuted,
  },
  presetChipTextActive: {
    color: Colors.white,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.surfaceDanger,
    padding: Spacing.md,
    borderRadius: Radius.md,
  },
  errorBannerText: {
    flex: 1,
    color: Colors.danger,
    fontSize: 13,
  },
  submitBtn: {
    backgroundColor: Colors.primary,
    borderRadius: Radius.pill,
    paddingVertical: 15,
    alignItems: 'center',
    marginTop: Spacing.xs,
  },
  submitText: {
    color: Colors.white,
    fontSize: 15,
    fontWeight: '800',
  },
  disabled: {
    opacity: 0.7,
  },
  pressed: {
    opacity: 0.88,
  },
});
