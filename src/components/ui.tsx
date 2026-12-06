import { router } from 'expo-router';
import { ReactNode, useEffect } from 'react';
import { Animated, Pressable, StyleSheet, Text, useAnimatedValue, View, ViewStyle } from 'react-native';

import { Icon } from '@/components/icon';
import { ScalePressable } from '@/components/motion';
import { Colors, Fonts } from '@/constants/theme';

// Small building blocks shared by many screens.

export function BackButton({
  onPress,
  dark = false,
  label = 'Back',
}: {
  onPress?: () => void;
  dark?: boolean;
  label?: string;
}) {
  return (
    <ScalePressable
      accessibilityRole="button"
      accessibilityLabel={label}
      scaleTo={0.88}
      onPress={onPress ?? (() => (router.canGoBack() ? router.back() : router.replace('/home')))}
      containerStyle={{ alignSelf: 'flex-start' }}
      style={[styles.back, { backgroundColor: dark ? Colors.gaugeOff : Colors.white }]}>
      <Icon name="chevronLeft" size={22} strokeWidth={2.4} color={dark ? Colors.white : Colors.ink} />
    </ScalePressable>
  );
}

type ButtonVariant = 'dark' | 'lime' | 'white' | 'outline' | 'link';

export function Button({
  title,
  onPress,
  variant = 'dark',
  style,
  height = 58,
}: {
  title: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  style?: ViewStyle;
  height?: number;
}) {
  const bg: Record<ButtonVariant, string> = {
    dark: Colors.ink,
    lime: Colors.lime,
    white: Colors.white,
    outline: 'transparent',
    link: 'transparent',
  };
  const fg = variant === 'dark' || variant === 'outline' ? Colors.white : Colors.ink;
  return (
    <ScalePressable
      accessibilityRole="button"
      onPress={onPress}
      containerStyle={style}
      style={[
        styles.button,
        { height, borderRadius: height / 2, backgroundColor: bg[variant] },
        variant === 'outline' && styles.outline,
      ]}>
      <Text style={[styles.buttonText, { color: fg }, variant === 'link' && styles.linkText]}>{title}</Text>
    </ScalePressable>
  );
}

// A row of pill options where one is selected (e.g. Day / Week / Month).
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  style,
  activeTextColor = Colors.lime,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  style?: ViewStyle;
  activeTextColor?: string;
}) {
  return (
    <View style={[styles.segmented, style]}>
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <Pressable
            key={opt.value}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            onPress={() => onChange(opt.value)}
            style={[styles.segment, active && styles.segmentActive]}>
            <Text style={[styles.segmentText, active && { color: activeTextColor, fontFamily: Fonts.bodyBold }]}>
              {opt.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

// Pill choices laid out evenly (e.g. Home / Shop / Farm).
export function ChoiceRow<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <View style={styles.choiceRow}>
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <Pressable
            key={opt.value}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            onPress={() => onChange(opt.value)}
            style={[styles.choice, { backgroundColor: active ? Colors.ink : Colors.white }]}>
            <Text style={[styles.choiceText, active && { color: Colors.lime, fontFamily: Fonts.bodyBold }]}>
              {opt.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

// The knob slides across instead of jumping.
export function Toggle({ on, knobOnColor = Colors.lime }: { on: boolean; knobOnColor?: string }) {
  const position = useAnimatedValue(on ? 1 : 0);
  useEffect(() => {
    Animated.spring(position, { toValue: on ? 1 : 0, speed: 18, bounciness: 8, useNativeDriver: true }).start();
  }, [on, position]);

  return (
    <View style={styles.toggle}>
      <Animated.View
        style={[
          styles.knob,
          {
            backgroundColor: on ? knobOnColor : Colors.white,
            transform: [{ translateX: position.interpolate({ inputRange: [0, 1], outputRange: [0, 20] }) }],
          },
        ]}
      />
    </View>
  );
}

// White rounded list card with thin dividers between rows.
export function ListCard({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[styles.listCard, style]}>{children}</View>;
}

export function Divider() {
  return <View style={styles.divider} />;
}

export function SectionLabel({ children }: { children: string }) {
  return <Text style={styles.sectionLabel}>{children.toUpperCase()}</Text>;
}

const styles = StyleSheet.create({
  back: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  button: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  outline: { borderWidth: 2, borderColor: '#3A3A36' },
  buttonText: { fontFamily: Fonts.bodyBold, fontSize: 17 },
  linkText: { fontFamily: Fonts.bodySemi, fontSize: 16, textDecorationLine: 'underline' },
  segmented: { flexDirection: 'row', gap: 4, backgroundColor: '#E3E3DC', padding: 4, borderRadius: 26 },
  segment: { flex: 1, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  segmentActive: { backgroundColor: Colors.ink },
  segmentText: { fontFamily: Fonts.bodySemi, fontSize: 14, color: Colors.ink },
  choiceRow: { flexDirection: 'row', gap: 8 },
  choice: { flex: 1, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  choiceText: { fontFamily: Fonts.bodySemi, fontSize: 15, color: Colors.ink },
  toggle: { width: 52, height: 32, borderRadius: 16, backgroundColor: Colors.ink, padding: 3, justifyContent: 'center' },
  knob: { width: 26, height: 26, borderRadius: 13 },
  listCard: { backgroundColor: Colors.white, borderRadius: 24, paddingVertical: 4, paddingHorizontal: 16 },
  divider: { height: 1, backgroundColor: '#EDEDE6' },
  sectionLabel: {
    fontFamily: Fonts.bodyBold,
    fontSize: 13,
    color: Colors.muted,
    letterSpacing: 0.5,
    marginTop: 8,
    marginHorizontal: 4,
  },
});
