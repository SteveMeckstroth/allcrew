import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SymbolView } from 'expo-symbols';
import { CopyLine } from '@/src/components/CopyLine';
import { InfoCard, Screen } from '@/src/components/Screen';
import { Badge, Banner, Button, ChoiceGroup, Disclosure, Field, Meta } from '@/src/components/ui';
import { explain } from '@/src/api/errors';
import type { ChecklistCategory, ChecklistOwnerType, EventKind, SubgroupKind } from '@/src/api/types';
import { useAuth } from '@/src/context/AuthContext';
import { useCrew } from '@/src/context/CrewContext';
import { useRefreshOnFocus } from '@/src/hooks/useRefreshOnFocus';
import {
  CHECKLIST_OPTIONS,
  EVENT_OPTIONS,
  SUBGROUP_OPTIONS,
  labelFor,
  type StoredChecklist,
} from '@/src/model/directory';
import { formatWhen, linesOf, todayInput, validateRange } from '@/src/model/format';
import { symbols } from '@/src/theme/symbols';
import { tokens } from '@/src/theme/tokens';

export default function EventsScreen() {
  const { user } = useAuth();
  const crew = useCrew();
  useRefreshOnFocus();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!user) return null;
  const coach = user.role === 'coach';

  async function run(action: () => Promise<void>): Promise<boolean> {
    setError(null);
    setBusy(true);
    try {
      await action();
      return true;
    } catch (caught) {
      setError(explain(caught));
      return false;
    } finally {
      setBusy(false);
    }
  }

  const scheduleRows = crew.myOrgs.flatMap((org) => {
    const schedule = crew.schedules[org.id];
    return schedule ? [{ org, schedule }] : [];
  });

  return (
    <Screen
      lead="Major events, routines, patrols, and sub-groups. Parents mark gear, costume, uniform, and packing lists off for their own child."
      refreshing={crew.refreshing}
      onRefresh={() => void crew.refresh()}
    >
      {crew.refreshError ? <Banner symbol={symbols.warning} title="Could not refresh" body={crew.refreshError} /> : null}
      {error ? <Banner symbol={symbols.warning} title="Could not save" body={error} /> : null}

      <Text accessibilityRole="header" style={styles.header}>
        Schedule
      </Text>
      {scheduleRows.length === 0 ? (
        <InfoCard
          symbol={symbols.star}
          title="No events yet"
          body="Performances, competitions, tournaments, campouts, and council events show up here with their practices. Pull to refresh after a coach posts one."
        />
      ) : (
        scheduleRows.map(({ org, schedule }) => (
          <View key={org.id} style={styles.card}>
            <Text style={styles.cardTitle}>{org.name}</Text>
            {schedule.events.length === 0 && schedule.practices.length === 0 ? (
              <Text style={styles.body}>Nothing is on this group schedule yet.</Text>
            ) : null}
            {schedule.events.map((event) => (
              <View key={event.id} style={styles.inset}>
                <Text style={styles.itemTitle}>{event.name}</Text>
                <Badge symbol={symbols.star} label={labelFor(EVENT_OPTIONS, event.kind)} />
                <Meta symbol={symbols.clock} label={formatWhen(event.startsAt, event.endsAt)} />
                <Meta symbol={symbols.pin} label={event.location} />
              </View>
            ))}
            {schedule.practices.map((practice) => (
              <View key={practice.id} style={styles.inset}>
                <Text style={styles.itemTitle}>{practice.subgroupName}</Text>
                <Badge symbol={symbols.clock} label="Practice" />
                <Meta symbol={symbols.clock} label={formatWhen(practice.startsAt, practice.endsAt)} />
                <Meta symbol={symbols.pin} label={practice.location} />
              </View>
            ))}
          </View>
        ))
      )}

      <Text accessibilityRole="header" style={styles.header}>
        Sub-groups
      </Text>
      {crew.mySubgroups.length === 0 ? (
        <InfoCard
          symbol={symbols.group}
          title="No sub-groups yet"
          body="Routines, patrols, and other sub-groups keep their own roster and practice time."
        />
      ) : (
        crew.mySubgroups.map((subgroup) => (
          <View key={subgroup.id} style={styles.card}>
            <Text style={styles.cardTitle}>{subgroup.name}</Text>
            {subgroup.kindKnown ? <Badge symbol={symbols.group} label={labelFor(SUBGROUP_OPTIONS, subgroup.kind)} /> : <Badge symbol={symbols.group} label="Sub-group" />}
            {subgroup.participants.length === 0 ? (
              <Text style={styles.body}>No saved roster on this phone yet.</Text>
            ) : (
              subgroup.participants.map((participant) => (
                <Meta key={participant.childId} symbol={symbols.person} label={`${participant.childName} · ${participant.position}`} />
              ))
            )}
          </View>
        ))
      )}

      <Text accessibilityRole="header" style={styles.header}>
        Checklists
      </Text>
      {crew.myChecklists.length === 0 ? (
        <InfoCard
          symbol={symbols.list}
          title="No checklists yet"
          body="Gear, costume, uniform, and packing lists attach to an event or a sub-group. Each child has their own completion count."
        />
      ) : (
        crew.myChecklists.map((checklist) => (
          <ChecklistCard
            key={checklist.id}
            checklist={checklist}
            coach={coach}
            children={crew.myChildren.filter((child) => child.organizationId === checklist.organizationId)}
            progress={crew.progress}
            busy={busy}
            onToggle={(itemId, childId, completed) => run(() => crew.toggleChecklistItem(checklist.id, itemId, childId, completed))}
          />
        ))
      )}

      {!coach && crew.myChildren.length > 0 ? (
        <OpenChecklist
          busy={busy}
          children={crew.myChildren.map((child) => ({ value: child.id, label: child.name }))}
          onOpen={(checklistId, childId) => run(() => crew.openChecklist(checklistId, childId))}
        />
      ) : null}

      {coach ? (
        <CoachTools
          busy={busy}
          orgs={crew.myOrgs.map((org) => ({ value: org.id, label: org.name }))}
          subgroups={crew.mySubgroups.map((subgroup) => ({ value: subgroup.id, label: subgroup.name, organizationId: subgroup.organizationId }))}
          events={scheduleRows.flatMap(({ org, schedule }) => schedule.events.map((event) => ({ value: event.id, label: `${event.name} · ${org.name}`, organizationId: org.id })))}
          children={crew.myChildren.map((child) => ({ value: child.id, label: child.name }))}
          onEvent={(input) => run(() => crew.scheduleEvent(input))}
          onSubgroup={(input) => run(() => crew.createSubgroup(input))}
          onAssign={(input) => run(() => crew.assignChild(input))}
          onPractice={(input) => run(() => crew.schedulePractice(input))}
          onChecklist={(input) => run(() => crew.addChecklist(input))}
        />
      ) : null}
    </Screen>
  );
}

function ChecklistCard({
  checklist,
  coach,
  children,
  progress,
  busy,
  onToggle,
}: {
  checklist: StoredChecklist;
  coach: boolean;
  children: { id: string; name: string }[];
  progress: ReturnType<typeof useCrew>['progress'];
  busy: boolean;
  onToggle: (itemId: string, childId: string, completed: boolean) => void;
}) {
  const [childId, setChildId] = useState(children[0]?.id ?? '');
  const selected = childId || children[0]?.id || '';
  const childProgress = selected ? progress[checklist.id]?.[selected] : undefined;
  const items = childProgress?.items ?? checklist.items.map((item) => ({ id: item.id, label: item.label, completed: false }));
  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>{checklist.detailsKnown ? checklist.title : 'Checklist'}</Text>
      {checklist.detailsKnown ? (
        <>
          <Badge symbol={symbols.list} label={labelFor(CHECKLIST_OPTIONS, checklist.category)} />
          <Text style={styles.body}>
            {checklist.ownerType === 'event' ? 'Event' : 'Sub-group'}: {checklist.ownerName}
          </Text>
        </>
      ) : (
        <Text style={styles.body}>Opened with a checklist id. Item names come from the API.</Text>
      )}
      {children.length > 1 ? (
        <ChoiceGroup
          label="Child"
          value={selected}
          onChange={setChildId}
          options={children.map((child) => ({ value: child.id, label: child.name }))}
        />
      ) : children[0] ? (
        <Meta symbol={symbols.person} label={children[0].name} />
      ) : (
        <Text style={styles.body}>No child is linked on this phone yet.</Text>
      )}
      {childProgress ? (
        <Text style={styles.body}>
          {childProgress.childName} has completed {childProgress.completed} of {childProgress.total} items.
        </Text>
      ) : null}
      {items.map((item) =>
        coach || !selected ? (
          <View key={item.id} style={styles.checkRow}>
            <SymbolView name={item.completed ? symbols.boxChecked : symbols.box} tintColor={tokens.color.text} size={24} />
            <Text style={styles.body}>{item.label}</Text>
            <Text style={styles.captionStrong}>{item.completed ? 'Done' : 'Not done'}</Text>
          </View>
        ) : (
          <Pressable
            key={item.id}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: item.completed, disabled: busy }}
            accessibilityLabel={`${item.label}, ${item.completed ? 'done' : 'not done'}`}
            disabled={busy}
            onPress={() => onToggle(item.id, selected, !item.completed)}
            style={styles.checkRow}
          >
            <SymbolView name={item.completed ? symbols.boxChecked : symbols.box} tintColor={tokens.color.text} size={26} />
            <Text style={styles.body}>{item.label}</Text>
            <Text style={styles.captionStrong}>{item.completed ? 'Done' : 'Not done'}</Text>
          </Pressable>
        ),
      )}
      {checklist.detailsKnown ? <CopyLine label="Checklist id" value={checklist.id} /> : null}
    </View>
  );
}

function OpenChecklist({
  busy,
  children,
  onOpen,
}: {
  busy: boolean;
  children: { value: string; label: string }[];
  onOpen: (checklistId: string, childId: string) => Promise<boolean>;
}) {
  const [checklistId, setChecklistId] = useState('');
  const [childId, setChildId] = useState(children[0]?.value ?? '');
  const selected = childId || children[0]?.value || '';
  return (
    <Disclosure symbol={symbols.list} title="Open a checklist by id">
      <Text style={styles.body}>Use this when the coach created the list on another phone. The checklist id is on the coach's list.</Text>
      <Field label="Checklist id" value={checklistId} onChangeText={setChecklistId} placeholder="Checklist id" autoCapitalize="none" />
      {children.length > 1 ? <ChoiceGroup label="Child" value={selected} onChange={setChildId} options={children} /> : null}
      <Button
        label="Open checklist"
        symbol={symbols.list}
        busy={busy}
        onPress={() => {
          if (!checklistId.trim() || !selected) return;
          void onOpen(checklistId.trim(), selected);
        }}
      />
    </Disclosure>
  );
}

function CoachTools({
  busy,
  orgs,
  subgroups,
  events,
  children,
  onEvent,
  onSubgroup,
  onAssign,
  onPractice,
  onChecklist,
}: {
  busy: boolean;
  orgs: { value: string; label: string }[];
  subgroups: { value: string; label: string; organizationId: string }[];
  events: { value: string; label: string; organizationId: string }[];
  children: { value: string; label: string }[];
  onEvent: (input: { organizationId: string; name: string; kind: EventKind; date: string; start: string; end: string; location: string }) => Promise<boolean>;
  onSubgroup: (input: { organizationId: string; name: string; kind: SubgroupKind }) => Promise<boolean>;
  onAssign: (input: { subgroupId: string; childId: string; position: string }) => Promise<boolean>;
  onPractice: (input: { subgroupId: string; date: string; start: string; end: string; location: string }) => Promise<boolean>;
  onChecklist: (input: {
    organizationId: string;
    ownerType: ChecklistOwnerType;
    ownerId: string;
    category: ChecklistCategory;
    title: string;
    items: string[];
  }) => Promise<boolean>;
}) {
  if (orgs.length === 0) {
    return <InfoCard symbol={symbols.add} title="Create an organization first" body="The Family tab is where a coach or leader creates the studio, team, troop, or club." />;
  }
  return (
    <>
      <EventForm busy={busy} orgs={orgs} onSubmit={onEvent} />
      <SubgroupForm busy={busy} orgs={orgs} onSubmit={onSubgroup} />
      <AssignForm busy={busy} subgroups={subgroups} children={children} onSubmit={onAssign} />
      <PracticeForm busy={busy} subgroups={subgroups} onSubmit={onPractice} />
      <ChecklistForm busy={busy} events={events} subgroups={subgroups} onSubmit={onChecklist} />
    </>
  );
}

function OrgChoice({ orgs, value, onChange }: { orgs: { value: string; label: string }[]; value: string; onChange: (value: string) => void }) {
  const selected = value || orgs[0]?.value || '';
  if (orgs.length <= 1) return <Text style={styles.body}>Organization: {orgs[0]?.label}</Text>;
  return <ChoiceGroup label="Organization" value={selected} onChange={onChange} options={orgs} />;
}

function EventForm({
  busy,
  orgs,
  onSubmit,
}: {
  busy: boolean;
  orgs: { value: string; label: string }[];
  onSubmit: (input: { organizationId: string; name: string; kind: EventKind; date: string; start: string; end: string; location: string }) => Promise<boolean>;
}) {
  const [organizationId, setOrganizationId] = useState(orgs[0]?.value ?? '');
  const [name, setName] = useState('');
  const [kind, setKind] = useState<EventKind>('performance');
  const [date, setDate] = useState(todayInput());
  const [start, setStart] = useState('18:00');
  const [end, setEnd] = useState('20:00');
  const [location, setLocation] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const selected = organizationId || orgs[0]?.value || '';
  return (
    <Disclosure symbol={symbols.star} title="New major event">
      <OrgChoice orgs={orgs} value={selected} onChange={setOrganizationId} />
      <Field label="Event name" value={name} onChangeText={setName} placeholder="Spring Recital" autoCapitalize="words" />
      <ChoiceGroup label="Event kind" value={kind} onChange={setKind} options={EVENT_OPTIONS} />
      <Field label="Date" value={date} onChangeText={setDate} placeholder="2026-05-16" hint="YYYY-MM-DD" />
      <Field label="Start" value={start} onChangeText={setStart} placeholder="18:00" hint="HH:mm" />
      <Field label="End" value={end} onChangeText={setEnd} placeholder="20:00" hint="HH:mm" />
      <Field label="Location" value={location} onChangeText={setLocation} placeholder="Main Hall" autoCapitalize="words" />
      {localError ? <Banner symbol={symbols.warning} title="Check the event" body={localError} /> : null}
      <Button
        label="Create event"
        symbol={symbols.add}
        busy={busy}
        onPress={() => {
          const range = validateRange(date, start, end);
          if (!name.trim() || !location.trim() || !selected || range) {
            setLocalError(range ?? 'Enter the event name and location.');
            return;
          }
          setLocalError(null);
          void onSubmit({ organizationId: selected, name: name.trim(), kind, date, start, end, location: location.trim() }).then((ok) => {
            if (!ok) return;
            setName('');
            setLocation('');
          });
        }}
      />
    </Disclosure>
  );
}

function SubgroupForm({
  busy,
  orgs,
  onSubmit,
}: {
  busy: boolean;
  orgs: { value: string; label: string }[];
  onSubmit: (input: { organizationId: string; name: string; kind: SubgroupKind }) => Promise<boolean>;
}) {
  const [organizationId, setOrganizationId] = useState(orgs[0]?.value ?? '');
  const [name, setName] = useState('');
  const [kind, setKind] = useState<SubgroupKind>('routine');
  const selected = organizationId || orgs[0]?.value || '';
  return (
    <Disclosure symbol={symbols.group} title="New sub-group">
      <OrgChoice orgs={orgs} value={selected} onChange={setOrganizationId} />
      <Field label="Sub-group name" value={name} onChangeText={setName} placeholder="Junior Jazz" autoCapitalize="words" />
      <ChoiceGroup label="Sub-group kind" value={kind} onChange={setKind} options={SUBGROUP_OPTIONS} />
      <Button
        label="Create sub-group"
        symbol={symbols.add}
        busy={busy}
        onPress={() => {
          if (!name.trim() || !selected) return;
          void onSubmit({ organizationId: selected, name: name.trim(), kind }).then((ok) => {
            if (ok) setName('');
          });
        }}
      />
    </Disclosure>
  );
}

function AssignForm({
  busy,
  subgroups,
  children,
  onSubmit,
}: {
  busy: boolean;
  subgroups: { value: string; label: string }[];
  children: { value: string; label: string }[];
  onSubmit: (input: { subgroupId: string; childId: string; position: string }) => Promise<boolean>;
}) {
  const [subgroupId, setSubgroupId] = useState(subgroups[0]?.value ?? '');
  const [childId, setChildId] = useState(children[0]?.value ?? '');
  const [position, setPosition] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const selectedGroup = subgroupId || subgroups[0]?.value || '';
  return (
    <Disclosure symbol={symbols.person} title="Assign a child">
      {subgroups.length === 0 ? (
        <Text style={styles.body}>Create a sub-group before assigning a child.</Text>
      ) : (
        <>
          <ChoiceGroup label="Sub-group" value={selectedGroup} onChange={setSubgroupId} options={subgroups} />
          {children.length > 0 ? (
            <ChoiceGroup label="Child on this phone" value={childId} onChange={setChildId} options={children} />
          ) : (
            <Text style={styles.body}>No child is saved on this phone. Paste the child id from the parent's Family tab.</Text>
          )}
          <Field label="Child id" value={childId} onChangeText={setChildId} placeholder="Child id" autoCapitalize="none" />
          <Field label="Position" value={position} onChangeText={setPosition} placeholder="Center" autoCapitalize="words" />
          {localError ? <Banner symbol={symbols.warning} title="Check the assignment" body={localError} /> : null}
          <Button
            label="Assign child"
            symbol={symbols.add}
            busy={busy}
            onPress={() => {
              if (!selectedGroup || !childId.trim() || !position.trim()) {
                setLocalError('Choose a sub-group, a child id, and a position.');
                return;
              }
              setLocalError(null);
              void onSubmit({ subgroupId: selectedGroup, childId: childId.trim(), position: position.trim() }).then((ok) => {
                if (ok) setPosition('');
              });
            }}
          />
        </>
      )}
    </Disclosure>
  );
}

function PracticeForm({
  busy,
  subgroups,
  onSubmit,
}: {
  busy: boolean;
  subgroups: { value: string; label: string }[];
  onSubmit: (input: { subgroupId: string; date: string; start: string; end: string; location: string }) => Promise<boolean>;
}) {
  const [subgroupId, setSubgroupId] = useState(subgroups[0]?.value ?? '');
  const [date, setDate] = useState(todayInput());
  const [start, setStart] = useState('16:00');
  const [end, setEnd] = useState('17:30');
  const [location, setLocation] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const selected = subgroupId || subgroups[0]?.value || '';
  return (
    <Disclosure symbol={symbols.clock} title="New practice">
      {subgroups.length === 0 ? (
        <Text style={styles.body}>Create a sub-group before adding a practice.</Text>
      ) : (
        <>
          <ChoiceGroup label="Sub-group" value={selected} onChange={setSubgroupId} options={subgroups} />
          <Field label="Date" value={date} onChangeText={setDate} placeholder="2026-05-02" hint="YYYY-MM-DD" />
          <Field label="Start" value={start} onChangeText={setStart} placeholder="16:00" hint="HH:mm" />
          <Field label="End" value={end} onChangeText={setEnd} placeholder="17:30" hint="HH:mm" />
          <Field label="Location" value={location} onChangeText={setLocation} placeholder="Studio A" autoCapitalize="words" />
          {localError ? <Banner symbol={symbols.warning} title="Check the practice" body={localError} /> : null}
          <Button
            label="Add practice"
            symbol={symbols.add}
            busy={busy}
            onPress={() => {
              const range = validateRange(date, start, end);
              if (!selected || !location.trim() || range) {
                setLocalError(range ?? 'Enter the practice location.');
                return;
              }
              setLocalError(null);
              void onSubmit({ subgroupId: selected, date, start, end, location: location.trim() }).then((ok) => {
                if (ok) setLocation('');
              });
            }}
          />
        </>
      )}
    </Disclosure>
  );
}

function ChecklistForm({
  busy,
  events,
  subgroups,
  onSubmit,
}: {
  busy: boolean;
  events: { value: string; label: string; organizationId: string }[];
  subgroups: { value: string; label: string; organizationId: string }[];
  onSubmit: (input: {
    organizationId: string;
    ownerType: ChecklistOwnerType;
    ownerId: string;
    category: ChecklistCategory;
    title: string;
    items: string[];
  }) => Promise<boolean>;
}) {
  const owners = [
    ...events.map((event) => ({ value: `event:${event.value}`, label: `Event · ${event.label}`, ownerType: 'event' as const, ownerId: event.value, organizationId: event.organizationId })),
    ...subgroups.map((subgroup) => ({
      value: `subgroup:${subgroup.value}`,
      label: `Sub-group · ${subgroup.label}`,
      ownerType: 'subgroup' as const,
      ownerId: subgroup.value,
      organizationId: subgroup.organizationId,
    })),
  ];
  const [ownerValue, setOwnerValue] = useState(owners[0]?.value ?? '');
  const [category, setCategory] = useState<ChecklistCategory>('packing');
  const [title, setTitle] = useState('');
  const [items, setItems] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const selected = owners.find((owner) => owner.value === (ownerValue || owners[0]?.value));
  return (
    <Disclosure symbol={symbols.list} title="New checklist">
      {owners.length === 0 ? (
        <Text style={styles.body}>Create an event or a sub-group before adding a checklist.</Text>
      ) : (
        <>
          <ChoiceGroup label="Attach to" value={selected?.value ?? ''} onChange={setOwnerValue} options={owners.map((owner) => ({ value: owner.value, label: owner.label }))} />
          <ChoiceGroup label="Category" value={category} onChange={setCategory} options={CHECKLIST_OPTIONS} />
          <Field label="Checklist title" value={title} onChangeText={setTitle} placeholder="Camporee packing" autoCapitalize="words" />
          <Field label="Items" value={items} onChangeText={setItems} placeholder={'Sleeping bag\nMess kit\nRain jacket'} hint="One item on each line." multiline />
          {localError ? <Banner symbol={symbols.warning} title="Check the checklist" body={localError} /> : null}
          <Button
            label="Create checklist"
            symbol={symbols.add}
            busy={busy}
            onPress={() => {
              const parsed = linesOf(items);
              if (!selected || !title.trim() || parsed.length === 0) {
                setLocalError('Add a title and at least one item.');
                return;
              }
              setLocalError(null);
              void onSubmit({
                organizationId: selected.organizationId,
                ownerType: selected.ownerType,
                ownerId: selected.ownerId,
                category,
                title: title.trim(),
                items: parsed,
              }).then((ok) => {
                if (!ok) return;
                setTitle('');
                setItems('');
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
  card: {
    backgroundColor: tokens.color.surface,
    borderColor: tokens.color.border,
    borderWidth: 2,
    borderRadius: tokens.radius,
    padding: tokens.space.md,
    gap: tokens.space.sm,
  },
  inset: {
    borderTopWidth: 2,
    borderTopColor: tokens.color.border,
    paddingTop: tokens.space.sm,
    gap: tokens.space.xs,
  },
  cardTitle: {
    color: tokens.color.text,
    fontSize: tokens.font.section,
    fontWeight: '800',
  },
  itemTitle: {
    color: tokens.color.text,
    fontSize: tokens.font.body,
    fontWeight: '800',
  },
  body: {
    color: tokens.color.text,
    fontSize: tokens.font.body,
    lineHeight: tokens.font.line,
    flexShrink: 1,
  },
  captionStrong: {
    color: tokens.color.text,
    fontSize: tokens.font.caption,
    fontWeight: '800',
  },
  checkRow: {
    minHeight: tokens.touch,
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space.sm,
    borderWidth: 2,
    borderColor: tokens.color.border,
    borderRadius: tokens.radius,
    backgroundColor: tokens.color.background,
    paddingHorizontal: tokens.space.sm,
  },
});
