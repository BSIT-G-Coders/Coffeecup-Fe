import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useState } from 'react';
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

import { FormField } from '@/components/FormField';
import { Colors, Fonts, Radius, Shadow, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { ApiError } from '@/lib/api';

type AuthMode = 'login' | 'register';

export default function AuthScreen() {
  const { signIn, register } = useAuth();

  const [mode, setMode] = useState<AuthMode>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirmation, setPasswordConfirmation] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setError(null);
    setFieldErrors({});
  };

  const handleSubmit = async () => {
    const localErrors: Record<string, string> = {};
    if (mode === 'register' && !name.trim()) {
      localErrors.name = 'Name is required.';
    }
    if (!email.trim()) {
      localErrors.email = 'Email is required.';
    }
    if (!password) {
      localErrors.password = 'Password is required.';
    }
    if (mode === 'register' && password !== passwordConfirmation) {
      localErrors.password_confirmation = 'Passwords do not match.';
    }

    if (Object.keys(localErrors).length > 0) {
      setFieldErrors(localErrors);
      return;
    }

    setSubmitting(true);
    setError(null);
    setFieldErrors({});

    try {
      if (mode === 'login') {
        await signIn(email, password);
      } else {
        await register(name, email, password, passwordConfirmation);
      }
    } catch (err) {
      if (err instanceof ApiError) {
        setFieldErrors(err.fieldErrors);
        setError(err.message);
      } else {
        setError('Authentication failed. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.brandHeader}>
            <View style={styles.logoBadge}>
              <Ionicons name="cafe" size={26} color={Colors.white} />
            </View>
            <Text style={styles.title}>Cofecup</Text>
            <Text style={styles.subtitle}>
              Order craft coffee or run your own neighborhood shop.
            </Text>
          </View>

          <View style={styles.toggleRow}>
            <Pressable
              onPress={() => switchMode('login')}
              style={[
                styles.toggleBtn,
                mode === 'login' && styles.toggleBtnActive,
              ]}>
              <Text
                style={[
                  styles.toggleText,
                  mode === 'login' && styles.toggleTextActive,
                ]}>
                Sign In
              </Text>
            </Pressable>
            <Pressable
              onPress={() => switchMode('register')}
              style={[
                styles.toggleBtn,
                mode === 'register' && styles.toggleBtnActive,
              ]}>
              <Text
                style={[
                  styles.toggleText,
                  mode === 'register' && styles.toggleTextActive,
                ]}>
                Create Account
              </Text>
            </Pressable>
          </View>

          <View style={styles.form}>
            {mode === 'register' ? (
              <FormField
                label="Full Name"
                required
                value={name}
                onChangeText={setName}
                placeholder="Clara Santos"
                error={fieldErrors.name}
              />
            ) : null}

            <FormField
              label="Email"
              required
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              placeholder="you@example.com"
              error={fieldErrors.email}
            />

            <FormField
              label="Password"
              required
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              placeholder="Minimum 8 characters"
              error={fieldErrors.password}
            />

            {mode === 'register' ? (
              <FormField
                label="Confirm Password"
                required
                value={passwordConfirmation}
                onChangeText={setPasswordConfirmation}
                secureTextEntry
                placeholder="Re-enter password"
                error={fieldErrors.password_confirmation}
              />
            ) : null}

            {error ? (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}

            <Pressable
              disabled={submitting}
              onPress={handleSubmit}
              style={({ pressed }) => [
                styles.submitBtn,
                submitting && styles.disabled,
                pressed && styles.pressed,
              ]}>
              {submitting ? (
                <ActivityIndicator color={Colors.white} />
              ) : (
                <Text style={styles.submitText}>
                  {mode === 'login' ? 'Sign In' : 'Create Account'}
                </Text>
              )}
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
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
  content: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.xl,
    paddingBottom: 40,
    gap: Spacing.lg,
  },
  brandHeader: {
    alignItems: 'center',
    gap: Spacing.xs,
    paddingVertical: Spacing.md,
  },
  logoBadge: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: Colors.primaryDark,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.xs,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: Colors.ink,
  },
  subtitle: {
    fontSize: 14,
    fontFamily: Fonts?.serif,
    fontStyle: 'italic',
    color: Colors.inkMuted,
    textAlign: 'center',
    maxWidth: 260,
  },
  toggleRow: {
    flexDirection: 'row',
    backgroundColor: Colors.surfaceSoft,
    borderRadius: Radius.pill,
    padding: 4,
  },
  toggleBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: Radius.pill,
    alignItems: 'center',
  },
  toggleBtnActive: {
    backgroundColor: Colors.surface,
    ...Shadow.card,
  },
  toggleText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.inkMuted,
  },
  toggleTextActive: {
    color: Colors.ink,
    fontWeight: '700',
  },
  form: {
    gap: Spacing.md,
  },
  errorBox: {
    backgroundColor: Colors.surfaceDanger,
    padding: Spacing.md,
    borderRadius: Radius.md,
  },
  errorText: {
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
