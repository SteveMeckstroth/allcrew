import { useCallback } from 'react';
import { useFocusEffect } from 'expo-router';
import { useAuth } from '@/src/context/AuthContext';
import { useCrew } from '@/src/context/CrewContext';

export function useRefreshOnFocus(): void {
  const { checkHealth } = useAuth();
  const { refresh } = useCrew();
  useFocusEffect(
    useCallback(() => {
      void checkHealth();
      void refresh();
    }, [checkHealth, refresh]),
  );
}
