import { useEffect, useState } from 'react';
import { Share, StyleSheet, Text, View } from 'react-native';
import { CopyLine } from '@/src/components/CopyLine';
import { HealthCard } from '@/src/components/HealthCard';
import { InfoCard, Screen } from '@/src/components/Screen';
import { Badge, Banner, Button, ChoiceGroup, Disclosure, Field, UpgradeLink } from '@/src/components/ui';
import { explain, isUpgradeError } from '@/src/api/errors';
import { useAuth } from '@/src/context/AuthContext';
import { useCrew } from '@/src/context/CrewContext';
import { useRefreshOnFocus } from '@/src/hooks/useRefreshOnFocus';
import { labelFor, ORGANIZATION_OPTIONS, roleLabel } from '@/src/model/directory';
import { validateDate } from '@/src/model/format';
import type { OrganizationType } from '@/src/api/types';
import { symbols } from '@/src/theme/symbols';
import { tokens } from '@/src/theme/tokens';

export default function FamilyScreen() {
  const { user, health, signOut } = useAuth();
  const { pro, refreshing, refreshError, refresh, myOrgs, myChildren, createOrganization, joinOrganization, linkChild } = useCrew();
  useRefreshOnFocus();
  const [error, setError] = useState<string | null>(null);
  const [upgrade, setUpgrade] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (pro) {
      setError(null);
      setUpgrade(false);
    }
  }, [pro]);

  if (!user) return null;
  const parent = user.role === 'parent';

  async function run(action: () => Promise<void>): Promise<boolean> {
    setError(null);
    setUpgrade(false);
    setBusy(true);
    try {
      await action();
      return true;
    } catch (caught) {
      setError(explain(caught));
      setUpgrade(isUpgradeError(caught));
      return false;
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen
      lead={
        parent
          ? 'Join with a 6-character invite code, then add your child. The Free tier covers 1 organization and 1 child.'
          : 'Create a studio, team, troop, or club. Share the 6-character invite code with parents.'
      }
      refreshing={refreshing}
      onRefresh={() => void refresh()}
    >
      <HealthCard health={health} />
      <Badge
        symbol={parent ? (pro ? symbols.check : symbols.tag) : symbols.person}
        label={parent ? (pro ? 'AllCrew Pro active' : 'Free tier') : 'Coach/Leader · full access'}
      />
      <Text style={styles.identity}>
        {user.name} · {roleLabel(user.role)}
      </Text>
      <Button label="Sign out" symbol={symbols.logout} tone="secondary" onPress={() => void signOut()} />
      {refreshError ? <Banner symbol={symbols.warning} title="Could not refresh" body={refreshError} /> : null}
      {error ? <Banner symbol={symbols.warning} title="Needs attention" body={error} /> : null}
      {upgrade ? <UpgradeLink label="Upgrade to AllCrew Pro" /> : null}

      <Text accessibilityRole="header" style={styles.header}>
        Organizations
      </Text>
      {myOrgs.length === 0 ? (
        <InfoCard
          symbol={symbols.group}
          title="No organizations yet"
          body={
            parent
              ? 'Enter the invite code from a coach or leader. Joining again with the same code is safe if you already belong.'
              : 'Create the first organization. Parents use the invite code to join.'
          }
        />
      ) : (
        myOrgs.map((org) => (
          <View key={org.id} style={styles.card}>
            <Text style={styles.cardTitle}>{org.name}</Text>
            <Badge symbol={symbols.group} label={labelFor(ORGANIZATION_OPTIONS, org.type)} />
            <CopyLine label="Invite code" value={org.inviteCode} prominent />
            <Button
              label="Share invite code"
              symbol={symbols.share}
              tone="secondary"
              onPress={() => {
                void Share.share({
                  message: `Join ${org.name} on AllCrew. Invite code: ${org.inviteCode}`,
                }).catch(() => undefined);
              }}
            />
          </View>
        ))
      )}

      {parent ? (
        <JoinForm busy={busy} onJoin={(code) => run(() => joinOrganization(code).then(() => undefined))} />
      ) : (
        <CreateOrgForm busy={busy} onCreate={(name, type) => run(() => createOrganization({ name, type }).then(() => undefined))} />
      )}

      <Text accessibilityRole="header" style={styles.header}>
        Children
      </Text>
      {myChildren.length === 0 ? (
        <InfoCard
          symbol={symbols.person}
          title={parent ? 'No children linked' : 'No children on this phone yet'}
          body={
            parent
              ? 'Add your child after you join an organization. You will get a child id the coach can use when assigning a routine, patrol, or sub-group.'
              : 'Parents add their own children. When a parent uses this phone, the child shows up here so you can assign them. On another phone, paste the child id.'
          }
        />
      ) : (
        myChildren.map((child) => {
          const org = myOrgs.find((item) => item.id === child.organizationId);
          return (
            <View key={child.id} style={styles.card}>
              <Text style={styles.cardTitle}>{child.name}</Text>
              <Badge symbol={symbols.person} label={`Born ${child.birthDate}`} />
              <Text style={styles.body}>{org ? org.name : 'Organization'}</Text>
              <CopyLine label="Child id" value={child.id} />
            </View>
          );
        })
      )}
      {parent ? (
        <AddChildForm
          busy={busy}
          orgs={myOrgs.map((org) => ({ value: org.id, label: org.name }))}
          onAdd={(organizationId, name, birthDate) => run(() => linkChild({ organizationId, name, birthDate }))}
        />
      ) : null}
    </Screen>
  );
}

function CreateOrgForm({ busy, onCreate }: { busy: boolean; onCreate: (name: string, type: OrganizationType) => Promise<boolean> }) {
  const [name, setName] = useState('');
  const [type, setType] = useState<OrganizationType>('dance_cheer_studio');
  const [localError, setLocalError] = useState<string | null>(null);
  return (
    <Disclosure symbol={symbols.add} title="Create an organization">
      <Field label="Organization name" value={name} onChangeText={setName} placeholder="Northstar Dance" autoCapitalize="words" />
      <ChoiceGroup label="Organization type" value={type} onChange={setType} options={ORGANIZATION_OPTIONS} />
      {localError ? <Banner symbol={symbols.warning} title="Check the organization" body={localError} /> : null}
      <Button
        label="Create organization"
        symbol={symbols.add}
        busy={busy}
        onPress={() => {
          if (!name.trim()) {
            setLocalError('Enter the organization name.');
            return;
          }
          setLocalError(null);
          void onCreate(name.trim(), type).then((ok) => {
            if (ok) setName('');
          });
        }}
      />
    </Disclosure>
  );
}

function JoinForm({ busy, onJoin }: { busy: boolean; onJoin: (code: string) => Promise<boolean> }) {
  const [code, setCode] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  return (
    <Disclosure symbol={symbols.add} title="Join with an invite code">
      <Field
        label="Invite code"
        value={code}
        onChangeText={(value) => setCode(value.toUpperCase().replace(/\s/g, '').slice(0, 6))}
        placeholder="AB23CD"
        hint="6 characters from the coach or leader."
        autoCapitalize="characters"
      />
      {localError ? <Banner symbol={symbols.warning} title="Check the code" body={localError} /> : null}
      <Button
        label="Join organization"
        symbol={symbols.group}
        busy={busy}
        onPress={() => {
          if (code.length !== 6) {
            setLocalError('Invite codes are 6 characters.');
            return;
          }
          setLocalError(null);
          void onJoin(code).then((ok) => {
            if (ok) setCode('');
          });
        }}
      />
    </Disclosure>
  );
}

function AddChildForm({
  busy,
  orgs,
  onAdd,
}: {
  busy: boolean;
  orgs: { value: string; label: string }[];
  onAdd: (organizationId: string, name: string, birthDate: string) => Promise<boolean>;
}) {
  const [organizationId, setOrganizationId] = useState(orgs[0]?.value ?? '');
  const [name, setName] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const selected = organizationId || orgs[0]?.value || '';
  return (
    <Disclosure symbol={symbols.person} title="Add a child">
      {orgs.length === 0 ? (
        <Text style={styles.body}>Join an organization before adding a child.</Text>
      ) : (
        <>
          {orgs.length === 1 ? (
            <Text style={styles.body}>Organization: {orgs[0]?.label}</Text>
          ) : (
            <ChoiceGroup label="Organization" value={selected} onChange={setOrganizationId} options={orgs} />
          )}
          <Field label="Child name" value={name} onChangeText={setName} placeholder="Sam" autoCapitalize="words" />
          <Field label="Birth date" value={birthDate} onChangeText={setBirthDate} placeholder="2016-04-02" hint="Use YYYY-MM-DD." />
          {localError ? <Banner symbol={symbols.warning} title="Check the child" body={localError} /> : null}
          <Button
            label="Add child"
            symbol={symbols.add}
            busy={busy}
            onPress={() => {
              const dateError = validateDate(birthDate, 'Birth date');
              if (!name.trim() || !selected || dateError) {
                setLocalError(dateError ?? 'Enter the child name and organization.');
                return;
              }
              setLocalError(null);
              void onAdd(selected, name.trim(), birthDate).then((ok) => {
                if (!ok) return;
                setName('');
                setBirthDate('');
              });
            }}
          />
        </>
      )}
    </Disclosure>
  );
}

const styles = StyleSheet.create({
  header: {
    color: tokens.color.text,
    fontSize: tokens.font.section,
    fontWeight: '800',
  },
  identity: {
    color: tokens.color.text,
    fontSize: tokens.font.body,
    lineHeight: tokens.font.line,
  },
  card: {
    backgroundColor: tokens.color.surface,
    borderColor: tokens.color.border,
    borderWidth: 2,
    borderRadius: tokens.radius,
    padding: tokens.space.md,
    gap: tokens.space.sm,
  },
  cardTitle: {
    color: tokens.color.text,
    fontSize: tokens.font.section,
    fontWeight: '800',
  },
  body: {
    color: tokens.color.text,
    fontSize: tokens.font.body,
    lineHeight: tokens.font.line,
  },
});
