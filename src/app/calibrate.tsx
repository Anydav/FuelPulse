import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, ScrollView, StyleSheet, Text, useAnimatedValue, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BackButton, Button } from '@/components/ui';
import { Colors, Fonts } from '@/constants/theme';
import { isLocalId, updatePairing } from '@/lib/pairing';
import { supabase } from '@/lib/supabase';
import { useAppState } from '@/state/app-state';
import { useUnitLink } from '@/state/unit-link';

const FRESH_MS = 3 * 60 * 1000; // a reading older than this means the unit isn't sending

// Two-point calibration: record the sensor number when the tank is empty, then when it is
// full. The app works out the straight line between the two, so the unit's number turns into litres.
export default function CalibrateScreen() {
  const { generator } = useAppState();
  const tankLitres = generator?.tankLitres ?? 0;
  // Readings straight from the unit's Wi-Fi are used when the phone is connected to it.
  const link = useUnitLink();
  const liveRef = useRef(link.connected ? link.reading : null);
  liveRef.current = link.connected ? link.reading : null;

  const [empty, setEmpty] = useState<number | null>(null); // sensor number when empty
  const [full, setFull] = useState<number | null>(null); // sensor number when full
  const [online, setOnline] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  // No generator means this screen was opened without going through setup.
  useEffect(() => {
    if (!generator) router.replace('/scan');
  }, [generator]);

  const readUnit = useCallback(async () => {
    if (!generator) return null;
    const live = liveRef.current;
    if (live && live.code === generator.code) return { raw: live.raw, fresh: true };
    if (isLocalId(generator.id)) return null; // not linked online yet, so only the unit's Wi-Fi can give readings
    const { data, error } = await supabase
      .from('generators')
      .select('last_raw,last_seen')
      .eq('id', generator.id)
      .single();
    if (error || !data) return null;
    const fresh = !!data.last_seen && Date.now() - new Date(data.last_seen).getTime() < FRESH_MS;
    return { raw: data.last_raw as number | null, fresh };
  }, [generator]);

  // Show whether the unit is sending readings.
  useEffect(() => {
    let alive = true;
    const check = async () => {
      const r = await readUnit();
      if (alive) setOnline(r ? r.fresh && r.raw !== null : false);
    };
    check();
    const timer = setInterval(check, 4000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [readUnit]);

  const fillPercent = full !== null ? 100 : 0;
  const fill = useAnimatedValue(0);
  useEffect(() => {
    Animated.spring(fill, { toValue: fillPercent, friction: 7, tension: 40, useNativeDriver: false }).start();
  }, [fillPercent, fill]);

  // Record the current reading as empty first, then as full.
  const record = async () => {
    if (busy) return;
    setMessage(null);
    setBusy(true);
    try {
      const unit = await readUnit();
      if (!unit || !unit.fresh || unit.raw === null) {
        return setMessage("The unit isn't sending readings. Check it has power and Wi-Fi, then try again.");
      }
      if (empty === null) {
        setEmpty(unit.raw);
        return;
      }
      if (unit.raw === empty) {
        return setMessage("The reading is the same as when the tank was empty. Wait for the fuel to rise, then tap Record again.");
      }
      setFull(unit.raw);
    } finally {
      setBusy(false);
    }
  };

  const redo = () => {
    setEmpty(null);
    setFull(null);
    setMessage(null);
  };

  const finish = async () => {
    if (busy || !generator) return;
    setMessage(null);
    if (empty === null || full === null) {
      return setMessage('Record the empty level and the full level first.');
    }
    const slope = tankLitres / (full - empty);
    if (!Number.isFinite(slope) || slope === 0) {
      return setMessage('The two readings are too close together. Tap Start again and fill the tank fully.');
    }
    // Litres = slope * raw + offset. At the full reading the tank holds tankLitres.
    const offset = tankLitres - slope * full;

    setBusy(true);
    try {
      if (isLocalId(generator.id)) {
        // Keep the calibration on the phone. It is saved to your account with the pairing.
        await updatePairing(generator.code, { calSlope: slope, calOffset: offset });
        link.refresh();
        router.push('/all-set');
        return;
      }
      const { error } = await supabase.from('generators').update({ cal_slope: slope, cal_offset: offset }).eq('id', generator.id);
      if (error) {
        return setMessage(
          /network|fetch|abort/i.test(error.message)
            ? 'No internet right now. Turn mobile data on, then tap Finish again. Your readings are kept.'
            : error.message,
        );
      }
      router.push('/all-set');
    } finally {
      setBusy(false);
    }
  };

  const step = empty === null ? 'Tank empty? Tap Record' : full === null ? 'Fill the tank, then tap Record' : 'Tank recorded at both levels';

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <BackButton />
          <Text style={styles.step}>Step 3 of 3</Text>
        </View>

        <Text style={styles.title}>{step}</Text>
        <Text style={styles.sub}>
          First record the empty tank. Then fill it to the top and record again. The app uses those two readings to work out the litres.
        </Text>

        <View style={styles.status}>
          <View style={[styles.dot, { backgroundColor: online ? Colors.green : Colors.orange }]} />
          <Text style={styles.statusText}>
            {online === null ? 'Checking the unit…' : online ? 'Unit is sending readings' : 'Waiting for the unit to send a reading…'}
          </Text>
        </View>

        <View style={styles.card}>
          <View style={styles.tank} accessible accessibilityLabel={`Tank about ${fillPercent} percent full`}>
            <Animated.View
              style={[styles.fill, { height: fill.interpolate({ inputRange: [0, 100], outputRange: ['0%', '100%'] }) }]}
            />
          </View>
          <View style={{ flex: 1, gap: 6 }}>
            <Text style={styles.cardLabel}>Tank size</Text>
            <Text style={styles.added}>{tankLitres} L</Text>
            <Text style={styles.points}>Empty: {empty === null ? 'not recorded' : empty}</Text>
            <Text style={styles.points}>Full: {full === null ? 'not recorded' : full}</Text>
          </View>
        </View>

        {message && (
          <Text style={styles.error} accessibilityRole="alert">
            {message}
          </Text>
        )}

        <View style={styles.actions}>
          <Button
            title={busy ? 'Please wait…' : empty === null ? 'Record empty tank' : full === null ? 'Record full tank' : 'Recorded'}
            variant="lime"
            height={60}
            onPress={record}
          />
          {empty !== null && full === null && <Button title="Start again" variant="link" height={44} onPress={redo} />}
          <Button title="Save calibration" height={56} onPress={finish} />
          <Button title="Skip for now" variant="link" height={44} onPress={() => router.push('/all-set')} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.background },
  content: { flexGrow: 1, paddingHorizontal: 24, paddingTop: 24, paddingBottom: 16 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  step: { fontFamily: Fonts.bodyBold, fontSize: 14, color: Colors.ink },
  title: { marginTop: 20, fontFamily: Fonts.display, fontSize: 36, lineHeight: 38, letterSpacing: -0.7, color: Colors.ink },
  sub: { marginTop: 10, fontFamily: Fonts.body, fontSize: 15, lineHeight: 22, color: Colors.muted },
  status: { marginTop: 16, flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  statusText: { fontFamily: Fonts.bodySemi, fontSize: 14, color: Colors.ink },
  card: {
    marginTop: 16,
    backgroundColor: Colors.blue,
    borderRadius: 28,
    padding: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 18,
  },
  tank: { width: 100, height: 210, borderRadius: 22, backgroundColor: Colors.ink, padding: 6, justifyContent: 'flex-end', overflow: 'hidden' },
  fill: { borderRadius: 16, backgroundColor: Colors.lime },
  cardLabel: { fontFamily: Fonts.bodySemi, fontSize: 14, color: Colors.ink },
  added: { fontFamily: Fonts.display, fontSize: 52, lineHeight: 54, color: Colors.ink },
  points: { fontFamily: Fonts.body, fontSize: 13, color: Colors.ink },
  error: { marginTop: 14, fontFamily: Fonts.bodySemi, fontSize: 14, color: Colors.red },
  actions: { marginTop: 'auto', paddingTop: 24, gap: 10 },
});
