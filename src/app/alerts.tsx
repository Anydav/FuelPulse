import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Icon, IconName } from '@/components/icon';
import { Colors, Fonts, TabBarSpace } from '@/constants/theme';
import { whenShort } from '@/lib/format';
import { useLiveReload } from '@/lib/live';
import { supabase } from '@/lib/supabase';
import { useAppState } from '@/state/app-state';

type Filter = 'all' | 'unseen' | 'loss';
type Kind = 'theft' | 'low' | 'offline' | 'refuel';
type AlertRow = { id: string; kind: Kind; title: string; body: string | null; seen: boolean; created_at: string };

const KIND_STYLE: Record<Kind, { icon: IconName; bg: string }> = {
  theft: { icon: 'warning', bg: Colors.red },
  low: { icon: 'drop', bg: Colors.orange },
  refuel: { icon: 'plus', bg: Colors.blue },
  offline: { icon: 'wifiOff', bg: '#E3E3DC' },
};

export default function AlertsScreen() {
  const { generator } = useAppState();
  const genId = generator?.id ?? null;
  const [alerts, setAlerts] = useState<AlertRow[] | null>(null);
  const [filter, setFilter] = useState<Filter>('all');

  const load = useCallback(async () => {
    if (!genId) return setAlerts([]);
    const { data } = await supabase
      .from('alerts')
      .select('id,kind,title,body,seen,created_at')
      .eq('generator_id', genId)
      .order('created_at', { ascending: false })
      .limit(100);
    if (data) setAlerts(data as AlertRow[]);
  }, [genId]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );
  useLiveReload(genId, ['alerts'], load);

  const list = alerts ?? [];
  const unseenCount = list.filter((a) => !a.seen).length;

  const markSeen = async (id: string) => {
    setAlerts((l) => (l ?? []).map((a) => (a.id === id ? { ...a, seen: true } : a)));
    await supabase.from('alerts').update({ seen: true }).eq('id', id);
  };
  const markAllSeen = async () => {
    if (!genId) return;
    setAlerts((l) => (l ?? []).map((a) => ({ ...a, seen: true })));
    await supabase.from('alerts').update({ seen: true }).eq('generator_id', genId).eq('seen', false);
  };

  const shown = list.filter((a) => (filter === 'unseen' ? !a.seen : filter === 'loss' ? a.kind === 'theft' : true));

  const filters: { value: Filter; label: string }[] = [
    { value: 'all', label: 'All' },
    { value: 'unseen', label: `Unseen ${unseenCount}` },
    { value: 'loss', label: 'Fuel loss' },
  ];

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text style={styles.title}>Alerts</Text>
          <Pressable style={styles.markAll} onPress={markAllSeen} accessibilityRole="button">
            <Text style={styles.markAllText}>Mark all seen</Text>
          </Pressable>
        </View>

        <View style={styles.filters}>
          {filters.map((f) => {
            const active = filter === f.value;
            return (
              <Pressable
                key={f.value}
                onPress={() => setFilter(f.value)}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                style={[styles.chip, { backgroundColor: active ? Colors.ink : Colors.white }]}>
                <Text style={[styles.chipText, active && { color: Colors.lime, fontFamily: Fonts.bodyBold }]}>{f.label}</Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.list}>
          {alerts !== null && shown.length === 0 && (
            <Text style={styles.empty}>
              {list.length === 0 ? "No alerts yet. We'll tell you the moment something looks wrong." : "Nothing here. You're all caught up."}
            </Text>
          )}
          {shown.map((alert) =>
            // The fuel loss alert gets the big red card, like the design.
            alert.kind === 'theft' ? (
              <Pressable
                key={alert.id}
                style={styles.lossCard}
                onPress={() => router.push({ pathname: '/alert-detail', params: { id: alert.id } })}
                accessibilityRole="button">
                <View style={styles.rowBetween}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Icon name="warning" size={18} strokeWidth={2.6} />
                    <Text style={styles.lossMeta}>
                      {alert.seen ? whenShort(alert.created_at) : `NEW · ${whenShort(alert.created_at)}`}
                    </Text>
                  </View>
                  <Text style={[styles.lossMeta, { textDecorationLine: 'underline' }]}>View</Text>
                </View>
                <Text style={styles.lossTitle}>{alert.title}</Text>
                <Text style={styles.lossBody}>{alert.body}</Text>
              </Pressable>
            ) : (
              <Pressable
                key={alert.id}
                style={[styles.card, alert.seen && { opacity: 0.7 }]}
                onPress={() => !alert.seen && markSeen(alert.id)}
                accessibilityRole="button"
                accessibilityLabel={`${alert.title}. ${alert.seen ? 'Seen' : 'Unseen, tap to mark as seen'}`}>
                <View style={[styles.iconTile, { backgroundColor: KIND_STYLE[alert.kind].bg }]}>
                  <Icon name={KIND_STYLE[alert.kind].icon} size={22} strokeWidth={2.2} />
                </View>
                <View style={{ flex: 1 }}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.cardTitle}>{alert.title}</Text>
                    <Text style={styles.cardWhen}>{whenShort(alert.created_at)}</Text>
                  </View>
                  <Text style={styles.cardBody}>{alert.body}</Text>
                </View>
                {!alert.seen && <View style={styles.unseenDot} accessibilityLabel="Unseen" />}
              </Pressable>
            ),
          )}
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
    paddingBottom: 12,
  },
  title: { fontFamily: Fonts.display, fontSize: 40, letterSpacing: -0.8, color: Colors.ink },
  markAll: { height: 44, paddingHorizontal: 14, borderRadius: 22, backgroundColor: Colors.white, justifyContent: 'center' },
  markAllText: { fontFamily: Fonts.bodyBold, fontSize: 14, color: Colors.ink },
  filters: { flexDirection: 'row', gap: 8, paddingHorizontal: 20, paddingBottom: 14 },
  chip: { height: 40, paddingHorizontal: 16, borderRadius: 20, justifyContent: 'center' },
  chipText: { fontFamily: Fonts.bodySemi, fontSize: 14, color: Colors.ink },
  list: { paddingHorizontal: 16, gap: 10 },
  empty: { fontFamily: Fonts.body, fontSize: 15, color: Colors.muted, textAlign: 'center', marginTop: 24 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  lossCard: { backgroundColor: Colors.red, borderRadius: 26, padding: 18, gap: 8 },
  lossMeta: { fontFamily: Fonts.bodyBold, fontSize: 13, color: Colors.ink },
  lossTitle: { fontFamily: Fonts.display, fontSize: 26, lineHeight: 28, color: Colors.ink },
  lossBody: { fontFamily: Fonts.body, fontSize: 15, lineHeight: 21, color: Colors.ink },
  card: { backgroundColor: Colors.white, borderRadius: 22, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 },
  iconTile: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  cardTitle: { fontFamily: Fonts.bodyBold, fontSize: 15, color: Colors.ink },
  cardWhen: { fontFamily: Fonts.body, fontSize: 12, color: Colors.muted },
  cardBody: { fontFamily: Fonts.body, fontSize: 14, color: '#3D3D38' },
  unseenDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: Colors.ink },
});
