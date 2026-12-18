import { useState } from 'react';
import { Share, StyleSheet, Text, View } from 'react-native';
import { CopyLine } from '@/src/components/CopyLine';
import { HealthCard } from '@/src/components/HealthCard';
import { InfoCard, Screen } from '@/src/components/Screen';
import { Badge, Banner, Button, ChoiceGroup, Disclosure, Field, Meta, UpgradeLink } from '@/src/components/ui';
import { explain, isUpgradeError } from '@/src/api/errors';
import type { OrganizationType } from '@/src/api/types';
import { useAuth } from '@/src/context/AuthContext';
import { useCrew } from '@/src/context/CrewContext';
import { useRefreshOnFocus } from '@/src/hooks/useRefreshOnFocus';
import {
  accessLabel,
  labelFor,
  leadsOrganization,
  membershipLabel,
  ORGANIZATION_OPTIONS,
  parentInOrganization,
  roleLabel,
} from '@/src/model/directory';
import { validateDate } from '@/src/model/format';
import { symbols } from '@/src/theme/symbols';
import { tokens } from '@/src/theme/tokens';

interface IssuedCode {
  id: string;
  title: string;
  code: string;
  detail: string;
}

export default function FamilyScreen() {
  const { user, health, signOut } = useAuth();
  const crew = useCrew();
  useRefreshOnFocus();
  const [error, setError] = useState<string | null>(null);
  const [upgrade, setUpgrade] = useState(false);
  const [busy, setBusy] = useState(false);
  const [codes, setCodes] = useState<IssuedCode[]>([]);

  if (!user) return null;
  const leaderOrgs = crew.myOrgs.filter(leadsOrganization);
  const parentOrgs = crew.myOrgs.filter(parentInOrganization);
  const leads = leaderOrgs.length > 0;
  const parents = parentOrgs.length > 0 || crew.linkedChildren.length > 0 || user.role === 'parent';
  const accountBadge = leads && parents ? 'Coach and parent on this account' : leads ? 'Coach/Leader' : 'Parent';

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

  function remember(title: string, code: string, detail: string) {
    setCodes((current) => [{ id: `${code}-${current.length}`, title, code, detail }, ...current].slice(0, 6));
  }

  return (
    <Screen
      lead="Leaders add kids to the roster and share a single-use code. Parents, grandparents, guardians, and helpers redeem that code. One account can lead an organization and be linked to a child."
      refreshing={crew.refreshing}
      onRefresh={() => void crew.refresh()}
    >
      <HealthCard health={health} />
      <Badge symbol={leads ? symbols.person : symbols.tag} label={accountBadge} />
      {parents && !leads ? <Badge symbol={crew.pro ? symbols.check : symbols.tag} label={crew.pro ? 'AllCrew Pro active' : 'Free tier'} /> : null}
      <Text style={styles.identity}>
        {user.name} · {roleLabel(user.role)} account
      </Text>
      <Button label="Sign out" symbol={symbols.logout} tone="secondary" onPress={() => void signOut()} />
      {crew.refreshError ? <Banner symbol={symbols.warning} title="Could not refresh" body={crew.refreshError} /> : null}
      {error ? <Banner symbol={symbols.warning} title="Needs attention" body={error} /> : null}
      {upgrade ? <UpgradeLink label="Upgrade to AllCrew Pro" /> : null}

      <Text accessibilityRole="header" style={styles.header}>
        Organizations
      </Text>
      {crew.myOrgs.length === 0 ? (
        <InfoCard
          symbol={symbols.group}
          title="No organizations yet"
          body="Create one organization on the free coach sandbox, or redeem a family or leader invite code."
        />
      ) : (
        crew.myOrgs.map((org) => (
          <View key={org.id} style={styles.card}>
            <Text style={styles.cardTitle}>{org.name}</Text>
            <Badge symbol={symbols.group} label={labelFor(ORGANIZATION_OPTIONS, org.type)} />
            <Badge symbol={leadsOrganization(org) ? symbols.person : symbols.check} label={membershipLabel(org)} />
            {leadsOrganization(org) ? <Meta symbol={symbols.info} label={accessLabel(org.access)} /> : null}
          </View>
        ))
      )}

      <RedeemForm busy={busy} onRedeem={(code) => run(() => crew.redeemInvite(code))} />
      <CreateOrgForm busy={busy} onCreate={(name, type) => run(() => crew.createOrganization({ name, type }).then(() => undefined))} />

      {leads ? (
        <>
          <Text accessibilityRole="header" style={styles.header}>
            Roster
          </Text>
          {crew.roster.length === 0 ? (
            <InfoCard symbol={symbols.person} title="No children on the roster" body="Add a child here, then generate a single-use family code for each adult who should see that child." />
          ) : (
            crew.roster.map((child) => {
              const org = crew.myOrgs.find((item) => item.id === child.organizationId);
              return (
                <View key={child.id} style={styles.card}>
                  <Text style={styles.cardTitle}>{child.name}</Text>
                  <Badge symbol={symbols.person} label={`Born ${child.birthDate}`} />
                  <Text style={styles.body}>{org ? org.name : 'Organization'}</Text>
                </View>
              );
            })
          )}
          <AddRosterForm
            busy={busy}
            orgs={leaderOrgs.map((org) => ({ value: org.id, label: org.name }))}
            onAdd={(organizationId, name, birthDate) => run(() => crew.addRosterChild({ organizationId, name, birthDate }))}
          />
          <FamilyInviteForm
            busy={busy}
            children={crew.roster.map((child) => ({
              value: child.id,
              label: `${child.name} · ${crew.myOrgs.find((org) => org.id === child.organizationId)?.name ?? 'Roster'}`,
              organizationId: child.organizationId,
            }))}
            onInvite={async (organizationId, childId, childLabel) => {
              const invite = await crew.createFamilyInvite(organizationId, childId);
              remember(`Family code for ${childLabel}`, invite.code, 'Single use. One child. Up to 4 adults.');
            }}
          />
          <LeaderInviteForm
            busy={busy}
            orgs={leaderOrgs.map((org) => ({ value: org.id, label: org.name }))}
            onInvite={async (organizationId, orgLabel) => {
              const invite = await crew.createLeaderInvite(organizationId);
              remember(`Leader code for ${orgLabel}`, invite.code, 'Single use. Full leader access.');
            }}
          />
        </>
      ) : null}

      {parents ? (
        <>
          <Text accessibilityRole="header" style={styles.header}>
            Your children
          </Text>
          {crew.linkedChildren.length === 0 ? (
            <InfoCard
              symbol={symbols.person}
              title="No children linked"
              body="Redeem a family invite code from a leader or from another adult who is already linked to the child."
            />
          ) : (
            crew.linkedChildren.map((child) => {
              const org = crew.myOrgs.find((item) => item.id === child.organizationId);
              return (
                <View key={child.id} style={styles.card}>
                  <Text style={styles.cardTitle}>{child.name}</Text>
                  <Badge symbol={symbols.person} label={`Born ${child.birthDate}`} />
                  <Text style={styles.body}>{org ? org.name : 'Organization'}</Text>
                  <Button
                    label="Invite another adult"
                    symbol={symbols.share}
                    tone="secondary"
                    busy={busy}
                    onPress={() => {
                      void run(async () => {
                        const invite = await crew.createFamilyInvite(child.organizationId, child.id);
                        remember(`Family code for ${child.name}`, invite.code, 'For a second parent, grandparent, guardian, or helper.');
                      });
                    }}
                  />
                </View>
              );
            })
          )}
        </>
      ) : null}

      {codes.length > 0 ? (
        <>
          <Text accessibilityRole="header" style={styles.header}>
            Invite codes
          </Text>
          {codes.map((issued) => (
            <View key={issued.id} style={styles.card}>
              <Text style={styles.cardTitle}>{issued.title}</Text>
              <Text style={styles.body}>{issued.detail}</Text>
              <CopyLine label="Invite code" value={issued.code} prominent />
              <Button
                label="Share invite code"
                symbol={symbols.share}
                tone="secondary"
                onPress={() => {
                  void Share.share({ message: `${issued.title}. Code: ${issued.code}. ${issued.detail}` }).catch(() => undefined);
                }}
              />
            </View>
          ))}
        </>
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
      <Text style={styles.body}>The free sandbox is 1 organization, 2 leaders, and 5 children. It does not expire.</Text>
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

function RedeemForm({ busy, onRedeem }: { busy: boolean; onRedeem: (code: string) => Promise<boolean> }) {
  const [code, setCode] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  return (
    <Disclosure symbol={symbols.add} title="Redeem an invite code">
      <Field
        label="Invite code"
        value={code}
        onChangeText={(value) => setCode(value.toUpperCase().replace(/\s/g, '').slice(0, 6))}
        placeholder="AB23CD"
        hint="A family code links you to one child. A leader code gives full leader access. Each code works once."
        autoCapitalize="characters"
      />
      {localError ? <Banner symbol={symbols.warning} title="Check the code" body={localError} /> : null}
      <Button
        label="Redeem code"
        symbol={symbols.group}
        busy={busy}
        onPress={() => {
          if (code.length !== 6) {
            setLocalError('Invite codes are 6 characters.');
            return;
          }
          setLocalError(null);
          void onRedeem(code).then((ok) => {
            if (ok) setCode('');
          });
        }}
      />
    </Disclosure>
  );
}

function AddRosterForm({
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
    <Disclosure symbol={symbols.person} title="Add a roster child">
      {orgs.length === 1 ? (
        <Text style={styles.body}>Organization: {orgs[0]?.label}</Text>
      ) : (
        <ChoiceGroup label="Organization" value={selected} onChange={setOrganizationId} options={orgs} />
      )}
      <Field label="Child name" value={name} onChangeText={setName} placeholder="Sam" autoCapitalize="words" />
      <Field label="Birth date" value={birthDate} onChangeText={setBirthDate} placeholder="2016-04-02" hint="Use YYYY-MM-DD." />
      {localError ? <Banner symbol={symbols.warning} title="Check the child" body={localError} /> : null}
      <Button
        label="Add child to roster"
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
    </Disclosure>
  );
}

function FamilyInviteForm({
  busy,
  children,
  onInvite,
}: {
  busy: boolean;
  children: { value: string; label: string; organizationId: string }[];
  onInvite: (organizationId: string, childId: string, childLabel: string) => Promise<void>;
}) {
  const [childId, setChildId] = useState(children[0]?.value ?? '');
  const [localError, setLocalError] = useState<string | null>(null);
  const selected = children.find((child) => child.value === (childId || children[0]?.value));
  return (
    <Disclosure symbol={symbols.share} title="Family invite code">
      {children.length === 0 ? (
        <Text style={styles.body}>Add a roster child before creating a family code.</Text>
      ) : (
        <>
          <ChoiceGroup
            label="Child"
            value={selected?.value ?? ''}
            onChange={setChildId}
            options={children.map((child) => ({ value: child.value, label: child.label }))}
          />
          <Text style={styles.body}>The code is tied to this child and can be redeemed once.</Text>
          {localError ? <Banner symbol={symbols.warning} title="Could not create the code" body={localError} /> : null}
          <Button
            label="Generate family code"
            symbol={symbols.add}
            busy={busy}
            onPress={() => {
              if (!selected) {
                setLocalError('Choose a child.');
                return;
              }
              setLocalError(null);
              void onInvite(selected.organizationId, selected.value, selected.label).catch((caught: unknown) => {
                setLocalError(explain(caught));
              });
            }}
          />
        </>
      )}
    </Disclosure>
  );
}

function LeaderInviteForm({
  busy,
  orgs,
  onInvite,
}: {
  busy: boolean;
  orgs: { value: string; label: string }[];
  onInvite: (organizationId: string, orgLabel: string) => Promise<void>;
}) {
  const [organizationId, setOrganizationId] = useState(orgs[0]?.value ?? '');
  const [localError, setLocalError] = useState<string | null>(null);
  const selected = orgs.find((org) => org.value === (organizationId || orgs[0]?.value));
  return (
    <Disclosure symbol={symbols.person} title="Leader invite code">
      {orgs.length > 1 ? <ChoiceGroup label="Organization" value={selected?.value ?? ''} onChange={setOrganizationId} options={orgs} /> : <Text style={styles.body}>Organization: {orgs[0]?.label}</Text>}
      <Text style={styles.body}>The code grants full leader access and can be redeemed once.</Text>
      {localError ? <Banner symbol={symbols.warning} title="Could not create the code" body={localError} /> : null}
      <Button
        label="Generate leader code"
        symbol={symbols.add}
        busy={busy}
        onPress={() => {
          if (!selected) return;
          setLocalError(null);
          void onInvite(selected.value, selected.label).catch((caught: unknown) => setLocalError(explain(caught)));
        }}
      />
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
