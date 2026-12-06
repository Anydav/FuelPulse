import { CameraView, useCameraPermissions } from 'expo-camera';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { KeyboardAvoidingView, Linking, Platform, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BackButton, Button } from '@/components/ui';
import { Colors, Fonts } from '@/constants/theme';
import { useUnitLink } from '@/state/unit-link';

// A unit code looks like FP-A1B2C3. The QR on the box holds that same code.
const CODE = /FP-?([A-Z0-9]{6})/i;

function parseCode(text: string) {
  const m = CODE.exec(text.trim());
  return m ? `FP-${m[1].toUpperCase()}` : null;
}

export default function ScanScreen() {
  const [permission, requestPermission] = useCameraPermissions();
  const [typing, setTyping] = useState(false);
  const [typed, setTyped] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const handled = useRef(false);
  const link = useUnitLink();
  const found = link.connected && link.reading ? link.reading.code : null;

  const goWithCode = (code: string) => {
    if (handled.current) return;
    handled.current = true;
    router.push({ pathname: '/name-gen', params: { code } });
    // Allow scanning again if the person comes back to this screen.
    setTimeout(() => {
      handled.current = false;
    }, 1500);
  };

  const onScanned = ({ data }: { data: string }) => {
    const code = parseCode(data);
    if (!code) {
      setMessage("That isn't a FuelPulse code. Scan the QR on your house unit.");
      return;
    }
    setMessage(null);
    goWithCode(code);
  };

  const submitTyped = () => {
    const code = parseCode(typed);
    if (!code) {
      setMessage('Enter the code as printed, like FP-A1B2C3.');
      return;
    }
    setMessage(null);
    goWithCode(code);
  };

  const granted = permission?.granted;
  const canAsk = permission?.canAskAgain !== false;

  return (
    <View style={styles.screen}>
      <SafeAreaView edges={['top']} style={styles.top}>
        <View style={styles.header}>
          <BackButton dark />
          <Text style={styles.step}>Step 1 of 3</Text>
        </View>
        <Text style={styles.title}>Scan the code on your house unit</Text>
        <Text style={styles.sub}>It's on the sticker at the back of the indoor display.</Text>

        <View style={styles.viewfinder} accessible accessibilityLabel="Camera view, waiting for a QR code">
          {granted && !typing && (
            <CameraView
              style={StyleSheet.absoluteFill}
              facing="back"
              barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
              onBarcodeScanned={onScanned}
            />
          )}
          {!granted && (
            <View style={styles.permission}>
              <Text style={styles.permissionText}>
                {permission ? 'FuelPulse needs the camera to scan your unit.' : 'Checking camera…'}
              </Text>
            </View>
          )}
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            <View style={[styles.corner, { top: 0, left: 0, borderTopWidth: 6, borderLeftWidth: 6, borderTopLeftRadius: 28 }]} />
            <View style={[styles.corner, { top: 0, right: 0, borderTopWidth: 6, borderRightWidth: 6, borderTopRightRadius: 28 }]} />
            <View style={[styles.corner, { bottom: 0, left: 0, borderBottomWidth: 6, borderLeftWidth: 6, borderBottomLeftRadius: 28 }]} />
            <View style={[styles.corner, { bottom: 0, right: 0, borderBottomWidth: 6, borderRightWidth: 6, borderBottomRightRadius: 28 }]} />
          </View>
        </View>
      </SafeAreaView>

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.sheetWrap}>
        <SafeAreaView edges={['bottom']} style={styles.sheet}>
          {typing ? (
            <>
              <Text style={styles.label}>Unit code</Text>
              <TextInput
                style={styles.input}
                value={typed}
                onChangeText={(t) => {
                  setTyped(t.toUpperCase());
                  setMessage(null);
                }}
                placeholder="FP-A1B2C3"
                placeholderTextColor="#9A9A92"
                autoCapitalize="characters"
                autoCorrect={false}
                maxLength={12}
                accessibilityLabel="Unit code"
              />
              {message && <Text style={styles.error}>{message}</Text>}
              <Button title="Continue" height={56} onPress={submitTyped} />
              <Button
                title="Scan instead"
                variant="link"
                height={44}
                onPress={() => {
                  setTyping(false);
                  setMessage(null);
                }}
              />
            </>
          ) : (
            <>
              {found ? (
                <Button title={`Unit found: ${found}. Tap to connect`} variant="lime" height={56} onPress={() => goWithCode(found)} />
              ) : (
                <Text style={styles.hint}>On the unit's Wi-Fi? Turn mobile data off and it will show up here.</Text>
              )}
              <View style={styles.looking}>
                <View style={[styles.lookingDot, granted && { backgroundColor: Colors.green }]} />
                <Text style={styles.lookingText}>{message ?? (granted ? 'Looking for a code…' : 'Camera is off')}</Text>
              </View>
              {!granted && permission && (
                <Button
                  title={canAsk ? 'Allow camera' : 'Open settings to allow camera'}
                  variant="lime"
                  height={56}
                  onPress={() => (canAsk ? requestPermission() : Linking.openSettings())}
                />
              )}
              <Button
                title="Type the code instead"
                height={56}
                onPress={() => {
                  setTyping(true);
                  setMessage(null);
                }}
              />
            </>
          )}
        </SafeAreaView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.ink },
  top: { paddingHorizontal: 24, paddingTop: 24 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  step: { fontFamily: Fonts.bodyBold, fontSize: 14, color: Colors.lime },
  title: { marginTop: 24, fontFamily: Fonts.display, fontSize: 36, lineHeight: 38, letterSpacing: -0.7, color: Colors.white },
  sub: { marginTop: 10, fontFamily: Fonts.body, fontSize: 16, color: '#CFCFC6' },
  viewfinder: {
    marginTop: 32,
    alignSelf: 'center',
    width: 270,
    height: 270,
    borderRadius: 28,
    backgroundColor: Colors.panelDark,
    overflow: 'hidden',
  },
  permission: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center', padding: 28 },
  permissionText: { fontFamily: Fonts.bodySemi, fontSize: 15, color: Colors.white, textAlign: 'center' },
  corner: { position: 'absolute', width: 56, height: 56, borderColor: Colors.lime },
  sheetWrap: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  sheet: {
    backgroundColor: Colors.background,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    paddingHorizontal: 24,
    paddingTop: 24,
    paddingBottom: 16,
    gap: 12,
  },
  label: { fontFamily: Fonts.bodySemi, fontSize: 14, color: Colors.ink },
  input: {
    height: 56,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: Colors.ink,
    backgroundColor: Colors.white,
    paddingHorizontal: 16,
    fontFamily: Fonts.bodySemi,
    fontSize: 18,
    letterSpacing: 1,
    color: Colors.ink,
  },
  error: { fontFamily: Fonts.bodySemi, fontSize: 14, color: Colors.red },
  hint: { fontFamily: Fonts.body, fontSize: 14, color: Colors.muted },
  looking: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  lookingDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: Colors.orange },
  lookingText: { flex: 1, fontFamily: Fonts.bodySemi, fontSize: 15, color: Colors.ink },
});
