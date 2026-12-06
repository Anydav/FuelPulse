import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ChartPoint, LevelChart } from '@/components/charts';
import { BackButton, Button } from '@/components/ui';
import { Colors, Fonts } from '@/constants/theme';
import { clock, whenLong } from '@/lib/format';
import { supabase } from '@/lib/supabase';
import { useAppState } from '@/state/app-state';

type AlertRow = { id: string; title: string; body: string | null; litres_lost: number | null; created_at: string; seen: boolean };

export default function AlertDetailScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { generator } = useAppState();
  const [alert, setAlert] = useState<AlertRow | null>(null);
  const [points, setPoints] = useState<ChartPoint[]>([]);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!id) return;
    (async () => {
      const { data, error } = await supabase
        .from('alerts')
        .select('id,title,body,litres_lost,created_at,seen')
        .eq('id', id)
        .single();
      if (error || !data) return setFailed(true);
      setAlert(data as AlertRow);
      // The fuel level from 3 hours before the alert to 1 hour after it.
      const at = new Date(data.created_at).getTime();
      const { data: rows } = await supabase
        .from('readings')
        .select('litres,created_at')
        .eq('generator_id', generator?.id ?? '')
        .not('litres', 'is', null)
        .gte('created_at', new Date(at - 3 * 3600000).toISOString())
        .lte('created_at', new Date(at + 3600000).toISOString())
        .order('created_at', { ascending: true })
        .limit(500);
      setPoints((rows ?? []).map((r) => ({ t: new Date(r.created_at).getTime(), v: Number(r.litres) })));
    })();
  }, [id, generator?.id]);

  const done = async () => {
    if (alert) await supabase.from('alerts').update({ seen: true }).eq('id', alert.id);
    router.back();
  };

  const at = alert ? new Date(alert.created_at).getTime() : 0;
  const lost = alert?.litres_lost ?? null;
  const after = points.length
    ? points.reduce((best, p) => (Math.abs(p.t - at) < Math.abs(best.t - at) ? p : best), points[0]).v
    : null;
  const before = after !== null && lost !== null ? after + lost : null;
  const values = points.map((p) => p.v).concat(before !== null ? [before] : []);
  const yMin = values.length ? Math.floor(Math.min(...values) - 1) : 0;
  const yMax = values.length ? Math.ceil(Math.max(...values) + 1) : 1;
  const xLabels = points.length
    ? [0, 1 / 3, 2 / 3, 1].map((f) => {
        const t = points[0].t + f * (points[points.length - 1].t - points[0].t);
        return { t, label: clock(new Date(t)) };
      })
    : [];

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={{ paddingBottom: 24 }}>
        <SafeAreaView edges={['top']} style={styles.top}>
          <BackButton dark label="Back to alerts" />
          <Text style={styles.meta}>
            {generator?.name ?? ''}
            {alert ? ` · ${whenLong(alert.created_at)}` : ''}
          </Text>
          <Text style={styles.title}>{alert?.title ?? (failed ? "Couldn't load this alert" : '')}</Text>
          <Text style={styles.body}>{alert?.body ?? ''}</Text>
        </SafeAreaView>

        {alert && (
          <View style={styles.content}>
            <View style={styles.chartCard}>
              <Text style={styles.chartTitle}>Fuel level around the alert (litres)</Text>
              {points.length > 0 ? (
                <LevelChart
                  points={points}
                  yMin={yMin}
                  yMax={yMax}
                  xLabels={xLabels}
                  marks={[{ t: at, color: Colors.red, label: lost !== null ? `−${lost} L` : undefined }]}
                  description={`Fuel level from three hours before this alert to one hour after${lost !== null ? `, dropping ${lost} litres` : ''}`}
                />
              ) : (
                <Text style={styles.chartEmpty}>No readings to show for this time.</Text>
              )}
            </View>

            <View style={styles.facts}>
              {[
                ['Before', before !== null ? `${before.toFixed(1)} L` : '—'],
                ['After', after !== null ? `${after.toFixed(1)} L` : '—'],
                ['Gen', 'Off'],
              ].map(([label, value]) => (
                <View key={label} style={styles.fact}>
                  <Text style={styles.factLabel}>{label}</Text>
                  <Text style={styles.factValue}>{value}</Text>
                </View>
              ))}
            </View>
          </View>
        )}
      </ScrollView>

      <SafeAreaView edges={['bottom']} style={styles.actions}>
        <Button title="Mark as seen" onPress={done} />
        <Button title="I know about this" variant="white" height={54} onPress={done} />
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.background },
  top: {
    backgroundColor: Colors.red,
    paddingHorizontal: 20,
    paddingTop: 24,
    paddingBottom: 26,
    borderBottomLeftRadius: 36,
    borderBottomRightRadius: 36,
    gap: 10,
  },
  meta: { marginTop: 8, fontFamily: Fonts.bodyBold, fontSize: 14, color: Colors.ink },
  title: { fontFamily: Fonts.display, fontSize: 44, lineHeight: 44, letterSpacing: -0.8, color: Colors.ink },
  body: { fontFamily: Fonts.body, fontSize: 16, lineHeight: 23, color: Colors.ink },
  content: { paddingHorizontal: 16, paddingTop: 14, gap: 12 },
  chartCard: { backgroundColor: Colors.ink, borderRadius: 26, padding: 16, gap: 8 },
  chartTitle: { fontFamily: Fonts.bodyBold, fontSize: 14, color: Colors.white },
  chartEmpty: { fontFamily: Fonts.body, fontSize: 14, color: '#CFCFC6', paddingVertical: 24, textAlign: 'center' },
  facts: { flexDirection: 'row', gap: 8 },
  fact: { flex: 1, backgroundColor: Colors.white, borderRadius: 18, padding: 12, gap: 2 },
  factLabel: { fontFamily: Fonts.body, fontSize: 12, color: Colors.muted },
  factValue: { fontFamily: Fonts.display, fontSize: 22, color: Colors.ink },
  actions: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 12, gap: 10 },
});
