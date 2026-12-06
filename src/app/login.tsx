import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Icon } from '@/components/icon';
import { BackButton, Button, Segmented } from '@/components/ui';
import { Colors, Fonts } from '@/constants/theme';
import { supabase } from '@/lib/supabase';

type Mode = 'signup' | 'login';

export default function LoginScreen() {
  const params = useLocalSearchParams<{ mode?: string }>();
  const [mode, setMode] = useState<Mode>(params.mode === 'login' ? 'login' : 'signup');
  const [focused, setFocused] = useState<string | null>(null);
  const isSignup = mode === 'signup';
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const friendly = (message: string) => {
    const m = message.toLowerCase();
    if (m.includes('invalid login')) return 'Wrong email or password.';
    if (m.includes('already registered')) return 'That email already has an account. Try logging in.';
    if (m.includes('password')) return 'Use a password with at least 8 characters.';
    if (m.includes('network') || m.includes('fetch')) return 'No internet connection. Check it and try again.';
    return message;
  };

  const submit = async () => {
    if (busy) return;
    setError(null);
    const cleanEmail = email.trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(cleanEmail)) return setError('Enter a valid email address.');
    if (isSignup && password.length < 8) return setError('Use a password with at least 8 characters.');
    if (!password) return setError('Enter your password.');

    setBusy(true);
    try {
      if (isSignup) {
        const { data, error: err } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: { data: { full_name: fullName.trim() } },
        });
        if (err) return setError(friendly(err.message));
        if (!data.session) {
          return setError('Check your email to confirm your account, then log in.');
        }
        router.push('/notify');
      } else {
        const { error: err } = await supabase.auth.signInWithPassword({ email: cleanEmail, password });
        if (err) return setError(friendly(err.message));
        if (router.canDismiss()) router.dismissAll();
        router.replace('/home');
      }
    } catch (e) {
      setError(friendly(e instanceof Error ? e.message : 'Something went wrong. Try again.'));
    } finally {
      setBusy(false);
    }
  };

  const inputStyle = (name: string) => [styles.input, focused === name && styles.inputFocused];

  return (
    <SafeAreaView style={styles.screen}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <BackButton />

          <Text style={styles.title}>{isSignup ? 'Create your account' : 'Welcome back'}</Text>
          <Text style={styles.sub}>
            {isSignup ? 'Use the email you check most.' : 'Log in with your email and password.'}
          </Text>

          <Segmented
            style={{ marginTop: 24 }}
            activeTextColor={Colors.white}
            value={mode}
            onChange={setMode}
            options={[
              { value: 'signup', label: 'Sign up' },
              { value: 'login', label: 'Log in' },
            ]}
          />

          <View style={styles.form}>
            {isSignup && (
              <View style={styles.field}>
                <Text style={styles.label}>Full name</Text>
                <TextInput
                  style={inputStyle('name')}
                  placeholder="Your full name"
                  value={fullName}
                  onChangeText={setFullName}
                  placeholderTextColor="#9A9A92"
                  onFocus={() => setFocused('name')}
                  onBlur={() => setFocused(null)}
                  accessibilityLabel="Full name"
                />
              </View>
            )}
            <View style={styles.field}>
              <Text style={styles.label}>Email</Text>
              <TextInput
                style={inputStyle('email')}
                placeholder="you@example.com"
                value={email}
                onChangeText={setEmail}
                placeholderTextColor="#9A9A92"
                keyboardType="email-address"
                autoCapitalize="none"
                autoComplete="email"
                textContentType="emailAddress"
                onFocus={() => setFocused('email')}
                onBlur={() => setFocused(null)}
                accessibilityLabel="Email"
              />
            </View>
            <View style={styles.field}>
              <Text style={styles.label}>Password</Text>
              <View>
                <TextInput
                  style={[inputStyle('password'), { paddingRight: 52 }]}
                  placeholder={isSignup ? 'At least 8 characters' : 'Your password'}
                  placeholderTextColor="#9A9A92"
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete={isSignup ? 'new-password' : 'current-password'}
                  textContentType={isSignup ? 'newPassword' : 'password'}
                  value={password}
                  onChangeText={setPassword}
                  onFocus={() => setFocused('password')}
                  onBlur={() => setFocused(null)}
                  accessibilityLabel="Password"
                />
                <Pressable
                  style={styles.eye}
                  onPress={() => setShowPassword((v) => !v)}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}>
                  <Icon name={showPassword ? 'eyeOff' : 'eye'} size={22} strokeWidth={2.2} color={Colors.muted} />
                </Pressable>
              </View>
            </View>
          </View>

          <View style={styles.footer}>
            {error && (
              <Text style={styles.error} accessibilityRole="alert">
                {error}
              </Text>
            )}
            <Button title={busy ? 'Please wait…' : isSignup ? 'Create account' : 'Log in'} onPress={submit} />
            {isSignup && (
              <Text style={styles.terms}>
                By continuing you agree to our <Text style={styles.termsLink}>Terms</Text> and{' '}
                <Text style={styles.termsLink}>Privacy Policy</Text>
              </Text>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.background },
  content: { flexGrow: 1, paddingHorizontal: 24, paddingTop: 24, paddingBottom: 16 },
  title: { marginTop: 28, fontFamily: Fonts.display, fontSize: 40, lineHeight: 42, letterSpacing: -0.8, color: Colors.ink },
  sub: { marginTop: 10, fontFamily: Fonts.body, fontSize: 16, color: Colors.muted },
  form: { marginTop: 24, gap: 16 },
  field: { gap: 6 },
  label: { fontFamily: Fonts.bodySemi, fontSize: 14, color: Colors.ink },
  input: {
    height: 56,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: Colors.white,
    backgroundColor: Colors.white,
    paddingHorizontal: 16,
    fontFamily: Fonts.bodyMedium,
    fontSize: 16,
    color: Colors.ink,
  },
  inputFocused: { borderColor: Colors.ink },
  footer: { marginTop: 'auto', paddingTop: 24, gap: 14, alignItems: 'stretch' },
  eye: { position: 'absolute', right: 6, top: 0, bottom: 0, width: 44, alignItems: 'center', justifyContent: 'center' },
  error: { fontFamily: Fonts.bodySemi, fontSize: 14, color: Colors.red, textAlign: 'center' },
  terms: { fontFamily: Fonts.body, fontSize: 13, color: Colors.muted, textAlign: 'center' },
  termsLink: { fontFamily: Fonts.bodyBold, color: Colors.ink, textDecorationLine: 'underline' },
});
