import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Animated, StyleSheet, Text, useAnimatedValue, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Icon, IconName } from '@/components/icon';
import { FadeInUp, useReduceMotion } from '@/components/motion';
import { Button } from '@/components/ui';
import { Colors, Fonts } from '@/constants/theme';

// Sample alerts that drop in one after another to show what FuelPulse sends.
const FEED: { title: string; body: string; icon: IconName; iconBg: string; dark: boolean }[] = [
  { title: 'Possible fuel loss', body: '1.8 L dropped while the gen was off', icon: 'warning', iconBg: Colors.red, dark: true },
  { title: 'Fuel at 20%', body: 'About 2 hours left. Time to buy fuel.', icon: 'drop', iconBg: Colors.lime, dark: false },
  { title: 'Refuel logged', body: '+10.5 L added to Farm gen', icon: 'plus', iconBg: Colors.blue, dark: false },
  { title: 'Unusual fuel use', body: '35% more than usual this hour', icon: 'trendUp', iconBg: Colors.purple, dark: true },
  { title: 'Tracker back online', body: 'Readings are coming in again', icon: 'check', iconBg: Colors.lime, dark: false },
];

const SLOT = 78; // vertical gap between cards
const VISIBLE = 3; // the third card fades out as it moves down

function FeedCard({ index, slot }: { index: number; slot: number }) {
  const item = FEED[index];
  const y = useAnimatedValue(-SLOT);
  const opacity = useAnimatedValue(0);

  // Each time a new card arrives, every card moves down one slot with a bounce.
  // The card reaching the last slot fades away.
  useEffect(() => {
    Animated.parallel([
      Animated.spring(y, { toValue: slot * SLOT, friction: 6, tension: 70, useNativeDriver: true }),
      Animated.timing(opacity, {
        toValue: slot >= VISIBLE - 1 ? 0 : 1,
        duration: slot >= VISIBLE - 1 ? 700 : 300,
        useNativeDriver: true,
      }),
    ]).start();
  }, [slot, y, opacity]);

  const tilt = index % 2 === 0 ? '-2deg' : '1.5deg';

  return (
    <Animated.View
      style={[
        styles.preview,
        item.dark ? styles.previewDark : styles.previewLight,
        index % 2 === 1 && { marginLeft: 18 },
        { opacity, transform: [{ translateY: y }, { rotate: tilt }] },
      ]}>
      <View style={[styles.previewIcon, { backgroundColor: item.iconBg }]}>
        <Icon name={item.icon} size={20} strokeWidth={2.4} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[styles.previewTitle, item.dark && { color: Colors.white }]}>{item.title}</Text>
        <Text style={[styles.previewBody, { color: item.dark ? '#CFCFC6' : Colors.muted }]}>{item.body}</Text>
      </View>
    </Animated.View>
  );
}

function NotificationFeed() {
  const reduce = useReduceMotion();
  // Newest first. `key` keeps each card's animation alive as it moves down.
  const [cards, setCards] = useState([
    { key: 1, index: 1 },
    { key: 0, index: 0 },
  ]);

  useEffect(() => {
    if (reduce) return;
    let next = 2;
    const timer = setInterval(() => {
      const key = next;
      next += 1;
      setCards((list) => [{ key, index: key % FEED.length }, ...list].slice(0, VISIBLE));
    }, 2200);
    return () => clearInterval(timer);
  }, [reduce]);

  return (
    <View style={styles.feed} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {cards.map((card, slot) => (
        <FeedCard key={card.key} index={card.index} slot={slot} />
      ))}
    </View>
  );
}

// Real notification permission needs expo-notifications; for now both buttons move on.
export default function NotifyScreen() {
  return (
    <SafeAreaView style={styles.screen}>
      <NotificationFeed />

      <FadeInUp delay={200}>
        <Text style={styles.title}>Let us warn you in time</Text>
        <Text style={styles.body}>
          Turn on notifications so FuelPulse can alert you before fuel runs out, or the moment it goes missing. Even at
          2 AM.
        </Text>
      </FadeInUp>

      <FadeInUp delay={400} style={styles.actions}>
        <Button title="Turn on notifications" onPress={() => router.push('/scan')} />
        <Button title="Maybe later" variant="link" height={52} onPress={() => router.push('/scan')} />
      </FadeInUp>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.orange, paddingHorizontal: 24, paddingTop: 24, paddingBottom: 16 },
  feed: { marginTop: 24, height: SLOT * 2 + 72 },
  preview: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    borderRadius: 22,
    paddingVertical: 14,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  previewDark: { backgroundColor: Colors.ink },
  previewLight: { backgroundColor: Colors.white },
  previewIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  previewTitle: { fontFamily: Fonts.bodyBold, fontSize: 15, color: Colors.ink },
  previewBody: { fontFamily: Fonts.body, fontSize: 13 },
  title: { marginTop: 32, fontFamily: Fonts.display, fontSize: 44, lineHeight: 46, letterSpacing: -0.8, color: Colors.ink },
  body: { marginTop: 14, fontFamily: Fonts.body, fontSize: 17, lineHeight: 25, color: Colors.ink },
  actions: { marginTop: 'auto', gap: 12 },
});
