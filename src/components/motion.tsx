import { ReactNode, useEffect, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Pressable,
  PressableProps,
  StyleProp,
  useAnimatedValue,
  ViewStyle,
} from 'react-native';

// Shared motion helpers. All animations use React Native's built-in Animated API,
// so no extra packages are needed. Looping animations respect the phone's
// "Reduce Motion" setting.

export function useReduceMotion() {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduce);
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduce);
    return () => sub.remove();
  }, []);
  return reduce;
}

// Fades a block in while sliding it up a little. Use `delay` to stagger a list.
export function FadeInUp({
  children,
  delay = 0,
  style,
}: {
  children: ReactNode;
  delay?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const progress = useAnimatedValue(0);
  useEffect(() => {
    Animated.timing(progress, { toValue: 1, duration: 420, delay, useNativeDriver: true }).start();
  }, [progress, delay]);

  return (
    <Animated.View
      style={[
        style,
        {
          opacity: progress,
          transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }],
        },
      ]}>
      {children}
    </Animated.View>
  );
}

// A Pressable that shrinks slightly while pressed and springs back on release.
// `containerStyle` sizes the touch area (e.g. flex: 1); `style` styles the visible box.
export function ScalePressable({
  children,
  style,
  containerStyle,
  scaleTo = 0.96,
  onPressIn,
  onPressOut,
  ...props
}: Omit<PressableProps, 'style' | 'children'> & {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  containerStyle?: StyleProp<ViewStyle>;
  scaleTo?: number;
}) {
  const scale = useAnimatedValue(1);

  return (
    <Pressable
      {...props}
      style={containerStyle}
      onPressIn={(e) => {
        Animated.spring(scale, { toValue: scaleTo, speed: 40, bounciness: 0, useNativeDriver: true }).start();
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        Animated.spring(scale, { toValue: 1, speed: 20, bounciness: 10, useNativeDriver: true }).start();
        onPressOut?.(e);
      }}>
      <Animated.View style={[style, { transform: [{ scale }] }]}>{children}</Animated.View>
    </Pressable>
  );
}

// A soft pulse for small status dots (e.g. "Gen running").
export function PulseDot({ style }: { style: StyleProp<ViewStyle> }) {
  const reduce = useReduceMotion();
  const pulse = useAnimatedValue(1);
  useEffect(() => {
    if (reduce) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 0.25, duration: 700, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 1, duration: 700, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse, reduce]);
  return <Animated.View style={[style, { opacity: pulse }]} />;
}
