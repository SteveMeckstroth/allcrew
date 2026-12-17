import { InfoCard, Screen } from '@/src/components/Screen';

export default function EventsScreen() {
  return (
    <Screen lead="Major events and the smaller groups inside them. Routines, patrols, and club teams each keep their own roster and practice time.">
      <InfoCard
        symbol={{ ios: 'star.fill', android: 'star', web: 'star' }}
        title="No events yet"
        body="Performances, competitions, tournaments, campouts, and council events show up with their gear and costume lists. Each child gets a checklist you can mark off."
      />
    </Screen>
  );
}
