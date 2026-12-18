import { InfoCard, Screen } from '@/src/components/Screen';
import { Badge, Banner, Meta, UpgradeLink } from '@/src/components/ui';
import { useAuth } from '@/src/context/AuthContext';
import { useCrew } from '@/src/context/CrewContext';
import { useRefreshOnFocus } from '@/src/hooks/useRefreshOnFocus';
import { formatWhen } from '@/src/model/format';
import type { TimelineEntry } from '@/src/api/types';
import { symbols } from '@/src/theme/symbols';
import { StyleSheet, Text, View } from 'react-native';
import { tokens } from '@/src/theme/tokens';

const KIND_LABEL: Record<TimelineEntry['kind'], string> = {
  event: 'Major event',
  practice: 'Practice',
  private_session: 'Private session',
};

export default function TimelineScreen() {
  const { user } = useAuth();
  const { refreshing, refresh, refreshError, timeline, timelineBlock, pro, linkedChildren, myOrgs } = useCrew();
  useRefreshOnFocus();

  if (!user) return null;
  const seesFamily = user.role === 'parent' || linkedChildren.length > 0 || myOrgs.some((org) => org.roles.includes('parent'));

  return (
    <Screen
      lead="One chronological list for every child: practices, events, and private sessions, with the driver written on each ride."
      refreshing={refreshing}
      onRefresh={() => void refresh()}
    >
      {refreshError ? <Banner symbol={symbols.warning} title="Could not refresh" body={refreshError} /> : null}
      {!seesFamily ? (
        <InfoCard
          symbol={symbols.calendar}
          title="Timeline is for linked children"
          body="The family timeline lists children linked to this account. Events and practices for organizations you lead are on the Events tab."
        />
      ) : null}
      {seesFamily && timelineBlock ? (
        <Banner symbol={symbols.tag} title="AllCrew Pro required" body={timelineBlock.message}>
          {user.role === 'parent' ? <UpgradeLink label="Start the free trial" /> : null}
        </Banner>
      ) : null}
      {seesFamily && !timelineBlock && timeline.length === 0 ? (
        <InfoCard
          symbol={symbols.calendar}
          title="Nothing scheduled yet"
          body={
            pro
              ? 'When a coach posts a practice, a recital, or a 1-on-1, it lands here in time order. Overlaps are marked Schedule conflict, and shared drivers are marked Overlapping driver.'
              : 'Pull to refresh after your trial starts. The family timeline requires AllCrew Pro.'
          }
        />
      ) : null}
      {timeline.map((entry) => (
        <View key={entry.id} style={styles.card}>
          <Text style={styles.title}>{entry.title}</Text>
          <View style={styles.badges}>
            <Badge symbol={entry.kind === 'private_session' ? symbols.person : entry.kind === 'practice' ? symbols.clock : symbols.star} label={KIND_LABEL[entry.kind]} />
            {entry.childConflict ? <Badge symbol={symbols.warning} label="Schedule conflict" /> : null}
            {entry.driverConflict ? <Badge symbol={symbols.car} label="Overlapping driver" /> : null}
          </View>
          <Meta symbol={symbols.person} label={entry.childName} />
          <Meta symbol={symbols.clock} label={formatWhen(entry.startsAt, entry.endsAt)} />
          {entry.location ? <Meta symbol={symbols.pin} label={entry.location} /> : null}
          {entry.driverName ? <Meta symbol={symbols.car} label={`Driver: ${entry.driverName}`} /> : null}
        </View>
      ))}
    </Screen>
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
  badges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: tokens.space.xs,
  },
});
