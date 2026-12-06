import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PromptConfig, PromptSheet } from '@/components/prompt';
import { Divider, ListCard, SectionLabel } from '@/components/ui';
import { Colors, Fonts, TabBarSpace } from '@/constants/theme';
import { naira } from '@/lib/format';
import { supabase } from '@/lib/supabase';
import { useAppState } from '@/state/app-state';
import { signOut, useCurrentUser } from '@/state/session';

export default function SettingsScreen() {
  const { generator } = useAppState();
  const genId = generator?.id ?? null;
  const [prefs, setPrefs] = useState<{ low: number; theft: number; price: number | null } | null>(null);
  const [count, setCount] = useState(0);
  const [prompt, setPrompt] = useState<PromptConfig | null>(null);

  const load = useCallback(async () => {
    const [{ data: list }, { data: g }] = await Promise.all([
      supabase.from('generators').select('id'),
      genId
        ? supabase.from('generators').select('low_fuel_pct,theft_threshold_l,price_per_litre').eq('id', genId).single()
        : Promise.resolve({ data: null }),
    ]);
    setCount(list?.length ?? 0);
    if (g) setPrefs({ low: Number(g.low_fuel_pct), theft: Number(g.theft_threshold_l), price: g.price_per_litre != null ? Number(g.price_per_litre) : null });
  }, [genId]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const edit = (cfg: {
    title: string;
    message: string;
    label: string;
    initial: string;
    column: string;
    min: number;
    max: number;
    whole?: boolean;
  }) =>
    setPrompt({
      title: cfg.title,
      message: cfg.message,
      fields: [{ key: 'v', label: cfg.label, numeric: true, initial: cfg.initial }],
      onSubmit: async ({ v }) => {
        const n = Number(v.replace(',', '.'));
        if (!Number.isFinite(n) || n < cfg.min || n > cfg.max) return `Enter a number from ${cfg.min} to ${cfg.max}.`;
        const { error } = await supabase
          .from('generators')
          .update({ [cfg.column]: cfg.whole ? Math.round(n) : n })
          .eq('id', genId!);
        if (error) return error.message;
        load();
      },
    });
  const user = useCurrentUser();

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <Text style={styles.title}>Settings</Text>

        <View style={styles.body}>
          <View style={styles.profile}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{user?.initials ?? ''}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{user?.fullName ?? ''}</Text>
              <Text style={styles.phone}>{user?.email ?? ''}</Text>
            </View>
          </View>

          <SectionLabel>Alerts</SectionLabel>
          <ListCard>
            <Pressable
              style={styles.row}
              disabled={!prefs}
              onPress={() =>
                edit({
                  title: 'Low fuel warning',
                  message: 'We alert you when the tank drops below this level.',
                  label: 'Warn me below (%)',
                  initial: String(prefs?.low ?? 20),
                  column: 'low_fuel_pct',
                  min: 5,
                  max: 90,
                  whole: true,
                })
              }
              accessibilityRole="button">
              <Text style={styles.rowText}>Warn me when fuel is below</Text>
              <View style={styles.threshold}>
                <Text style={styles.thresholdText}>{prefs ? `${prefs.low}%` : '—'}</Text>
              </View>
            </Pressable>
            <Divider />
            <Pressable
              style={styles.row}
              disabled={!prefs}
              onPress={() =>
                edit({
                  title: 'Fuel loss sensitivity',
                  message: 'We raise a fuel loss alert when more than this many litres go missing while the generator is off. A lower number catches smaller thefts but may give false alarms.',
                  label: 'Alert when more than (litres) goes missing',
                  initial: String(prefs?.theft ?? 2),
                  column: 'theft_threshold_l',
                  min: 0.5,
                  max: 20,
                })
              }
              accessibilityRole="button">
              <Text style={styles.rowText}>Fuel loss alert at</Text>
              <Text style={styles.rowValue}>{prefs ? `${prefs.theft} L ›` : '—'}</Text>
            </Pressable>
            <Divider />
            <Pressable
              style={styles.row}
              disabled={!prefs}
              onPress={() =>
                edit({
                  title: 'Fuel price',
                  message: 'Used to work out what each run and refuel costs.',
                  label: 'Price per litre (₦)',
                  initial: prefs?.price ? String(prefs.price) : '',
                  column: 'price_per_litre',
                  min: 1,
                  max: 100000,
                })
              }
              accessibilityRole="button">
              <Text style={styles.rowText}>Fuel price per litre</Text>
              <Text style={styles.rowValue}>{prefs?.price ? `${naira(prefs.price)} ›` : 'Add ›'}</Text>
            </Pressable>
          </ListCard>

          <SectionLabel>Generators</SectionLabel>
          <ListCard>
            <Pressable style={styles.row} onPress={() => router.push('/generators')} accessibilityRole="button">
              <Text style={styles.rowText}>Manage generators</Text>
              <Text style={styles.rowValue}>{count} ›</Text>
            </Pressable>
            <Divider />
            <Pressable style={styles.row} onPress={() => router.push('/calibrate')} accessibilityRole="button">
              <Text style={styles.rowText}>Redo calibration</Text>
              <Text style={styles.rowValue}>›</Text>
            </Pressable>
          </ListCard>

          <Pressable
            style={styles.logout}
            onPress={async () => {
              await signOut();
              if (router.canDismiss()) router.dismissAll();
              router.replace('/welcome');
            }}
            accessibilityRole="button">
            <Text style={styles.logoutText}>Log out</Text>
          </Pressable>
        </View>
      </ScrollView>
      <PromptSheet config={prompt} onClose={() => setPrompt(null)} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.background },
  scroll: { paddingBottom: TabBarSpace },
  title: {
    fontFamily: Fonts.display,
    fontSize: 40,
    letterSpacing: -0.8,
    color: Colors.ink,
    paddingHorizontal: 20,
    paddingTop: 24,
    paddingBottom: 14,
  },
  body: { paddingHorizontal: 16, gap: 10 },
  profile: { backgroundColor: Colors.ink, borderRadius: 26, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 14 },
  avatar: { width: 52, height: 52, borderRadius: 26, backgroundColor: Colors.lime, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontFamily: Fonts.display, fontSize: 20, color: Colors.ink },
  name: { fontFamily: Fonts.bodyBold, fontSize: 17, color: Colors.white },
  phone: { fontFamily: Fonts.body, fontSize: 14, color: '#CFCFC6' },
  edit: { height: 40, paddingHorizontal: 14, borderRadius: 20, backgroundColor: Colors.gaugeOff, justifyContent: 'center' },
  editText: { fontFamily: Fonts.bodyBold, fontSize: 14, color: Colors.white },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 14, minHeight: 56 },
  rowText: { fontFamily: Fonts.bodySemi, fontSize: 16, color: Colors.ink },
  rowValue: { fontFamily: Fonts.bodyMedium, fontSize: 15, color: Colors.muted },
  threshold: { backgroundColor: Colors.orange, borderRadius: 14, paddingVertical: 5, paddingHorizontal: 10 },
  thresholdText: { fontFamily: Fonts.bodyBold, fontSize: 16, color: Colors.ink },
  logout: { marginTop: 4, height: 54, borderRadius: 24, backgroundColor: Colors.white, alignItems: 'center', justifyContent: 'center' },
  logoutText: { fontFamily: Fonts.bodyBold, fontSize: 16, color: '#C81E1E' },
});
