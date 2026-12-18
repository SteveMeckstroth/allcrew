import { useEffect, useState } from 'react';
import { Redirect } from 'expo-router';
import { StyleSheet, Text } from 'react-native';
import { HealthCard } from '@/src/components/HealthCard';
import { Screen } from '@/src/components/Screen';
import { Banner, Button, ChoiceGroup, Field } from '@/src/components/ui';
import { explain } from '@/src/api/errors';
import { useAuth } from '@/src/context/AuthContext';
import { ROLE_OPTIONS, roleLabel } from '@/src/model/directory';
import type { Role } from '@/src/api/types';
import { symbols } from '@/src/theme/symbols';
import { tokens } from '@/src/theme/tokens';

type Mode = 'sign-in' | 'sign-up';

export default function SignInScreen() {
  const { user, notice, health, checkHealth, signIn, signUp } = useAuth();
  const [mode, setMode] = useState<Mode>('sign-in');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<Role>('parent');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void checkHealth();
  }, [checkHealth]);

  if (user) return <Redirect href="/" />;

  async function submit() {
    setError(null);
    if (!email.trim().includes('@')) {
      setError('Enter an email address.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    if (mode === 'sign-up' && name.trim().length === 0) {
      setError('Enter your name.');
      return;
    }
    setBusy(true);
    try {
      if (mode === 'sign-up') await signUp({ name, email, password, role });
      else await signIn(email, password);
    } catch (caught) {
      setError(explain(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen lead="Sign in, or create a coach/leader or parent account. AllCrew keeps coaches free. Parents start on the Free tier: 1 organization and 1 child.">
      <Text accessibilityRole="header" style={styles.title}>
        AllCrew
      </Text>
      <HealthCard health={health} />
      {notice ? <Banner symbol={symbols.warning} title="Signed out on this device" body={notice} /> : null}
      <ChoiceGroup
        label="Account action"
        value={mode}
        onChange={setMode}
        options={[
          { value: 'sign-in', label: 'Sign in' },
          { value: 'sign-up', label: 'Create account' },
        ]}
      />
      {mode === 'sign-up' ? (
        <>
          <Field
            label="Name"
            value={name}
            onChangeText={setName}
            placeholder="Jordan Parent"
            autoCapitalize="words"
            textContentType="name"
            autoComplete="name"
          />
          <ChoiceGroup label="Role" value={role} onChange={setRole} options={ROLE_OPTIONS} />
          <Text style={styles.hint}>You are creating a {roleLabel(role)} account.</Text>
        </>
      ) : null}
      <Field
        label="Email"
        value={email}
        onChangeText={setEmail}
        placeholder="you@family.test"
        keyboardType="email-address"
        inputMode="email"
        textContentType="emailAddress"
        autoComplete="email"
      />
      <Field
        label="Password"
        value={password}
        onChangeText={setPassword}
        placeholder="At least 8 characters"
        hint="At least 8 characters."
        secureTextEntry
        textContentType={mode === 'sign-up' ? 'newPassword' : 'password'}
        autoComplete={mode === 'sign-up' ? 'new-password' : 'password'}
      />
      {error ? <Banner symbol={symbols.warning} title="Could not continue" body={error} /> : null}
      <Button
        label={mode === 'sign-up' ? 'Create account' : 'Sign in'}
        symbol={symbols.person}
        busy={busy}
        onPress={() => void submit()}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: {
    color: tokens.color.text,
    fontSize: tokens.font.title,
    fontWeight: '800',
  },
  hint: {
    color: tokens.color.text,
    fontSize: tokens.font.caption,
    lineHeight: 22,
    fontWeight: '700',
  },
});
