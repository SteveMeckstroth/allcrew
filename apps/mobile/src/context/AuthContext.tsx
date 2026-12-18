import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { allcrew, fetchHealth, type HealthSnapshot } from '@/src/api/allcrew';
import { ApiError } from '@/src/api/errors';
import type { PublicUser, Role } from '@/src/api/types';
import { deviceId } from '@/src/storage/device';
import { clearNotice, clearSession, loadNotice, loadSession, saveNotice, saveSession } from '@/src/storage/session';

interface AuthContextValue {
  ready: boolean;
  token: string | null;
  user: PublicUser | null;
  notice: string | null;
  health: HealthSnapshot;
  checkHealth: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (input: { name: string; email: string; password: string; role: Role }) => Promise<void>;
  signOut: (reason?: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<PublicUser | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [health, setHealth] = useState<HealthSnapshot>({ status: 'checking', label: 'Checking API' });

  useEffect(() => {
    let cancelled = false;
    void Promise.all([loadSession(), loadNotice()]).then(([session, savedNotice]) => {
      if (cancelled) return;
      if (session) {
        setToken(session.token);
        setUser(session.user);
      }
      setNotice(savedNotice);
      setReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const checkHealth = useCallback(async () => {
    setHealth(await fetchHealth());
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const session = await allcrew.login({ email: email.trim(), password, deviceId: await deviceId() });
    if (!session.token || !session.user?.id) {
      throw new ApiError(500, 'INVALID_RESPONSE', 'Sign-in did not return a session.');
    }
    await saveSession({ token: session.token, user: session.user });
    await clearNotice();
    setNotice(null);
    setToken(session.token);
    setUser(session.user);
  }, []);

  const signUp = useCallback(
    async (input: { name: string; email: string; password: string; role: Role }) => {
      await allcrew.signup({
        name: input.name.trim(),
        email: input.email.trim(),
        password: input.password,
        role: input.role,
      });
      await signIn(input.email, input.password);
    },
    [signIn],
  );

  const signOut = useCallback(async (reason?: string) => {
    await clearSession();
    if (reason) {
      await saveNotice(reason);
      setNotice(reason);
    }
    setToken(null);
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({ ready, token, user, notice, health, checkHealth, signIn, signUp, signOut }),
    [ready, token, user, notice, health, checkHealth, signIn, signUp, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used within AuthProvider');
  return value;
}
