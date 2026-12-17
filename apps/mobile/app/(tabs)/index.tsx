import { InfoCard, Screen } from '@/src/components/Screen';

export default function TimelineScreen() {
  return (
    <Screen lead="One chronological list for every child: practices, events, and private sessions, with the driver written on each ride.">
      <InfoCard
        symbol={{ ios: 'calendar', android: 'calendar_month', web: 'calendar_month' }}
        title="Nothing scheduled yet"
        body="When a coach posts a practice, a recital, or a 1-on-1, it lands here in time order. Overlaps are marked with the word Conflict, not with color alone."
      />
    </Screen>
  );
}
