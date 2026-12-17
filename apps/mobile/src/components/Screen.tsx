import { ReactNode } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { tokens } from '@/src/theme/tokens';

type SymbolName = SymbolViewProps['name'];

export function Screen({
  lead,
  children,
  refreshing = false,
  onRefresh,
}: {
  lead: string;
  children?: ReactNode;
  refreshing?: boolean;
  onRefresh?: () => void;
}) {
  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.content}
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
      refreshControl={
        onRefresh ? (
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={tokens.color.text} colors={[tokens.color.text]} />
        ) : undefined
      }
    >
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
  scroll: {
    flex: 1,
    backgroundColor: tokens.color.background,
  },
  content: {
    padding: tokens.space.md,
    gap: tokens.space.md,
    backgroundColor: tokens.color.background,
    paddingBottom: tokens.space.lg,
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
