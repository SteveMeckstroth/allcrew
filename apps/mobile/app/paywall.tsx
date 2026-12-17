import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SymbolView } from 'expo-symbols';
import { Screen } from '@/src/components/Screen';
import {
  formatUsd,
  PRO_ENTITLEMENT_ID,
  PRO_OFFERING,
  purchaseProPlan,
  type ProPlan,
  type PurchaseResult,
} from '@/src/purchases/entitlements';
import { tokens } from '@/src/theme/tokens';

const plans: { id: ProPlan; label: string; detail: string }[] = [
  {
    id: 'monthly',
    label: `Monthly ${formatUsd(PRO_OFFERING.monthlyPriceUsd)}`,
    detail: 'Billed every month after the trial',
  },
  {
    id: 'annual',
    label: `Yearly ${formatUsd(PRO_OFFERING.annualPriceUsd)}`,
    detail: 'Billed once a year after the trial',
  },
];

export default function PaywallScreen() {
  const [selected, setSelected] = useState<ProPlan | null>(null);
  const [result, setResult] = useState<PurchaseResult | null>(null);

  async function choose(plan: ProPlan) {
    setSelected(plan);
    setResult(await purchaseProPlan(plan));
  }

  return (
    <Screen
      lead={`AllCrew Pro is the "${PRO_ENTITLEMENT_ID}" entitlement. Parents get a ${PRO_OFFERING.trialDays}-day free trial, then ${formatUsd(PRO_OFFERING.monthlyPriceUsd)} a month or ${formatUsd(PRO_OFFERING.annualPriceUsd)} a year.`}
    >
      <View style={styles.notice}>
        <SymbolView name={{ ios: 'person.fill', android: 'person', web: 'person' }} tintColor={tokens.color.text} size={24} />
        <Text style={styles.body}>Coaches and leaders are not billed. AllCrew stays free for them.</Text>
      </View>

      <Text style={styles.section} accessibilityRole="header">
        Plans
      </Text>
      {plans.map((plan) => {
        const isSelected = selected === plan.id;
        return (
          <Pressable
            key={plan.id}
            accessibilityRole="button"
            accessibilityState={{ selected: isSelected }}
            accessibilityLabel={isSelected ? `${plan.label}, selected` : plan.label}
            onPress={() => void choose(plan.id)}
            style={[styles.plan, isSelected ? styles.planSelected : null]}
          >
            <View style={styles.planTitle}>
              <SymbolView
                name={{
                  ios: isSelected ? 'checkmark.circle.fill' : 'circle',
                  android: isSelected ? 'check_circle' : 'radio_button_unchecked',
                  web: isSelected ? 'check_circle' : 'radio_button_unchecked',
                }}
                tintColor={tokens.color.text}
                size={26}
              />
              <Text style={styles.planLabel}>{plan.label}</Text>
            </View>
            <Text style={styles.body}>{plan.detail}</Text>
            {isSelected ? <Text style={styles.selectedLabel}>Selected</Text> : null}
          </Pressable>
        );
      })}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Start ${PRO_OFFERING.trialDays}-day free trial`}
        onPress={() => void choose(selected ?? 'annual')}
        style={styles.primary}
      >
        <SymbolView name={{ ios: 'tag.fill', android: 'sell', web: 'sell' }} tintColor={tokens.color.accentText} size={22} />
        <Text style={styles.primaryText}>Start {PRO_OFFERING.trialDays}-day free trial</Text>
      </Pressable>

      {result?.status === 'not_configured' ? (
        <View style={styles.notice}>
          <SymbolView name={{ ios: 'info.circle', android: 'info', web: 'info' }} tintColor={tokens.color.text} size={24} />
          <Text style={styles.body}>
            Purchases are not configured yet. Add the RevenueCat public SDK key to continue. The entitlement to unlock is{' '}
            {PRO_ENTITLEMENT_ID}.
          </Text>
        </View>
      ) : null}
      {result?.status === 'active' ? (
        <View style={styles.notice}>
          <SymbolView name={{ ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' }} tintColor={tokens.color.text} size={24} />
          <Text style={styles.body}>AllCrew Pro is active on this account.</Text>
        </View>
      ) : null}
      {result?.status === 'inactive' ? (
        <View style={styles.notice}>
          <SymbolView name={{ ios: 'info.circle', android: 'info', web: 'info' }} tintColor={tokens.color.text} size={24} />
          <Text style={styles.body}>RevenueCat is configured, and the pro entitlement is not active yet.</Text>
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: {
    color: tokens.color.text,
    fontSize: tokens.font.section,
    fontWeight: '800',
  },
  body: {
    color: tokens.color.text,
    fontSize: tokens.font.body,
    lineHeight: tokens.font.line,
    flexShrink: 1,
  },
  notice: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: tokens.space.sm,
    borderColor: tokens.color.border,
    borderWidth: 2,
    borderRadius: tokens.radius,
    padding: tokens.space.md,
    backgroundColor: tokens.color.surface,
  },
  plan: {
    borderColor: tokens.color.border,
    borderWidth: 2,
    borderRadius: tokens.radius,
    padding: tokens.space.md,
    gap: tokens.space.xs,
    backgroundColor: tokens.color.background,
    minHeight: tokens.touch,
  },
  planSelected: {
    backgroundColor: tokens.color.surface,
  },
  planTitle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space.sm,
  },
  planLabel: {
    color: tokens.color.text,
    fontSize: tokens.font.button,
    fontWeight: '800',
    flexShrink: 1,
  },
  selectedLabel: {
    color: tokens.color.text,
    fontSize: tokens.font.body,
    fontWeight: '800',
  },
  primary: {
    minHeight: tokens.touch,
    backgroundColor: tokens.color.accent,
    borderRadius: tokens.radius,
    paddingHorizontal: tokens.space.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: tokens.space.sm,
  },
  primaryText: {
    color: tokens.color.accentText,
    fontSize: tokens.font.button,
    fontWeight: '800',
  },
});
