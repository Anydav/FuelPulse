import { router, usePathname } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, IconName } from '@/components/icon';
import { ScalePressable } from '@/components/motion';
import { Colors, Fonts } from '@/constants/theme';

// The floating black tab bar from the design.
// The active tab becomes a lime pill with its label; the others show an icon only.

type Tab = { href: '/home' | '/history' | '/alerts' | '/settings'; label: string; icon: IconName };

export const TABS: Tab[] = [
  { href: '/home', label: 'Home', icon: 'home' },
  { href: '/history', label: 'History', icon: 'chart' },
  { href: '/alerts', label: 'Alerts', icon: 'bell' },
  { href: '/settings', label: 'Settings', icon: 'sliders' },
];

export function TabBar() {
  const pathname = usePathname();
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.bar, { bottom: Math.max(insets.bottom, 8) + 12 }]} accessibilityRole="tablist">
      {TABS.map((tab) => {
        const active = pathname === tab.href;
        return (
          <ScalePressable
            key={tab.href}
            containerStyle={{ flex: 1 }}
            scaleTo={0.9}
            accessibilityRole="tab"
            accessibilityLabel={tab.label}
            accessibilityState={{ selected: active }}
            onPress={() => !active && router.replace(tab.href)}
            style={[styles.item, active && styles.itemActive]}>
            <Icon
              name={tab.icon}
              size={active ? 20 : 24}
              color={active ? Colors.ink : Colors.white}
              strokeWidth={active ? 2.2 : 2}
            />
            {active && <Text style={styles.label}>{tab.label}</Text>}
          </ScalePressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: 16,
    right: 16,
    height: 68,
    borderRadius: 34,
    backgroundColor: Colors.ink,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
  },
  item: {
    height: 52,
    borderRadius: 26,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  itemActive: {
    backgroundColor: Colors.lime,
  },
  label: {
    fontFamily: Fonts.bodyBold,
    fontSize: 14,
    color: Colors.ink,
  },
});
