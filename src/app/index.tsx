import { router } from 'expo-router';
import { useEffect } from 'react';
import { Animated, StyleSheet, useAnimatedValue, View } from 'react-native';

import { Icon } from '@/components/icon';
import { useReduceMotion } from '@/components/motion';
import { Colors, Fonts } from '@/constants/theme';
import { isLoggedIn } from '@/state/session';

// Splash screen: the logo springs in, then returning users go to Home
// and new users go to Welcome.
export default function SplashScreen() {
  const reduce = useReduceMotion();
  const logo = useAnimatedValue(0);
  const name = useAnimatedValue(0);
  const ring = useAnimatedValue(0);

  useEffect(() => {
    if (!reduce) {
      Animated.parallel([
        Animated.spring(logo, { toValue: 1, friction: 5, tension: 60, useNativeDriver: true }),
        Animated.timing(name, { toValue: 1, duration: 500, delay: 250, useNativeDriver: true }),
        Animated.loop(Animated.timing(ring, { toValue: 1, duration: 1200, useNativeDriver: true })),
      ]).start();
    } else {
      logo.setValue(1);
      name.setValue(1);
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      const loggedIn = await isLoggedIn();
      if (!cancelled) router.replace(loggedIn ? '/home' : '/welcome');
    }, 1600);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [reduce, logo, name, ring]);

  return (
    <View style={styles.screen} accessible accessibilityLabel="FuelPulse is loading">
      <View style={styles.logoWrap}>
        <Animated.View
          style={[
            styles.ring,
            {
              opacity: ring.interpolate({ inputRange: [0, 1], outputRange: [0.5, 0] }),
              transform: [{ scale: ring.interpolate({ inputRange: [0, 1], outputRange: [1, 1.8] }) }],
            },
          ]}
        />
        <Animated.View
          style={[
            styles.logo,
            {
              opacity: logo,
              transform: [
                { scale: logo.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1] }) },
                { rotate: logo.interpolate({ inputRange: [0, 1], outputRange: ['-20deg', '0deg'] }) },
              ],
            },
          ]}>
          <Icon name="pulse" size={44} strokeWidth={2.4} />
        </Animated.View>
      </View>
      <Animated.Text
        style={[
          styles.name,
          {
            opacity: name,
            transform: [{ translateY: name.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }],
          },
        ]}>
        FuelPulse
      </Animated.Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.ink, alignItems: 'center', justifyContent: 'center', gap: 20 },
  logoWrap: { width: 96, height: 96, alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute', width: 96, height: 96, borderRadius: 30, borderWidth: 3, borderColor: Colors.lime },
  logo: { width: 96, height: 96, borderRadius: 30, backgroundColor: Colors.lime, alignItems: 'center', justifyContent: 'center' },
  name: { fontFamily: Fonts.display, fontSize: 40, letterSpacing: -1, color: Colors.white },
});
