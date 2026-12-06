import { useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PromptConfig, PromptSheet } from '@/components/prompt';
import { BackButton, Divider } from '@/components/ui';
import { Colors, Fonts } from '@/constants/theme';
import { clock, duration, naira, whenLong } from '@/lib/format';
import { supabase } from '@/lib/supabase';
import { useAppState } from '@/state/app-state';

type Run = { started: string; start_litres: number | null; end_litres: number | null; minutes: number };

export default function SessionScreen() {
  const p = useLocalSearchParams<{ started?: string; stopped?: string; sl?: string; el?: string }>();
  const { generator } = useAppState();
  const tank = generator?.tankLitres ?? 0;
  const [price, setPrice] = useState<number | null>(null);
  const [usual, setUsual] = useState<number | null>(null);
  const [prompt, setPrompt] = useState<PromptConfig | null>(null);

  const started = p.started ?? '';
  const stopped = p.stopped ?? '';
  const startL = Number(p.sl);
  const endL = Number(p.el);
  const minutes = started && stopped ? (new Date(stopped).getTime() - new Date(started).getTime()) / 60000 : 0;
  const used = Math.max(0, startL - endL);
  const rate = minutes > 0 ? used / (minutes / 60) : null;
  const startPct = tank ? Math.min(100, Math.round((startL / tank) * 100)) : 0;
  const endPct = tank ? Math.min(100, Math.round((endL / tank) * 100)) : 0;
  const usedPct = Math.max(0, startPct - endPct);

  const load = useCallback(async () => {
    if (!generator) return;
    const { data: g } = await supabase.from('generators').select('price_per_litre').eq('id', generator.id).single();
    setPrice(g?.price_per_litre != null ? Number(g.price_per_litre) : null);
    // The average fuel rate of this generator's other runs in the last 30 days.
    const { data: runs } = await supabase.rpc('run_sessions', {
      p_gen: generator.id,
      p_since: new Date(Date.now() - 30 * 86400000).toISOString(),
    });
    const others = ((runs ?? []) as Run[]).filter((r) => r.started !== started && Number(r.minutes) > 0);
    const hours = others.reduce((s, r) => s + Number(r.minutes), 0) / 60;
    const litres = others.reduce((s, r) => s + Math.max(0, Number(r.start_litres) - Number(r.end_litres)), 0);
    setUsual(hours > 0 && litres > 0 ? litres / hours : null);
  }, [generator, started]);

  useEffect(() => {
    load();
  }, [load]);

  let compared = 'No history yet';
  let comparedColor = Colors.muted;
  if (rate !== null && usual !== null) {
    const ratio = rate / usual;
    if (ratio > 1.2) {
      compared = 'Higher than usual';
      comparedColor = Colors.orange;
    } else if (ratio < 0.8) {
      compared = 'Lower than usual';
      comparedColor = Colors.green;
    } else {
      compared = 'Normal';
      comparedColor = Colors.green;
    }
  }

  const askPrice = () =>
    setPrompt({
      title: 'Fuel price per litre',
      message: 'Used to work out what each run costs.',
      fields: [{ key: 'price', label: 'Price per litre (₦)', numeric: true, initial: price ? String(price) : '', placeholder: 'e.g. 900' }],
      onSubmit: async ({ price: value }) => {
        const n = Number(value.replace(',', '.'));
        if (!(n > 0)) return 'Enter a price greater than 0.';
        const { error } = await supabase.from('generators').update({ price_per_litre: n }).eq('id', generator!.id);
        if (error) return error.message;
        setPrice(n);
      },
    });

  if (!started) {
    return (
      <SafeAreaView style={styles.screen}>
        <View style={styles.content}>
          <BackButton label="Back to history" />
          <Text style={styles.headerTitle}>Run session not found</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <BackButton label="Back to history" />
          <Text style={styles.headerTitle}>Run session</Text>
        </View>

        <View style={styles.hero}>
          <Text style={styles.heroLabel}>{whenLong(started).split(',')[0]}, {clock(new Date(started))} – {clock(new Date(stopped))}</Text>
          <Text style={styles.heroValue}>{used.toFixed(1)} L</Text>
          <Text style={styles.heroLabel}>used in {duration(minutes)}</Text>
        </View>

        <View style={styles.dark}>
          <View style={styles.rowBetween}>
            <Text style={styles.darkLabel}>Fuel at start</Text>
            <Text style={styles.darkValue}>
              {startL.toFixed(1)} L · {startPct}%
            </Text>
          </View>
          <View
            style={styles.bar}
            accessible
            accessibilityLabel={`Fuel went from ${startPct} percent to ${endPct} percent`}>
            <View style={[styles.barEnd, { width: `${endPct}%` }]} />
            <View style={[styles.barUsed, { left: `${endPct}%`, width: `${usedPct}%` }]} />
          </View>
          <View style={styles.rowBetween}>
            <Text style={styles.darkLabel}>Fuel at end</Text>
            <Text style={styles.darkValue}>
              {endL.toFixed(1)} L · {endPct}%
            </Text>
          </View>
        </View>

        <View style={styles.statsRow}>
          <View style={[styles.stat, { backgroundColor: Colors.blue }]}>
            <Text style={styles.statLabel}>Rate</Text>
            <Text style={styles.statValue}>{rate !== null ? `${rate.toFixed(1)} L/h` : '—'}</Text>
          </View>
          <View style={[styles.stat, { backgroundColor: Colors.white }]}>
            <Text style={styles.statLabel}>Compared to usual</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <View style={[styles.greenDot, { backgroundColor: comparedColor }]} />
              <Text style={[styles.statValue, { fontSize: 20, lineHeight: 24, flexShrink: 1 }]}>{compared}</Text>
            </View>
          </View>
        </View>

        <View style={styles.list}>
          <View style={styles.listRow}>
            <Text style={styles.listLabel}>Started</Text>
            <Text style={styles.listValue}>{clock(new Date(started))}</Text>
          </View>
          <Divider />
          <View style={styles.listRow}>
            <Text style={styles.listLabel}>Stopped</Text>
            <Text style={styles.listValue}>{clock(new Date(stopped))}</Text>
          </View>
          <Divider />
          <Pressable style={styles.listRow} onPress={askPrice} accessibilityRole="button">
            <Text style={styles.listLabel}>Cost of fuel used</Text>
            <Text style={styles.listValue}>{price ? `${naira(used * price)} · ${naira(price)}/L` : 'Add price per litre ›'}</Text>
          </Pressable>
        </View>
      </ScrollView>
      <PromptSheet config={prompt} onClose={() => setPrompt(null)} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.background },
  content: { paddingHorizontal: 16, paddingTop: 24, paddingBottom: 32, gap: 12 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 4, marginBottom: 8 },
  headerTitle: { fontFamily: Fonts.bodyBold, fontSize: 16, color: Colors.ink },
  hero: { backgroundColor: Colors.lime, borderRadius: 32, padding: 22, gap: 6 },
  heroLabel: { fontFamily: Fonts.bodySemi, fontSize: 15, color: Colors.ink },
  heroValue: { fontFamily: Fonts.display, fontSize: 80, lineHeight: 78, letterSpacing: -2.4, color: Colors.ink },
  dark: { backgroundColor: Colors.ink, borderRadius: 28, padding: 18, gap: 14 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between' },
  darkLabel: { fontFamily: Fonts.body, fontSize: 14, color: '#CFCFC6' },
  darkValue: { fontFamily: Fonts.bodyBold, fontSize: 14, color: Colors.white },
  bar: { height: 18, borderRadius: 9, backgroundColor: Colors.gaugeOff, overflow: 'hidden' },
  barEnd: { position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: 9, backgroundColor: Colors.lime },
  barUsed: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    backgroundColor: Colors.orange,
    borderTopRightRadius: 9,
    borderBottomRightRadius: 9,
  },
  statsRow: { flexDirection: 'row', gap: 12 },
  stat: { flex: 1, borderRadius: 24, padding: 16, gap: 6 },
  statLabel: { fontFamily: Fonts.bodySemi, fontSize: 14, color: Colors.ink },
  statValue: { fontFamily: Fonts.display, fontSize: 30, lineHeight: 32, color: Colors.ink },
  greenDot: { width: 12, height: 12, borderRadius: 6, backgroundColor: Colors.green },
  list: { backgroundColor: Colors.white, borderRadius: 24, paddingVertical: 6, paddingHorizontal: 16 },
  listRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 12, gap: 12 },
  listLabel: { fontFamily: Fonts.body, fontSize: 15, color: Colors.muted },
  listValue: { flexShrink: 1, textAlign: 'right', fontFamily: Fonts.bodyBold, fontSize: 15, color: Colors.ink },
});
