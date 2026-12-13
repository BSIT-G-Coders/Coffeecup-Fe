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
import { ApiError, type PickedImageAsset, shopApi } from '@/lib/api';

export default function ShopFormScreen() {
  const { shopId } = useLocalSearchParams<{ shopId?: string }>();
  const editingId = shopId ? Number(shopId) : null;
  const { token } = useAuth();

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [city, setCity] = useState('');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [website, setWebsite] = useState('');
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
        const shop = await shopApi.getMine(token, editingId);
        if (cancelled) {
          return;
        }
        setName(shop.name);
        setDescription(shop.description);
        setCity(shop.city);
        setAddress(shop.address);
        setPhone(shop.phone ?? '');
        setEmail(shop.email ?? '');
        setWebsite(shop.website ?? '');
        setExistingImageUrl(shop.image_url);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof ApiError
              ? err.message
              : 'Unable to load shop details.'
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
      setError('Photo library permission is needed to choose a cover photo.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [16, 9],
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

    const clientErrors: Record<string, string> = {};
    if (!name.trim()) {
      clientErrors.name = 'Shop name is required.';
    }
    if (!description.trim()) {
      clientErrors.description = 'Description is required.';
    }
    if (!city.trim()) {
      clientErrors.city = 'City is required.';
    }
    if (!address.trim()) {
      clientErrors.address = 'Address is required.';
    }

    if (Object.keys(clientErrors).length > 0) {
      setFieldErrors(clientErrors);
      return;
    }

    setSaving(true);
    setError(null);
    setFieldErrors({});

    const payload = {
      name,
      description,
      city,
      address,
      phone,
      email,
      website,
      image: pickedImage,
    };

    try {
      if (editingId) {
        await shopApi.update(token, editingId, payload);
      } else {
        await shopApi.create(token, payload);
      }
      router.back();
    } catch (err) {
      if (err instanceof ApiError) {
        setFieldErrors(err.fieldErrors);
        setError(err.message);
      } else {
        setError('Could not save your coffee shop.');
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
          message="Sign in to create or edit your coffee shop."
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
          {editingId ? 'Edit Coffee Shop' : 'Create Coffee Shop'}
        </Text>
        <View style={styles.spacer} />
      </View>

      {loading ? (
        <StateView loading title="Loading coffee shop..." />
      ) : (
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView contentContainerStyle={styles.form}>
            <Pressable onPress={handlePickImage} style={styles.pickerBox}>
              {previewUri ? (
                <CoffeeImage uri={previewUri} style={styles.previewImage} />
              ) : (
                <View style={styles.pickerPlaceholder}>
                  <Ionicons
                    name="image-outline"
                    size={28}
                    color={Colors.primary}
                  />
                  <Text style={styles.pickerTitle}>Add Cover Photo</Text>
                  <Text style={styles.pickerSub}>
                    Saved directly to local server storage
                  </Text>
                </View>
              )}
              <View style={styles.pickerBadge}>
                <Ionicons name="camera-outline" size={14} color={Colors.white} />
                <Text style={styles.pickerBadgeText}>
                  {previewUri ? 'Change Photo' : 'Choose'}
                </Text>
              </View>
            </Pressable>
            {fieldErrors.image ? (
              <Text style={styles.fieldError}>{fieldErrors.image}</Text>
            ) : null}

            <FormField
              label="Shop Name"
              required
              value={name}
              onChangeText={setName}
              placeholder="e.g. Kape Distrito"
              error={fieldErrors.name}
            />

            <FormField
              label="About Your Shop"
              required
              multiline
              value={description}
              onChangeText={setDescription}
              placeholder="Tell customers about your beans, vibe, and specialties..."
              error={fieldErrors.description}
            />

            <FormField
              label="City"
              required
              value={city}
              onChangeText={setCity}
              placeholder="e.g. Manila"
              error={fieldErrors.city}
            />

            <FormField
              label="Street Address"
              required
              value={address}
              onChangeText={setAddress}
              placeholder="e.g. 42 Real St, Intramuros"
              error={fieldErrors.address}
            />

            <FormField
              label="Phone (optional)"
              value={phone}
              onChangeText={setPhone}
              keyboardType="phone-pad"
              placeholder="+63 917 555 0101"
              error={fieldErrors.phone}
            />

            <FormField
              label="Contact Email (optional)"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              placeholder="hello@yourshop.com"
              error={fieldErrors.email}
            />

            <FormField
              label="Website (optional)"
              value={website}
              onChangeText={setWebsite}
              autoCapitalize="none"
              placeholder="https://yourshop.com"
              error={fieldErrors.website}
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
                  {editingId ? 'Save Changes' : 'Create Coffee Shop'}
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
  pickerBox: {
    height: 170,
    borderRadius: Radius.lg,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: Colors.primary,
    backgroundColor: Colors.surfaceTint,
    overflow: 'hidden',
    position: 'relative',
  },
  previewImage: {
    width: '100%',
    height: '100%',
  },
  pickerPlaceholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    padding: Spacing.md,
  },
  pickerTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.ink,
  },
  pickerSub: {
    fontSize: 12,
    color: Colors.inkMuted,
  },
  pickerBadge: {
    position: 'absolute',
    right: Spacing.md,
    bottom: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Colors.primaryDark,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radius.pill,
  },
  pickerBadgeText: {
    color: Colors.white,
    fontSize: 12,
    fontWeight: '700',
  },
  fieldError: {
    fontSize: 12,
    color: Colors.danger,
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
