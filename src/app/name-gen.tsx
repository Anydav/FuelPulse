import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Icon } from '@/components/icon';
import { BackButton, Button, ChoiceRow } from '@/components/ui';
import { Colors, Fonts } from '@/constants/theme';
import { supabase } from '@/lib/supabase';
import { completePairings, getPairings, isLocalId, localId, savePairing } from '@/lib/pairing';
import { useAppState } from '@/state/app-state';
import { useUnitLink } from '@/state/unit-link';

type Usage = 'home' | 'shop' | 'farm';

function friendly(message: string) {
  const m = message.toLowerCase();
  if (m.includes('unknown unit')) return "That code isn't registered. Check it and scan or type it again.";
  if (m.includes('already claimed')) return 'This unit already belongs to another account.';
  if (m.includes('up to 5')) return 'You already have 5 generators, which is the limit.';
  if (m.includes('not signed in')) return 'Your login has expired. Please log in again.';
  if (m.includes('network') || m.includes('fetch')) return "No internet. Turn mobile data on to link the unit, then turn it off again to read from the unit's Wi-Fi.";
  return message;
}

export default function NameGenScreen() {
  const { code } = useLocalSearchParams<{ code?: string }>();
  const { generator, setGenerator } = useAppState();
  const link = useUnitLink();

  const [name, setName] = useState('');
  const [usage, setUsage] = useState<Usage>('home');
  const [model, setModel] = useState('');
  const [tank, setTank] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const tankNumber = Number(tank.replace(',', '.'));
  const bump = (delta: number) => {
    const next = Math.max(1, Math.round(((tankNumber || 0) + delta) * 10) / 10);
    setTank(String(next));
  };

  const submit = async () => {
    if (busy) return;
    setError(null);
    if (!code) return setError('No unit code. Go back and scan or type it.');
    if (!name.trim()) return setError('Give your generator a name.');
    if (!(tankNumber > 0)) return setError('Enter the tank size in litres.');

    setBusy(true);
    try {
      const details = { name: name.trim(), usage, model: model.trim() || null, tank_litres: tankNumber };
      let id: string = generator?.code === code ? generator.id : localId(code);

      if (!isLocalId(id)) {
        // Came back to this screen after linking: just update the details.
        const { error: err } = await supabase.from('generators').update(details).eq('id', id);
        if (err) return setError(friendly(err.message));
      } else {
        // Pair on the phone straight away. The link to the account is sent when there is internet.
        const existing = (await getPairings()).find((p) => p.code === code);
        await savePairing({
          code,
          name: details.name,
          usage,
          model: details.model,
          tank: tankNumber,
          calSlope: existing?.calSlope ?? null,
          calOffset: existing?.calOffset ?? null,
          createdAt: existing?.createdAt ?? new Date().toISOString(),
        });
        link.refresh();
        const left = await Promise.race([completePairings(), new Promise<number>((r) => setTimeout(() => r(-1), 7000))]);
        if (left === 0) {
          const { data } = await supabase.from('generators').select('id').eq('unit_code', code).eq('archived', false).maybeSingle();
          if (data?.id) id = data.id as string;
        }
      }

      setGenerator({ id, code, name: details.name, tankLitres: tankNumber });
      router.push('/calibrate');
    } catch (e) {
      setError(friendly(e instanceof Error ? e.message : 'Something went wrong. Try again.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.screen}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.header}>
            <BackButton />
            <Text style={styles.step}>Step 2 of 3</Text>
          </View>

          <View style={styles.found}>
            <Icon name="check" size={16} strokeWidth={3} />
            <Text style={styles.foundText}>Unit code {code ?? '—'}</Text>
          </View>

          <Text style={styles.title}>Tell us about your generator</Text>

          <View style={styles.form}>
            <View style={styles.field}>
              <Text style={styles.label}>Give it a name</Text>
              <TextInput
                style={styles.input}
                value={name}
                onChangeText={setName}
                placeholder="e.g. Shop generator"
                placeholderTextColor="#9A9A92"
                maxLength={40}
                accessibilityLabel="Generator name"
              />
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>Where is it used?</Text>
              <ChoiceRow
                value={usage}
                onChange={setUsage}
                options={[
                  { value: 'home', label: 'Home' },
                  { value: 'shop', label: 'Shop' },
                  { value: 'farm', label: 'Farm' },
                ]}
              />
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>Generator model (optional)</Text>
              <TextInput
                style={[styles.input, { borderColor: Colors.white }]}
                value={model}
                onChangeText={setModel}
                placeholder="e.g. Honda EU22i"
                placeholderTextColor="#9A9A92"
                maxLength={40}
                accessibilityLabel="Generator model"
              />
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>Tank size</Text>
              <View style={styles.stepper}>
                <Pressable style={styles.stepBtn} onPress={() => bump(-1)} accessibilityRole="button" accessibilityLabel="Decrease tank size">
                  <Text style={styles.stepBtnText}>−</Text>
                </Pressable>
                <View style={styles.tankWrap}>
                  <TextInput
                    style={styles.tankInput}
                    value={tank}
                    onChangeText={(t) => setTank(t.replace(/[^0-9.,]/g, ''))}
                    placeholder="0"
                    placeholderTextColor="#B8B8B0"
                    keyboardType="decimal-pad"
                    maxLength={5}
                    accessibilityLabel="Tank size in litres"
                  />
                  <Text style={styles.tankUnit}>L</Text>
                </View>
                <Pressable style={styles.stepBtn} onPress={() => bump(1)} accessibilityRole="button" accessibilityLabel="Increase tank size">
                  <Text style={styles.stepBtnText}>+</Text>
                </Pressable>
              </View>
              <Text style={styles.hint}>It's in the generator's manual. Tap the number to type it.</Text>
            </View>
          </View>

          {error && (
            <Text style={styles.error} accessibilityRole="alert">
              {error}
            </Text>
          )}
          <Button title={busy ? 'Please wait…' : 'Continue'} style={{ marginTop: 'auto' }} onPress={submit} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.background },
  content: { flexGrow: 1, paddingHorizontal: 24, paddingTop: 24, paddingBottom: 16, gap: 0 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  step: { fontFamily: Fonts.bodyBold, fontSize: 14, color: Colors.ink },
  found: {
    marginTop: 20,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.lime,
    borderRadius: 16,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  foundText: { fontFamily: Fonts.bodyBold, fontSize: 14, color: Colors.ink },
  title: { marginTop: 16, fontFamily: Fonts.display, fontSize: 38, lineHeight: 40, letterSpacing: -0.7, color: Colors.ink },
  form: { marginTop: 24, gap: 18, marginBottom: 24 },
  field: { gap: 6 },
  label: { fontFamily: Fonts.bodySemi, fontSize: 14, color: Colors.ink },
  input: {
    height: 56,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: Colors.ink,
    backgroundColor: Colors.white,
    paddingHorizontal: 16,
    fontFamily: Fonts.bodySemi,
    fontSize: 16,
    color: Colors.ink,
  },
  stepper: {
    height: 64,
    borderRadius: 20,
    backgroundColor: Colors.white,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
  },
  stepBtn: { width: 48, height: 48, borderRadius: 24, backgroundColor: Colors.background, alignItems: 'center', justifyContent: 'center' },
  stepBtnText: { fontFamily: Fonts.bodyBold, fontSize: 22, color: Colors.ink },
  tankWrap: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center', gap: 6, flex: 1 },
  tankInput: { minWidth: 60, textAlign: 'center', fontFamily: Fonts.display, fontSize: 28, color: Colors.ink, padding: 0 },
  tankUnit: { fontFamily: Fonts.display, fontSize: 28, color: Colors.ink },
  hint: { fontFamily: Fonts.body, fontSize: 13, color: Colors.muted },
  error: { marginBottom: 12, fontFamily: Fonts.bodySemi, fontSize: 14, color: Colors.red, textAlign: 'center' },
});
