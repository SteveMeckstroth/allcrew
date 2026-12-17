import { ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { tokens } from '@/src/theme/tokens';

type SymbolName = SymbolViewProps['name'];

export function Screen({ lead, children }: { lead: string; children?: ReactNode }) {
  return (
    <ScrollView contentContainerStyle={styles.content} contentInsetAdjustmentBehavior="automatic">
      <Text style={styles.lead}>{lead}</Text>
      {children}
    </ScrollView>
  );
}

export function IconTitle({ symbol, label }: { symbol: SymbolName; label: string }) {
  return (
    <View style={styles.iconTitle}>
      <SymbolView name={symbol} tintColor={tokens.color.text} size={28} />
      <Text style={styles.section} accessibilityRole="header">
        {label}
      </Text>
    </View>
  );
}

export function InfoCard({ symbol, title, body }: { symbol: SymbolName; title: string; body: string }) {
  return (
    <View style={styles.card}>
      <IconTitle symbol={symbol} label={title} />
      <Text style={styles.body}>{body}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: tokens.space.md,
    gap: tokens.space.md,
    backgroundColor: tokens.color.background,
  },
  lead: {
    color: tokens.color.text,
    fontSize: tokens.font.body,
    lineHeight: tokens.font.line,
    fontWeight: '600',
  },
  iconTitle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space.sm,
  },
  section: {
    color: tokens.color.text,
    fontSize: tokens.font.section,
    lineHeight: 30,
    fontWeight: '800',
    flexShrink: 1,
  },
  card: {
    backgroundColor: tokens.color.surface,
    borderColor: tokens.color.border,
    borderWidth: 2,
    borderRadius: tokens.radius,
    padding: tokens.space.md,
    gap: tokens.space.sm,
  },
  body: {
    color: tokens.color.text,
    fontSize: tokens.font.body,
    lineHeight: tokens.font.line,
  },
});
