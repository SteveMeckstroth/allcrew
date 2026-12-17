import { Link, Stack } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { tokens } from '@/src/theme/tokens';

export default function NotFoundScreen() {
  return (
    <>
      <Stack.Screen options={{ title: 'Not found' }} />
      <View style={styles.container}>
        <Text accessibilityRole="header" style={styles.title}>
          This screen does not exist.
        </Text>
        <Link href="/" style={styles.link}>
          <Text style={styles.linkText}>Go to Timeline</Text>
        </Link>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'flex-start',
    justifyContent: 'center',
    padding: tokens.space.lg,
    backgroundColor: tokens.color.background,
    gap: tokens.space.md,
  },
  title: {
    color: tokens.color.text,
    fontSize: tokens.font.title,
    fontWeight: '800',
  },
  link: {
    minHeight: tokens.touch,
    justifyContent: 'center',
  },
  linkText: {
    color: tokens.color.accent,
    fontSize: tokens.font.body,
    fontWeight: '800',
    textDecorationLine: 'underline',
  },
});
