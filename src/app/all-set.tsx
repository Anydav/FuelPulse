import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Animated, StyleSheet, Text, useAnimatedValue, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Icon } from '@/components/icon';
import { FadeInUp } from '@/components/motion';
import { Button } from '@/components/ui';
import { Colors, Fonts } from '@/constants/theme';
import { supabase } from '@/lib/supabase';
import { useAppState } from '@/state/app-state';
import { useUnitLink } from '@/state/unit-link';

export default function AllSetScreen() {
  const { generator } = useAppState();
  const link = useUnitLink();
  const genName = generator?.name ?? 'Your generator';
  const [reading, setReading] = useState<{ litres: number | null; percent: number | null } | null>(null);

  // The unit's most recent reading, if it has sent one.
  useEffect(() => {
    if (!generator) return;
    let alive = true;
    const load = () =>
      supabase
        .from('readings')
        .select('litres,percent')
        .eq('generator_id', generator.id)
        .order('created_at', { ascending: false })
        .limit(1)
        .then(({ data }) => alive && setReading(data?.[0] ?? null));
    load();
    const timer = setInterval(load, 5000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [generator]);
  const hasLevel = reading?.percent != null;

  // The check badge pops in with a bounce and a little spin.
  const pop = useAnimatedValue(0);
  useEffect(() => {
    Animated.spring(pop, { toValue: 1, friction: 4, tension: 80, delay: 150, useNativeDriver: true }).start();
  }, [pop]);

  return (
    <SafeAreaView style={styles.screen}>
      <Animated.View
        style={[
          styles.badge,
          {
            transform: [
              { scale: pop },
              { rotate: pop.interpolate({ inputRange: [0, 1], outputRange: ['-90deg', '0deg'] }) },
            ],
          },
        ]}>
        <Icon name="check" size={60} strokeWidth={2.8} color={Colors.lime} />
      </Animated.View>

      <FadeInUp delay={350}>
      <Text style={styles.title}>You're all set!</Text>
      <Text style={styles.body}>
        {genName} is connected. FuelPulse will keep watch and let you know before fuel runs low.
      </Text>

      <View style={styles.reading}>
        <View style={{ gap: 4 }}>
          <Text style={styles.readingLabel}>First reading</Text>
          <Text style={styles.readingValue}>{hasLevel ? `${Math.round(reading!.percent!)}%` : '—'}</Text>
        </View>
        <View style={{ alignItems: 'flex-end', gap: 4, flexShrink: 1 }}>
          <Text style={styles.readingLitres}>{hasLevel ? `${Number(reading!.litres).toFixed(1)} L` : ''}</Text>
          <Text style={styles.readingLabel}>
            {hasLevel ? 'Live from your unit' : reading ? 'Skipped calibration, so no level yet' : link.connected ? 'Connected to your unit' : 'Waiting for the unit…'}
          </Text>
        </View>
      </View>
      </FadeInUp>

      {/* Clears the setup screens from history so Back doesn't return to them */}
      <Button
        title="Go to my dashboard"
        style={{ marginTop: 'auto' }}
        onPress={() => {
          if (router.canDismiss()) router.dismissAll();
          router.replace('/home');
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.lime, paddingHorizontal: 24, paddingTop: 24, paddingBottom: 16 },
  badge: { marginTop: 72, width: 112, height: 112, borderRadius: 36, backgroundColor: Colors.ink, alignItems: 'center', justifyContent: 'center' },
  title: { marginTop: 32, fontFamily: Fonts.display, fontSize: 56, lineHeight: 56, letterSpacing: -1.6, color: Colors.ink },
  body: { marginTop: 14, fontFamily: Fonts.body, fontSize: 17, lineHeight: 25, color: Colors.ink },
  reading: {
    marginTop: 28,
    backgroundColor: Colors.ink,
    borderRadius: 28,
    padding: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  readingLabel: { fontFamily: Fonts.body, fontSize: 14, color: '#CFCFC6' },
  readingValue: { fontFamily: Fonts.display, fontSize: 44, lineHeight: 46, color: Colors.lime },
  readingLitres: { fontFamily: Fonts.displayBold, fontSize: 24, color: Colors.white },
});
