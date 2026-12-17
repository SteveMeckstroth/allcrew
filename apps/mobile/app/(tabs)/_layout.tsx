import { Redirect, Tabs } from 'expo-router';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { Text } from 'react-native';
import { useAuth } from '@/src/context/AuthContext';
import { tokens } from '@/src/theme/tokens';

const tabs: { name: 'index' | 'events' | 'private' | 'family'; title: string; symbol: SymbolViewProps['name'] }[] = [
  {
    name: 'index',
    title: 'Timeline',
    symbol: { ios: 'calendar', android: 'calendar_month', web: 'calendar_month' },
  },
  {
    name: 'events',
    title: 'Events',
    symbol: { ios: 'star.fill', android: 'star', web: 'star' },
  },
  {
    name: 'private',
    title: 'Private',
    symbol: { ios: 'person.fill', android: 'person', web: 'person' },
  },
  {
    name: 'family',
    title: 'Family',
    symbol: { ios: 'person.2.fill', android: 'group', web: 'group' },
  },
];

export default function TabLayout() {
  const { ready, user } = useAuth();
  if (!ready) return null;
  if (!user) return <Redirect href="/sign-in" />;

  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: tokens.color.background },
        headerTintColor: tokens.color.text,
        headerTitleStyle: { fontSize: tokens.font.section, fontWeight: '800', color: tokens.color.text },
        headerShadowVisible: false,
        tabBarActiveTintColor: tokens.color.text,
        tabBarInactiveTintColor: tokens.color.text,
        tabBarStyle: {
          backgroundColor: tokens.color.background,
          borderTopColor: tokens.color.border,
          borderTopWidth: 2,
          minHeight: 72,
          paddingTop: 6,
          paddingBottom: 8,
        },
        tabBarHideOnKeyboard: true,
      }}
    >
      {tabs.map((tab) => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{
            title: tab.title,
            tabBarAccessibilityLabel: tab.title,
            tabBarIcon: ({ focused }) => (
              <SymbolView name={tab.symbol} tintColor={tokens.color.text} size={focused ? 30 : 26} />
            ),
            tabBarLabel: ({ focused, children }) => (
              <Text
                style={{
                  color: tokens.color.text,
                  fontSize: tokens.font.tab,
                  fontWeight: focused ? '800' : '600',
                  textDecorationLine: focused ? 'underline' : 'none',
                }}
              >
                {children}
              </Text>
            ),
          }}
        />
      ))}
    </Tabs>
  );
}
