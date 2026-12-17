import { StyleSheet, Text, View } from 'react-native';
import { SymbolView } from 'expo-symbols';
import { API_URL } from '@/src/api/config';
import type { HealthSnapshot } from '@/src/api/allcrew';
import { symbols } from '@/src/theme/symbols';
import { tokens } from '@/src/theme/tokens';

export function HealthCard({ health }: { health: HealthSnapshot }) {
  const symbol =
    health.status === 'connected' ? symbols.check : health.status === 'degraded' ? symbols.warning : health.status === 'offline' ? symbols.wifiOff : symbols.info;
  return (
    <View style={styles.card} accessibilityRole="text" accessibilityLabel={`${health.label}. ${API_URL}`}>
      <SymbolView name={symbol} tintColor={tokens.color.text} size={28} />
      <View style={styles.copy}>
        <Text style={styles.title}>{health.label}</Text>
        <Text style={styles.caption}>{API_URL}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space.sm,
    borderWidth: 2,
    borderColor: tokens.color.border,
    borderRadius: tokens.radius,
    backgroundColor: tokens.color.surface,
    padding: tokens.space.md,
    minHeight: tokens.touch,
  },
  copy: {
    flexShrink: 1,
    gap: 2,
  },
  title: {
    color: tokens.color.text,
    fontSize: tokens.font.body,
    fontWeight: '800',
  },
  caption: {
    color: tokens.color.textSecondary,
    fontSize: tokens.font.caption,
    lineHeight: 22,
  },
});
