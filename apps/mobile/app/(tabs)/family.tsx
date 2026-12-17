import { Link } from 'expo-router';
import { Pressable, StyleSheet, Text } from 'react-native';
import { SymbolView } from 'expo-symbols';
import { InfoCard, Screen } from '@/src/components/Screen';
import { tokens } from '@/src/theme/tokens';

export default function FamilyScreen() {
  return (
    <Screen lead="Your children, the organizations they belong to, and who is driving them. The Free tier covers 1 organization and 1 child.">
      <InfoCard
        symbol={{ ios: 'person.2.fill', android: 'group', web: 'group' }}
        title="No children linked"
        body="Join with a 6-character invite code from a coach or leader, then link your child. AllCrew Pro adds more children, more organizations, and the full family timeline."
      />
      <Link href="/paywall" asChild>
        <Pressable accessibilityRole="button" accessibilityLabel="Compare Free and AllCrew Pro" style={styles.button}>
          <SymbolView
            name={{ ios: 'person.2.fill', android: 'group', web: 'group' }}
            tintColor={tokens.color.text}
            size={22}
          />
          <Text style={styles.buttonText}>Compare Free and AllCrew Pro</Text>
        </Pressable>
      </Link>
    </Screen>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: tokens.touch,
    backgroundColor: tokens.color.background,
    borderColor: tokens.color.border,
    borderWidth: 2,
    borderRadius: tokens.radius,
    paddingHorizontal: tokens.space.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: tokens.space.sm,
  },
  buttonText: {
    color: tokens.color.text,
    fontSize: tokens.font.button,
    fontWeight: '800',
    flexShrink: 1,
  },
});
