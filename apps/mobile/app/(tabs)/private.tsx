import { Link } from 'expo-router';
import { Pressable, StyleSheet, Text } from 'react-native';
import { SymbolView } from 'expo-symbols';
import { InfoCard, Screen } from '@/src/components/Screen';
import { tokens } from '@/src/theme/tokens';

export default function PrivateScreen() {
  return (
    <Screen lead="Coaches post open 1-on-1 times in a room. You book one child and name who is driving. A coach, a room, or a child cannot be double-booked.">
      <InfoCard
        symbol={{ ios: 'person.fill', android: 'person', web: 'person' }}
        title="No open times"
        body="If the same driver is assigned to two overlapping sessions, AllCrew keeps both bookings and labels them Overlapping driver."
      />
      <Link href="/paywall" asChild>
        <Pressable accessibilityRole="button" accessibilityLabel="See AllCrew Pro" style={styles.button}>
          <SymbolView name={{ ios: 'tag.fill', android: 'sell', web: 'sell' }} tintColor={tokens.color.accentText} size={22} />
          <Text style={styles.buttonText}>See AllCrew Pro</Text>
        </Pressable>
      </Link>
    </Screen>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: tokens.touch,
    backgroundColor: tokens.color.accent,
    borderRadius: tokens.radius,
    paddingHorizontal: tokens.space.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: tokens.space.sm,
  },
  buttonText: {
    color: tokens.color.accentText,
    fontSize: tokens.font.button,
    fontWeight: '800',
  },
});
