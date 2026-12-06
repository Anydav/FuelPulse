import {
  BricolageGrotesque_700Bold,
  BricolageGrotesque_800ExtraBold,
} from '@expo-google-fonts/bricolage-grotesque';
import {
  DMSans_400Regular,
  DMSans_500Medium,
  DMSans_600SemiBold,
  DMSans_700Bold,
} from '@expo-google-fonts/dm-sans';
import { useFonts } from 'expo-font';
import { Stack, usePathname } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { View } from 'react-native';

import { TABS, TabBar } from '@/components/tab-bar';
import { Colors } from '@/constants/theme';
import { AppStateProvider } from '@/state/app-state';
import { UnitLinkProvider } from '@/state/unit-link';

// Keep the splash screen up until the fonts are ready, so text never flashes in the wrong font.
SplashScreen.preventAutoHideAsync();

// Screens with a dark background get light status-bar icons.
const DARK_SCREENS = ['/', '/welcome', '/scan'];

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    BricolageGrotesque_700Bold,
    BricolageGrotesque_800ExtraBold,
    DMSans_400Regular,
    DMSans_500Medium,
    DMSans_600SemiBold,
    DMSans_700Bold,
  });
  const pathname = usePathname();

  useEffect(() => {
    if (fontsLoaded) SplashScreen.hideAsync();
  }, [fontsLoaded]);

  if (!fontsLoaded) return null;

  // The tab bar only shows on the four main screens, not on setup or detail screens.
  const showTabBar = TABS.some((tab) => tab.href === pathname);

  return (
    <AppStateProvider>
      <UnitLinkProvider>
      <View style={{ flex: 1, backgroundColor: Colors.background }}>
        <StatusBar style={DARK_SCREENS.includes(pathname) ? 'light' : 'dark'} />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: Colors.background },
            animation: 'slide_from_right',
          }}>
          {/* The splash fades into the next screen; tabs swap in place instead of sliding */}
          <Stack.Screen name="index" options={{ animation: 'fade' }} />
          {TABS.map((tab) => (
            <Stack.Screen key={tab.href} name={tab.href.slice(1)} options={{ animation: 'none' }} />
          ))}
        </Stack>
        {showTabBar && <TabBar />}
      </View>
      </UnitLinkProvider>
    </AppStateProvider>
  );
}
