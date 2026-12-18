import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { InfoCard, Screen } from '@/src/components/Screen';
import { Badge, Banner, Button, ChoiceGroup, Disclosure, Field, Meta, UpgradeLink } from '@/src/components/ui';
import { explain, isUpgradeError } from '@/src/api/errors';
import type { PrivateSessionView } from '@/src/api/types';
import { useAuth } from '@/src/context/AuthContext';
import { useCrew } from '@/src/context/CrewContext';
import { useRefreshOnFocus } from '@/src/hooks/useRefreshOnFocus';
import { leadsOrganization } from '@/src/model/directory';
import { formatWhen, todayInput, validateRange } from '@/src/model/format';
import { symbols } from '@/src/theme/symbols';
import { tokens } from '@/src/theme/tokens';

export default function PrivateScreen() {
  const { user } = useAuth();
  const crew = useCrew();
  useRefreshOnFocus();
  const [error, setError] = useState<string | null>(null);
  const [upgrade, setUpgrade] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!user) return null;
  const leaderOrgs = crew.myOrgs.filter(leadsOrganization);
  const canBook = crew.linkedChildren.length > 0;
  const rows = crew.myOrgs.flatMap((org) => (crew.sessions[org.id] ?? []).map((session) => ({ orgName: org.name, session })));

  async function run(action: () => Promise<void>): Promise<string | null> {
    setError(null);
    setUpgrade(false);
    setBusy(true);
    try {
      await action();
      return null;
    } catch (caught) {
      const message = explain(caught);
      setError(message);
      setUpgrade(isUpgradeError(caught));
      return message;
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen
      lead="Coaches post open 1-on-1 times in a room. A parent with AllCrew Pro books one child and names the driver. A coach, a room, or a child cannot be double-booked."
      refreshing={crew.refreshing}
      onRefresh={() => void crew.refresh()}
    >
      {crew.refreshError ? <Banner symbol={symbols.warning} title="Could not refresh" body={crew.refreshError} /> : null}
      {error ? (
        <Banner symbol={symbols.warning} title="Could not save" body={error}>
          {upgrade ? <UpgradeLink label="Upgrade to AllCrew Pro" /> : null}
        </Banner>
      ) : null}
      {canBook && !crew.pro && user.role === 'parent' ? (
        <Banner symbol={symbols.tag} title="AllCrew Pro required" body="Private sessions require AllCrew Pro. You can still see open times.">
          <UpgradeLink label="Start the free trial" />
        </Banner>
      ) : null}
      {canBook && !crew.pro && user.role === 'coach' ? (
        <Banner symbol={symbols.tag} title="AllCrew Pro required" body="A linked coach books a private session with paid AllCrew Pro or a waived coach seat. A free trial does not unlock it." />
      ) : null}
      {rows.length === 0 ? (
        <InfoCard
          symbol={symbols.person}
          title="No open times"
          body="If the same driver is assigned to two overlapping sessions, AllCrew keeps both bookings and labels them Overlapping driver."
        />
      ) : (
        rows.map(({ orgName, session }) => (
          <SessionCard
            key={session.id}
            orgName={orgName}
            session={session}
            parent={canBook}
            busy={busy}
            children={crew.linkedChildren
              .filter((child) => child.organizationId === session.organizationId)
              .map((child) => ({ value: child.id, label: child.name }))}
            onBook={(childId, driverName) => run(() => crew.bookPrivateSession(session.id, childId, driverName).then(() => undefined))}
          />
        ))
      )}
      {leaderOrgs.length > 0 || crew.myOrgs.length === 0 ? (
        <PostForm
          busy={busy}
          orgs={leaderOrgs.map((org) => ({ value: org.id, label: org.name }))}
          onSubmit={(input) => run(() => crew.postPrivateSession(input))}
        />
      ) : null}
    </Screen>
  );
}

function SessionCard({
  orgName,
  session,
  parent,
  busy,
  children,
  onBook,
}: {
  orgName: string;
  session: PrivateSessionView;
  parent: boolean;
  busy: boolean;
  children: { value: string; label: string }[];
  onBook: (childId: string, driverName: string) => Promise<string | null>;
}) {
  const [childId, setChildId] = useState(children[0]?.value ?? '');
  const [driverName, setDriverName] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const selected = childId || children[0]?.value || '';
  const open = session.status === 'open' && !session.booking;
  return (
    <View style={styles.card}>
      <Text style={styles.title}>{orgName}</Text>
      <Badge symbol={open ? symbols.circle : symbols.check} label={open ? 'Open' : 'Booked'} />
      <Meta symbol={symbols.clock} label={formatWhen(session.startsAt, session.endsAt)} />
      <Meta symbol={symbols.pin} label={`Room: ${session.roomName}`} />
      <Meta symbol={symbols.person} label={`Coach: ${session.coachName}`} />
      {session.booking ? (
        <>
          <Meta symbol={symbols.person} label={`Child: ${session.booking.childName}`} />
          <Meta symbol={symbols.car} label={`Driver: ${session.booking.driverName}`} />
          {session.booking.driverOverlap ? <Badge symbol={symbols.car} label="Overlapping driver" /> : null}
        </>
      ) : null}
      {parent && open ? (
        <>
          {children.length === 0 ? (
            <Text style={styles.body}>Add your child on the Family tab before booking.</Text>
          ) : children.length === 1 ? (
            <Meta symbol={symbols.person} label={children[0]?.label ?? 'Child'} />
          ) : (
            <ChoiceGroup label="Child" value={selected} onChange={setChildId} options={children} />
          )}
          <Field label="Driver name" value={driverName} onChangeText={setDriverName} placeholder="Jordan Parent" autoCapitalize="words" />
          {localError ? <Banner symbol={symbols.warning} title="Could not book" body={localError} /> : null}
          <Button
            label="Book this time"
            symbol={symbols.add}
            busy={busy}
            onPress={() => {
              if (!selected || !driverName.trim()) {
                setLocalError('Choose your child and enter the driver name.');
                return;
              }
              setLocalError(null);
              void onBook(selected, driverName.trim()).then((message) => {
                if (message) setLocalError(message);
                else setDriverName('');
              });
            }}
          />
        </>
      ) : null}
    </View>
  );
}

function PostForm({
  busy,
  orgs,
  onSubmit,
}: {
  busy: boolean;
  orgs: { value: string; label: string }[];
  onSubmit: (input: { organizationId: string; date: string; start: string; end: string; roomName: string }) => Promise<string | null>;
}) {
  const [organizationId, setOrganizationId] = useState(orgs[0]?.value ?? '');
  const [date, setDate] = useState(todayInput());
  const [start, setStart] = useState('15:00');
  const [end, setEnd] = useState('15:45');
  const [roomName, setRoomName] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const selected = organizationId || orgs[0]?.value || '';
  if (orgs.length === 0) {
    return <InfoCard symbol={symbols.add} title="Create an organization first" body="Post 1-on-1 times after the organization exists on the Family tab." />;
  }
  return (
    <Disclosure symbol={symbols.add} title="Post an open session">
      {orgs.length > 1 ? <ChoiceGroup label="Organization" value={selected} onChange={setOrganizationId} options={orgs} /> : <Text style={styles.body}>Organization: {orgs[0]?.label}</Text>}
      <Field label="Date" value={date} onChangeText={setDate} placeholder="2026-05-04" hint="YYYY-MM-DD" />
      <Field label="Start" value={start} onChangeText={setStart} placeholder="15:00" hint="HH:mm" />
      <Field label="End" value={end} onChangeText={setEnd} placeholder="15:45" hint="HH:mm" />
      <Field label="Room or space" value={roomName} onChangeText={setRoomName} placeholder="Studio A" autoCapitalize="words" />
      {localError ? <Banner symbol={symbols.warning} title="Could not post" body={localError} /> : null}
      <Button
        label="Post open session"
        symbol={symbols.add}
        busy={busy}
        onPress={() => {
          const range = validateRange(date, start, end);
          if (!selected || !roomName.trim() || range) {
            setLocalError(range ?? 'Enter the room or space.');
            return;
          }
          setLocalError(null);
          void onSubmit({ organizationId: selected, date, start, end, roomName: roomName.trim() }).then((message) => {
            if (message) setLocalError(message);
            else setRoomName('');
          });
        }}
      />
    </Disclosure>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: tokens.color.surface,
    borderColor: tokens.color.border,
    borderWidth: 2,
    borderRadius: tokens.radius,
    padding: tokens.space.md,
    gap: tokens.space.sm,
  },
  title: {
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
