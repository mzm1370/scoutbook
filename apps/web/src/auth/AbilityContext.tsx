import { createMongoAbility } from '@casl/ability';
import {
  createContext,
  useContext,
  useMemo,
  type ReactNode,
} from 'react';
import {
  defineAbilitiesFor,
  type AppAbility,
  type AppAction,
  type AppSubject,
} from '@scoutbook/types';
import { useAccessMenus } from '@web/auth/AccessMenusContext';
import { useAuth } from '@web/auth/AuthContext';

const AbilityContext = createContext<AppAbility | null>(null);

function emptyAbility(): AppAbility {
  return createMongoAbility<[AppAction, AppSubject]>([]);
}

export function AbilityProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const { abilities, loading } = useAccessMenus();

  const ability = useMemo(() => {
    if (!user) return emptyAbility();
    if (user.role === 'ADMIN') return defineAbilitiesFor('ADMIN');
    if (loading) return defineAbilitiesFor(user.role);
    return defineAbilitiesFor(user.role, abilities);
  }, [user, abilities, loading]);

  return (
    <AbilityContext.Provider value={ability}>{children}</AbilityContext.Provider>
  );
}

export function useAbility(): AppAbility {
  const ability = useContext(AbilityContext);
  if (!ability) {
    throw new Error('useAbility must be used within AbilityProvider');
  }
  return ability;
}
