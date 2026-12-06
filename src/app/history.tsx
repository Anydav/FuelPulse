import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ChartMark, ChartPoint, LevelChart } from '@/components/charts';
import { Icon } from '@/components/icon';
import { Divider, Segmented } from '@/components/ui';
import { Colors, Fonts, TabBarSpace } from '@/constants/theme';
import { clock, dayName, duration, shortDate, whenLong } from '@/lib/format';
import { useLiveReload } from '@/lib/live';
import { supabase } from '@/lib/supabase';
import { useAppState } from '@/state/app-state';

type Range = 'day' | 'week' | 'month';
type Session = { started: string; stopped: string; start_litres: number | null; end_litres: number | null; minutes: number };
type Refuel = { id: string; litres: number; created_at: string };

const HOUR = 3600000;
const DAY = 24 * HOUR;

function windowFor(range: Range) {
  const midnight = new Date();
  midnight.setHours(0, 0, 0, 0);
  const days = range === 'day' ? 0 : range === 'week' ? 6 : 29;
  const since = new Date(midnight.getTime() - days * DAY);
  const bucket = range === 'day' ? 10 : range === 'week' ? 60 : 360;
  const start = since.getTime();
  const xLabels =
    range === 'day'
      ? [0, 8, 16, 24].map((h) => ({ t: start + h * HOUR, label: clock(new Date(start + h * HOUR)) }))
      : range === 'week'
        ? Array.from({ length: 7 }, (_, i) => ({ t: start + i * DAY, label: dayName(new Date(start + i * DAY)) }))
        : [0, 0.25, 0.5, 0.75, 1].map((f) => {
            const t = start + f * 29 * DAY;
            return { t, label: shortDate(new Date(t)) };
          });
  return { since, bucket, xLabels };
}

export default function HistoryScreen() {
  const { generator } = useAppState();
  const genId = generator?.id ?? null;
  const tank = generator?.tankLitres ?? 0;
  const [range, setRange] = useState<Range>('week');
  const [points, setPoints] = useState<ChartPoint[]>([]);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [refuels, setRefuels] = useState<Refuel[]>([]);
  const [loaded, setLoaded] = useState(false);

  const win = useMemo(() => windowFor(range), [range]);

  const load = useCallback(async () => {
    if (!genId) return setLoaded(true);
    const since = win.since.toISOString();
    const [series, runs, fills] = await Promise.all([
      supabase.rpc('history_series', { p_gen: genId, p_since: since, p_bucket_min: win.bucket }),
      supabase.rpc('run_sessions', { p_gen: genId, p_since: since }),
      supabase.from('refuels').select('id,litres,created_at').eq('generator_id', genId).gte('created_at', since).order('created_at', { ascending: false }),
    ]);
    if (series.data) setPoints((series.data as { t: string; litres: number }[]).map((r) => ({ t: new Date(r.t).getTime(), v: Number(r.litres) })));
    if (runs.data) setSessions(runs.data as Session[]);
    if (fills.data) setRefuels(fills.data as Refuel[]);
    setLoaded(true);
  }, [genId, win]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );
  useLiveReload(genId, ['readings', 'refuels'], load);

  const used = sessions.reduce((sum, s) => sum + Math.max(0, Number(s.start_litres ?? 0) - Number(s.end_litres ?? 0)), 0);
  const hours = sessions.reduce((sum, s) => sum + Number(s.minutes), 0) / 60;
  const average = hours > 0 ? used / hours : null;

  const items = [
    ...sessions.map((s) => ({
      id: `s-${s.started}`,
      kind: 'session' as const,
      at: new Date(s.started).getTime(),
      title: `${whenLong(s.started).split(',')[0]}, ${clock(new Date(s.started))} – ${clock(new Date(s.stopped))}`,
      sub: `Ran ${duration(Number(s.minutes))}`,
      amount: `${Math.max(0, Number(s.start_litres ?? 0) - Number(s.end_litres ?? 0)).toFixed(1)} L`,
      session: s,
    })),
    ...refuels.map((r) => ({
      id: `r-${r.id}`,
      kind: 'refuel' as const,
      at: new Date(r.created_at).getTime(),
      title: `Refuel, ${whenLong(r.created_at)}`,
      sub: 'See all refuels',
      amount: `+${Number(r.litres).toFixed(1)} L`,
      session: null,
    })),
  ]
    .sort((a, b) => b.at - a.at)
    .slice(0, 30);

  const marks: ChartMark[] = refuels.map((r) => ({ t: new Date(r.created_at).getTime(), color: Colors.blue }));
  const rangeWord = range === 'day' ? 'today' : `this ${range}`;

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text style={styles.title}>History</Text>
          <Segmented
            style={{ width: 200 }}
            value={range}
            onChange={setRange}
            options={[
              { value: 'day', label: 'Day' },
              { value: 'week', label: 'Week' },
              { value: 'month', label: 'Month' },
            ]}
          />
        </View>

        <View style={styles.body}>
          <View style={styles.chartCard}>
            <View style={styles.rowBetween}>
              <Text style={styles.chartTitle}>Fuel level {rangeWord}</Text>
              <View style={styles.legend}>
                <View style={styles.legendDot} />
                <Text style={styles.legendText}>Refuel</Text>
              </View>
            </View>
            {points.length > 0 ? (
              <LevelChart
                points={points}
                yMin={0}
                yMax={tank || Math.max(...points.map((p) => p.v), 1)}
                marks={marks}
                xLabels={win.xLabels}
                description={`Fuel level ${rangeWord}, with ${refuels.length} refuels marked`}
              />
            ) : (
              <Text style={styles.empty}>{loaded ? 'No readings in this period yet.' : 'Loading…'}</Text>
            )}
          </View>

          <View style={styles.stats}>
            <View style={[styles.stat, { backgroundColor: Colors.orange }]}>
              <Text style={styles.statLabel}>Fuel used</Text>
              <Text style={styles.statValue}>{used.toFixed(1)} L</Text>
            </View>
            <View style={[styles.stat, { backgroundColor: Colors.blue }]}>
              <Text style={styles.statLabel}>Hours run</Text>
              <Text style={styles.statValue}>{hours < 10 ? hours.toFixed(1) : Math.round(hours)} h</Text>
            </View>
            <View style={[styles.stat, { backgroundColor: Colors.purple }]}>
              <Text style={styles.statLabel}>Average</Text>
              <Text style={styles.statValue}>{average !== null ? `${average.toFixed(1)} L/h` : '—'}</Text>
            </View>
          </View>

          <View style={styles.list}>
            {items.length === 0 && <Text style={[styles.empty, { color: Colors.muted }]}>No runs or refuels yet.</Text>}
            {items.map((item, i) => (
              <View key={item.id}>
                {i > 0 && <Divider />}
                <Pressable
                  style={styles.row}
                  accessibilityRole="button"
                  onPress={() =>
                    item.session
                      ? router.push({
                          pathname: '/session',
                          params: {
                            started: item.session.started,
                            stopped: item.session.stopped,
                            sl: String(item.session.start_litres ?? ''),
                            el: String(item.session.end_litres ?? ''),
                          },
                        })
                      : router.push('/refuels')
                  }>
                  <View style={[styles.rowIcon, { backgroundColor: item.kind === 'refuel' ? Colors.blue : Colors.lime }]}>
                    <Icon name={item.kind === 'refuel' ? 'plus' : 'clock'} size={20} strokeWidth={item.kind === 'refuel' ? 2.4 : 2.2} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.rowTitle}>{item.title}</Text>
                    <Text style={styles.rowSub}>{item.sub}</Text>
                  </View>
                  <Text style={styles.rowAmount}>{item.amount}</Text>
                </Pressable>
              </View>
            ))}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.background },
  scroll: { paddingBottom: TabBarSpace },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 24,
    paddingBottom: 14,
  },
  title: { fontFamily: Fonts.display, fontSize: 40, letterSpacing: -0.8, color: Colors.ink },
  body: { paddingHorizontal: 16, gap: 12 },
  chartCard: { backgroundColor: Colors.ink, borderRadius: 28, padding: 18, gap: 10 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  chartTitle: { fontFamily: Fonts.bodyBold, fontSize: 15, color: Colors.white },
  legend: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: Colors.blue },
  legendText: { fontFamily: Fonts.body, fontSize: 12, color: '#CFCFC6' },
  empty: { fontFamily: Fonts.body, fontSize: 14, color: '#CFCFC6', paddingVertical: 28, textAlign: 'center' },
  stats: { flexDirection: 'row', gap: 8 },
  stat: { flex: 1, borderRadius: 20, padding: 12, gap: 4 },
  statLabel: { fontFamily: Fonts.bodySemi, fontSize: 13, color: Colors.ink },
  statValue: { fontFamily: Fonts.display, fontSize: 22, color: Colors.ink },
  list: { backgroundColor: Colors.white, borderRadius: 24, paddingVertical: 6, paddingHorizontal: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  rowIcon: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  rowTitle: { fontFamily: Fonts.bodyBold, fontSize: 15, color: Colors.ink },
  rowSub: { fontFamily: Fonts.body, fontSize: 13, color: Colors.muted },
  rowAmount: { fontFamily: Fonts.display, fontSize: 18, color: Colors.ink },
});
