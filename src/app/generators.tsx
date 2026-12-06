import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Icon } from '@/components/icon';
import { PromptConfig, PromptSheet } from '@/components/prompt';
import { BackButton } from '@/components/ui';
import { Colors, Fonts } from '@/constants/theme';
import { supabase } from '@/lib/supabase';
import { useAppState } from '@/state/app-state';

const MAX_GENERATORS = 5;

type Gen = { id: string; name: string; tank_litres: number; unit_code: string | null; last_percent: number | null };

export default function GeneratorsScreen() {
  const { generator, setGenerator } = useAppState();
  const [list, setList] = useState<Gen[] | null>(null);
  const [prompt, setPrompt] = useState<PromptConfig | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data } = await supabase
      .from('generators')
      .select('id,name,tank_litres,unit_code,last_percent')
      .order('created_at', { ascending: true });
    if (data) setList(data as Gen[]);
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const activeId = generator?.id ?? list?.[0]?.id;

  const select = (g: Gen) => {
    setGenerator({ id: g.id, code: g.unit_code ?? '', name: g.name, tankLitres: g.tank_litres });
    router.replace('/home');
  };

  const rename = (g: Gen) =>
    setPrompt({
      title: 'Rename generator',
      fields: [{ key: 'name', label: 'Name', initial: g.name }],
      onSubmit: async ({ name }) => {
        const n = name.trim();
        if (!n) return 'Give it a name.';
        const { error } = await supabase.from('generators').update({ name: n }).eq('id', g.id);
        if (error) return error.message;
        if (generator?.id === g.id) setGenerator({ ...generator, name: n });
        load();
      },
    });

  const release = async (g: Gen, clear: boolean) => {
    const { error } = await supabase.rpc('release_generator', { p_generator_id: g.id, p_clear: clear });
    if (error) return setMessage("Couldn't remove it. Check your connection and try again.");
    if (generator?.id === g.id) setGenerator(null);
    setMessage(null);
    load();
  };

  const remove = (g: Gen) =>
    Alert.alert(
      `Remove ${g.name}?`,
      `The unit ${g.unit_code ?? ''} will be free to link again. Do you also want to delete this generator's readings, alerts and refuels?`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Keep the data', onPress: () => release(g, false) },
        { text: 'Delete the data', style: 'destructive', onPress: () => release(g, true) },
      ],
    );

  const recalibrate = (g: Gen) => {
    setGenerator({ id: g.id, code: g.unit_code ?? '', name: g.name, tankLitres: g.tank_litres });
    router.push('/calibrate');
  };

  const addAnother = () => {
    if ((list?.length ?? 0) >= MAX_GENERATORS) {
      return setMessage(`You can have up to ${MAX_GENERATORS} generators. Remove one to add another.`);
    }
    setMessage(null);
    router.push('/scan');
  };

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <BackButton label="Back" />
          <Text style={styles.title}>Your generators</Text>
        </View>

        {list !== null && list.length === 0 && <Text style={styles.note}>You haven't added a generator yet.</Text>}

        {(list ?? []).map((g) => {
          const dark = g.id === activeId; // the active generator gets the dark card
          const pct = g.last_percent != null ? Math.round(Number(g.last_percent)) : null;
          return (
            <Pressable
              key={g.id}
              onPress={() => select(g)}
              accessibilityRole="button"
              accessibilityLabel={`Open ${g.name}`}
              style={[styles.card, { backgroundColor: dark ? Colors.ink : Colors.white }]}>
              <View style={styles.rowBetween}>
                <View style={{ flexShrink: 1 }}>
                  <Text style={[styles.genName, dark && { color: Colors.white }]}>{g.name}</Text>
                  <Text style={[styles.genSub, { color: dark ? '#CFCFC6' : Colors.muted }]}>
                    {g.tank_litres} L tank · Unit {g.unit_code}
                  </Text>
                </View>
                <Text style={[styles.percent, { color: dark ? Colors.lime : Colors.ink }]}>{pct !== null ? `${pct}%` : '—'}</Text>
              </View>
              <View style={[styles.bar, { backgroundColor: dark ? Colors.gaugeOff : '#EDEDE6' }]}>
                <View style={[styles.barFill, { width: `${pct ?? 0}%`, backgroundColor: dark ? Colors.lime : Colors.orange }]} />
              </View>
              <View style={styles.actions}>
                {[
                  { label: 'Rename', color: dark ? Colors.white : Colors.ink, onPress: () => rename(g) },
                  { label: 'Recalibrate', color: dark ? Colors.white : Colors.ink, onPress: () => recalibrate(g) },
                  { label: 'Remove', color: dark ? '#FF8A8A' : '#C81E1E', onPress: () => remove(g) },
                ].map((action) => (
                  <Pressable
                    key={action.label}
                    onPress={action.onPress}
                    accessibilityRole="button"
                    accessibilityLabel={`${action.label} ${g.name}`}
                    style={[styles.action, { backgroundColor: dark ? Colors.gaugeOff : Colors.background }]}>
                    <Text style={[styles.actionText, { color: action.color }]}>{action.label}</Text>
                  </Pressable>
                ))}
              </View>
            </Pressable>
          );
        })}

        {message && <Text style={styles.error}>{message}</Text>}

        <Pressable style={styles.add} onPress={addAnother} accessibilityRole="button">
          <View style={styles.addIcon}>
            <Icon name="plus" size={20} strokeWidth={2.6} />
          </View>
          <Text style={styles.addText}>Add another generator</Text>
        </Pressable>

        <Text style={styles.note}>
          Each generator needs its own FuelPulse kit. Tap a generator to open it on Home. You can have up to {MAX_GENERATORS}.
        </Text>
      </ScrollView>
      <PromptSheet config={prompt} onClose={() => setPrompt(null)} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.background },
  content: { paddingHorizontal: 16, paddingTop: 24, paddingBottom: 32, gap: 12 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 4, marginBottom: 8 },
  title: { fontFamily: Fonts.display, fontSize: 32, color: Colors.ink },
  card: { borderRadius: 28, padding: 18, gap: 12 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  genName: { fontFamily: Fonts.display, fontSize: 24, color: Colors.ink },
  genSub: { fontFamily: Fonts.body, fontSize: 13 },
  percent: { fontFamily: Fonts.display, fontSize: 34, lineHeight: 36 },
  bar: { height: 14, borderRadius: 7, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: 7 },
  actions: { flexDirection: 'row', gap: 8 },
  action: { height: 40, paddingHorizontal: 14, borderRadius: 20, justifyContent: 'center' },
  actionText: { fontFamily: Fonts.bodyBold, fontSize: 14 },
  add: {
    height: 96,
    borderRadius: 28,
    borderWidth: 3,
    borderStyle: 'dashed',
    borderColor: Colors.ink,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  addIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: Colors.lime, alignItems: 'center', justifyContent: 'center' },
  addText: { fontFamily: Fonts.bodyBold, fontSize: 17, color: Colors.ink },
  error: { fontFamily: Fonts.bodySemi, fontSize: 14, color: Colors.red },
  note: { marginTop: 4, marginHorizontal: 4, fontFamily: Fonts.body, fontSize: 14, lineHeight: 21, color: Colors.muted },
});
