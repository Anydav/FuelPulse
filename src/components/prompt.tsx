import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Button } from '@/components/ui';
import { Colors, Fonts } from '@/constants/theme';

export type PromptField = {
  key: string;
  label: string;
  initial?: string;
  placeholder?: string;
  numeric?: boolean;
};

export type PromptConfig = {
  title: string;
  message?: string;
  confirmLabel?: string;
  fields: PromptField[];
  // Return an error message to show in the sheet, or nothing to close it.
  onSubmit: (values: Record<string, string>) => Promise<string | void> | string | void;
};

// A small pop-up with one or more text boxes, used for rename, price, and so on.
export function PromptSheet({ config, onClose }: { config: PromptConfig | null; onClose: () => void }) {
  const [values, setValues] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (config) {
      setValues(Object.fromEntries(config.fields.map((f) => [f.key, f.initial ?? ''])));
      setError(null);
      setBusy(false);
    }
  }, [config]);

  const submit = async () => {
    if (!config || busy) return;
    setBusy(true);
    setError(null);
    try {
      const result = await config.onSubmit(values);
      if (typeof result === 'string' && result) setError(result);
      else onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong. Try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal visible={!!config} transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView style={styles.wrap} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close" />
        {config && (
          <View style={styles.sheet}>
            <Text style={styles.title}>{config.title}</Text>
            {!!config.message && <Text style={styles.message}>{config.message}</Text>}
            {config.fields.map((f) => (
              <View key={f.key} style={{ gap: 6 }}>
                <Text style={styles.label}>{f.label}</Text>
                <TextInput
                  style={styles.input}
                  value={values[f.key] ?? ''}
                  onChangeText={(t) =>
                    setValues((v) => ({ ...v, [f.key]: f.numeric ? t.replace(/[^0-9.,]/g, '') : t }))
                  }
                  placeholder={f.placeholder}
                  placeholderTextColor="#9A9A92"
                  keyboardType={f.numeric ? 'decimal-pad' : 'default'}
                  autoFocus={config.fields[0] === f}
                  accessibilityLabel={f.label}
                />
              </View>
            ))}
            {error && <Text style={styles.error}>{error}</Text>}
            <Button title={busy ? 'Please wait…' : (config.confirmLabel ?? 'Save')} height={54} onPress={submit} />
            <Button title="Cancel" variant="link" height={40} onPress={onClose} />
          </View>
        )}
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.45)' },
  sheet: {
    backgroundColor: Colors.background,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 24,
    paddingBottom: 28,
    gap: 14,
  },
  title: { fontFamily: Fonts.display, fontSize: 26, color: Colors.ink },
  message: { fontFamily: Fonts.body, fontSize: 15, color: Colors.muted },
  label: { fontFamily: Fonts.bodySemi, fontSize: 14, color: Colors.ink },
  input: {
    height: 54,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: Colors.ink,
    backgroundColor: Colors.white,
    paddingHorizontal: 16,
    fontFamily: Fonts.bodySemi,
    fontSize: 17,
    color: Colors.ink,
  },
  error: { fontFamily: Fonts.bodySemi, fontSize: 14, color: Colors.red },
});
