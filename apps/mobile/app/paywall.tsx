import { useEffect, useState } from 'react';
import { Redirect } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { allcrew } from '@/src/api/allcrew';
import { explain } from '@/src/api/errors';
import type { Offering } from '@/src/api/types';
import { Screen } from '@/src/components/Screen';
import { Banner, Button, ChoiceGroup, Meta } from '@/src/components/ui';
import { useAuth } from '@/src/context/AuthContext';
import { useCrew } from '@/src/context/CrewContext';
import {
  PRO_OFFERING,
  formatUsd,
  isPurchasesConfigured,
  purchaseProPlan,
  purchasesNativeMissing,
  type ProPlan,
  type PurchaseResult,
} from '@/src/purchases/entitlements';
import { symbols } from '@/src/theme/symbols';
import { tokens } from '@/src/theme/tokens';

const FREE_ROWS = [
  '1 organization',
  '1 child',
  'That group schedule',
  'Checklists for that child',
];

const PRO_ROWS = [
  'More than 1 organization',
  'More than 1 child',
  '1-on-1 private sessions',
  'The family timeline across children',
];

export default function PaywallScreen() {
  const { user } = useAuth();
  const { pro, startTrial } = useCrew();
  const [offering, setOffering] = useState<Offering>(PRO_OFFERING);
  const [selected, setSelected] = useState<ProPlan>('annual');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [purchase, setPurchase] = useState<PurchaseResult | null>(null);

  useEffect(() => {
    void allcrew
      .offering()
      .then(setOffering)
      .catch(() => setOffering(PRO_OFFERING));
  }, []);

  if (!user) return <Redirect href="/sign-in" />;

  const monthly = formatUsd(offering.monthlyPriceUsd);
  const annual = formatUsd(offering.annualPriceUsd);
  const plans: { id: ProPlan; label: string; detail: string }[] = [
    { id: 'monthly', label: `Monthly ${monthly}`, detail: 'Billed every month after the trial' },
    { id: 'annual', label: `Yearly ${annual}`, detail: 'Billed once a year after the trial' },
  ];

  async function start() {
    setBusy(true);
    setError(null);
    setMessage(null);
    setPurchase(null);
    try {
      const result = await startTrial();
      const purchaseResult = await purchaseProPlan(selected);
      setPurchase(purchaseResult);
      setMessage(
        result.active
          ? `Your ${offering.trialDays}-day AllCrew Pro trial is active.`
          : 'The trial request finished, and Pro is not active yet.',
      );
    } catch (caught) {
      setError(explain(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen
      lead={`AllCrew Pro is the "${offering.entitlementId}" entitlement. Parents get a ${offering.trialDays}-day free trial, then ${monthly} a month or ${annual} a year.`}
    >
      <Banner symbol={symbols.person} title="Coaches stay free" body="Coaches and leaders are not billed. AllCrew stays free for them." />

      <Text accessibilityRole="header" style={styles.header}>
        Free
      </Text>
      {FREE_ROWS.map((row) => (
        <View key={row} style={styles.row}>
          <Meta symbol={symbols.circle} label={row} />
        </View>
      ))}

      <Text accessibilityRole="header" style={styles.header}>
        AllCrew Pro
      </Text>
      {PRO_ROWS.map((row) => (
        <View key={row} style={styles.row}>
          <Meta symbol={symbols.check} label={row} />
        </View>
      ))}
      <Text style={styles.body}>
        {monthly} per month or {annual} per year, with a {offering.trialDays}-day free trial.
      </Text>

      {user.role === 'coach' ? (
        <Banner symbol={symbols.check} title="Full access" body="This coach/leader account already has every AllCrew tool. A trial is only for parents." />
      ) : (
        <>
          {pro ? <Banner symbol={symbols.check} title="AllCrew Pro is active" body="This parent account already has the pro entitlement." /> : null}
          <ChoiceGroup label="Plan" value={selected} onChange={setSelected} options={plans.map((plan) => ({ value: plan.id, label: plan.label }))} />
          {plans
            .filter((plan) => plan.id === selected)
            .map((plan) => (
              <Text key={plan.id} style={styles.body}>
                Selected. {plan.detail}
              </Text>
            ))}
          <Button
            label={`Start ${offering.trialDays}-day free trial`}
            symbol={symbols.tag}
            busy={busy}
            onPress={() => void start()}
            accessibilityLabel={`Start ${offering.trialDays}-day free trial`}
          />
          <Banner symbol={symbols.info} title="RevenueCat" body={revenueCatNote()} />
          {message ? <Banner symbol={symbols.check} title="Trial" body={message} /> : null}
          {error ? <Banner symbol={symbols.warning} title="Could not start the trial" body={error} /> : null}
          {purchase?.status === 'active' ? (
            <Banner symbol={symbols.check} title="RevenueCat" body="The pro entitlement is active in RevenueCat too." />
          ) : null}
          {purchase?.status === 'inactive' ? (
            <Banner symbol={symbols.info} title="RevenueCat" body="RevenueCat is configured, and the pro entitlement is not active in the store yet. The AllCrew trial is separate and is saved on your account." />
          ) : null}
        </>
      )}
    </Screen>
  );
}

function revenueCatNote(): string {
  if (!process.env.EXPO_PUBLIC_REVENUECAT_API_KEY) {
    return 'No EXPO_PUBLIC_REVENUECAT_API_KEY is set. The trial button saves AllCrew Pro on your account through the API, so Expo Go runs without a paid key.';
  }
  if (purchasesNativeMissing() || !isPurchasesConfigured()) {
    return 'A RevenueCat key is set, and the purchases module is not available in Expo Go. The trial is still saved on your AllCrew account.';
  }
  return 'RevenueCat is configured. Starting the trial also checks the pro entitlement in the store.';
}

const styles = StyleSheet.create({
  header: {
    color: tokens.color.text,
    fontSize: tokens.font.section,
    fontWeight: '800',
  },
  row: {
    borderWidth: 2,
    borderColor: tokens.color.border,
    borderRadius: tokens.radius,
    padding: tokens.space.md,
    backgroundColor: tokens.color.surface,
    minHeight: tokens.touch,
    justifyContent: 'center',
  },
  body: {
    color: tokens.color.text,
    fontSize: tokens.font.body,
    lineHeight: tokens.font.line,
  },
});
