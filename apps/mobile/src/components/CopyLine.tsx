import { useState } from 'react';
import * as Clipboard from 'expo-clipboard';
import { StyleSheet, Text, View } from 'react-native';
import { Button } from '@/src/components/ui';
import { symbols } from '@/src/theme/symbols';
import { tokens } from '@/src/theme/tokens';

export function CopyLine({ label, value, prominent = false }: { label: string; value: string; prominent?: boolean }) {
  const [state, setState] = useState<'idle' | 'copied' | 'blocked'>('idle');

  async function copy() {
    try {
      const ok = await Clipboard.setStringAsync(value);
      setState(ok ? 'copied' : 'blocked');
    } catch {
      setState('blocked');
    }
  }

  const buttonLabel = state === 'copied' ? 'Copied' : state === 'blocked' ? 'Copy blocked' : `Copy ${label}`;

  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{label}</Text>
      <Text selectable style={prominent ? styles.code : styles.value}>
        {value}
      </Text>
      <Button label={buttonLabel} symbol={state === 'copied' ? symbols.check : symbols.copy} tone="secondary" onPress={() => void copy()} accessibilityLabel={buttonLabel} />
      {state === 'blocked' ? (
        <Text style={styles.hint}>The code is selectable if the browser blocked the clipboard.</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: tokens.space.xs,
  },
  label: {
    color: tokens.color.text,
    fontSize: tokens.font.body,
    fontWeight: '800',
  },
  value: {
    color: tokens.color.text,
    fontSize: tokens.font.body,
    lineHeight: tokens.font.line,
  },
  code: {
    color: tokens.color.text,
    fontSize: tokens.font.title,
    fontWeight: '800',
    letterSpacing: 4,
  },
  hint: {
    color: tokens.color.textSecondary,
    fontSize: tokens.font.caption,
    lineHeight: 22,
  },
});
