import { StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Colors, Fonts } from '@/constants/theme';

// Temporary placeholder so the tab bar works while the real screens are being built.
export function ComingSoon({ title }: { title: string }) {
  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.sub}>Coming next.</Text>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.background, paddingHorizontal: 20, paddingTop: 20 },
  title: { fontFamily: Fonts.display, fontSize: 32, color: Colors.ink },
  sub: { fontFamily: Fonts.body, fontSize: 15, color: Colors.muted, marginTop: 6 },
});
