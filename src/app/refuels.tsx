import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PromptConfig, PromptSheet } from '@/components/prompt';
import { BackButton, Button, Divider } from '@/components/ui';
import { Colors, Fonts } from '@/constants/theme';
import { naira, whenLong } from '@/lib/format';
import { useLiveReload } from '@/lib/live';
import { supabase } from '@/lib/supabase';
import { useAppState } from '@/state/app-state';

type Refuel = { id: string; litres: number; price_per_litre: number | null; auto: boolean; created_at: string };

export default function RefuelsScreen() {
  const { generator } = useAppState();
  const genId = generator?.id ?? null;
  const [items, setItems] = useState<Refuel[] | null>(null);
  const [price, setPrice] = useState<number | null>(null);
  const [prompt, setPrompt] = useState<PromptConfig | null>(null);

  const load = useCallback(async () => {
    if (!genId) return setItems([]);
    const [list, gen] = await Promise.all([
      supabase
        .from('refuels')
        .select('id,litres,price_per_litre,auto,created_at')
        .eq('generator_id', genId)
        .order('created_at', { ascending: false })
        .limit(100),
      supabase.from('generators').select('price_per_litre').eq('id', genId).single(),
    ]);
    if (list.data) setItems(list.data as Refuel[]);
    setPrice(gen.data?.price_per_litre != null ? Number(gen.data.price_per_litre) : null);
  }, [genId]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );
  useLiveReload(genId, ['refuels'], load);

  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);
  const thisMonth = (items ?? []).filter((r) => new Date(r.created_at) >= monthStart);
  const monthLitres = thisMonth.reduce((sum, r) => sum + Number(r.litres), 0);
  const priced = thisMonth.filter((r) => r.price_per_litre != null);
  const spend = priced.reduce((sum, r) => sum + Number(r.litres) * Number(r.price_per_litre), 0);

  const parse = (text: string) => Number(text.replace(',', '.'));

  const addPrice = (r: Refuel) =>
    setPrompt({
      title: 'What did you pay?',
      message: `${Number(r.litres).toFixed(1)} L on ${whenLong(r.created_at)}`,
      fields: [
        {
          key: 'price',
          label: 'Price per litre (₦)',
          numeric: true,
          initial: String(r.price_per_litre ?? price ?? ''),
          placeholder: 'e.g. 900',
        },
      ],
      onSubmit: async ({ price: value }) => {
        const n = parse(value);
        if (!(n > 0)) return 'Enter a price greater than 0.';
        const { error } = await supabase.from('refuels').update({ price_per_litre: n }).eq('id', r.id);
        if (error) return error.message;
        // Remember it as the current fuel price too, so the next refuel starts with it.
        await supabase.from('generators').update({ price_per_litre: n }).eq('id', genId!);
        load();
      },
    });

  const logRefuel = () =>
    setPrompt({
      title: 'Log a refuel',
      message: 'Add fuel you put in that the unit did not spot.',
      confirmLabel: 'Add refuel',
      fields: [
        { key: 'litres', label: 'Litres added', numeric: true, placeholder: 'e.g. 10' },
        { key: 'price', label: 'Price per litre (₦, optional)', numeric: true, initial: price ? String(price) : '', placeholder: 'e.g. 900' },
      ],
      onSubmit: async ({ litres, price: value }) => {
        const l = parse(litres);
        if (!(l > 0)) return 'Enter how many litres you added.';
        const p = value ? parse(value) : null;
        if (p !== null && !(p > 0)) return 'Enter a price greater than 0, or leave it empty.';
        const { error } = await supabase
          .from('refuels')
          .insert({ generator_id: genId, litres: l, price_per_litre: p, auto: false });
        if (error) return error.message;
        if (p) await supabase.from('generators').update({ price_per_litre: p }).eq('id', genId!);
        load();
      },
    });

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <BackButton label="Back to history" />
          <Text style={styles.title}>Refuels</Text>
        </View>

        <View style={styles.summary}>
          <Text style={styles.summaryLabel}>This month</Text>
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <View style={{ flex: 1 }}>
              <Text style={styles.summaryValue}>{monthLitres.toFixed(1)} L</Text>
              <Text style={styles.summarySub}>
                bought in {thisMonth.length} refuel{thisMonth.length === 1 ? '' : 's'}
              </Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.summaryValue}>{priced.length ? naira(spend) : '₦ —'}</Text>
              <Text style={styles.summarySub}>{priced.length ? 'spent on fuel' : 'add prices to see spend'}</Text>
            </View>
          </View>
        </View>

        <View style={styles.list}>
          {items !== null && items.length === 0 && <Text style={styles.empty}>No refuels yet. They appear here when the level jumps up.</Text>}
          {(items ?? []).map((item, i) => (
            <View key={item.id}>
              {i > 0 && <Divider />}
              <View style={styles.row}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle}>{whenLong(item.created_at)}</Text>
                  <Text style={styles.rowSub}>
                    {item.price_per_litre != null
                      ? `${naira(Number(item.price_per_litre))}/L · ${naira(Number(item.litres) * Number(item.price_per_litre))}`
                      : item.auto
                        ? 'Spotted automatically'
                        : 'Added by you'}
                  </Text>
                </View>
                <Text style={styles.amount}>+{Number(item.litres).toFixed(1)} L</Text>
                <Pressable
                  style={styles.addPrice}
                  onPress={() => addPrice(item)}
                  accessibilityRole="button"
                  accessibilityLabel={`${item.price_per_litre != null ? 'Change' : 'Add'} price for ${whenLong(item.created_at)}`}>
                  <Text style={styles.addPriceText}>{item.price_per_litre != null ? 'Edit' : 'Add price'}</Text>
                </Pressable>
              </View>
            </View>
          ))}
        </View>

        <Text style={styles.note}>
          Refuels are spotted automatically when the level jumps up. Add what you paid to track your fuel spend.
        </Text>

        <Button title="Log a refuel manually" style={{ marginTop: 'auto' }} onPress={logRefuel} />
      </ScrollView>
      <PromptSheet config={prompt} onClose={() => setPrompt(null)} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.background },
  content: { flexGrow: 1, paddingHorizontal: 16, paddingTop: 24, paddingBottom: 16, gap: 12 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 4, marginBottom: 8 },
  title: { fontFamily: Fonts.display, fontSize: 32, color: Colors.ink },
  summary: { backgroundColor: Colors.blue, borderRadius: 32, padding: 22, gap: 14 },
  summaryLabel: { fontFamily: Fonts.bodyBold, fontSize: 15, color: Colors.ink },
  summaryValue: { fontFamily: Fonts.display, fontSize: 40, lineHeight: 44, color: Colors.ink },
  summarySub: { fontFamily: Fonts.bodySemi, fontSize: 14, color: Colors.ink },
  list: { backgroundColor: Colors.white, borderRadius: 24, paddingVertical: 6, paddingHorizontal: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  rowTitle: { fontFamily: Fonts.bodyBold, fontSize: 15, color: Colors.ink },
  rowSub: { fontFamily: Fonts.body, fontSize: 13, color: Colors.muted },
  amount: { fontFamily: Fonts.display, fontSize: 20, color: Colors.ink },
  addPrice: { height: 40, paddingHorizontal: 12, borderRadius: 20, backgroundColor: Colors.lime, justifyContent: 'center' },
  addPriceText: { fontFamily: Fonts.bodyBold, fontSize: 13, color: Colors.ink },
  empty: { fontFamily: Fonts.body, fontSize: 14, color: Colors.muted, paddingVertical: 18, textAlign: 'center' },
  note: { marginHorizontal: 4, fontFamily: Fonts.body, fontSize: 14, lineHeight: 21, color: Colors.muted },
});
