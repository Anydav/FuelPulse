import { router } from 'expo-router';
import { useEffect } from 'react';
import { Animated, Easing, StyleSheet, Text, useAnimatedValue, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Icon } from '@/components/icon';
import { FadeInUp, useReduceMotion } from '@/components/motion';
import { Button } from '@/components/ui';
import { Colors, Fonts } from '@/constants/theme';

const BARS = [
  { height: '40%', color: Colors.gaugeOff },
  { height: '62%', color: Colors.blue },
  { height: '100%', color: Colors.lime },
  { height: '78%', color: Colors.orange },
  { height: '52%', color: Colors.purple },
] as const;

// One bar that rises from the floor, then keeps gently bobbing up and down,
// like a live fuel gauge. Each bar uses its own speed so they move out of step.
function LiveBar({ index, height, color }: { index: number; height: (typeof BARS)[number]['height']; color: string }) {
  const reduce = useReduceMotion();
  const rise = useAnimatedValue(reduce ? 1 : 0);
  const bob = useAnimatedValue(0);

  useEffect(() => {
    if (reduce) return;
    Animated.spring(rise, { toValue: 1, delay: 120 * index, friction: 6, tension: 50, useNativeDriver: true }).start();
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(bob, { toValue: 1, duration: 1100 + index * 230, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(bob, { toValue: 0, duration: 1100 + index * 230, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    const start = setTimeout(() => loop.start(), 700 + index * 120);
    return () => {
      clearTimeout(start);
      loop.stop();
    };
  }, [reduce, rise, bob, index]);

  const scaleY = Animated.multiply(rise, bob.interpolate({ inputRange: [0, 1], outputRange: [1, 0.72] }));

  return (
    <Animated.View
      style={[styles.bar, { height, backgroundColor: color, transformOrigin: 'bottom', transform: [{ scaleY }] }]}
    />
  );
}

export default function WelcomeScreen() {
  return (
    <SafeAreaView style={styles.screen}>
      <FadeInUp style={styles.brand}>
        <View style={styles.logo}>
          <Icon name="pulse" size={22} strokeWidth={2.4} />
        </View>
        <Text style={styles.brandName}>FuelPulse</Text>
      </FadeInUp>

      <View style={styles.bars} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {BARS.map((bar, i) => (
          <LiveBar key={i} index={i} height={bar.height} color={bar.color} />
        ))}
      </View>

      <FadeInUp delay={300}>
        <Text style={styles.title}>
          Never run out by <Text style={{ color: Colors.lime }}>surprise.</Text>
        </Text>
        <Text style={styles.body}>
          See your generator's fuel from your phone, and get a warning before it runs out or goes missing.
        </Text>
      </FadeInUp>

      <FadeInUp delay={500} style={styles.actions}>
        <Button title="Get started" variant="lime" onPress={() => router.push('/login')} />
        <Button title="I already have an account" variant="outline" onPress={() => router.push('/login?mode=login')} />
      </FadeInUp>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.ink, paddingHorizontal: 24, paddingTop: 28, paddingBottom: 16 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  logo: { width: 40, height: 40, borderRadius: 12, backgroundColor: Colors.lime, alignItems: 'center', justifyContent: 'center' },
  brandName: { fontFamily: Fonts.display, fontSize: 24, color: Colors.white },
  bars: { marginTop: 56, height: 220, flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  bar: { flex: 1, borderRadius: 14 },
  title: { marginTop: 40, fontFamily: Fonts.display, fontSize: 50, lineHeight: 50, letterSpacing: -1.5, color: Colors.white },
  body: { marginTop: 16, fontFamily: Fonts.body, fontSize: 17, lineHeight: 25, color: '#CFCFC6' },
  actions: { marginTop: 'auto', gap: 12 },
});
